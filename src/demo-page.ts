export const DEMO_HTML = String.raw`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>RepoPilot — 可恢复的仓库协作 Agent</title>
  <style>
    :root {
      --canvas: #eef1ee;
      --surface: #fafbf9;
      --surface-muted: #f1f4f1;
      --ink: #19221f;
      --muted: #68736e;
      --faint: #8e9893;
      --line: #d7ddd8;
      --line-strong: #c6cec8;
      --accent: #235f54;
      --accent-soft: #e4efeb;
      --running: #9a692f;
      --danger: #9a4444;
      --mono: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
    }
    * { box-sizing: border-box; }
    html { color-scheme: light; }
    body {
      margin: 0;
      min-height: 100vh;
      overflow-x: hidden;
      color: var(--ink);
      background: var(--canvas);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    body::before { content: ""; display: block; height: 3px; background: var(--accent); }
    button, input { font: inherit; }
    button:focus-visible { outline: 3px solid rgba(35, 95, 84, .22); outline-offset: 3px; }
    .shell { width: min(1120px, calc(100% - 40px)); margin: 0 auto; padding: 24px 0 48px; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 0 0 20px; border-bottom: 1px solid var(--line-strong); }
    .brand { display: flex; align-items: center; gap: 11px; }
    .logo { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 8px; background: var(--ink); color: #fff; font: 600 15px/1 var(--mono); }
    .brand b { display: block; font-size: 15px; letter-spacing: -.01em; }
    .brand small { display: block; margin-top: 1px; color: var(--muted); font-size: 11px; }
    .mode { display: flex; align-items: center; gap: 8px; color: var(--muted); font: 11px/1.4 var(--mono); }
    .mode i { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
    .hero { display: grid; grid-template-columns: minmax(0, 1.14fr) minmax(320px, .86fr); gap: 56px; padding: 52px 0 46px; }
    .eyebrow { margin-bottom: 15px; color: var(--accent); font: 700 11px/1.4 var(--mono); letter-spacing: .08em; text-transform: uppercase; }
    h1 { max-width: 650px; margin: 0; font-size: clamp(34px, 4.2vw, 48px); line-height: 1.12; letter-spacing: -.042em; font-weight: 720; }
    .intro > p { max-width: 650px; margin: 20px 0 25px; color: #4f5c57; font-size: 15px; line-height: 1.75; }
    .actions { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
    button { min-height: 42px; padding: 0 16px; border: 1px solid var(--accent); border-radius: 8px; color: #fff; background: var(--accent); font-size: 13px; font-weight: 650; cursor: pointer; transition: background .16s ease, transform .16s ease; }
    button:hover { background: #194b42; transform: translateY(-1px); }
    button:disabled { opacity: .58; cursor: wait; transform: none; }
    .hint { color: var(--muted); font-size: 11px; line-height: 1.5; }
    .scenario { align-self: start; padding-left: 26px; border-left: 1px solid var(--line-strong); }
    .scenario-label, .section-title { margin: 0 0 14px; color: var(--muted); font: 700 11px/1.4 var(--mono); letter-spacing: .05em; text-transform: uppercase; }
    .issue-meta { display: flex; justify-content: space-between; gap: 12px; color: var(--faint); font: 11px/1.4 var(--mono); }
    .issue-meta span:first-child { color: var(--accent); }
    .scenario h2 { margin: 15px 0 10px; font-size: 18px; line-height: 1.35; letter-spacing: -.015em; }
    .scenario p { margin: 0; color: #56625d; font-size: 13px; line-height: 1.65; }
    .controls { margin: 20px 0 0; padding: 14px 0 0; border-top: 1px solid var(--line); display: grid; gap: 8px; }
    .control { display: flex; justify-content: space-between; gap: 16px; color: var(--muted); font-size: 11px; }
    .control b { color: #35423d; font-family: var(--mono); font-weight: 600; }
    .proof { display: grid; grid-template-columns: repeat(4, 1fr); margin: 0; border-top: 1px solid var(--line-strong); border-bottom: 1px solid var(--line-strong); }
    .proof div { padding: 17px 20px; border-right: 1px solid var(--line); }
    .proof div:first-child { padding-left: 0; }
    .proof div:last-child { border-right: 0; }
    .proof dt { margin: 0 0 5px; color: var(--muted); font-size: 11px; }
    .proof dd { margin: 0; font: 650 18px/1.2 var(--mono); letter-spacing: -.02em; }
    .workspace { display: grid; grid-template-columns: .86fr 1.14fr; gap: 18px; margin-top: 26px; }
    .panel { border: 1px solid var(--line-strong); border-radius: 12px; background: var(--surface); box-shadow: 0 8px 24px rgba(26, 39, 34, .045); }
    .flow, .result-panel { padding: 22px; }
    .nodes { border-top: 1px solid var(--line); }
    .node { position: relative; display: grid; grid-template-columns: 31px minmax(0, 1fr) auto; align-items: center; gap: 10px; min-height: 67px; padding: 10px 2px; border-bottom: 1px solid var(--line); }
    .node::before { content: ""; position: absolute; left: -22px; width: 2px; height: 0; background: var(--accent); transition: height .18s ease; }
    .node .num { color: var(--faint); font: 11px/1 var(--mono); }
    .node b { display: block; font-size: 12px; line-height: 1.4; }
    .node small { display: block; margin-top: 3px; color: var(--muted); font-size: 11px; line-height: 1.45; }
    .state { color: var(--faint); font: 9px/1.2 var(--mono); letter-spacing: .04em; text-transform: uppercase; }
    .node.active::before, .node.done::before { height: 100%; }
    .node.active .num, .node.active .state { color: var(--running); }
    .node.done .num, .node.done .state { color: var(--accent); }
    .result-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
    .status { padding: 5px 8px; border: 1px solid var(--line); border-radius: 5px; color: var(--muted); background: var(--surface-muted); font: 10px/1 var(--mono); }
    .status.ok { color: var(--accent); border-color: #b7d0c7; background: var(--accent-soft); }
    .empty { min-height: 306px; display: grid; place-items: center; border-top: 1px solid var(--line); color: var(--muted); text-align: center; }
    .empty-mark { display: inline-flex; align-items: center; gap: 8px; margin-bottom: 8px; color: #3d4b46; font: 600 12px/1.4 var(--mono); }
    .empty-mark i { width: 8px; height: 8px; border: 1px solid var(--faint); border-radius: 50%; }
    .empty p { margin: 0; font-size: 12px; }
    .summary { margin: 0; padding: 18px 0; border-top: 1px solid var(--line); color: #2e3a36; font-size: 15px; line-height: 1.65; }
    .evidence { display: grid; gap: 1px; background: var(--line); border: 1px solid var(--line); }
    .evidence-item { padding: 12px 14px; background: var(--surface); }
    .evidence-item b { color: var(--accent); font: 600 11px/1.4 var(--mono); }
    .evidence-item p { margin: 5px 0 0; color: var(--muted); font-size: 12px; line-height: 1.55; }
    .receipt { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
    .receipt div { min-width: 0; color: var(--faint); font: 10px/1.4 var(--mono); text-transform: uppercase; }
    .receipt b { display: block; margin-top: 4px; overflow: hidden; color: #3d4945; font-size: 11px; text-overflow: ellipsis; text-transform: none; white-space: nowrap; }
    .error { margin-top: 16px; padding: 13px 14px; border-left: 3px solid var(--danger); color: var(--danger); background: #f7eeee; font-size: 12px; line-height: 1.6; }
    footer { margin-top: 20px; color: var(--muted); font-size: 10px; line-height: 1.7; }
    code { font-family: var(--mono); }
    @media (max-width: 840px) {
      .hero, .workspace { grid-template-columns: 1fr; }
      .hero { gap: 32px; padding: 40px 0; }
      .scenario { padding-left: 0; padding-top: 24px; border-left: 0; border-top: 1px solid var(--line-strong); }
      .proof { grid-template-columns: repeat(2, 1fr); }
      .proof div:nth-child(2) { border-right: 0; }
      .proof div:nth-child(-n+2) { border-bottom: 1px solid var(--line); }
      .proof div:nth-child(3) { padding-left: 0; }
    }
    @media (max-width: 520px) {
      .shell { width: min(100% - 24px, 1120px); padding-top: 18px; }
      .brand small { display: none; }
      .mode { max-width: none; font-size: 0; }
      .mode::after { content: "fixture demo"; font: 10px/1.4 var(--mono); }
      h1 { font-size: 34px; }
      .issue-meta span:last-child { display: none; }
      .scenario h2 { overflow-wrap: anywhere; font-size: 17px; }
      .control { align-items: flex-start; }
      .control b { max-width: 56%; overflow-wrap: anywhere; text-align: right; }
      .proof div { padding: 14px 10px; }
      .flow, .result-panel { padding: 18px; }
      .node::before { left: -18px; }
      .receipt { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; transition: none !important; } }
  </style>
</head>
<body>
  <main class="shell">
    <header>
      <div class="brand"><div class="logo">RP</div><div><b>RepoPilot</b><small>Repository automation with durable state</small></div></div>
      <div class="mode"><i></i>Public demo · fixture data</div>
    </header>
    <section class="hero">
      <div class="intro">
        <div class="eyebrow">Recoverable GitHub agent</div>
        <h1>分析有证据，写回有边界。</h1>
        <p>RepoPilot 将 GitHub 事件保存为可恢复的 Ticket，再用受限工具收集仓库证据。外部写入需要人工批准，并通过 Transactional Outbox 控制重试造成的重复操作。</p>
        <div class="actions"><button id="run">运行示例</button><span class="hint">固定仓库数据 · 不访问真实 GitHub · 不消耗模型额度</span></div>
      </div>
      <aside class="scenario">
        <div class="scenario-label">演示输入</div>
        <div class="issue-meta"><span>issue_comment / #42</span><span>fixture-repository</span></div>
        <h2>Windows CI cache path fails after checkout</h2>
        <p><b>@repopilot</b> 请解释 Windows runner 失败而 Ubuntu 正常的原因，并基于仓库证据生成回复草稿。</p>
        <div class="controls">
          <div class="control"><span>Webhook admission</span><b>HMAC + allowlist</b></div>
          <div class="control"><span>Repository access</span><b>read only</b></div>
          <div class="control"><span>External write</span><b>approval required</b></div>
        </div>
      </aside>
    </section>
    <dl class="proof" aria-label="项目验证数据">
      <div><dt>冻结评测任务</dt><dd>22 / 22</dd></div>
      <div><dt>仓库只读工具</dt><dd>5</dd></div>
      <div><dt>重试后逻辑副作用</dt><dd>1×</dd></div>
      <div><dt>自动化测试</dt><dd>74</dd></div>
    </dl>
    <section class="workspace">
      <div class="panel flow">
        <h2 class="section-title">Execution trace</h2>
        <div class="nodes" id="nodes">
          <div class="node" data-step="0"><span class="num">01</span><div><b>Webhook Admission</b><small>验签、Sender 准入与 Delivery 去重</small></div><span class="state">idle</span></div>
          <div class="node" data-step="1"><span class="num">02</span><div><b>Durable Ticket</b><small>SQLite 状态机与稳定 operationId</small></div><span class="state">idle</span></div>
          <div class="node" data-step="2"><span class="num">03</span><div><b>Evidence Tool Plan</b><small>Issue、CI、代码与文件只读证据</small></div><span class="state">idle</span></div>
          <div class="node" data-step="3"><span class="num">04</span><div><b>Human Approval</b><small>Action Hash 锁定待执行内容</small></div><span class="state">idle</span></div>
          <div class="node" data-step="4"><span class="num">05</span><div><b>Transactional Outbox</b><small>稳定业务键、租约与幂等交付</small></div><span class="state">idle</span></div>
        </div>
      </div>
      <div class="panel result-panel">
        <div class="result-head"><h2 class="section-title" style="margin:0">Agent output</h2><span class="status" id="status">READY</span></div>
        <div id="result" class="empty"><div><div class="empty-mark"><i></i>NO RUN SELECTED</div><p>运行示例后，这里会展示证据、Ticket 和 Outbox 回执。</p></div></div>
      </div>
    </section>
    <footer>演示采用 local-demo + fixture 模式，用于展示状态持久化、工具边界、审批和幂等机制；页面结果不代表模型在未知仓库上的泛化质量。</footer>
  </main>
  <script>
    const runButton=document.getElementById('run');const statusEl=document.getElementById('status');const resultEl=document.getElementById('result');const nodes=[...document.querySelectorAll('.node')];let timer;
    function setStep(index){nodes.forEach((node,i)=>{node.classList.toggle('active',i===index);node.classList.toggle('done',i<index);node.querySelector('.state').textContent=i<index?'done':i===index?'running':'idle';});}
    function finishSteps(){nodes.forEach(node=>{node.classList.remove('active');node.classList.add('done');node.querySelector('.state').textContent='done';});}
    function esc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    runButton.addEventListener('click',async()=>{runButton.disabled=true;runButton.textContent='正在运行…';statusEl.textContent='RUNNING';statusEl.className='status';resultEl.className='empty';resultEl.innerHTML='<div><div class="empty-mark"><i></i>COLLECTING EVIDENCE</div><p>正在创建持久 Ticket 并读取仓库数据。</p></div>';let step=0;setStep(0);timer=setInterval(()=>{step=Math.min(4,step+1);setStep(step);},620);
      try{const response=await fetch('/demo/api/run',{method:'POST'});const data=await response.json();if(!response.ok)throw new Error(data.reason||data.error||'demo_failed');clearInterval(timer);finishSteps();statusEl.textContent='COMPLETED';statusEl.className='status ok';const evidence=(data.draft.evidence||[]).map(item=>'<div class="evidence-item"><b>'+esc(item.reference)+'</b><p>'+esc(item.finding)+'</p></div>').join('');resultEl.className='';resultEl.innerHTML='<p class="summary">'+esc(data.draft.summary)+'</p><div class="evidence">'+evidence+'</div><div class="receipt"><div>Ticket<b>'+esc(data.ticket.ticket_id)+'</b></div><div>Operation<b>'+esc(data.ticket.operation_id)+'</b></div><div>Outbox<b>'+esc(data.delivery.outbox.status)+'</b></div></div>';
      }catch(error){clearInterval(timer);nodes.forEach(node=>node.classList.remove('active'));statusEl.textContent='FAILED';resultEl.className='';resultEl.innerHTML='<div class="error">演示执行失败：'+esc(error.message)+'<br/>请稍后重试。</div>';}finally{runButton.disabled=false;runButton.textContent='再次运行';}});
  </script>
</body>
</html>`;
