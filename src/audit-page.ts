export const AUDIT_HTML = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RepoPilot · 仓库核查</title>
<meta name="theme-color" content="#f5f6f8">
<meta name="description" content="核对 GitHub 评论、PR 变更和工作流，查看真实模型引文与审批回执。">
<link rel="stylesheet" href="/assets/repopilot-font.css">
<!-- taste-redesign: directory workspace -->
<style>

:root{color-scheme:light;--base:#f5f6f8;--paper:#fff;--line:#e4e7ec;--ink:#20242d;--soft:#626b7b;--leaf:#3458cc;--hover:#f0f3fc}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:80px}body{margin:0;background:var(--base);color:var(--ink);font:14px/1.7 "Instrument Sans","Segoe UI","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}button,a{-webkit-tap-highlight-color:transparent}a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;cursor:pointer}button:disabled{cursor:wait;opacity:.55}button,a{transition:background .16s,color .16s,border-color .16s}button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--leaf);outline-offset:4px}button{border:1px solid #dce0e7;border-radius:6px;background:white;padding:7px 12px;font-size:13px}button:hover{background:#f4f6fa;border-color:#c6cdd8}a:hover{color:var(--leaf)}.wrap{width:min(1256px,calc(100% - 80px));margin:auto}header{background:#fff;border-bottom:1px solid var(--line)}nav,.row,footer,.stamp,.menu,.cap{display:flex;align-items:center;justify-content:space-between;gap:16px}nav{min-height:68px}.brand{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:650;letter-spacing:-.7px}.brand svg{stroke:var(--ink);width:25px;height:27px}.brand-sub{font-size:12px;font-weight:400;letter-spacing:0;color:var(--soft);padding-left:13px;border-left:1px solid var(--line);margin-left:5px}.menu{gap:26px}.menu a{font-size:13px;color:#576071}.menu a:hover{color:var(--leaf)}.menu .source-link{display:inline-flex;gap:7px;align-items:center;color:var(--ink);border-left:1px solid var(--line);padding-left:22px}.source-link svg{width:16px;height:16px}h1,h2,h3,p{margin:0}h1{font-size:24px;font-weight:580;letter-spacing:-.6px;line-height:1.4;overflow-wrap:anywhere}h2{font-size:16px;font-weight:590;letter-spacing:-.2px}h3{font-size:15px;font-weight:580}.page-intro{padding:30px 0 22px;display:flex;align-items:center;justify-content:space-between;gap:24px}.page-intro h1{font-size:27px;letter-spacing:-1px}.page-intro p{margin-top:4px;color:var(--soft);font-size:13px}.intro-link{font-size:13px;color:var(--soft);display:flex;align-items:center;gap:7px;white-space:nowrap}.intro-link svg{width:14px;height:14px}.stamp{font-size:12px;color:var(--soft);padding:12px 0 15px;border-top:1px solid var(--line);flex-wrap:wrap;gap:10px}.stamp button{font-size:12px;padding:5px 10px;display:flex;align-items:center;gap:6px;background:transparent}#source{display:inline-flex;align-items:center;gap:8px}#source:before{content:'';display:block;width:6px;height:6px;border-radius:50%;background:#418774;flex-shrink:0}#notice{color:var(--soft);font-size:12px;max-width:760px}.desk{display:grid;grid-template-columns:244px minmax(0,1fr);border:1px solid var(--line);border-radius:10px;background:#fff;box-shadow:0 2px 5px #20242d03;overflow:hidden}aside{padding:22px 12px;background:#fbfcfe;border-right:1px solid var(--line)}.queue-heading{display:flex;justify-content:space-between;align-items:center;padding:0 12px 19px}.queue-heading h2{font-size:13px;font-weight:580;color:#4e5867}.queue-heading span{font-size:11px;color:var(--soft)}aside button{display:block;text-align:left;width:100%;border:1px solid transparent;background:transparent;padding:14px 12px;border-radius:6px;margin:0 0 6px;position:relative}aside button:hover{background:#f0f2f7;border-color:transparent}aside button[aria-pressed=true]{background:#edf1fb;border-color:#dfe6f8}aside button[aria-pressed=true] .tag{color:#5c6881}aside button[aria-pressed=true] b{color:#2a4cb6}aside button[aria-pressed=true]:before{position:absolute;content:'';left:-12px;top:16px;bottom:16px;width:3px;background:var(--leaf);border-radius:0 2px 2px 0}aside b{display:flex;gap:9px;align-items:center;font-size:14px;font-weight:580;margin-bottom:4px}.task-icon{width:17px;height:17px;flex-shrink:0;stroke:currentColor;stroke-width:1.5;fill:none}.tag{display:block;color:var(--soft);font-size:11px;line-height:1.8;overflow-wrap:anywhere}aside .tag{padding-left:26px}.queue-note{font-size:11px;color:#687181;margin:26px 12px 0;line-height:1.85;padding-top:17px;border-top:1px solid var(--line)}article{min-width:0;padding:25px 30px 28px}#repo{font-size:12px;color:var(--soft);overflow-wrap:anywhere}.title{margin:12px 0 25px;align-items:flex-start}#status{font-size:11px;padding:3px 9px;background:#f1f3f7;border:1px solid #e3e6ec;border-radius:5px;white-space:nowrap;color:#616a79;margin-top:3px}.cap{padding-bottom:10px;margin-top:24px;border-bottom:1px solid var(--line);font-size:11px;color:var(--soft)}.cap strong{color:#4b5566;font-size:12px;font-weight:570}.link{color:var(--leaf);font-size:12px}.item{padding:14px 0;display:flex;gap:10px;justify-content:space-between;align-items:center;border-bottom:1px solid #eff1f5;min-width:0}.ref{font-size:13px;color:#3e526e;text-decoration:none;overflow-wrap:anywhere}.ref:hover{text-decoration:underline;text-underline-offset:3px}.item small{font-size:11px;color:var(--soft);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.item .ref{min-width:0}.draft-area{margin-top:24px;border:1px solid var(--line);border-radius:7px;overflow:hidden;background:#fcfdff}.draft-area .cap{margin:0;background:#f8f9fc;padding:10px 15px}.draft-area .cap span{font-size:11px}#draft{padding:16px 17px;color:#414b5b;font-size:14px;line-height:1.9}.foot{padding:0 16px 15px;flex-wrap:wrap}.foot span{font-size:11px;color:var(--soft);flex:1;min-width:180px}.copy{background:#fff;border-color:#d5dce9;color:#354d8f;font-size:12px;padding:5px 10px}.copy:hover{background:#eef2fb}.model-source{display:flex;align-items:center;gap:7px;color:var(--soft);font-size:11px}.model-source svg{height:14px;width:14px}#glm{margin-top:24px;padding-top:18px;border-top:1px solid var(--line);overflow-wrap:anywhere}#glm summary{display:flex;align-items:center;justify-content:space-between;gap:14px;cursor:pointer;list-style:none;color:#45536b;font-size:13px;font-weight:550}#glm summary::-webkit-details-marker{display:none}#glm summary:after{content:'展开';font-size:11px;color:var(--soft);font-weight:400}#glm[open] summary:after{content:'收起'}#glm .history-label{color:var(--soft);font-size:11px;font-weight:400;margin-left:9px}#glm h2{font-size:14px;margin:21px 0 6px}#glm small{font-size:11px;color:var(--soft)}#glm p{font-size:13px;line-height:1.85;margin:12px 0;color:#505b6c}#glm blockquote{font-size:12px;margin:8px 0 17px;padding:11px 15px;border-left:2px solid #b2bdd9;background:#f7f8fb;color:#5b6576}#glm .row{font-size:11px;color:var(--soft);flex-wrap:wrap}#glm .ref{font-size:12px}#results{margin:33px 0 0;scroll-margin:25px}#results>.row{padding-bottom:15px;flex-wrap:wrap}#results>.row h2{font-size:17px}#results .panes{display:grid;grid-template-columns:1fr 1fr;gap:20px}#results .panes>div{min-width:0;padding:23px 25px;background:#fff;border:1px solid var(--line);border-radius:9px}#results .sub{color:var(--soft);font-size:12px;line-height:1.8;margin-top:7px}#results .choices{display:flex;gap:3px;background:#f1f3f7;padding:3px;border-radius:6px;margin:18px 0 15px;width:max-content;max-width:100%;flex-wrap:wrap}#results .choices button{border:1px solid transparent;background:transparent;color:var(--soft);padding:5px 11px;font-size:12px;border-radius:4px}#results .choices button[aria-pressed=true]{background:#fff;color:#354b7c;box-shadow:0 1px 3px #17203112;border-color:#e1e5ed}#results table{border-collapse:collapse;width:100%;font-size:12px;font-variant-numeric:tabular-nums}#results th{font-weight:450;color:var(--soft)}#results td,#results th{text-align:right;padding:9px 5px;border-bottom:1px solid #edf0f4}#results tr>*:first-child{text-align:left}#results tr>*:last-child{background:#f7f9ff;color:#3853a3}#results th:last-child{border-radius:4px 4px 0 0}#trial-note{min-height:44px;margin:12px 0!important}#results .panes>div>.link{display:inline-block;margin-top:10px;font-size:12px}#outcome{font-size:13px;line-height:1.8;color:#48566d;padding:11px 13px;background:#f5f7fc;border-radius:5px;margin:16px 0}#results .durations{display:grid;grid-template-columns:1fr 1fr;gap:0 22px}#results .durations div{display:flex;gap:8px;justify-content:space-between;padding:10px 0;border-bottom:1px solid #edf0f4;font-size:12px;color:var(--soft)}#results em{font-style:normal;color:#3d485d;font-variant-numeric:tabular-nums}footer{font-size:11px;color:#687181;padding:23px 0 30px;flex-wrap:wrap}#history{margin-top:20px;font-size:12px;color:var(--soft)}#history summary{cursor:pointer}#before{padding:12px 0}[hidden]{display:none!important}.skip{position:absolute;top:-80px;left:16px;padding:8px;background:#fff;color:var(--leaf);z-index:10}.skip:focus{top:8px}.site-note{font-size:11px;color:#687181}
@media(min-width:1450px){.wrap{width:1256px}}
@media(max-width:1000px){.wrap{width:calc(100% - 40px)}.desk{grid-template-columns:215px minmax(0,1fr)}article{padding:22px}.menu{gap:18px}.brand-sub{display:none}#results .panes>div{padding:20px}#results .durations{column-gap:14px}}
@media(max-width:760px){.wrap{width:calc(100% - 28px)}nav{min-height:62px;gap:14px}.brand{font-size:18px}.menu{gap:15px}.menu a{font-size:12px}.menu .source-link{padding-left:0;border:0}.menu .source-link span{display:none}.menu>a:first-child{display:none}.page-intro{padding:23px 0 19px}.page-intro h1{font-size:24px}.intro-link{display:none}.page-intro p{font-size:12px}.stamp{font-size:11px;gap:8px;align-items:flex-start}.stamp button{flex-shrink:0}.stamp #source{max-width:calc(100% - 100px);align-items:flex-start}.stamp #source:before{margin-top:7px}.desk{display:block}.queue-heading,.queue-note{display:none}aside{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:7px;gap:4px;border:0;border-bottom:1px solid var(--line)}aside button{padding:10px 7px;margin:0}aside b{font-size:12px;margin:0;justify-content:center;gap:5px}aside .tag{display:none}aside button[aria-pressed=true]:before{display:none}.task-icon{width:15px;height:15px}article{padding:21px 18px}h1{font-size:20px}.title{gap:8px;margin-bottom:20px}#repo{font-size:11px}.cap{flex-wrap:wrap;gap:7px}.item{align-items:flex-start;flex-direction:column;gap:4px}.foot span{min-width:155px}.foot{gap:10px}#glm .history-label{display:block;margin-left:0;font-size:10px}#results{margin-top:26px}#results .panes{grid-template-columns:1fr;gap:15px}#results>.row{gap:6px}#results>.row h2{font-size:16px}#results .panes>div{padding:20px}#results .choices button{padding:5px 8px;font-size:11px}.site-note{display:none}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*:before,*:after{transition:none!important;animation:none!important}}

</style></head>
<body><a class="skip" href="#workspace">跳至核查结果</a><header><nav class="wrap"><div class="brand"><svg width="25" height="27" viewBox="0 0 26 28" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="6" cy="5" r="3"/><circle cx="6" cy="23" r="3"/><circle cx="20" cy="7" r="3"/><path d="M6 8v12m0-1C6 12 20 19 20 10"/></svg>RepoPilot<span class="brand-sub">仓库工作台</span></div><div class="menu"><a href="#results" class="link">评测与审批</a><a href="#glm" id="show-glm">模型实录</a><a href="/demo">执行演示</a><a class="source-link" href="https://github.com/MeandmySandcastle/repopilot" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 5 2 12l6 7m8-14 6 7-6 7m-3-17-2 20"/></svg><span>项目源码</span></a></div></nav></header>
<main class="wrap" id="workspace">
<div class="page-intro"><div><h1>仓库核查</h1><p>核对变更与运行记录，每条结论都能回到原文。</p></div><a class="intro-link" href="https://github.com/MeandmySandcastle/repopilot-sandbox" target="_blank" rel="noopener">MeandmySandcastle / repopilot-sandbox <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a></div>
<div class="stamp"><span id="source" role="status">正在核对 GitHub 公开记录…</span><button id="reload"><span aria-hidden="true">↻</span> 重新核对</button></div>
<p id="notice">只读访问公开仓库。核查规则生成回复草稿，页面不会发布评论。</p>
<div class="desk"><aside aria-label="选择核查任务"><div class="queue-heading"><h2>核查任务</h2><span>3 项</span></div>
<button data-key="issue" aria-pressed="true"><span class="tag">repopilot-sandbox · #1</span><b><svg class="task-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v6m0 3h.01"/></svg>评论核查</b><span id="i" class="tag">Issue · #1</span></button>
<button data-key="pr" aria-pressed="false"><span class="tag">repopilot-sandbox · #2</span><b><svg class="task-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="5" r="2"/><circle cx="7" cy="19" r="2"/><circle cx="17" cy="19" r="2"/><path d="M7 7v10m4-12h2a4 4 0 0 1 4 4v8m-6-12 2-2m-2 2 2 2"/></svg>PR 变更</b><span id="p" class="tag">Pull request · #2</span></button>
<button data-key="ci" aria-pressed="false"><span class="tag">repopilot · main</span><b><svg class="task-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="m8 12 3 3 5-6"/></svg>CI 检查</b><span id="c" class="tag">Actions</span></button><p class="queue-note">读取公开仓库记录。<br>选择任务，核对证据与建议回复。</p>
</aside>
<article aria-live="polite"><a id="repo" target="_blank" rel="noopener"></a>
<div class="row title"><h1 id="title">正在读取仓库…</h1><span id="status" hidden></span></div>
<div id="data" hidden><div class="cap"><strong id="heading"></strong><a id="external" class="link" target="_blank" rel="noopener">打开 GitHub 原文</a></div>
<div id="rows"></div><div class="draft-area"><div class="cap"><strong>建议回复</strong><span>只读 · 规则生成</span></div>
<p id="draft"></p><div class="row foot"><span id="hint" role="status"></span><button id="copy" class="copy">复制草稿</button></div></div></div>
<details id="glm"><summary><span>模型回答与原文引文<span class="history-label">历史运行记录 · 12 月 17 日</span></span></summary><section id="check-issue" hidden><h2>重试验证想证明什么？</h2>
 <small>GLM-5.3-Flash · 1 次只读调用 · 1,381 Token · 4.40 s</small>
 <p>The verification repeats the same logical effect. Per the issue: &quot;The verification publishes one comment and then repeats the same logical effect to prove remote reconciliation prevents a duplicate.&quot; It does this to prove that remote reconciliation prevents a duplicate.</p><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot-sandbox/issues/1">Issue #1 · 正文</a><blockquote>The verification publishes one comment and then repeats the same logical effect to prove remote reconciliation prevents a duplicate.</blockquote></section><section id="check-pr" hidden><h2>草稿 PR 和变更文件分别声明了什么？</h2>
 <small>GLM-5.3-Flash · 2 次只读调用 · 2,029 Token · 5.29 s</small>
 <p>The PR body states: &quot;Staging verification for RepoPilot&#x27;s approval-gated Draft PR action.&quot; The staged file claims it &quot;was proposed through RepoPilot&#x27;s constrained Draft PR publisher&quot; and lists the constraints: &quot;The action is repository-allowlisted, single-file, human-reviewable, and remotely idempotent.&quot; These are claims by the sources themselves, not verified facts.</p><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot-sandbox/pull/2">PR #2 · 说明</a><blockquote>Staging verification for RepoPilot&#x27;s approval-gated Draft PR action.</blockquote><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot-sandbox/blob/73e5db053e235e6a5a43b3f041ef91529979f26c/artifacts/repopilot-draft-pr-staging.md">73e5db0 · 变更文件</a><blockquote>The action is repository-allowlisted, single-file, human-reviewable, and remotely idempotent.</blockquote></section><section id="check-ci" hidden><h2>这份 CI 配置使用哪个 Node.js 版本？</h2>
 <small>GLM-5.3-Flash · 1 次只读调用 · 1,726 Token · 3.71 s</small>
 <p>The configured Node.js version is 24, per the YAML line: node-version: 24 (under actions/setup-node@v4 with cache: npm).</p><a class="ref" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot/blob/c8e78c0398d09d4d36aedbed10873d3967b8da6b/.github/workflows/ci.yml">c8e78c0 · ci.yml</a><blockquote>node-version: 24</blockquote></section><div class="row"><span>历史记录 · 引文已逐字核对 · 不调用实时模型</span><a class="link" target="_blank" rel="noopener" href="https://github.com/MeandmySandcastle/repopilot/blob/main/artifacts/public-review.json">原始记录</a></div></details>
</article></div>
<section id="results" aria-labelledby="results-title">
<div class="row"><h2 id="results-title">评测与审批记录</h2><a class="link" href="https://github.com/MeandmySandcastle/repopilot/blob/main/docs/expanded-review.md" target="_blank" rel="noopener">实验方法与复现命令</a></div>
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
<footer><span id="saved"></span><span class="site-note">RepoPilot · 公开只读工作台</span><a href="/demo" class="link">体验分析与模拟投递</a></footer>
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
