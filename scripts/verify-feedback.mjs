import { unstable_dev } from "wrangler";
import { randomUUID, createHmac } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const dir = await mkdtemp(join(tmpdir(), "repopilot-restart-"));
const control = randomUUID(), signing = randomUUID();
let worker;
async function boot() {
  if (worker) await worker.stop();
  worker = await unstable_dev("src/index.ts", {
    local:true, logLevel:"error", port:0, persist:true, persistTo:dir,
    experimental:{disableExperimentalWarning:true},
    vars:{ WEBHOOK_SECRET:signing, CONTROL_TOKEN:control, ALLOWED_SENDERS:"test-user",
      AGENT_LOGIN:"repopilot", AUTO_ANALYZE_WEBHOOKS:"false", MODEL_MODE:"local-demo",
      GITHUB_READ_MODE:"fixture", GITHUB_WRITE_MODE:"fixture",
      LANGFUSE_PUBLIC_KEY:"", LANGFUSE_SECRET_KEY:"" }
  });
}
async function ingest(delivery) {
  const body = JSON.stringify({ action:"created", repository:{full_name:"demo/repopilot"},
    sender:{login:"test-user"},issue:{number:42,title:"Windows CI cache path fails after checkout"},
    comment:{body:"@repopilot investigate Windows CI cache failure; Ubuntu succeeds."} });
  const response = await worker.fetch("/webhooks/github",{method:"POST",body,headers:{
    "x-hub-signature-256":"sha256="+createHmac("sha256",signing).update(body).digest("hex"),
    "x-repopilot-ingress":"2000-01-01T00:00:00Z","x-github-delivery":delivery,"x-github-event":"issue_comment","content-type":"application/json"}});
  const result = await response.json();
  assert.ok(result.ticketId, JSON.stringify(result));
  return result.ticketId;
}
async function api(path, method="GET", data, expected=200) {
  const response = await worker.fetch("/v1/repositories/demo/repopilot"+path, {
    method, headers:{authorization:"Bearer "+control,"content-type":"application/json"},
    body:JSON.stringify(data)
  });
  const value = await response.json();
  assert.equal(response.status,expected,path+" "+(value.error||"unexpected HTTP status"));
  return value;
}

try {
  await boot();
  assert.equal((await api('/metrics/feedback')).takeoverRate,null);
  const unauth = await worker.fetch('/v1/repositories/demo/repopilot/metrics/feedback');
  assert.notEqual(unauth.status,200);
  const samples = [];
  async function capture(url) {
    const t = await api(url);
    const a = t.actions.at(-1);
    samples.push({
      feedback:a.feedback, versions:t.actions.length,
      stagesMs:[t.admissionMs,t.queueMs,t.analysisThroughDraftMs,a.draftToProposalMs,a.reviewMs,
        a.dispatchWaitMs,a.dispatchThroughReceiptMs],
      delivery:a.delivery, attempts:a.attempts.length, totalMs:a.endToEndMs
    });
  }
  let last;
  for (const choice of ['approve','deny','takeover','edit']) {
    const ref=randomUUID(), id=await ingest(ref), ticket='/tickets/'+id;
    assert.equal(await ingest(ref),id);
    await api(ticket+'/analysis?wait=true','POST');
    let p=await api(ticket+'/comment-proposal','POST',undefined,201);
    const decide=(p,decision,expected=200)=>api('/approvals/'+p.approval.approval_id+'/decision','POST',
      {actor:'user',decision,reason:'manual check',actionHash:p.actionHash},expected);
    if(choice==='edit'){
      const before=p;
      await api('/approvals/'+p.approval.approval_id+'/decision','POST',
        {actor:'test',decision:'approve',actionHash:p.actionHash,body:'not yet reviewed'},400);
      const revision=()=>api('/approvals/'+before.approval.approval_id+'/revision','POST',
        {actor:'reviewer',reason:'replace unsupported claim',body:'Reviewed reply',actionHash:before.actionHash});
      p=await revision();
      assert.equal((await revision()).deduplicated,true);
      assert.notEqual(p.actionHash,before.actionHash);
      await decide(before,'approve',409);
      await decide({...p,actionHash:before.actionHash},'approve',409);
    }
    const decision=choice==='edit'?'approve':choice;
    const d=await decide(p,decision);
    assert.equal((await decide(p,decision)).deduplicated,true);
    const url=ticket+'/timeline';
    if (['deny','takeover'].includes(choice)) {
      assert.equal(d.outbox,null);
      await decide(p,'approve',409);
      assert.equal((await api(url)).actions[0].endToEndMs,null);
      await capture(url);
      continue;
    }
    assert.equal(JSON.parse(d.outbox.payload_json).body,p.action.body);
    const out='/outbox/'+d.outbox.outbox_id+'/deliver';
    const result=await api(out,'POST');
    assert.equal(result.fixtureCommentCount,1);
    await api(out,'POST');
    const t=await api(url);
    assert.equal(t.traces.length,1);
    assert.equal(t.traces[0].operation_id,t.operationId);
    assert.ok(!JSON.stringify(t).includes("Reviewed reply"));
    const action=t.actions.at(-1);
    assert.equal(action.attempts.length,1);
    assert.equal(action.attempts[0].mode,'fixture');
    assert.equal(action.feedback,choice==='edit'?'approved_edited':'approved_direct');
    assert.equal(action.delivery,'delivered');
    assert.ok(t.receivedAt && !t.receivedAt.startsWith('2000-'));
    for(const v of [t.admissionMs,t.queueMs,t.analysisThroughDraftMs,action.reviewMs,action.dispatchWaitMs,action.endToEndMs,action.attempts[0].attemptMs])
      assert.ok(Number.isFinite(v)&&v>=0,JSON.stringify(t));
    assert.equal(action.endToEndMs,t.admissionMs+t.queueMs+t.analysisThroughDraftMs+action.draftToProposalMs+action.reviewMs+action.dispatchWaitMs+action.dispatchThroughReceiptMs);
    await capture(url);
    last={url,action};
  }
  await boot();
  assert.deepEqual((await api(last.url)).actions.at(-1),last.action);
  const m=await api('/metrics/feedback');
  assert.deepEqual(m.decisions,{approved_direct:1,approved_edited:1,rejected:1,taken_over:1});
  assert.equal(m.tickets,4);assert.equal(m.unresolved,0);assert.equal(m.takeoverRate,0.25);
  if (process.argv.includes('--capture')) {
    await writeFile('artifacts/feedback-example.json', JSON.stringify({mode:'local-demo / fixture',samples},null,2)+'\n');
  }
  console.log('Local fixture only. All four outcomes, receipt timing, deduplication and restart verified.');
} finally {
  await worker?.stop();
  await rm(dir,{recursive:true,force:true,maxRetries:4});
}
