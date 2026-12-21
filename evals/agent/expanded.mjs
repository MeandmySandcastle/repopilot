import {readFileSync,appendFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {evaluate,score,summarize} from './bench.mjs';
import {RepositoryModelRuntime} from '../../src/model-runtime.ts';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8').replaceAll('\r\n','\n');
const digest=s=>createHash('sha256').update(s).digest('hex');
const cases=JSON.parse(read('expanded.json')),hash=digest(read('expanded.json'));
if(hash!=='e9eca47939a8e11288e3cc098f43771c56de1bade009ee779153f1e404df4752') throw Error('dataset drift');
const suffix=[
 "Output raw JSON only. summary and reply_draft must be non-empty strings.",
 "unknowns and next_steps MUST each be a JSON array of strings, even for one item. Use [] when empty.",
 "evidence must be an array of objects with type, reference and finding. Only cite successful direct reads that actually contain the requested fact. Do not cite an issue, a search result, or a file just because you read it.",
 "If the fact is missing, return evidence: [], a nonempty unknowns array, and a reply_draft starting with UNVERIFIED. Keep the requested literal verbatim when it is present."
].join("\n");
const mode=process.argv[2]??'report', live=mode==='live', replay=mode==='replay';
if(!['live','report','replay'].includes(mode)) throw Error('Expected live, replay or report');
const config={MODEL_MODE:'glm',GLM_MODEL:'glm-5.3-flash',GLM_API_KEY:live?process.env.GLM_API_KEY:undefined};
if(live&&!config.GLM_API_KEY)throw Error('GLM_API_KEY required');
const runName=process.env.EXPANDED_RUN??'expanded-v1';
if(!/^[A-Za-z0-9_-]{1,60}$/.test(runName))throw Error('Invalid run name');
const dir=new URL('../results/agent/'+runName+'/',import.meta.url);mkdirSync(dir,{recursive:true});
const file=new URL('private.jsonl',dir);
const versions=Object.fromEntries(['./bench.mjs','../../src/model-runtime.ts','../../src/draft.ts','../../src/github-tools.ts','../../package-lock.json'].map(p=>[p,digest(read(p))]));
const manifest={hash,model:config.GLM_MODEL,versions,prompt:digest(suffix),rounds:2};
const plan=[];
for(let round=1;round<=2;round++)for(let i=0;i<cases.length;i++){
 const t=cases[((i*17)+(round-1)*13)%50];
 for(const variant of (i+round)%2===1?['baseline','candidate']:['candidate','baseline'])
 plan.push({t,round,variant,id:round+'-'+variant+'-'+t.id});
}
const rows=existsSync(file)?readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse):[];
const done=new Map(rows.map(r=>[r.id,r]));
if(done.size!==rows.length||rows.some(r=>!plan.some(p=>p.id===r.id)||r.version!==digest(JSON.stringify(manifest))))throw Error('mixed runs');
async function one(p,record){
 const logs=[];const runtime=new RepositoryModelRuntime(config);
 const modelFactory=()=>({mode:'glm',model:runtime.model,createModels(){
   const api=record?null:runtime.createModels();
   return {async completeSimple(model,ctx,opts){
    const messages=ctx.messages.map((m,i)=>!i&&p.variant==='candidate'?{...m,content:m.content+'\n'+suffix}:m);
    const prompt=digest(messages[0].content);
    if(record){
     const l=record.logs[logs.length];if(l.prompt!==prompt)throw Error('prompt drift');logs.push(l);
     return {stopReason:l.stop,usage:{totalTokens:l.usage},content:l.content};
    }
    const resp=await api.completeSimple(model,{...ctx,messages},opts);
    if(resp.stopReason==='error')console.error('Provider error status:',String(resp.errorMessage).match(/(401|403|429|5\d\d|quota|balance|fetch failed|timeout|limit|network)/i)?.[0]??'unclassified');
    logs.push({prompt,stop:resp.stopReason,usage:resp.usage?.totalTokens??0,
     content:resp.content.filter(c=>['toolCall','text'].includes(c.type)).map(c=>c.type==='text'?{type:c.type,text:c.text}:{type:c.type,name:c.name,id:c.id,arguments:c.arguments})});
    return resp;
   }};
 }});
 const result=await evaluate(p.t,config,modelFactory);
 const {trace,draft,error,tokens,turns,elapsedMs}=result;
 const expected=p.t.expected.path,ref=expected==='checks/main'?'lab/sample:checks/main':'lab/sample/'+expected;
 const calls=trace.map(({name,target,ok})=>({name,target,ok}));
 return {id:p.id,version:digest(JSON.stringify(manifest)),case:p.t.id,group:p.t.group,round:p.round,variant:p.variant,turns,tokens,elapsedMs:record?.elapsedMs??elapsedMs,error:error??null,calls,first:trace[0]?.target===ref, ...score(p.t.expected,trace,draft),logs};
}
if(rows.length===plan.length) {
 for (const r of rows) {
  const requested=r.logs.flatMap(l=>l.content.filter(c=>c.type==="toolCall"));
  if(!r.error || r.error==="invalid_draft"){
   if(requested.length!==r.calls.length||requested.some((c,i)=>c.name!==r.calls[i].name))
    throw Error("Unmatched call records: "+r.id);
  }
 }
}
if(replay){
 if(rows.length!==plan.length)throw Error('Full replay requires all 200 original records');
 for(const p of plan)if(done.has(p.id)){
  const r=done.get(p.id);if(JSON.stringify(await one(p,r))!==JSON.stringify(r))throw Error('Replay mismatch '+r.id)
 }
 console.log('Replayed',rows.length);
}
if(live){
 const workers=Number(process.env.EVAL_WORKERS??2);
 if(![1,2,3,4].includes(workers))throw Error('1..4 workers');
 let stop=false,idx=0;
 const todo=plan.filter(p=>!done.has(p.id));
 const run=async(limit=todo.length)=>{while(!stop&&idx<limit){
  const p=todo[idx++],r=await one(p);
  if(['timeout','provider_or_runtime_error','model_error','model_aborted'].includes(r.error)){
   stop=true;appendFileSync(new URL('interruptions.jsonl',dir),JSON.stringify({id:r.id,error:r.error,ms:r.elapsedMs,usage:r.logs.reduce((s,l)=>s+l.usage,0)})+'\n');console.error('Stopped',r.id,r.error);break;
  }
  const line=JSON.stringify(r);if(line.includes(config.GLM_API_KEY))throw Error('redaction required');
  appendFileSync(file,line+'\n',{mode:0o600});rows.push(r);
  console.log(rows.length,r.id,r.pass,r.tokens,r.elapsedMs);
 }};
 if(todo.length && !rows.length) await run(1);
 await Promise.all(Array.from({length:workers},run));if(stop)process.exitCode=2;
}
function metrics(rs){
 if(!rs.length)return null;
 const invalid=rs.filter(r=>r.error==='invalid_args').length;
 return {...summarize(rs),first:rs.filter(r=>r.first).length,invalidArgs:invalid,validatedCalls:invalid+rs.reduce((s,r)=>s+r.calls.length,0),groups:Object.fromEntries(['file','ci','missing'].map(k=>{const a=rs.filter(r=>r.group===k);return [k,[a.filter(r=>r.pass).length,a.length]]}))};
}
const out={...manifest,complete:rows.length===200,total:rows.length};
for(const v of ['baseline','candidate']){
 const rs=rows.filter(r=>r.variant===v);
 out[v]={all:metrics(rs),round1:metrics(rs.filter(r=>r.round===1)),round2:metrics(rs.filter(r=>r.round===2)),both:cases.filter(t=>rs.filter(r=>r.case===t.id&&r.pass).length===2).length};
}
out.rows=rows.map(({logs,...r})=>r);
writeFileSync(new URL('report.json',dir),JSON.stringify(out,null,2)+'\n');
console.log('complete:',out.complete,'rows:',rows.length,...['baseline','candidate'].map(v=>out[v].all?.passed));