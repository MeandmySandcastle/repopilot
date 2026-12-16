import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {evaluate,score,summarize} from "./bench.mjs";
const file=(name)=>readFileSync(new URL(name,import.meta.url));
const hash=(data)=>createHash("sha256").update(data).digest("hex");
const tasks=JSON.parse(file("tasks.json"));
const dir=process.argv[2];
if(!dir)throw Error("Supply a directory containing both reports and response logs");
for(const label of ["baseline","candidate"]){
 const report=JSON.parse(readFileSync(join(dir,label+".json")));
 const responses=readFileSync(join(dir,label+"-responses.jsonl"),"utf8").trim().split(/\r?\n/).map(JSON.parse);
 assert.equal(report.taskSHA256,hash(file("tasks.json")));
 assert.equal(report.mode,"glm");assert.equal(report.model,"glm-5.3-flash");
 assert.equal(report.repeat,1);assert.ok(!report.incomplete);
 for(const [path,digest] of Object.entries(report.versions)){
   assert.ok(["bench.mjs","run.mjs","../../package-lock.json","../../src/draft.ts","../../src/github-tools.ts","../../src/model-runtime.ts","../../src/evidence.ts","../../src/tool-plan.ts"].includes(path));
   assert.equal(hash(file(path)),digest,path);
 }
 assert.deepEqual(report.rows.map(r=>r.id),tasks.map(t=>t.id));
 let k=0;
 for(const [i,task] of tasks.entries()){
  const r=report.rows[i];
  assert.equal(r.split,task.split);
  const res=await evaluate(task,{},()=>({mode:"glm",model:{id:report.model},createModels:()=>({completeSimple:async()=>{
   const row=responses[k++];
   if(row.id!==task.id)throw Error("response order");
   return {stopReason:row.stop,usage:{totalTokens:row.usage},content:row.content.map((x,j)=>x.type==="text"?x:{type:"toolCall",name:x.name,arguments:x.params,id:"call"+k+"-"+j})};
  }})}));
  assert.equal(res.tokens,r.tokens,r.id);assert.equal(res.turns,r.turns);
  assert.equal(res.error??null,r.error,r.id);
  assert.deepEqual(res.trace.map(({name,target,ok})=>({name,target,ok})),r.calls);
  for(const [key,value] of Object.entries(score(task.expected,res.trace,res.draft)))assert.equal(r[key],value,r.id+key);
 }
 assert.equal(k,responses.length);
 for(const split of ["dev","test"])assert.deepEqual(summarize(report.rows.filter(r=>r.split===split)),report[split]);
 console.log(label,report.test.passed,"/",report.test.runs,"verified offline");
}
