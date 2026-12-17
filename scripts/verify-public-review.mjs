import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { checkDraft,target } from "./review-github.mjs";
import { parseStructuredDraft } from "../src/draft.ts";
import { HttpGitHubReadClient } from "../src/github-tools.ts";
import { createHash } from "node:crypto";
const data = JSON.parse(await readFile(new URL("../artifacts/public-review.json",import.meta.url)));
const live=process.argv.includes("--live");
const client=new HttpGitHubReadClient();
assert.equal(data.length,3);
let quotes=0;
for(const row of data) {
  const sources=row.urls.map(target);
  const draft=parseStructuredDraft(JSON.stringify(row.draft));
  const reads=[];
  for(const t of sources) {
    const read=row.reads.find(r=>r.url===t.url);
    assert.ok(read?.ok && !read.truncated && read.type===t.type);
    const cited=draft.evidence.filter(e=>e.reference===t.url);
    assert.ok(cited.length);
    quotes+=cited.length;
    let lines=cited.map(c=>c.finding);
    if(live) {
      if(t.type==="repository"){
        const f=await client.readFile(t.repository,t.path,t.ref,8192);
        assert.equal(f.truncated,false);
        lines=f.content.split(/\r?\n/);
      } else {
        const item=await client.getIssue(t.repository,t.number);
        assert.equal(item.html_url,t.url);
        lines=[item.title,item.body.replace(/<!--[\s\S]*?-->/g,"").trim()].filter(Boolean).flatMap(s=>s.split(/\r?\n/));
      }
      assert.equal(createHash("sha256").update(JSON.stringify(lines)).digest("hex"),read.sha256,"GitHub source changed: "+t.url);
    }
    reads.push({...read,lines});
  }
  assert.equal(checkDraft(draft,reads,sources),"matched");
  for(const change of [{truncated:true},{ok:false},{lines:["unrelated"]},{type:"unknown"},{url:"other"}]){
    const corrupt=structuredClone(reads);
    Object.assign(corrupt[0],change);
    assert.equal(checkDraft(draft,corrupt,sources),"unsupported_quote");
  }
  assert.equal(checkDraft({...draft,reply_draft:"irrelevant"},reads,sources),"missing_reply_quote");
  assert.equal(checkDraft({...draft,evidence:[]},reads,sources),"no_evidence");
  if(sources.length>1)assert.equal(checkDraft({...draft,evidence:draft.evidence.slice(1)},reads,sources),"missing_source");
}
for(const url of ["https://example.org/o/r/issues/1","https://github.com/o/r/issues/0","https://github.com/o/r/blob/main/file","https://github.com/../r/pull/2"])assert.throws(()=>target(url));
console.log(live?"Compared with GitHub GET responses":"Offline protocol checks only",data.length,"reviews,",quotes,"citations; invalid cases rejected.");