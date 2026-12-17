import { unstable_dev } from "wrangler";
import { randomUUID, createHmac } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const dir = await mkdtemp(join(tmpdir(), "repopilot-restart-"));
const control = randomUUID(), signing = randomUUID(), delivery = randomUUID();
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
async function ingest() {
  const body = JSON.stringify({ action:"created", repository:{full_name:"demo/repopilot"},
    sender:{login:"test-user"},issue:{number:42,title:"Windows CI cache path fails after checkout"},
    comment:{body:"@repopilot investigate Windows CI cache failure; Ubuntu succeeds."} });
  const response = await worker.fetch("/webhooks/github",{method:"POST",body,headers:{
    "x-hub-signature-256":"sha256="+createHmac("sha256",signing).update(body).digest("hex"),
    "x-github-delivery":delivery,"x-github-event":"issue_comment","content-type":"application/json"}});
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
  const id = await ingest(), ticket = "/tickets/"+id;
  const run = await api(ticket+"/analysis?wait=true","POST");
  const session = await api(ticket+"/session");
  assert.ok(session.messageCount>0 && session.sessionId && run.result.operationId);
  const proposal = await api(ticket+"/comment-proposal","POST",undefined,201);
  const approval = await api("/approvals/"+proposal.approval.approval_id+"/decision","POST",
    {decision:"approve", actor:"fixture",actionHash:proposal.actionHash});
  const outbox = "/outbox/"+approval.outbox.outbox_id;
  const time = Date.now()+1000;
  const dispatch = outbox+"/deliver?lease_ms=500&now_ms=";
  const lost = await api(dispatch+time+"&simulate=crash_after_claim","POST",undefined,503);
  assert.equal(lost.error,"simulated_worker_crash");
  console.log("1. Persisted analysis and claimed an outbox row, stopped before publish");
  await boot();
  assert.equal(await ingest(),id);
  assert.equal((await api("/tickets")).tickets.length,1);
  const restored = await api(ticket+"/session");
  assert.equal(restored.sessionId,session.sessionId);
  assert.equal(restored.messageCount,session.messageCount);
  const saved = await api(ticket+"/analysis");
  assert.deepEqual(saved.draft,run.draft);
  assert.equal(saved.result.operationId,run.result.operationId);
  assert.equal((await api(outbox)).lease_token,lost.outbox.lease_token);
  await api(dispatch+(time+499),"POST",undefined,409);
  const done = await api(dispatch+(time+501),"POST");
  assert.equal(done.outbox.attempt_count,2);
  assert.equal(done.outbox.status,"delivered");
  console.log("2. Same Ticket, operation, draft and "+restored.messageCount+" messages. Early claim rejected; expired lease reclaimed.");
  await boot();
  const replay = await api(dispatch+(time+1500),"POST");
  assert.equal(replay.replayed,true);
  assert.deepEqual(replay.publisher.remote,done.publisher.remote);
  assert.equal((await api(outbox)).attempt_count,2);
  console.log("3. Original receipt replayed. Three local Worker starts, simulated interruption, fixture transport only.");
} finally {
  await worker?.stop();
  await rm(dir,{recursive:true,force:true,maxRetries:4});
}
