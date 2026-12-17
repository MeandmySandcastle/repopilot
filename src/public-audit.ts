// This separate public reader has no access to the control plane or write tokens.
import { snapshot } from "./public-snapshot";
const owner = "MeandmySandcastle";
const repo = owner + "/repopilot-sandbox";
const key = "public/repository-review-v1.json";
const ttl = 5 * 60_000;
async function hash(input: string) {
  const bytes = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,"0")).join("");
}
export async function inspectRepository(http: typeof fetch = fetch) {
  const signal = AbortSignal.timeout(8500);
  async function get(path: string) {
    const res = await http("https://api.github.com/repos/"+path,{
      headers:{"User-Agent":"RepoPilot-Public-Review","Accept":"application/vnd.github+json"},
      redirect:"manual",signal
    });
    if (!res.ok) throw Error("github_"+res.status);
    return res.json<any>();
  }
  const [issue,comments,pr,files,runs] = await Promise.all([
    get(repo+"/issues/1"),get(repo+"/issues/1/comments?per_page=100"),
    get(repo+"/pulls/2"),get(repo+"/pulls/2/files?per_page=20"),
    get(owner+"/repopilot/actions/runs?branch=main&per_page=3")
  ]);
  if (issue.number!==1 || pr.number!==2 || !Array.isArray(comments) ||
      !Array.isArray(files) || !Array.isArray(runs.workflow_runs)) throw Error("invalid_response");
  const marks = await Promise.all(comments.map(async row=>{
    const keys = [...String(row.body).matchAll(/<!-- repopilot-effect:([A-Za-z0-9:._-]{1,300}) -->/g)];
    return {id:row.id, at:row.created_at, marks:await Promise.all([...new Set(keys.map(k=>k[1]))].map(hash))};
  }));
  const flat = marks.flatMap(m=>m.marks);
  const duplicate = flat.length-new Set(flat).size;
  const complete = issue.comments===marks.length;
  const paths = files.map(f=>({name:String(f.filename).slice(0,200),status:f.status,plus:f.additions,minus:f.deletions}));
  const jobs = runs.workflow_runs.map((r:any)=>({id:r.id,name:r.name,sha:r.head_sha,
    state:r.conclusion||r.status,at:r.created_at}));
  const data = {
    issue:{title:issue.title, state:issue.state, total:issue.comments, marks, duplicate,
      draft:"核对了 Issue #1 的 "+marks.length+" 条评论，找到 "+flat.length+" 个投递标记。"+
        (duplicate?"发现相同标记出现在不同评论，请暂停重试并核对作者与正文。":
          !complete?"评论数量与读取结果不一致，请补查后再决定是否重试。":
          !flat.length?"没有可核对的标记，需查看审批记录。":"已读评论中未见重复标记。重试前请用待投递动作的标记核对原评论和作者。")},
    pr:{title:pr.title, state:pr.merged?"merged":pr.state, draftPR:pr.draft, head:pr.head.ref,base:pr.base.ref,
      sha:pr.head.sha,count:pr.changed_files,paths,
      draft:"PR #2 的目标分支为 "+pr.base.ref+"，变更 "+pr.changed_files+" 个文件。"+
      (pr.state!=="open"?"PR 已关闭或合并，请先核对合并记录。":
        pr.changed_files!==1 || paths.length!==1 || !pr.head.ref.startsWith("repopilot/")?
        "当前范围与单文件提案约束不一致，请人工复核。":
        "请将 "+paths[0].name+" 与批准的路径和内容逐项比对。"+(pr.draft?"当前仍为草稿。":"请检查评审状态。"))},
    ci:{jobs,draft:!jobs.length?"未读取到 main 分支运行记录。":
      "main 最近一次运行 "+jobs[0].name+"（"+jobs[0].sha.slice(0,7)+"）状态为 "+jobs[0].state+"。"+
      (jobs[0].state==="success"?"这条结果只覆盖该次工作流，不能代替沙箱 PR 的检查。":"请打开工作流核对执行进度和日志，再判断是否需要重跑。")}
  };
  return {...data,id:(await hash(JSON.stringify(data))).slice(0,16),at:new Date().toISOString()};
}
type Review = Awaited<ReturnType<typeof inspectRepository>>;
export async function publicAudit(bucket?: R2Bucket, http: typeof fetch=fetch) {
  const response = (review: Review,source: string,stored: boolean,previous?: Review) =>
    Response.json({review,source,stored,previous},{headers:{"Cache-Control":"no-store"}});
  let record: {latest:Review,previous?:Review}|undefined;
  try { record = await (await bucket?.get(key))?.json(); } catch { /* no cached review */ }
  if(record && Date.now()-Date.parse(record.latest.at)<ttl)
    return response(record.latest,"stored",true,record.previous);
  try {
    const latest = await inspectRepository(http);
    const previous = record?.latest.id===latest.id ? record.previous : record?.latest;
    let stored=false;
    if(bucket) {
      try { await bucket.put(key,JSON.stringify({latest,previous})); stored=true; } catch { /* read-only */ }
    }
    return response(latest,"github",stored,previous);
  } catch {
    return record ? response(record.latest,"stale",true,record.previous)
      : response(snapshot as Review,"archive",false);
  }
}
