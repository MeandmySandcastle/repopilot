export const AUDIT_HTML = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RepoPilot · 仓库核查</title>
<style>
:root{color-scheme:dark;--base:#101211;--paper:#191c1b;--line:#333935;--ink:#eff2ee;--soft:#afb9b1;--leaf:#dafa9c}
*{box-sizing:border-box}body{background:var(--base);color:var(--ink);margin:0;font:1rem/1.65 "Segoe UI","Microsoft YaHei",sans-serif}
a,button{font:inherit;color:inherit;text-decoration:none}button{cursor:pointer;border:1px solid var(--line);border-radius:7px;background:transparent;padding:7px 14px;font-size:.9rem}button:hover,a:hover{color:var(--leaf)}:focus-visible{outline:2px solid var(--leaf);outline-offset:3px}button:disabled{cursor:wait;opacity:.6}
.wrap{width:min(1140px,92%);margin:auto}header{border-bottom:1px solid var(--line)}nav,.row,footer,.stamp,.item,.menu,.cap{display:flex;align-items:center;justify-content:space-between;gap:14px}
nav{min-height:72px}nav a,.tag,footer,.cap,.stamp{font-size:.88rem;color:var(--soft)}.brand{font-size:1.2rem;letter-spacing:-.5px;font-weight:650;display:flex;align-items:center;gap:10px}
.menu{gap:24px}.menu strong{color:var(--leaf);font-size:.9rem}
h1,h2,h3,p{margin:0}h1{font-weight:600;font-size:clamp(1.24rem,3vw,1.66rem);overflow-wrap:anywhere;line-height:1.4}
h2{font-size:1.05rem;font-weight:600}.mono,small,.tag,code{font: .84rem/1.6 Consolas,monospace;color:var(--soft)}
.stamp{margin:32px 0 18px;flex-wrap:wrap}.desk{display:grid;grid-template-columns:294px minmax(0,1fr);border:1px solid var(--line);border-radius:12px;overflow:hidden}
aside{background:var(--paper);padding:24px 12px}aside h2{margin:0 12px 18px}aside button{display:block;text-align:left;width:100%;border:1px solid transparent;padding:17px 12px;border-radius:7px;margin:4px 0}
aside button[aria-pressed=true]{background:#282f27;border-color:#44533c;color:var(--leaf)}aside span,aside b{display:block}aside b{font-size:1rem;font-weight:600;margin:4px 0}aside .tag{overflow-wrap:anywhere}
article{padding:30px 34px;min-width:0}#repo{color:var(--soft);font-size:.9rem;overflow-wrap:anywhere}#repo:hover,.link,.ref:hover{color:var(--leaf)}
.title{margin:12px 0 24px;align-items:flex-start}#status{color:var(--leaf);border:1px solid #475538;padding:2px 9px;border-radius:20px;white-space:nowrap;font: .88rem/1.7 Consolas,monospace}
.cap{margin-top:18px;padding-bottom:10px;border-bottom:1px solid var(--line)}.cap strong{color:var(--ink);font-size:1rem}
.item{padding:10px 0;border-bottom:1px solid var(--line);flex-wrap:wrap;gap:6px}.ref{font: .92rem/1.6 Consolas,monospace;overflow-wrap:anywhere;text-decoration:underline;text-underline-offset:4px;text-decoration-color:#657065}
#draft{padding:18px 0 10px;line-height:1.85}.copy{background:var(--leaf);color:var(--base);font-weight:600;border:0}.copy:hover{color:#101211;background:#ebffcc}
.foot{padding-top:16px;flex-wrap:wrap}.foot span,#notice{font-size:.88rem;color:var(--soft)}#notice{margin-bottom:18px}footer{padding:18px 0 34px;flex-wrap:wrap}#history{margin-top:20px;font-size:.9rem;color:var(--soft)}[hidden]{display:none!important}
@media(max-width:450px){nav .menu a:last-child{display:none}}@media(max-width:820px){.desk{grid-template-columns:1fr}aside{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:7px}aside .tag,aside h2{display:none}aside button{padding:8px 4px;text-align:center}aside b{font-size:.9rem}article{padding:20px}.stamp{margin:20px 0 12px}.menu{gap:12px}.menu strong{display:none}.item{align-items:flex-start;flex-direction:column}.title{display:block}#status{display:inline-block;margin-top:9px}.wrap{width:94%}nav{min-height:58px}.cap{flex-wrap:wrap;gap:4px}.brand{font-size:1rem}}
#glm{margin-top:22px;padding:13px 17px;border:1px solid var(--line);background:var(--paper);border-radius:8px;overflow-wrap:anywhere}
#glm summary{cursor:pointer;font-size:.95rem;color:var(--leaf)}#glm h2{margin:18px 0 5px}#glm p{margin:12px 0}#glm blockquote{margin:7px 0 15px;padding:0 14px;border-left:2px solid var(--leaf);color:var(--soft)}
#glm .row{flex-wrap:wrap;font-size:.88rem;color:var(--soft)}

#results{scroll-margin:18px;margin:26px 0 0;border-top:1px solid var(--line);padding-top:21px}
#results .row{flex-wrap:wrap}#results h2{font-size:1.15rem}#results h3{font-size:1rem}
#results .panes{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:19px}
#results .panes>div{min-width:0}#results .sub{color:var(--soft);font-size:.91rem;margin:8px 0}
#results .choices{display:flex;gap:5px;flex-wrap:wrap;margin:13px 0}
#results button{padding:6px 10px;font-size:.89rem}#results button[aria-pressed=true]{background:#2b3528;color:var(--leaf);border-color:#526544}
#results table{width:100%;font-size:.92rem;border-collapse:collapse;font-variant-numeric:tabular-nums}
#results td,#results th{text-align:right;padding:6px 3px;border-bottom:1px solid var(--line)}
#results th{color:var(--soft);font-weight:500}#results tr>*:first-child{text-align:left}
#results .leaf,#results td:last-child{color:var(--leaf)}
#outcome{border-left:2px solid var(--leaf);padding:1px 0 1px 13px;margin:15px 0}
#results .durations{display:grid;grid-template-columns:1fr 1fr;column-gap:18px}
#results .durations div{display:flex;gap:5px;justify-content:space-between;border-bottom:1px solid var(--line);padding:6px 0;font-size:.9rem;color:var(--soft)}
#results em{font-style:normal;color:var(--ink);font-variant-numeric:tabular-nums}
#results .link{font-size:.89rem;text-decoration:underline;text-underline-offset:4px}
@media(max-width:900px){#results .panes{grid-template-columns:1fr}#results .choices button{padding:5px 8px}}
@media(max-width:600px){nav{flex-wrap:wrap;padding:12px 0;gap:8px}.menu{flex-wrap:wrap;justify-content:start}.menu a{font-size:.89rem}#results .durations{grid-template-columns:1fr}}
</style></head>
<body><header><nav class="wrap"><div class="brand"><svg width="25" height="27" viewBox="0 0 26 28" fill="none" stroke="#dafa9c" stroke-width="2.3"><circle cx="6" cy="5" r="3"/><circle cx="6" cy="23" r="3"/><circle cx="20" cy="7" r="3"/><path d="M6 8v12m0-1C6 12 20 19 20 10"/></svg>RepoPilot</div><div class="menu"><a href="#results" class="link">评测与审批</a><a href="#glm" id="show-glm">模型实录</a><a href="/demo">模拟执行 #42</a><a href="https://github.com/MeandmySandcastle/repopilot" target="_blank" rel="noopener">GitHub</a></div></nav></header>
<main class="wrap">
<div class="stamp"><span id="source" role="status">正在核对 GitHub 公开记录…</span><button id="reload">重新核对</button></div>
<p id="notice">只读访问公开仓库。核查规则生成回复草稿，页面不会发布评论。</p>
<div class="desk"><aside><h2>核查任务</h2>
<button data-key="issue" aria-pressed="true"><span class="tag">repopilot-sandbox · #1</span><b>评论是否重复</b><span id="i" class="tag">Issue · #1</span></button>
<button data-key="pr" aria-pressed="false"><span class="tag">repopilot-sandbox · #2</span><b>PR 改了什么</b><span id="p" class="tag">Pull request · #2</span></button>
<button data-key="ci" aria-pressed="false"><span class="tag">repopilot · main</span><b>检查最新 CI</b><span id="c" class="tag">Actions</span></button>
</aside>
<article aria-live="polite"><a id="repo" target="_blank" rel="noopener"></a>
<div class="row title"><h1 id="title">正在读取仓库…</h1><span id="status" hidden></span></div>
<div id="data" hidden><div class="cap"><strong id="heading"></strong><a id="external" class="link" target="_blank" rel="noopener">打开 GitHub 原文</a></div>
<div id="rows"></div><div class="cap"><strong>建议回复</strong><span>只读 · 规则生成</span></div>
<p id="draft"></p><div class="row foot"><span id="hint" role="status"></span><button id="copy" class="copy">复制草稿</button></div></div>
<details id="glm"><summary>查看真实 GLM 的回答与原文 · 12 月 17 日运行记录</summary><section id="check-issue" hidden><h2>重试验证想证明什么？</h2>
 <small>GLM-5.3-Flash · 1 次只读调用 · 1,381 Token · 4.40 s</small>
 <p>The verification repeats the same logical effect. Per the issue: &quot;The verification publishes one comment and then repeats the same logical effect to prove remote reconciliation prevents a duplicate.&quot; It does this to prove that remote reconciliation prevents a duplicate.</p><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1">Issue #1 · 正文</a><blockquote>The verification publishes one comment and then repeats the same logical effect to prove remote reconciliation prevents a duplicate.</blockquote></section><section id="check-pr" hidden><h2>草稿 PR 和变更文件分别声明了什么？</h2>
 <small>GLM-5.3-Flash · 2 次只读调用 · 2,029 Token · 5.29 s</small>
 <p>The PR body states: &quot;Staging verification for RepoPilot&#x27;s approval-gated Draft PR action.&quot; The staged file claims it &quot;was proposed through RepoPilot&#x27;s constrained Draft PR publisher&quot; and lists the constraints: &quot;The action is repository-allowlisted, single-file, human-reviewable, and remotely idempotent.&quot; These are claims by the sources themselves, not verified facts.</p><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot-sandbox/pull/2">PR #2 · 说明</a><blockquote>Staging verification for RepoPilot&#x27;s approval-gated Draft PR action.</blockquote><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot-sandbox/blob/73e5db053e235e6a5a43b3f041ef91529979f26c/artifacts/repopilot-draft-pr-staging.md">73e5db0 · 变更文件</a><blockquote>The action is repository-allowlisted, single-file, human-reviewable, and remotely idempotent.</blockquote></section><section id="check-ci" hidden><h2>这份 CI 配置使用哪个 Node.js 版本？</h2>
 <small>GLM-5.3-Flash · 1 次只读调用 · 1,726 Token · 3.71 s</small>
 <p>The configured Node.js version is 24, per the YAML line: node-version: 24 (under actions/setup-node@v4 with cache: npm).</p><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot/blob/c8e78c0398d09d4d36aedbed10873d3967b8da6b/.github/workflows/ci.yml">c8e78c0 · ci.yml</a><blockquote>node-version: 24</blockquote></section><div class="row"><span>历史记录 · 引文已逐字核对 · 不调用实时模型</span><a class="link" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot/blob/main/artifacts/public-review.json">原始记录</a></div></details>
</article></div>
<section id="results" aria-labelledby="results-title">
<div class="row"><h2 id="results-title">评测与审批回放</h2><a class="link" href="https://github.com/MeandmySandcastle/repopilot/blob/main/docs/expanded-review.md" target="_blank" rel="noopener">实验方法与复现命令</a></div>
<div class="panes">
<div><h3>GLM-5.3-Flash · 50 题双轮对照</h3>
<p class="sub">真实模型读取合成仓库快照。固定 20 道文件题、16 道 CI 题和 14 道缺证据题，比较两版提示词。</p>
<div class="choices" id="rounds" aria-label="评测轮次"><button>两轮合计</button><button>第一轮</button><button>第二轮</button></div>
<table><thead><tr><th>指标</th><th>原提示</th><th>候选</th></tr></thead><tbody id="score-body" aria-live="polite"></tbody></table>
<p id="trial-note" class="sub"></p>
<a class="link" href="https://github.com/MeandmySandcastle/repopilot/blob/main/docs/expanded-results.json" target="_blank" rel="noopener">查看 200 次逐题结果</a></div>
<div><h3>从 Webhook 到投递回执</h3><p class="sub">以下是本地 Worker 的四次测试记录，审批由脚本模拟。切换结果可查看各段用时，不会向 GitHub 发出写请求。</p>
<div class="choices" id="reviews" aria-label="审批结果"><button>直接批准</button><button>修改后批准</button><button>拒绝</button><button>人工接管</button></div>
<div id="outcome" aria-live="polite"></div><div class="durations" id="stages"></div>
<p class="sub">未执行的阶段显示为“—”。测试中的审核用时不代表实际人工处理速度。</p>
<a class="link" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot/blob/main/artifacts/feedback-example.json">查看分段记录</a></div></div></section>
<details id="history" hidden><summary>查看上一版记录</summary><p id="before"></p></details>
<footer><span id="saved"></span><a href="/demo" class="link">体验分析、审批与模拟投递</a></footer>
</main><script>
const by=id=>document.getElementById(id), buttons=[...document.querySelectorAll('[data-key]')];
const root='https://github.com/MeandmySandcastle/', sandbox=root+'repopilot-sandbox';
let key=buttons.some(b=>b.dataset.key===location.hash.slice(1))?location.hash.slice(1):'issue', payload;
const time=s=>new Date(s).toLocaleString('zh-CN',{hour12:false});
function line(href,label,meta){
 const row=document.createElement('div'), a=document.createElement('a'), note=document.createElement('small');
 row.className='item';a.className='ref';a.target='_blank';a.rel='noopener';a.href=href;a.textContent=label;note.textContent=meta;
 row.append(a,note);by('rows').append(row)
}
function draw(){
 for(const k of ['issue','pr','ci'])by('check-'+k).hidden=k!==key;
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(key===b.dataset.key)));
 if(!payload)return;
 const {review:r,previous}=payload, x=r[key],issue=key==='issue',pr=key==='pr', ci=key==='ci';
 const path=issue?'/issues/1':pr?'/pull/2':'/actions', home=ci?root+'repopilot':sandbox;
 by('repo').href=home;by('repo').textContent=home.slice(19)+(ci?' / main':issue?' / Issue #1':' / PR #2');
 by('external').href=home+path;by('title').textContent=ci?'main 分支的工作流':x.title;
 by('status').hidden=false;by('status').textContent=ci?(x.jobs[0]?.state||'—'):pr&&x.draftPR&&x.state==='open'?'draft':x.state;
 by('i').textContent=r.issue.marks.length+' 条评论 · '+r.issue.marks.filter(m=>m.marks.length).length+' 条含标记';
 by('p').textContent=r.pr.count+' 个文件 · '+r.pr.sha.slice(0,7);by('c').textContent=r.ci.jobs[0]?.state||'暂无记录';
 by('heading').textContent=issue?'评论与投递标记':pr?'变更文件 · '+x.head+' → '+x.base:'最近运行';
 by('rows').replaceChildren();
 if(issue)for(const m of x.marks)line(home+path+'#issuecomment-'+m.id,'#'+m.id+' · '+time(m.at),m.marks.length?'标记摘要 '+m.marks.map(h=>h.slice(0,10)).join(' / '):'未含标记');
 if(pr)for(const f of x.paths)line(home+path+'/files',f.name,f.status+'   +'+f.plus+'  −'+f.minus);
 if(ci)for(const j of x.jobs)line(home+'/actions/runs/'+j.id,j.name+' · '+j.sha.slice(0,7)+' · '+time(j.at),j.state);
 by('draft').textContent=x.draft;by('data').hidden=false;by('hint').textContent=issue?'相同标记只用于筛查，不能证明作者身份。':pr?'仅读取文件清单，未校验审批哈希。':'不读取日志或推断失败原因。';
 by('history').hidden=!previous;if(previous)by('before').textContent=time(previous.at)+' · '+previous[key].draft;
}
buttons.forEach(b=>b.onclick=()=>{key=b.dataset.key;history.replaceState(null,'','#'+key);draw()});
by('copy').onclick=async()=>{try{await navigator.clipboard.writeText(by('draft').textContent);by('hint').textContent='已复制，未向 GitHub 写入。'}catch{by('hint').textContent='请手动选中并复制草稿。'}};
async function load(){
 by('reload').disabled=true;by('source').textContent='正在核对公开记录…';
 try{const response=await fetch('/demo/api/audit',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error();
 payload=await response.json();const {source,review,stored}=payload;
 by('source').textContent=({github:'刚从 GitHub 读取',stored:'已从服务端读回 · 5 分钟内复用',stale:'GitHub 暂不可用 · 上次保存记录',archive:'GitHub 暂不可用 · 随版本保存的历史快照'})[source]+'   /   '+time(review.at);
 by('saved').textContent=(stored?'服务端快照':'本次未写入服务端')+' · '+review.id;draw()
 }catch{by('source').textContent='读取失败，请稍后重试。';if(!payload)by('title').textContent='暂时无法获取仓库数据'}
 finally{by('reload').disabled=false}
}

(function(){
 const scores=[[[72,100,82,5728,220233,92],[95,100,98,5127,235093,99]],[[38,50,42,5653,109867,46],[47,50,48,4954,117365,50]],[[34,50,40,5853,110366,46],[48,50,50,6891,117728,49]]], reviews=[{"feedback":"approved_direct","versions":1,"stagesMs":[2,25,928,24,10,17,1],"delivery":"delivered","attempts":1,"totalMs":1007},{"feedback":"rejected","versions":1,"stagesMs":[1,20,876,21,8,null,null],"delivery":null,"attempts":0,"totalMs":null},{"feedback":"taken_over","versions":1,"stagesMs":[1,19,866,21,9,null,null],"delivery":null,"attempts":0,"totalMs":null},{"feedback":"approved_edited","versions":2,"stagesMs":[1,18,899,23,48,35,1],"delivery":"delivered","attempts":1,"totalMs":1025}];
 function options(id,render){
  const list=Array.from(by(id).querySelectorAll('button'));
  function pick(i){list.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));render(i)}
  list.forEach((b,i)=>b.onclick=()=>pick(i));pick(0)
 }
 options('rounds',i=>{
  const pair=scores[i],root=by('score-body');root.replaceChildren();
  for(const [label,fmt] of [
   ['任务通过',r=>r[0]+' / '+r[1]],['首步命中来源',r=>r[5]+' / '+r[1]],['草稿结构合规',r=>r[2]+' / '+r[1]],
   ['分析 P95',r=>(r[3]/1000).toFixed(3)+' s'],['总 Token',r=>r[4].toLocaleString('en-US')]]){
   const tr=document.createElement('tr');for(const t of [label,...pair.map(fmt)]){const cell=document.createElement('td');cell.textContent=t;tr.append(cell)}root.append(tr);
  }
  by('trial-note').textContent=['两轮都通过的题目从 30 道增至 45 道。总 Token 增加 6.7%，分析耗时不包含审批和发布。','候选有两次缺少回复字段，一次在缺证据时仍给出引文。','候选通过 48 道，分析 P95 却多了 1.038 秒。两题未满足缺证据返回规则。'][i];
 });
 options('reviews',i=>{
  const sample=reviews.find(t=>t.feedback===['approved_direct','approved_edited','rejected','taken_over'][i]);
  by('outcome').textContent=['原稿获批，模拟发布一次并保存回执。','旧版本失效，新正文重新获批后模拟发布一次。','提案被拒绝，没有创建投递任务。','由维护者接手，不再自动投递该提案。'][i];
  const root=by('stages');root.replaceChildren();
  ['验签与建单','进入分析前','分析至草稿','生成提案','审批等待','投递排队','领取至回执','总耗时'].forEach((name,j)=>{
    const v=j===7?sample.totalMs:sample.stagesMs[j],line=document.createElement('div'),val=document.createElement('em');
    line.append(name);val.textContent=v==null?'—':v+' ms';line.append(val);root.append(line)
  });
 });
 if(location.hash==='#results')by('results').scrollIntoView();
})();

by('show-glm').onclick=()=>{by('glm').open=true};by('reload').onclick=load;
 if(location.hash==='#glm'){key='pr';by('glm').open=true}
 draw();load().then(()=>{if(location.hash==='#glm')by('glm').scrollIntoView({block:'center'})});
</script></body></html>`;
