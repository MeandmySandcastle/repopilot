import { unstable_dev } from "wrangler";
import { createServer } from "node:http";
import { randomUUID, createHmac } from "node:crypto";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const remote = process.argv.includes("--remote");
const glm = process.argv.includes("--glm");
const key = remote ? process.env.LANGFUSE_PUBLIC_KEY : "test-public";
const secret = remote ? process.env.LANGFUSE_SECRET_KEY : "test-secret";
if (!key || !secret || (glm && !process.env.GLM_API_KEY)) throw Error("Required credentials missing");
const auth = "Basic " + Buffer.from(key + ":" + secret).toString("base64");
const received = [];
const server = createServer(async (req,res) => {
  if(req.headers.authorization !== auth) return res.writeHead(401).end();
  let body="";
  for await(const part of req) body+=part;
  const data=JSON.parse(body);
  received.push({path:req.url,data});
  res.writeHead(200,{"content-type":"application/json"}).end(JSON.stringify(data.id?{id:data.id}:{}));
});
if(!remote) {
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
}
const base = remote ? (process.env.LANGFUSE_BASE_URL || "https://cloud.langfuse.com").replace(/\/$/,"")
  : "http://127.0.0.1:"+server.address().port;
if(remote && !base.startsWith("https://") && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) throw Error("Use HTTPS or loopback");
const control=randomUUID(), signing=randomUUID();
let worker;
try {
  worker=await unstable_dev("src/index.ts",{local:true,logLevel:"error",port:0,persist:false,
    experimental:{disableExperimentalWarning:true},
    vars:{WEBHOOK_SECRET:signing,CONTROL_TOKEN:control,ALLOWED_SENDERS:"test-user",AGENT_LOGIN:"repopilot",
      AUTO_ANALYZE_WEBHOOKS:"false",MODEL_MODE:glm?"glm":"local-demo",
      GLM_API_KEY:glm?process.env.GLM_API_KEY:"",GLM_MODEL:process.env.GLM_MODEL||"glm-5.3-flash",
      GITHUB_READ_MODE:"fixture",GITHUB_WRITE_MODE:"fixture",LANGFUSE_PUBLIC_KEY:key,
      LANGFUSE_SECRET_KEY:secret,LANGFUSE_BASE_URL:base,LANGFUSE_TIMEOUT_MS:"8000"}});
  const payload=JSON.stringify({action:"created",repository:{full_name:"demo/repopilot"},
    sender:{login:"test-user"},issue:{number:42,title:"Windows CI cache path fails after checkout"},
    comment:{body:"@repopilot investigate the Windows CI cache failure; Ubuntu succeeds. Please report CI findings as repository evidence with type repository, reference and finding. Use a non-empty summary and reply_draft, and string arrays for unknowns and next_steps."}});
  const event=await worker.fetch("/webhooks/github",{method:"POST",body:payload,headers:{
    "x-hub-signature-256":"sha256="+createHmac("sha256",signing).update(payload).digest("hex"),
    "x-github-delivery":randomUUID(),"x-github-event":"issue_comment","content-type":"application/json"}});
  const ticket=(await event.json()).ticketId;
  assert.ok(ticket,"Webhook HTTP "+event.status);
  const api=(suffix,method="GET")=>worker.fetch("/v1/repositories/demo/repopilot/tickets/"+ticket+suffix,
    {method,headers:{authorization:"Bearer "+control}});
  const run=await api("/analysis?wait=true","POST");
  const tel=await (await api("/telemetry")).json();
  const tools=tel.observations.filter(o=>o.observation_type==="tool");
  const traceId=tel.trace.trace_id;
  const summary={target:remote?"langfuse":"loopback-test",traceId,analysisHttp:run.status,
    model:tel.trace.model,exportStatus:tel.trace.export_status,exportError:tel.trace.export_error,
    tools:tools.map(t=>({name:t.name,status:t.status})),generation:tel.generation,
    scores:tel.scores.map(s=>({name:s.name,value:s.value,status:s.sync_status})),readBack:false};
  console.log(JSON.stringify(summary));
  if(!run.ok) console.warn("Analysis failed; this run measures failure telemetry only.");
  assert.equal(summary.exportStatus,"exported");
  assert.ok(tools.length>0);
  assert.ok(tel.scores.length>0 && tel.scores.every(s=>s.sync_status==="accepted"));
  if(glm)assert.ok(summary.generation.usage?.total>0);
  if(!remote){
    const spans=received.find(r=>r.path==="/api/public/otel/v1/traces").data.resourceSpans[0].scopeSpans[0].spans;
    assert.equal(spans.length,tel.observations.length);
    assert.ok(spans.every(s=>s.traceId===traceId));
    const scores=received.filter(r=>r.path==="/api/public/scores");
    assert.equal(scores.length,tel.scores.length);
    assert.ok(scores.every(r=>r.data.traceId===traceId && tel.scores.some(s=>s.score_id===r.data.id && s.value===r.data.value)));
  } else {
    for(let i=0;i<12;i++){
      const response=await fetch(base+"/api/public/traces/"+traceId,{headers:{authorization:auth},redirect:"error",signal:AbortSignal.timeout(5000)});
      if(response.ok){
        const trace=await response.json();
        if(trace.id===traceId && tools.every(t=>trace.observations?.some(o=>o.id===t.span_id)) &&
           tel.scores.every(s=>trace.scores?.some(v=>v.id===s.score_id && v.value===s.value))){
          summary.readBack=true;break;
        }
      } else if(response.status!==404) throw Error("Langfuse read HTTP "+response.status);
      await new Promise(resolve=>setTimeout(resolve,2000));
    }
    assert.ok(summary.readBack,"Remote data not verified");
  }
  await mkdir("evals/results/agent",{recursive:true});
  await writeFile("evals/results/agent/telemetry-"+traceId+".json", JSON.stringify(summary,null,2));
  console.log(remote?"Verified remote trace, tools and scores":"Verified local Worker and loopback receiver");
  if (!run.ok) process.exitCode = 1;
} finally {
  await worker?.stop();
  if(!remote)server.close();
}
