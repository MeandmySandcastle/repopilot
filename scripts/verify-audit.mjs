import assert from "node:assert/strict";
import { publicAudit } from "../src/public-audit.ts";
let record, calls=0;
const bucket = {
  get:async()=>record?{json:async()=>JSON.parse(record)}:null,
  put:async(_,body)=>{record=body}
};
const remote = async (url,opts)=>{
  assert.ok(url.startsWith("https://api.github.com/repos/MeandmySandcastle/repopilot"));
  assert.equal(opts.headers.Authorization,undefined);
  assert.equal(opts.method,undefined);
  calls++;
  if(url.includes("/actions/"))return Response.json({workflow_runs:[]});
  if(url.includes("/comments"))return Response.json([1,2].map(id=>({id,body:"private-text <!-- repopilot-effect:repeated -->"})));
  if(url.includes("/files"))return Response.json([{filename:"example"}]);
  if(url.includes("/pulls/"))return Response.json({number:2,head:{ref:"other"},base:{ref:"main"},changed_files:1,state:"open"});
  return Response.json({number:1,comments:2});
};
const offline=async()=>{throw Error("timeout")};
const check=async(http)=> (await publicAudit(bucket,http)).json();
assert.equal((await check(offline)).source,"archive");
const first=await check(remote);
assert.equal(first.source,"github");
assert.equal(first.review.issue.duplicate,1);
assert.match(first.review.pr.draft,/人工复核/);
assert.doesNotMatch(record,/private-text|repeated/);
assert.equal((await check(remote)).source,"stored");
assert.equal(calls,5);
const old=JSON.parse(record);
old.latest.at="2000-01-01T00:00:00Z";
record=JSON.stringify(old);
assert.equal((await check(offline)).source,"stale");
const next=await check(async(url,opts)=>url.includes("/comments")?Response.json([]):remote(url,opts));
assert.equal(next.previous.id,first.review.id);
assert.match(next.review.issue.draft,/不一致/);
console.log("Public review verified: live adapter (fixture HTTP), archive, TTL, stale, revision, marker and file scope.");