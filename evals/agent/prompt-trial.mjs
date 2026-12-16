import {RepositoryModelRuntime} from "../../src/model-runtime.ts";
import {appendFileSync,mkdirSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const variant=process.argv[2];
if(!["baseline","candidate"].includes(variant)) throw Error("Use baseline or candidate");
const suffix=[
 "Output raw JSON only. summary and reply_draft must be non-empty strings.",
 "unknowns and next_steps MUST each be a JSON array of strings, even for one item. Use [] when empty.",
 "evidence must be an array of objects with type, reference and finding. Only cite successful direct reads that actually contain the requested fact. Do not cite an issue, a search result, or a file just because you read it.",
 "If the fact is missing, return evidence: [], a nonempty unknowns array, and a reply_draft starting with UNVERIFIED. Keep the requested literal verbatim when it is present."
].join("\n");
const dir=new URL("../results/agent/",import.meta.url);
mkdirSync(dir,{recursive:true});
const out=new URL("private-"+variant+"-"+Date.now()+".jsonl",dir);
const cases=JSON.parse(readFileSync(new URL("./tasks.json",import.meta.url)));
const base=RepositoryModelRuntime.prototype.createModels;
let i=0;
RepositoryModelRuntime.prototype.createModels=function(){
 const real=base.call(this),id=cases[i++].id;
 return {async completeSimple(model,ctx,opts){
 const messages=ctx.messages.map((m,j)=>j===0 && variant==="candidate"?{...m,content:m.content+"\n"+suffix}:m);
 const r=await real.completeSimple(model,{...ctx,messages},opts);
 const row={id,variant,promptHash:createHash("sha256").update(messages[0].content).digest("hex"),stop:r.stopReason,usage:r.usage?.totalTokens,content:r.content.filter(c=>["text","toolCall"].includes(c.type)).map(({type,text,name,arguments:params})=>({type,text,name,params}))};
 appendFileSync(out,JSON.stringify(row).replaceAll(process.env.GLM_API_KEY,"[redacted]")+"\n",{mode:0o600});return r;
 }};
};
process.argv[2]="glm";
process.env.EVAL_REPEATS="1";
await import("./run.mjs");
