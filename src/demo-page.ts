export const DEMO_HTML = `<!doctype html>
<html lang="zh-CN" data-type="software" data-radius="sharp" data-buttons="solid" data-motion="live">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f5f6f8">
<meta name="page-type" content="software"><meta name="site-kind" content="software">
<title>RepoPilot · GitHub 仓库协作 Agent 演示</title>
<meta name="description" content="用 Issue #42 体验 RepoPilot 如何排查 Windows CI 缓存异常，查看仓库证据、回复草稿和模拟审批回执。">
<meta property="og:title" content="RepoPilot · GitHub 仓库协作 Agent">
<meta property="og:description" content="从一条 Issue 评论到可追溯的诊断与交付。">
<meta property="og:type" content="website">
<script>document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)</script>
<style>:root{--m-in: .15s;--m-out: .12s;--m-press: 90ms;--m-panel: .2s;--m-close: .12s;--m-slide: .24s;--m-image: .6s;--m-image-out: .4s;--m-ease: var(--ease, cubic-bezier(.2, .8, .2, 1));--m-ease-io: cubic-bezier(.65, 0, .35, 1);--m-ease-enter: cubic-bezier(.22, 1, .36, 1);--m-cycle: 3.2s;--m-lift: -2px}html:not([data-motion=off]) .btn{position:relative;transition:background-color var(--m-out) var(--m-ease),color var(--m-out) var(--m-ease),border-color var(--m-out) var(--m-ease),box-shadow var(--m-out) var(--m-ease),transform var(--m-press) var(--m-ease)}html:not([data-motion=off]) .btn--primary:hover{background:color-mix(in oklab,var(--action) 84%,var(--bg))}html:not([data-motion=off]) .btn--secondary:hover{background:color-mix(in oklab,var(--bg) 92%,var(--ink));border-color:color-mix(in oklab,var(--ink) 32%,transparent)}html:not([data-motion=off]) .btn:hover{transition-duration:var(--m-in),var(--m-in),var(--m-in),var(--m-in),var(--m-press)}html:not([data-motion=off]) .btn:active{transform:translateY(1px) scale(.985)}@media(hover:hover)and (pointer:fine){html:not([data-motion=off]) .btn:hover{transform:translateY(-1px)}html:not([data-motion=off]) .btn--xl:hover{transform:translateY(-2px)}html:not([data-motion=off]):is([data-buttons=arrow],[data-buttons=block]) .btn--secondary:hover{transform:none}html:not([data-motion=off]) .btn:active{transform:translateY(1px) scale(.985)}html:not([data-motion=off]):is([data-buttons=arrow],[data-buttons=block]) .btn--secondary:active{transform:scale(.985)}}html:not([data-motion=off]) :is(.btn--arrow,.link):after{transition:transform var(--m-out) var(--m-ease)}html:not([data-motion=off]) :is(.btn--arrow,.link):focus-visible:after{transform:translate(3px);transition-duration:var(--m-in)}.m-arrow{width:12px;height:12px;flex:none;overflow:visible;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.m-arrow__stem{opacity:0;transform:scaleX(.2);transform-origin:1px 50%;transform-box:fill-box;transition:opacity var(--m-out) var(--m-ease),transform var(--m-out) var(--m-ease)}.m-arrow__head{transition:transform var(--m-out) var(--m-ease)}:is(a,button):focus-visible>.m-arrow .m-arrow__stem{opacity:1;transform:none;transition-duration:var(--m-in)}:is(a,button):focus-visible>.m-arrow .m-arrow__head{transform:translate(3px);transition-duration:var(--m-in)}@media(hover:hover)and (pointer:fine){html:not([data-motion=off]) :is(.btn--arrow,.link):hover:after{transform:translate(3px);transition-duration:var(--m-in)}:is(a,button):hover>.m-arrow .m-arrow__stem{opacity:1;transform:none;transition-duration:var(--m-in)}:is(a,button):hover>.m-arrow .m-arrow__head{transform:translate(3px);transition-duration:var(--m-in)}}html:not([data-motion=off]) a.pill{transition:background-color var(--m-out) var(--m-ease),border-color var(--m-out) var(--m-ease)}html:not([data-motion=off]) a.pill:hover{background:color-mix(in oklab,var(--card) 90%,var(--ink));border-color:var(--line-strong);transition-duration:var(--m-in)}html:not([data-motion=off]) :is(.link,.m-link,p a:not([class]),.footer ul a,.footer .link){text-decoration:none;background-image:linear-gradient(currentColor,currentColor),linear-gradient(var(--m-rest, var(--line-strong)),var(--m-rest, var(--line-strong)));background-repeat:no-repeat;background-size:0% 1px,100% 1px;background-position:right 0 bottom 0,0 100%;transition:background-size var(--m-out) var(--m-ease),color var(--m-out) var(--m-ease);padding-bottom:2px}html:not([data-motion=off]) p a:not([class]){--m-rest: color-mix(in oklab, currentColor 45%, transparent)}html:not([data-motion=off]) :is(.footer ul a,.m-link--bare):not(:hover,:focus-visible){background-size:0% 1px,0% 1px}html:not([data-motion=off]) :is(.link,.m-link,p a:not([class]),.footer ul a,.footer .link):is(:hover,:focus-visible){background-size:100% 1px,100% 1px;background-position:left 0 bottom 0,0 100%;transition-duration:var(--m-in)}html:not([data-motion=off]) .link{background-size:0% 1px,calc(100% - 1em - var(--s-2)) 1px}html:not([data-motion=off]) .link:is(:hover,:focus-visible){background-size:calc(100% - 1em - var(--s-2)) 1px,calc(100% - 1em - var(--s-2)) 1px}html:not([data-motion=off]) .link,html:not([data-motion=off]) .link:is(:hover,:focus-visible){background-position:0 100%,0 100%}html:not([data-motion=off]) .footer ul a:hover{color:var(--ink)}@media(min-width:1024px){html:not([data-motion=off]) .nav__menu{transform:translateY(-6px);transition:opacity var(--m-close) var(--m-ease),transform var(--m-close) var(--m-ease),visibility 0s linear var(--m-close)}html:not([data-motion=off]) .nav__item:is(:hover,:focus-within)>.nav__menu{transition:opacity var(--m-panel) var(--m-ease) .15s,transform var(--m-panel) var(--m-ease) .15s,visibility 0s linear .15s}html:not([data-motion=off]) .nav.m-menu-open .nav__menu,html:not([data-motion=off]) .nav.m-menu-open .nav__item:is(:hover,:focus-within)>.nav__menu{transition-duration:0s;transition-delay:0s}html:not([data-motion=off]) .menu-col a{transition:color var(--m-out) var(--m-ease)}html:not([data-motion=off]) .menu-col a:hover{transition-duration:var(--m-in)}html:not([data-motion=off]) .menu-card .panel{transition:border-color var(--m-out) var(--m-ease)}}@media(max-width:1023px){html:not([data-motion=off]) .nav.is-open .nav__links{transition:opacity var(--m-panel) var(--m-ease),transform var(--m-panel) var(--m-ease)}@starting-style{html:not([data-motion=off]) .nav.is-open .nav__links{opacity:0;transform:translateY(-8px)}}}html:not([data-motion=off]) .tabs.m-has-ind{position:relative;isolation:isolate}html:not([data-motion=off]) .tabs.m-has-ind .tab{position:relative;z-index:1}html:not([data-motion=off]) .tabs.m-has-ind .tab[aria-selected=true]{background:transparent;border-color:transparent}.m-tab-ind{position:absolute;left:0;top:0;z-index:0;width:var(--w, 0px);height:var(--h, 0px);border-radius:var(--r-btn);background:var(--ink);pointer-events:none;transform:translate(var(--x, 0px),var(--y, 0px)) scale(var(--sx, 1),var(--sy, 1));transform-origin:0 0;transition:transform var(--m-slide) var(--m-ease-io)}.m-tab-ind.is-jump{transition:none}html:not([data-motion=off]) .tab{transition:color var(--m-slide) var(--m-ease),border-color var(--m-out) var(--m-ease),background-color var(--m-out) var(--m-ease)}html:not([data-motion=off]) .card:not(.card--open,.card--plan){transition:transform var(--m-out) var(--m-ease),border-color var(--m-out) var(--m-ease),box-shadow var(--m-out) var(--m-ease)}html:not([data-motion=off]) .card--open>.panel{transition:transform var(--m-out) var(--m-ease),box-shadow var(--m-out) var(--m-ease)}@media(hover:hover)and (pointer:fine){html:not([data-motion=off]) .card:not(.card--open,.card--plan,.m-nolift):hover{transform:translateY(var(--m-lift));border-color:color-mix(in oklab,var(--ink) 16%,transparent);box-shadow:inset 0 1px 0 var(--c-hi, transparent),0 1px 2px #0000000f,0 14px 32px -18px oklch(from var(--card, #fff) 0 0 0 / calc(.75 - (l*.55)));transition-duration:.18s}html:not([data-motion=off]) .card--open:not(.m-nolift):hover>.panel{transform:translateY(var(--m-lift));box-shadow:0 14px 32px -18px oklch(from var(--bg, #fff) 0 0 0 / calc(.75 - (l*.55)));transition-duration:.18s}}.m-zoom{overflow:clip}html:not([data-motion=off]) :is(.frame__img,.tile__media>img,.m-zoom img,.m-zoom>video){transition:transform var(--m-image-out) var(--m-ease)}@media(hover:hover)and (pointer:fine){html:not([data-motion=off]) :is(a,.card:has(a),.m-zoom):hover :is(.frame__img,.tile__media>img),html:not([data-motion=off]) .m-zoom:hover :is(img,video){transform:scale(1.03);transition-duration:var(--m-image)}}html:not([data-motion=off]) .field :is(input,select,textarea),.m-input{transition:border-color var(--m-out) var(--m-ease),box-shadow var(--m-out) var(--m-ease),background-color var(--m-out) var(--m-ease)}html:not([data-motion=off]) .field :is(input,select,textarea):hover,.m-input:hover{border-color:color-mix(in oklab,var(--ink) 48%,transparent)}html:not([data-motion=off]) .field :is(input,select,textarea):focus,.m-input:focus{outline:none;border-color:var(--action);box-shadow:0 0 0 1px var(--action),0 0 0 4px color-mix(in oklab,var(--action) 20%,transparent);transition-duration:0s}.m-switch{position:relative;flex:none;width:40px;height:24px;padding:0;border:0;border-radius:999px;cursor:pointer;background:color-mix(in oklab,var(--ink) 48%,var(--bg));transition:background-color .18s var(--m-ease)}.m-switch:before{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:999px;background:var(--bg);box-shadow:0 1px 3px #00000040;transform-origin:0 50%;transition:transform .18s var(--m-ease)}.m-switch[aria-checked=true]{background:var(--action)}.m-switch[aria-checked=true]:before{transform:translate(16px);background:var(--action-ink)}.m-switch:active:before{transform:scaleX(1.22);transition-duration:var(--m-press)}.m-switch[aria-checked=true]:active:before{transform:translate(12px) scaleX(1.22)}.m-switch:hover:not([aria-checked=true]){background:color-mix(in oklab,var(--ink) 58%,var(--bg))}.m-check{appearance:none;-webkit-appearance:none;flex:none;margin:0;width:20px;height:20px;border-radius:6px;cursor:pointer;border:1px solid color-mix(in oklab,var(--ink) 48%,var(--bg));background:var(--bg) no-repeat center / 14px 14px;display:inline-grid;place-items:center;transition:background-color var(--m-in) var(--m-ease),border-color var(--m-in) var(--m-ease)}.m-check:before{content:"";width:10px;height:6px;margin-top:-2px;border:solid var(--action-ink);border-width:0 0 2px 2px;opacity:0;transform:rotate(-45deg) scale(.7);transform-origin:50% 50%;transition:transform .16s var(--m-ease),opacity .1s var(--m-ease)}.m-check:hover:not(:checked){border-color:color-mix(in oklab,var(--ink) 64%,var(--bg))}.m-check:checked{background-color:var(--action);border-color:var(--action)}.m-check:checked:before{opacity:1;transform:rotate(-45deg) scale(1)}[data-m-count]{font-variant-numeric:tabular-nums}[data-m-loop]{--m-cycle: 3.2s;--m-still: .6;--m-safe: 48px}[data-m-loop]:not(:has(>.stage)){padding-bottom:var(--m-safe)}[data-m-loop]>.stage:is(.stage--fade-b,.stage--fade-br){bottom:var(--m-safe)}@media(max-width:639px){[data-m-loop] *{animation-duration:var(--m-cycle)!important;animation-delay:calc(-1 * var(--m-still) * var(--m-cycle))!important;animation-play-state:paused!important}}[data-m-loop].is-m-off *,[data-m-loop].is-m-paused *{animation-play-state:paused!important}@media screen and (prefers-reduced-motion:no-preference){html.m-enter:not(.m-enter-done,[data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-entering,.is-entered) :is(h1,h1~*,:has(>h1)~*,:has(~h1)):not([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage,:has([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage)){opacity:0}html.m-enter.m-enter-done:not([data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-entering,.is-entered) :is(h1,h1~*,:has(>h1)~*,:has(~h1)){transition:opacity .4s var(--m-ease)}html.m-enter:not([data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-still) :is(:is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage):is(img,picture,video),:is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage)>:is(img,picture,video,.frame__img)){transition:scale 1.1s var(--m-ease-enter),clip-path 1.1s var(--m-ease-enter)}.hero[data-enter] :is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage):is(img,picture,video){clip-path:inset(0)}html.m-enter:not([data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-still) :is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage):not(img,picture,video,:has(>:is(img,picture,video,.frame__img))){transition:scale .9s var(--m-ease-enter)}html.m-enter:not(.m-enter-done,[data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-entering,.is-entered) :is(:is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage):is(img,picture,video),:is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage)>:is(img,picture,video,.frame__img)){scale:1.05}html.m-enter:not(.m-enter-done,[data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-entering,.is-entered) :is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage):is(img,picture,video){clip-path:inset(2.381%)}html.m-enter:not(.m-enter-done,[data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-entering,.is-entered) :is([data-enter-media],.hero__bg,.hero__media,.hero__stage,.hero__art,.hero__window,.hero-visual,.ly-collage):not(img,picture,video,:has(>:is(img,picture,video,.frame__img))){scale:.98}html.m-enter:not([data-motion=off]) .hero[data-enter]:not([data-enter=off],.is-entered){overflow:clip}}.hero[data-enter] .m-w{display:inline-block;overflow:clip;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em}.hero[data-enter] .m-w__in{display:inline-block}@media(prefers-reduced-motion:reduce){html:not([data-motion=off]) .card:hover,html:not([data-motion=off]) .card--open:hover>.panel,html:not([data-motion=off]) :is(a,.card:has(a),.m-zoom):hover :is(.frame__img,.tile__media>img,img,video),html:not([data-motion=off]) .btn:is(:hover,:active),html:not([data-motion=off]) :is(.btn--arrow,.link):hover:after,:is(a,button):hover>.m-arrow :is(.m-arrow__head,.m-arrow__stem){transform:none!important}.m-arrow__stem{opacity:1;transform:none}html:not([data-motion=off]) .nav__menu{transform:none!important}.m-tab-ind{transition:none}.m-switch:before{transition-property:background-color}.m-switch:active:before{transform:none}.m-switch[aria-checked=true]:before,.m-switch[aria-checked=true]:active:before{transform:translate(16px)}.m-check:before{transform:rotate(-45deg) scale(1);transition-property:opacity}html:not([data-motion=off]) :is(.link,.m-link,p a:not([class]),.footer ul a,.footer .link){transition-property:color,opacity,background-color,border-color}html:not([data-motion=off]) .btn--primary:active{background:color-mix(in oklab,var(--action) 74%,var(--bg))}html:not([data-motion=off]) .btn--secondary:active{background:color-mix(in oklab,var(--bg) 86%,var(--ink))}[data-m-loop] *{animation-duration:var(--m-cycle)!important;animation-iteration-count:infinite!important;animation-delay:calc(-1 * var(--m-still) * var(--m-cycle))!important;animation-play-state:paused!important}}
:root{
  --p-bg: #0f0f0f; --p-surface: #1a1a1a; --p-ink: #ffffff; --p-muted: #8f8f8f;
  --p-accent: #dafa9c; --p-accent-ink: #0f0f0f; --p-action: #dafa9c; --p-action-ink: #0f0f0f;
  --p-inv-bg: #ffffff; --p-inv-surface: #ececec; --p-inv-ink: #0f0f0f; --p-inv-muted: #5f5f5f;
  --p-inv-accent: #0f0f0f; --p-inv-accent-ink: #ffffff; --p-inv-action: #0f0f0f; --p-inv-action-ink: #ffffff;
  --font-display: "Geist", system-ui, sans-serif;
  --font-text: "Geist", system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 500;
  --display-tracking: -0.035em;
  --display-tracking-xl: -0.045em;
  --line:#303131;--dim:#a6a9a6;--fg:#f2f4f1;--lime:var(--p-accent);--bg:var(--p-bg);--mono:var(--font-mono);color-scheme:dark
}
*{box-sizing:border-box}body,h1,h2,h3,p,pre{margin:0}
body{background:var(--bg);color:var(--fg);font:400 1rem/1.6 "Geist",-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",Arial,sans-serif;-webkit-font-smoothing:antialiased}
::selection{background:#dafa9c;color:#151515}
a,button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-decoration:none;transition:color .16s,background .16s,transform .16s,box-shadow .16s}
button:active:not(:disabled),a:active{transform:translateY(1px)}button:disabled{cursor:wait}
button,a,.brand,nav,.top,.bar,.repo,.safe,.actions,.titleline,.file,.checks,.checks div,footer,footer>span,.tabs>div,.copyline{display:flex;align-items:center}
button,a{min-height:44px;justify-content:center;gap:8px}
:focus-visible{outline:2px solid var(--lime);outline-offset:2px;border-radius:5px}
.skip{position:fixed;top:-80px;left:16px;padding:0 18px;background:var(--lime);color:#111;z-index:12}.skip:focus{top:10px}
svg{flex:none}svg.ico{width:18px;height:18px;stroke-width:1.75}.btn svg path:only-child{fill:currentColor}
code,pre{font-family:var(--mono)}
.wrap{width:min(1184px,89%);margin:auto}
header{border-bottom:1px solid #282929}
.top{height:72px;justify-content:space-between}
.brand{gap:10px;font:650 1.4rem/1.1 "Geist",Arial,sans-serif;letter-spacing:-.045em}
.brand svg,.repo svg,.titleline svg{color:var(--lime)}
.brand span{font:400 .875rem/1.25 "PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:.02em;border-left:1px solid #414141;padding-left:18px;margin-left:8px;color:#b1b4b0}
nav{gap:30px;color:#c7c9c6;font-size:.9rem}
nav a:hover,nav button:hover,.raw:hover,.file button:hover,dialog button:hover{color:var(--lime)}
.hero{overflow:hidden}
.hero>.wrap{position:relative;isolation:isolate;display:flex;align-items:center;min-height:clamp(278px,33.4vh,348px);padding-block:38px}
.intro{position:relative;z-index:1;pointer-events:none}.intro h1,.intro button{pointer-events:auto}
.repo,.safe,.actions{gap:10px}
.repo{color:#c4c8c1;font:500 .875rem/1.4 var(--mono)}.repo span{height:12px;width:1px;background:#555;margin:0 3px}
h1{width:fit-content;margin:16px 0 11px;line-height:1.17;letter-spacing:-.035em;font-size:clamp(2.25rem,3.5vw,3.375rem);font-weight:620}
.intro p{color:#bdbfbc;line-height:1.65}
.actions{gap:20px;margin-top:25px}
.btn{background:var(--lime);color:#152007;min-height:46px;border-radius:8px;font-weight:620;padding:0 23px;gap:9px}
.btn svg{width:16px;height:16px}
.btn:hover:not(:disabled){background:#e5ffb7;box-shadow:0 3px 24px #cfeb841c;transform:translateY(-2px)}
.btn:disabled{opacity:.8}
.safe{font-size:.875rem;color:var(--dim);gap:7px}
.terrain{position:absolute;right:-8%;width:68%;height:100%;top:0;pointer-events:none;z-index:-1;mask-image:linear-gradient(90deg,transparent,#000 23%,#000 85%,transparent)}
canvas{width:100%;height:100%;display:block}
.workspace{display:grid;grid-template-columns:minmax(280px,30fr) minmax(0,70fr);gap:20px;align-items:start}
.panel,dialog{border:1px solid var(--line);background:#171818;border-radius:14px;box-shadow:inset 0 1px 0 #ffffff03}
.bar{min-height:61px;border-bottom:1px solid var(--line);padding:0 25px;justify-content:space-between;gap:12px}
h2{font-size:1.07rem;line-height:1.4;font-weight:600}
#count{color:var(--dim);font:500 .875rem var(--mono)}
#steps{padding:10px 12px;display:grid}
#steps button{position:relative;gap:15px;justify-content:start;min-height:74px;padding:6px 13px;text-align:left;border-radius:8px;font-weight:520;line-height:1.35}
#steps button:hover{background:#222423}
#steps i{width:38px;height:38px;display:grid;place-items:center;background:#212222;border:1px solid #393a3a;border-radius:50%;color:#cbd0cd}
#steps button:not(:last-child)::after{content:"";position:absolute;left:31.5px;top:calc(50% + 19px);height:calc(100% - 38px);border-left:1px dashed #474a48}
#steps small{display:block;margin-top:5px;color:var(--dim);font:400 .8rem/1.3 var(--mono)}
#steps button>svg{margin-left:auto;color:#888;transition:transform .16s}
#steps button:hover>svg{transform:translateX(2px);color:#fff}
#steps .done i,#steps button:hover i{background:#273023;color:var(--lime);border-color:#506039}
#steps .done>svg,#steps .done small,#count.ok{color:var(--lime)}
#steps .done:not(:last-child)::after{border-color:#7a905a;border-left-style:solid}
.viewer{min-height:453px;min-width:0}
.tabs>div{gap:30px}.tabs button{color:var(--dim);font-weight:500;position:relative}
.tabs [data-view]{height:60px}
.tabs [data-view][aria-pressed=true]{color:var(--lime)}.tabs [data-view][aria-pressed=false]:hover{color:#fff}.btn svg:first-child{stroke-width:2.25}
.tabs [aria-pressed=true]::after{content:"";position:absolute;bottom:-1px;left:0;right:0;height:2px;background:currentColor}
.raw{font:500 .86rem var(--mono)}
#content{padding:23px 26px 24px}
.titleline{gap:10px;align-items:flex-start}
.titleline svg{width:21px;height:21px;margin-top:3px}
.titleline h2{font-size:1.23rem;font-weight:550;letter-spacing:-.018em;overflow-wrap:anywhere}
.titleline h2 span{color:var(--dim);font-weight:400}
.comment{margin:12px 0 17px;color:#c7cac7}
.mention{color:#c6e999}
.checks{gap:24px;flex-wrap:wrap;margin-bottom:20px}
.checks div{gap:8px}.checks div+div{border-left:1px solid #404340;padding-left:24px}
.checks code{font-size:.885rem}.checks span{font-size:.875rem}
.checks div:first-child :is(svg,span),.bad{color:#ff9287}
.checks div+div :is(svg,span),.good{color:#a8e5b2}
.codebox{background:#101111;border:1px solid #303232;border-radius:9px;overflow:hidden}
.file{padding:0 7px 0 17px;background:#1d1e1e;font-size:.875rem;gap:10px;color:#c3c6c2;border-bottom:1px solid #2f3030}
.file code{overflow-wrap:anywhere}
.file button,dialog .bar button,.raw{min-width:44px}
.file button{margin-left:auto;color:var(--dim)}
pre{font-size:.89rem;line-height:1.8;padding:12px 0 14px;overflow:auto;tab-size:2;color:#d3d7d5}
pre span{display:inline-block;width:100%}
pre em{display:inline-block;font-style:normal;color:#858884;width:48px;text-align:center;user-select:none}
pre b{color:#a5ceee;font-weight:400}
pre u{color:#e6deb1;text-decoration:none}
.mark{box-shadow:inset 2px 0 var(--lime);background:#c1ff7c0d}.mark u{color:var(--lime)}
footer{justify-content:space-between;font:.815rem var(--mono);color:var(--dim);padding:22px 0 28px}
footer>span{gap:8px}#status{font:400 .875rem/1.35 system-ui}#status:before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor}
dialog{color:var(--fg);padding:0;width:min(620px,92vw);max-height:85dvh;overflow:auto}
dialog::backdrop{background:#000a;backdrop-filter:blur(5px)}
dialog .bar{position:sticky;top:0;background:#171818;z-index:1;padding-right:10px}
#detail{padding:22px 25px 25px}
#detail p,.text{color:#cdcfcc;line-height:1.75;margin-bottom:15px;overflow-wrap:anywhere}
#detail pre,.reply{background:#101111;border:1px solid var(--line);padding:14px;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:48dvh}
#detail pre{color:#d2ddc8;font-size:.83rem}
.copyline{justify-content:space-between;gap:8px}h3{font-size:1rem;margin-bottom:7px}
.copyline button{font-size:.875rem;color:var(--lime)}.copyline h3{margin:0}
details,.kv{border-top:1px solid var(--line);padding:12px 0;overflow-wrap:anywhere}
summary{cursor:pointer;color:#e2e6df}summary:hover{color:var(--lime)}
details p{margin:9px 0 0;line-height:1.7;color:#c5c9c3}
details code,.kv code{color:#d7e6c3;font-size:.88rem}
.kv{display:grid;grid-template-columns:minmax(94px,23%) 1fr;gap:8px;font-size:.92rem;color:#b3b7b1}
.reply{line-height:1.65;color:#ddd;margin:4px 0 16px}
#toast{position:fixed;inset:auto 50% 28px auto;transform:translateX(50%);background:#e4f2d1;color:#151814;padding:10px 18px;border-radius:8px;box-shadow:0 4px 24px #0005;z-index:100}#toast:empty{display:none}
#notice:not(:empty){padding:12px 25px;font-size:.93rem;border-bottom:1px solid var(--line);background:#ffffff03}
#notice.busy{color:var(--lime);position:relative;overflow:hidden}
.busy::after{content:"";position:absolute;bottom:0;width:40%;height:2px;background:var(--lime);animation:load 1.2s ease-in-out infinite}
@keyframes load{from{left:-40%}to{left:100%}}
@media(max-width:1100px){.wrap{width:92%}.workspace{gap:15px}.intro p{max-width:435px}.terrain{width:63%}.bar{padding-inline:19px}#content{padding:20px}.tabs>div{gap:24px}.checks{gap:14px}.checks div+div{padding-left:14px}#steps button{gap:11px;padding-inline:9px}#steps button:not(:last-child)::after{left:27.5px}}
@media(max-width:930px){.workspace{grid-template-columns:235px minmax(0,1fr)}.tabs>div{gap:18px}.raw span{display:none}.checks{gap:10px}.checks div+div{padding-left:10px}.checks div{gap:5px}.checks code{font-size:.815rem}#steps small{font-size:.75rem}#steps{padding-inline:6px}#steps button>svg{display:none}#steps button{padding-inline:11px}#steps button:not(:last-child)::after{left:29.5px}.hero>.wrap{min-height:278px}.intro p{max-width:370px}.actions{gap:13px}.terrain{right:-12%}.brand span{display:none}}
@media(max-width:790px){.workspace{grid-template-columns:1fr}.rail{order:2}#steps{padding:12px;grid-template-columns:repeat(5,1fr)}#steps button{flex-direction:column;justify-content:center;gap:8px;text-align:center;padding:5px 0;font-size:.9rem}#steps small,#steps button:not(:last-child)::after{display:none}#steps .done i{box-shadow:0 0 0 2px #536445}.viewer{min-height:0}.raw span{display:inline}.intro p{max-width:345px}.terrain{width:63%}.safe{font-size:.825rem}.hero>.wrap{padding-block:32px}.btn{padding:0 18px}}
@media(max-width:640px){.top{height:62px}.wrap{width:calc(100% - 34px)}nav{gap:6px}nav span{display:none}nav button,nav a{min-width:44px}nav .ico{width:20px;height:20px}.brand{font-size:1.22rem;gap:7px}.brand svg{width:30px}.hero>.wrap{padding:25px 0 23px;min-height:0}.intro{width:100%}.repo{font-size:.81rem}h1{font-size:clamp(1.53rem,7vw,2.1rem);margin:13px 0 10px}.intro p{font-size:.95rem;max-width:28em;text-wrap:pretty}.terrain{top:auto;bottom:62px;width:121%;height:136px;right:-12%;mask-image:linear-gradient(90deg,transparent,#000 18%,#000 83%,transparent)}.actions{margin-top:135px;gap:12px}.btn{font-size:.95rem;flex:1}.safe{flex:1.1;font-size:.8rem;gap:6px}.bar{padding:0 15px;min-height:53px}.tabs [data-view]{height:52px;font-size:.92rem}.tabs>div{gap:17px}.tabs{gap:4px}.raw{margin-right:-8px}.raw span{display:none}#content,#detail{padding:17px 15px}.titleline h2{font-size:1.06rem}.titleline{gap:8px}.titleline svg{margin-top:2px}.comment{font-size:.95rem;margin:10px 0 15px}.checks{gap:7px;align-items:flex-start;flex-direction:column;margin-bottom:15px}.checks div+div{border:none;padding-left:0}.checks div{gap:8px}.checks code{font-size:.85rem}.file{padding-left:10px;gap:6px;font-size:.75rem;line-height:1.3}.file svg{width:16px}.file button{margin-right:-6px}pre{font-size:.805rem}pre em{width:30px}.panel{border-radius:11px}#steps{padding:9px 4px}#steps button{font-size:.815rem}footer{font-size:.75rem}#status{font-size:.8rem}#notice:not(:empty){padding:12px 15px}}
@media(max-width:374px){.wrap{width:calc(100% - 24px)}.tabs>div{gap:10px}.tabs [data-view]{font-size:.855rem}.bar{padding-left:12px;padding-right:10px}#steps button{font-size:.75rem}.safe{font-size:.76rem}.btn{padding:0 8px}.file>svg{display:none}pre{font-size:.76rem}}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{transition:none!important;animation:none!important}}
</style>
<style>.actions{flex-wrap:wrap} #compare:hover{color:#bfea8e} #compare{white-space:nowrap}</style><link rel="stylesheet" href="/assets/repopilot-font.css">
<style>
:root{color-scheme:light;--bg:#f5f6f8;--card:#fff;--ink:#20242d;--muted:#626b7b;--dim:#626b7b;--soft:#626b7b;--line:#e4e7ec;--line-strong:#ccd4e1;--action:#3458cc;--accent:#3458cc;--lime:#3458cc;--leaf:#3458cc;--radius:8px;--radius-sm:5px}body{background:#f5f6f8;color:#20242d;font-family:"Instrument Sans","Segoe UI","Microsoft YaHei",sans-serif;font-size:14px;-webkit-font-smoothing:antialiased}.wrap{width:min(1256px,calc(100% - 80px));max-width:1256px}header{background:#fff;border-bottom:1px solid #e4e7ec}.top{min-height:68px;padding-top:0;padding-bottom:0}.brand{color:#20242d;font-size:19px;letter-spacing:-.7px}.brand>svg{width:25px;height:25px}.brand span{font-size:12px;color:#697181;font-weight:400}.hero{background:#f5f6f8;border-bottom:0;padding:30px 0 22px}.hero-grid{display:block;padding:0;min-height:0}.hero h1,h1[data-moment]{font-size:28px!important;font-weight:560!important;letter-spacing:-1px!important;line-height:1.4!important;max-width:none!important;margin:12px 0 20px!important}.terrain{display:none!important}.crumb{font-size:12px!important;color:#697181!important}.hero .actions{gap:16px}.btn,#run{background:#3458cc!important;color:#fff!important;border:1px solid #3458cc!important;border-radius:6px!important;box-shadow:none!important;padding:9px 16px!important;font-size:13px!important}.safe{color:#697181!important;font-size:12px!important}.panel{background:#fff!important;border:1px solid #e4e7ec!important;border-radius:8px!important;box-shadow:none!important}.workspace{margin-top:0!important;gap:20px}.bar{background:#fbfcfe!important;color:#4b5566;border-bottom:1px solid #e4e7ec!important;padding:16px 20px!important}.bar h2{font-size:14px!important;font-weight:550}.rail button{color:#526075;font-size:13px!important}.rail button.active,.rail button[aria-selected=true]{background:#edf1fb!important;color:#3458cc!important}.rail button i{background:#f2f4fa!important;color:#52648e!important;border-color:#dce2ed!important}.titleline h2{font-size:17px!important;line-height:1.5;color:#20242d}.titleline h2 span{font-size:13px;color:#7b8493}.panel :is(p,li){line-height:1.85}.panel small,.panel .muted{color:#697181}.tabs{background:#fafbfe;border-color:#e4e7ec}.tabs button{color:#697181;font-size:13px}.tabs button.active,.tabs button[aria-selected=true]{color:#3458cc;border-color:#3458cc}.empty{color:#7b8493}pre,code{font-size:12px!important}.kv{border-color:#e4e7ec}.evidence,.evidence-card,blockquote{background:#f8f9fc!important;border-color:#dce2ed!important;color:#4e5b71!important}footer,.footer{color:#7b8493;font-size:12px}.btn:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid #3458cc;outline-offset:4px}
@media(max-width:760px){.wrap{width:calc(100% - 28px)}.top{min-height:62px}.brand span{display:none}.hero{padding:22px 0 18px}.hero h1,h1[data-moment]{font-size:23px!important}.hero .actions{gap:13px;flex-wrap:wrap}.workspace{gap:14px}.bar{padding:14px 16px!important}.safe{font-size:11px!important}.panel{border-radius:7px!important}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}html{scroll-behavior:auto}}
</style><style>header nav a,header nav button,header nav button span{color:#526075!important}.skip{color:#3458cc!important;background:#fff!important}.pane,.panel{color:#20242d}header .ico{color:#526075!important}</style><style>.hero>.wrap{min-height:0!important;padding-block:0!important;display:block!important}.repo{color:#626b7b!important;font-size:12px}.hero-copy{min-height:0!important;gap:0!important}.issue p,.issue-body,.question,.ask{color:#626b7b}.mention{color:#3458cc!important}.checks{color:#626b7b}</style></head>
<body>
<!-- Software console. Split layout, soot-pale-lime, Geist, liquid-type. -->
<a class="skip" href="#run">跳到运行演示</a>
<header><div class="wrap top">
<div class="brand"><svg viewBox="0 0 36 36" width="35" height="35" aria-hidden="true"><path fill="currentColor" d="M2 13 33 2 22 33l-5-13 9-11-12 9Z"/><path fill="currentColor" opacity=".68" d="M4 24l11-4-4 11-1-5Z"/></svg>RepoPilot<span>仓库协作 Agent</span></div>
<nav aria-label="项目资源"><a href="/" aria-label="仓库核查">仓库核查</a><button id="guide" aria-label="演示说明"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M12 5v16" /> <path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z" /> </svg><span>演示说明</span></button><a href="https://github.com/MeandmySandcastle/repopilot" target="_blank" rel="noopener noreferrer" aria-label="查看 GitHub 源码"><svg aria-hidden="true" class="ico" fill="currentColor" role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg><span>GitHub</span></a></nav>
</div></header>
<main>
<section class="hero" data-enter>
  <div class="wrap">
    <div class="intro">
      <div class="repo"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M15 6a9 9 0 0 0-9 9V3" /> <circle cx="18" cy="6" r="3" /> <circle cx="6" cy="18" r="3" /> </svg>demo/repopilot<span></span>Issue #42</div>
      <h1 data-moment="liquid-type">诊断 Windows CI 故障</h1>

      <div class="actions"><button id="run" class="btn"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" /> </svg><span>运行演示</span></button><button id="compare" style="color:inherit;font-size:14px;border-bottom:1px solid currentColor;padding:6px 0">对照证据</button><span class="safe"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="m9 12 2 2 4-4" /> </svg><span id="mode">模拟仓库，不写入 GitHub</span></span></div>
    </div>
    <div class="terrain hero__art" data-enter-media aria-hidden="true"><canvas id="ridge"></canvas></div>
  </div>
</section>
<div class="wrap workspace app-frame" id="workspace">
  <aside class="panel rail" aria-label="执行流程">
    <div class="bar"><h2>执行流程</h2><span id="count">0 / 5</span></div>
    <div id="steps">
      <button data-step="0"><i><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M18 16.98h-5.99c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2" /> <path d="m6 17 3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06" /> <path d="m12 6 3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8" /> </svg></i><span>接收事件<small>Webhook</small></span><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="m9 18 6-6-6-6" /> </svg></button>
      <button data-step="1"><i><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <ellipse cx="12" cy="5" rx="9" ry="3" /> <path d="M3 5v14a9 3 0 0 0 18 0V5" /> <path d="M3 12a9 3 0 0 0 18 0" /> </svg></i><span>保存任务<small>Durable Ticket</small></span><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="m9 18 6-6-6-6" /> </svg></button>
      <button data-step="2"><i><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M3 7V5a2 2 0 0 1 2-2h2" /> <path d="M17 3h2a2 2 0 0 1 2 2v2" /> <path d="M21 17v2a2 2 0 0 1-2 2h-2" /> <path d="M7 21H5a2 2 0 0 1-2-2v-2" /> <circle cx="12" cy="12" r="3" /> <path d="m16 16-1.9-1.9" /> </svg></i><span>收集证据<small>Read-only tools</small></span><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="m9 18 6-6-6-6" /> </svg></button>
      <button data-step="3"><i><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="m9 12 2 2 4-4" /> </svg></i><span>模拟审批<small>Action hash</small></span><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="m9 18 6-6-6-6" /> </svg></button>
      <button data-step="4"><i><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M12 22V12" /> <path d="m16 17 2 2 4-4" /> <path d="M21 11.127V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l1.32-.753" /> <path d="M3.29 7 12 12l8.71-5" /> <path d="m7.5 4.27 8.997 5.148" /> </svg></i><span>交付评论<small>Transactional Outbox</small></span><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="m9 18 6-6-6-6" /> </svg></button>
    </div>
  </aside>
  <div class="panel viewer">
    <div class="bar tabs">
      <div role="group" aria-label="切换任务视图"><button data-view="0" aria-pressed="true">事件详情</button><button data-view="1" aria-pressed="false">诊断报告</button><button data-view="2" aria-pressed="false">交付回执</button></div>
      <button class="raw" id="raw" aria-label="查看 JSON 数据"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" /> <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" /> </svg><span>JSON</span></button>
    </div>
    <div id="notice" role="status" aria-live="polite"></div>
    <div id="content">
      <div class="issue">
        <div class="titleline"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="1" /> <circle cx="12" cy="12" r="10" /> </svg><h2>Windows CI cache path fails after checkout <span>#42</span></h2></div>
        <div class="comment"><span class="mention">@repopilot</span> 请检查 Windows 构建失败的原因，并根据仓库证据起草回复。</div>
        <div class="checks">
          <div><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="10" /> <path d="m15 9-6 6" /> <path d="m9 9 6 6" /> </svg><code>windows-latest</code><span>失败</span></div>
          <div><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="10" /> <path d="m16 9-5.5 5.5L8 12" /> </svg><code>ubuntu-latest</code><span>通过</span></div>
        </div>
        <div class="codebox"><div class="file"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M4 12.15V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2h-3.35" /> <path d="M14 2v5a1 1 0 0 0 1 1h5" /> <path d="m5 16-3 3 3 3" /> <path d="m9 22 3-3-3-3" /> </svg><code>.github/workflows/test.yml</code><button id="copyCode" aria-label="复制工作流代码" title="复制代码"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <rect width="14" height="14" x="8" y="8" rx="2" ry="2" /> <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /> </svg></button></div>
<pre aria-label="工作流代码"><code><span><em>1</em><b>name</b>: <u>test</u></span>
<span><em>2</em><b>steps</b>:</span>
<span><em>3</em>  - <b>uses</b>: <u>actions/cache@v4</u></span>
<span><em>4</em>    <b>with</b>:</span>
<span class="mark"><em>5</em>      <b>path</b>: <u>.cache/models</u></span></code></pre></div>
      </div>
    </div>
  </div>
</div>
</main>
<footer class="wrap"><span><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /> <path d="m3.3 7 8.7 5 8.7-5" /> <path d="M12 22V12" /> </svg><span id="env">Cloudflare Workers</span></span><span id="status">等待运行</span></footer>
<dialog aria-labelledby="modal-title"><div class="bar"><h2 id="modal-title"></h2><button id="close" aria-label="关闭"><svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M18 6 6 18" /> <path d="m6 6 12 12" /> </svg></button></div><div id="detail"></div></dialog>
<div id="toast" role="status"></div>
<script>/*
MIT License

Copyright (c) 2026 Leonxlnx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
(()=>{var b=document.documentElement,W=matchMedia("(prefers-reduced-motion: reduce)"),S=()=>W.matches,I=()=>/HeadlessChrome/.test(navigator.userAgent)&&b.dataset.motion!=="live",A=(e,n)=>{e.classList.toggle("is-jump",n)};function Y(){let e=document.querySelector(".nav");if(!e?.querySelector(".nav__links")||e.dataset.mNav)return;e.dataset.mNav="1";let t=0;e.querySelectorAll(".nav__item").forEach(s=>{let o=!!s.querySelector(".nav__menu");s.addEventListener("pointerenter",()=>{clearTimeout(t),o?t=setTimeout(()=>e.classList.add("m-menu-open"),150):e.classList.remove("m-menu-open")})}),e.addEventListener("pointerleave",()=>{clearTimeout(t),e.classList.remove("m-menu-open")})}function j(){document.querySelectorAll('.tabs[role="tablist"], [role="tablist"].m-tabs').forEach(e=>{if(!e.querySelector('[role="tab"]')||e.querySelector(":scope > .m-tab-ind"))return;let n=document.createElement("span");n.className="m-tab-ind",n.setAttribute("aria-hidden","true"),e.prepend(n),e.classList.add("m-has-ind");let t=!0,s=null,o=(a,r=1,u=1)=>{n.style.setProperty("--x",\`\${a.x}px\`),n.style.setProperty("--y",\`\${a.y}px\`),n.style.setProperty("--w",\`\${a.w}px\`),n.style.setProperty("--h",\`\${a.h}px\`),n.style.setProperty("--sx",String(r)),n.style.setProperty("--sy",String(u))},i=()=>{let a=e.querySelector('[role="tab"][aria-selected="true"]');if(!a){n.style.opacity="0";return}n.style.opacity="";let r={x:a.offsetLeft,y:a.offsetTop,w:a.offsetWidth,h:a.offsetHeight};t||S()||!s||!r.w||!r.h?(A(n,!0),o(r),n.getBoundingClientRect(),A(n,!1)):(A(n,!0),o({...r,x:s.x,y:s.y},s.w/r.w,s.h/r.h),n.getBoundingClientRect(),A(n,!1),o(r)),s=r,t=!1};i(),new MutationObserver(i).observe(e,{subtree:!0,attributes:!0,attributeFilter:["aria-selected"]}),new ResizeObserver(()=>{t=!0,i()}).observe(e),document.fonts?.ready.then(()=>{t=!0,i()})})}var G=/\\d+(?:[.,\\u00A0\\u202F]\\d+)*/;function H(e){let n=e.match(G);if(!n)return null;let t=n[0],s=t.match(/[^\\d]/g)||[],o="",i="",a=0,r=t.search(/[^\\d](?=\\d+$)/);if(r>=0){let h=t.length-r-1;h===3&&!(s.length===1&&t[r]==="."&&/^0/.test(t))?i=t[r]:(o=t[r],a=h,i=s.length>1?s[0]:"")}let u=o?t.slice(0,r):t,l=parseFloat(u.replace(/[^\\d]/g,"")+(o?"."+t.slice(r+1):""));return{index:n.index,raw:t,value:l,dec:o,group:i,decimals:a}}function M(e,n){let[t,s]=e.toFixed(n.decimals).split(".");return n.group&&(t=t.replace(/\\B(?=(\\d{3})+(?!\\d))/g,n.group)),s?t+n.dec+s:t}var X=()=>Promise.race([document.fonts?.ready??Promise.resolve(),new Promise(e=>setTimeout(e,3e3))]);function U(){let e=[...document.querySelectorAll("[data-m-count]")].filter(o=>!o.__mCount);if(!e.length||S()||I())return;let n=new IntersectionObserver(o=>o.forEach(i=>{i.isIntersecting&&i.target.__mCount?.hit()}),{threshold:.6}),t=new ResizeObserver(o=>o.forEach(i=>i.target.__mCount?.arm())),s=[];e.forEach(o=>{let i=document.createTreeWalker(o,NodeFilter.SHOW_TEXT),a,r;for(;(a=i.nextNode())&&!(r=H(a.data)););if(!a||!r)return;let u=a.splitText(r.index);u.splitText(r.raw.length);let l=document.createElement("span");l.className="m-count__n",l.style.display="inline-block",l.style.textAlign="right",l.textContent=r.raw,u.replaceWith(l);let h=+o.dataset.mCount||1200,c="wait",d=0,f=()=>{clearTimeout(d),n.unobserve(o),t.unobserve(o)},v=()=>{let m=l.getBoundingClientRect();return m.width>0&&m.bottom>0&&m.top<innerHeight&&m.right>0&&m.left<innerWidth&&document.visibilityState==="visible"},p=()=>{clearTimeout(d),d=setTimeout(()=>{c==="armed"&&(v()?(c="done",f(),l.textContent=r.raw):p())},6e3)},g={arm(){if(c==="run"||c==="done")return!1;l.textContent=r.raw,l.style.minWidth="";let m=l.getBoundingClientRect().width;return m?(l.style.minWidth=\`\${m}px\`,l.textContent=M(0,r),c!=="armed"&&(c="armed",p()),!0):(c="wait",clearTimeout(d),!1)},show(){c!=="done"&&(c="done",f(),l.textContent=r.raw)},hit(){if(c==="run"||c==="done"||!g.arm())return;c="run",f();let m=performance.now(),x=_=>{let w=Math.min(1,(_-m)/h);l.textContent=w<1?M(r.value*(1-Math.pow(1-w,4)),r):r.raw,w<1?requestAnimationFrame(x):c="done"};requestAnimationFrame(x)}};o.__mCount=g,s.push(o)}),X().then(()=>s.forEach(o=>{o.__mCount.arm(),t.observe(o),n.observe(o)})),addEventListener("beforeprint",()=>s.forEach(o=>o.__mCount.show()))}var z='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4.25" y="3.25" width="2.75" height="9.5" rx="0.9"/><rect x="9" y="3.25" width="2.75" height="9.5" rx="0.9"/></svg>',Q='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.25 3.7v8.6c0 .62.68 1 1.2.66l6.5-4.3c.47-.31.47-1 0-1.32l-6.5-4.3c-.52-.34-1.2.04-1.2.66Z"/></svg>',R=e=>e.closest("[data-ui-pause-host], .panel__screen, .panel, .frame")||e,P=e=>e.closest(".card, .tile, .menu-card, a")||R(e);function O(e){if(S()||e.classList.contains("is-m-paused"))return;let n=e.getAnimations({subtree:!0}).filter(a=>typeof CSSAnimation=="function"&&a instanceof CSSAnimation);if(!n.length)return;let t=a=>Number(a.effect?.getComputedTiming().duration)||0,s=n.reduce((a,r)=>t(r)>t(a)?r:a),o=t(s),i=Number(s.currentTime)||0;(!o||i%o/o>.25)&&n.forEach(a=>{a.currentTime=0})}function F(e,n){e.querySelectorAll("[data-m-loop]").forEach(t=>t.classList.toggle("is-m-paused",n)),e.matches("[data-m-loop]")&&e.classList.toggle("is-m-paused",n)}function V(e){let n=R(e);if(n.querySelector(":scope > .loop-pause"))return;let t=document.createElement("button");t.type="button",t.className="loop-pause m-own";let s=o=>{t.innerHTML=o?Q:z,t.setAttribute("aria-label",\`\${o?"Play":"Pause"} animation\`),t.title=t.getAttribute("aria-label"),t.classList.toggle("is-paused",o)};s(!1),getComputedStyle(n).position==="static"&&(n.style.position="relative"),n.append(t),t.__show=s}function Z(){let e=[...document.querySelectorAll("[data-m-loop]")].filter(t=>!t.__mLoop);if(!e.length||S()||matchMedia("(max-width: 639px)").matches)return;let n=new IntersectionObserver(t=>t.forEach(s=>s.target.classList.toggle("is-m-off",!s.isIntersecting)),{rootMargin:"48px"});e.forEach(t=>{t.__mLoop=!0,n.observe(t),V(t),P(t).addEventListener("pointerenter",s=>{s.pointerType!=="touch"&&O(t)}),P(t).addEventListener("focusin",s=>{s.target.closest(".loop-pause")||O(t)})})}document.addEventListener("click",e=>{let n=e.target.closest(".loop-pause");if(!n)return;let t=n.parentElement;if(n.classList.contains("m-own")){let s=!n.classList.contains("is-paused");n.__show(s),F(t,s),t.querySelectorAll("[data-ui]").forEach(o=>{try{s?o.__ui?.pause():o.__ui?.resume()}catch{}})}else F(t,n.classList.contains("is-paused"))});document.addEventListener("click",e=>{let n=e.target.closest(".m-switch");!n||e.defaultPrevented||n.setAttribute("aria-checked",String(n.getAttribute("aria-checked")!=="true"))});var J="[data-enter-media], .hero__bg, .hero__media, .hero__stage, .hero__art, .hero__window, .hero-visual, .ly-collage",K="h1 ~ *, :has(> h1) ~ *, :has(~ h1)",ee="p, dl, ul, ol, a, button, img, picture, video, figure, blockquote, h2, h3, .pill, .btn";function te(e){if(e.matches("[data-ly-letters], [data-enter-whole]")||e.querySelector(".ly-word, .ly-pic, .ly-mark, svg, img"))return null;let n=document.createDocumentFragment();n.append(...e.childNodes);let t=n.cloneNode(!0),s=[],o=u=>[...u.childNodes].forEach(l=>{if(l.nodeType===1)return o(l);if(l.nodeType!==3)return;let h=document.createDocumentFragment();l.textContent.split(/(\\s+)/).forEach(c=>{if(!c)return;if(/^\\s+$/.test(c)){h.append(c);return}let d=document.createElement("span"),f=document.createElement("span");d.className="m-w",f.className="m-w__in",f.textContent=c,d.append(f),h.append(d),s.push(d)}),l.replaceWith(h)});o(t);let i=e.hasAttribute("aria-label");i||e.setAttribute("aria-label",n.textContent.replace(/\\s+/g," ").trim()),e.append(t),e.querySelectorAll(".m-w").forEach(u=>u.setAttribute("aria-hidden","true"));let a=[],r=null;return s.forEach(u=>{let l=u.getBoundingClientRect().top;(r===null||Math.abs(l-r)>3)&&(a.push([]),r=l),a[a.length-1].push(u.firstChild)}),{lines:a,restore(){e.replaceChildren(n),i||e.removeAttribute("aria-label")}}}function ne(e,n,t){let s=[],o=i=>{if(i===n||i.contains(n)||s.includes(i)||i.matches("img, picture, video, canvas, .frame__img")||t.includes(i)||t.some(r=>i.contains(r)))return;if(i.matches(".btn-row")){[...i.children].forEach(o);return}[...i.childNodes].some(r=>r.nodeType===3&&r.textContent.trim())||!i.children.length||i.matches(ee)?s.push(i):[...i.children].forEach(o)};return e.querySelectorAll(K).forEach(o),s.filter(i=>!i.closest('[aria-hidden="true"]')&&!s.some(a=>a!==i&&a.contains(i))).sort((i,a)=>i.compareDocumentPosition(a)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)}function se(){let e=document.querySelector('.hero[data-enter]:not([data-enter="off"])');if(!e||e.classList.contains("is-entered")||e.classList.contains("is-entering"))return;let n=(c=!1)=>{c&&e.classList.add("is-still"),e.classList.add("is-entered")},t=()=>setTimeout(n,1150);if(!b.classList.contains("m-enter")||S()||I()||e.getBoundingClientRect().bottom<0)return n(!0);if(b.classList.contains("m-enter-done"))return t();let s=e.querySelector("h1");if(!s)return n(!0);let o=[...e.querySelectorAll(J)].filter((c,d,f)=>!f.some(v=>v!==c&&v.contains(c))),i=ne(e,s,o),a="cubic-bezier(.22, 1, .36, 1)",r=[],u=null,l=!1,h=()=>{l||(l=!0,r.forEach(c=>{try{c.cancel()}catch{}}),u?.restore(),e.classList.remove("is-entering"),n())};Promise.race([document.fonts?.ready??Promise.resolve(),new Promise(c=>setTimeout(c,250))]).then(()=>{if(b.classList.contains("m-enter-done")&&!e.classList.contains("is-entering"))return l=!0,t();u=te(s),e.classList.add("is-entering");let c=u?u.lines:[[s]],d=Math.min(80,240/Math.max(1,c.length-1));c.forEach((p,g)=>p.forEach(m=>r.push(m.animate(u?[{transform:"translateY(calc(100% + .2em))"},{transform:"none"}]:[{transform:"translateY(.35em)",opacity:0},{transform:"none",opacity:1}],{duration:700,delay:80+g*d,easing:a,fill:"both"}))));let f=80+(c.length-1)*d+220,v=0;i.forEach(p=>{let m={duration:520,delay:!!(p.compareDocumentPosition(s)&Node.DOCUMENT_POSITION_FOLLOWING)?40:f+Math.min(v++,6)*60,easing:a,fill:"both"};r.push(p.animate([{opacity:0},{opacity:1}],m),p.animate([{transform:"translateY(12px)"},{transform:"none"}],{...m,composite:"add"}))}),r.push({finished:new Promise(p=>setTimeout(p,1150)),cancel(){}}),Promise.all(r.map(p=>p.finished)).then(h,h)}).catch(h),setTimeout(h,2400)}function k(){if(b.dataset.motion==="off"){b.classList.add("m-enter-done");return}b.hasAttribute("data-motion")||b.setAttribute("data-motion","");try{se()}catch(e){console.warn("motion.js: enter",e),document.querySelector(".hero[data-enter]")?.classList.add("is-entered")}try{Y()}catch(e){console.warn("motion.js: nav",e)}try{j()}catch(e){console.warn("motion.js: tabs",e)}try{U()}catch(e){console.warn("motion.js: counts",e)}try{Z()}catch(e){console.warn("motion.js: loops",e)}}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",k,{once:!0}):k();var re=0;function $(e,n,t){let s=e.matches("h1, h2, .mo-lt__type")?e:e.querySelector(".mo-lt__type, h1, h2");if(!s)return{};if(e.classList.add("mo-lt"),t.reduced()||t.coarse()||typeof SVGFEDisplacementMapElement>"u")return{};let o=t.clamp(+n.strength||1,.3,1.6),i=t.clamp(+n.radius||.3,.1,.6),a="http://www.w3.org/2000/svg",r=\`mo-lt-\${++re}\`,u=document.createElementNS(a,"svg");u.setAttribute("width","0"),u.setAttribute("height","0"),u.setAttribute("aria-hidden","true"),u.style.cssText="position:absolute;pointer-events:none",u.innerHTML=\`<filter id="\${r}" x="-5%" y="-20%" width="110%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.013" numOctaves="1" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter>\`,document.body.append(u);let l=u.querySelector("feTurbulence"),h=u.querySelector("feDisplacementMap"),c=0,d=0,f=!1,v=0,p=0,g=!1,m=0,x=.5,_=1,w=1,B=()=>{let y=Math.min(44,c)*o;if(y<.6)return f&&(s.style.filter="",f=!1),!1;h.setAttribute("scale",y.toFixed(1));let E=.006+(x-.5)*.002,L=.013+Math.sin(m/700)*.003;return l.setAttribute("baseFrequency",\`\${E.toFixed(4)} \${L.toFixed(4)}\`),f||(s.style.filter=\`url(#\${r})\`,f=!0),!0},T=y=>{d=0,m=y,c*=.93,B()?d=requestAnimationFrame(T):c=0},C=y=>{let E=s.getBoundingClientRect();_=E.width,w=E.height;let L=y.clientX-E.left,N=y.clientY-E.top;if(!(L>-_*.04&&L<_*1.04&&N>-w*.2&&N<w*1.2)){g=!1;return}if(x=t.clamp(L/_),g){let D=Math.hypot(y.clientX-v,y.clientY-p);c=Math.min(44,c+Math.min(9,D*.3)*(.5+i))}v=y.clientX,p=y.clientY,g=!0,d||(d=requestAnimationFrame(T))},q=()=>{g=!1};return e.addEventListener("pointermove",C,{passive:!0}),e.addEventListener("pointerleave",q),{destroy(){e.removeEventListener("pointermove",C),e.removeEventListener("pointerleave",q),d&&cancelAnimationFrame(d),s.style.filter="",u.remove()}}}$(document.querySelector("h1"),{strength:.3},{reduced:()=>matchMedia("(prefers-reduced-motion:reduce)").matches,coarse:()=>matchMedia("(pointer:coarse)").matches,clamp:(e,n=0,t=1)=>Math.max(n,Math.min(t,e))});})();

const $=selector=>document.querySelector(selector);
const all=selector=>Array.from(document.querySelectorAll(selector));
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
const play='<svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" /> </svg>',again='<svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /> <path d="M3 3v5h5" /> </svg>',check='<svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="M20 6 9 17l-5-5" /> </svg>',copyIcon='<svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <rect width="14" height="14" x="8" y="8" rx="2" ry="2" /> <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /> </svg>';
const execution=$('#run'),area=$('#content'),issue=$('.issue'),dialog=$('dialog'),detail=$('#detail'),notice=$('#notice');
const input={repository:'demo/repopilot',event_name:'issue_comment',event_action:'created',subject_number:42,subject_title:'Windows CI cache path fails after checkout',body:'@repopilot investigate the Windows CI cache failure; Ubuntu succeeds.'};
const workflow="name: test\\nsteps:\\n  - uses: actions/cache@v4\\n    with:\\n      path: .cache/models";
const offline=location.protocol==='file:';
const recorded=null;
let data=null,current=0,timer,loading=false;
const menu=[
 ['接收事件','公开演示从固定的 Issue 评论开始。正式 Webhook 入口会校验签名、检查仓库与发送者，并用投递 ID 过滤重复事件。'],
 ['保存任务','每次运行都会创建独立的 Ticket。本地 Worker 通过 Durable Objects 和 SQLite 保存会话与任务状态，进程中断后可以继续处理。'],
 ['收集证据','Agent 只能读取仓库。它核对 Issue、CI 检查结果、工作流文件、代码搜索结果和关联 Issue，再生成结构化诊断。'],
 ['模拟审批','正式写入需要人工审批。审批绑定操作内容的哈希值，写入前需再次核验。本演示由模拟审批人自动批准。'],
 ['交付评论','审批通过后，事务发件箱负责交付。重试时先检查远端是否已有同一条评论。本演示只把评论写入模拟仓库。']
];
function kv(parent,key,value){
 if(value===undefined||value===null)return;
 const line=el('div',null,'kv');line.append(el('span',key),el('code',String(value)));parent.append(line)
}
function modal(name){$('#modal-title').textContent=name;detail.replaceChildren();dialog.showModal();dialog.scrollTop=0}
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)dialog.close()}};
$('#guide').onclick=()=>{
 modal('演示说明');
 detail.append(el('h3','仓库协作 Agent'),el('p','RepoPilot 从 GitHub 评论中接收任务，检索仓库证据并生成回复。只有审批通过，系统才会把评论送入交付队列。'),
 el('h3','如何体验'),el('p',offline?'点击“回放示例”，查看一次已保存的公开演示记录。离线回放不会发起网络请求。':'点击“运行演示”，系统会为 Issue #42 创建独立任务。运行结束后，可查看诊断依据、复制回复草稿或核对交付回执。点击流程节点可查看对应数据。'),
 el('h3','数据与权限'),el('p','公开演示使用固定数据和模拟审批，不调用在线大模型，也不会修改 GitHub。本地演示需要使用 local-demo 模型和模拟仓库配置。'));
 kv(detail,'真实 GLM 对照','50 题各两轮，原提示 72/100，候选 95/100');kv(detail,'离线评测','22 / 22 条固定用例通过');kv(detail,'只读工具','5 个');kv(detail,'自动化测试','126 项通过');kv(detail,'合成证据检查','12 / 12，含 3 条证据不足');kv(detail,'模拟并发','两轮各 32 路，每轮仅 1 次 POST');
 const link=el('a','查看真实 GLM 评测报告');link.href='https://github.com/MeandmySandcastle/repopilot/blob/main/docs/glm-prompt-trial.md';link.style.color='inherit';detail.append(link)
};
$('#compare').onclick=async()=>{
 modal('证据对照 · README.md');
 const pane=el('div');detail.append(pane);pane.append(el('p','正在核对工具返回值…'));
 try{
 const resp=await fetch('/demo/api/evidence');if(!resp.ok)throw Error();
 const pairs=await resp.json();
 function draw(i){
 pane.replaceChildren();
 pane.append(el('p','同一条请求，README.md 里有安装命令时可以引用原文。文件缺失或内容被截断时，草稿应保留疑问。'));
 const row=el('div');row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:16px 0';
 ['完整文件','文件缺失','内容截断'].forEach((title,j)=>{const b=el('button',title);b.style.cssText='padding:8px 12px;border:1px solid #677165;border-radius:7px;color:inherit';if(j===i)b.style.cssText+=';background:#c3f886;color:#172219';b.setAttribute('aria-pressed',String(i===j));b.onclick=()=>draw(j);row.append(b)});
 const d=pairs[i];pane.append(row);kv(pane,'工具返回',d.input);kv(pane,'证据条数',d.draft.evidence.length);
 pane.append(el('h3',d.draft.evidence.length?'引用原文':'待核实'),el('pre',d.draft.reply_draft),el('p','这里运行仓库中的 groundedDraft，输入为合成工具响应。不会调用 GLM、发起审批或写入 GitHub。'));
 }
 draw(0)
 }catch{pane.replaceChildren(el('p','暂时无法读取证据示例，请稍后重试。'))}
};
function stepInfo(i){
 const [name,desc]=menu[i];modal(name);detail.append(el('p',desc));
 if(i===0){kv(detail,'事件',input.event_name);kv(detail,'仓库',input.repository);kv(detail,'投递 ID',data?.ingestion?.deliveryId)}
 if(!data&&i>0){detail.append(el('p',loading?'正在等待执行回执。':'运行后可查看这一步的记录。'));return}
 if(i===1&&data.mode==='sandbox')detail.append(el('p','本次运行使用独立沙盒，任务仅在当前请求内有效。'));
 if(i===1){for(const [key,v] of Object.entries({'Ticket':data.ticket.ticket_id,'Operation':data.ticket.operation_id,'状态':data.ticket.state,'尝试次数':data.ticket.attempt_count}))kv(detail,key,v)}
 if(i===2){(data.draft.evidence||[]).forEach(it=>kv(detail,it.reference,local(it.finding)))}
 if(i===3){const a=data.approval?.approval;kv(detail,'审批结果',a?.status);kv(detail,'审批人',a?.decided_by);kv(detail,'内容哈希',a?.action_hash);kv(detail,'回复草稿',data.draft.reply_draft)}
 if(i===4){const box=data.delivery.outbox;kv(detail,'状态',box.status);kv(detail,'发件箱 ID',box.outbox_id);kv(detail,'尝试次数',box.attempt_count);kv(detail,'模拟评论数',data.delivery.fixtureCommentCount)}
}
all('[data-step]').forEach((b,i)=>b.onclick=()=>stepInfo(i));
function feedback(msg){
 const toast=$('#toast');(dialog.open?dialog:document.body).append(toast);toast.textContent=msg;
 clearTimeout(timer);timer=setTimeout(()=>{toast.textContent='';document.body.append(toast)},2300)
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);feedback('已复制到剪贴板')}
 catch{
 const ta=el('textarea');ta.value=text;ta.readOnly=true;(dialog.open?dialog:document.body).append(ta);
 ta.select();let ok=false;try{ok=document.execCommand('copy')}catch{}ta.remove();
 if(ok)feedback('已复制到剪贴板');else {if(!dialog.open)modal('请选中并复制');const pre=el('pre',text);detail.prepend(pre);window.getSelection().selectAllChildren(pre);feedback('请手动复制已选中的内容')}
 }
}
function copyLine(parent,title,text){
 const line=el('div',null,'copyline'),b=el('button');b.innerHTML=copyIcon+'复制';b.onclick=()=>copy(text);line.append(el('h3',title),b);parent.append(line)
}
$('#copyCode').onclick=()=>copy(workflow);
$('#raw').onclick=()=>{
 modal(data?'运行数据':'事件输入');const txt=JSON.stringify(data||input,null,2);
 copyLine(detail,'JSON',txt);detail.append(el('pre',txt))
};
const terms=new Map([
 ['Observed repository evidence for #42','Windows 检查失败。下面是从检查记录中提取的原文。'],
 ['The reported behavior has not been reproduced in an independent environment.','尚未在独立环境复现该故障。'],
 ['Review the quoted evidence before proposing a change.','核对检查记录和工作流配置后，再提出修改建议。'],
 ['#42 Windows CI cache path fails after checkout is associated with a failing Windows CI cache path while the Linux check succeeds.','Windows 在检出代码后找不到缓存，Ubuntu 的同一项检查通过。两端对缓存路径分隔符的处理存在差异。'],
 ['The issue reports a Windows failure after checkout.','Issue 记录显示，Windows 在检出代码后报错。'],
 ['The workflow configures the model cache at .cache/models.','工作流中配置的模型缓存目录为 .cache/models。'],
 ['The Windows check fails on a Unix-style cache separator while Ubuntu succeeds.','Windows 检查报告了 Unix 风格的路径分隔符错误，Ubuntu 检查通过。'],
 ['Normalize the cache path for Windows and Linux.','统一 Windows 和 Linux 的缓存路径处理逻辑。'],
 ['Run the workflow on both operating systems before posting a final fix.','提交修复前，在两个系统上分别重跑工作流。'],
 ['The proposed path change has not been executed against a real Windows runner.','仍需在真实 Windows 环境中验证路径修改。']
]);
function local(t){return terms.get(t)||t}
function report(){
 const d=data.draft;
 area.append(el('h3','诊断摘要'),el('p',local(d.summary),'text'));
 (d.evidence||[]).forEach(item=>{
 const box=el('details'),s=el('summary');box.open=item.reference.endsWith('checks/main');s.append(el('code',item.reference));box.append(s,el('p',local(item.finding)));area.append(box)
 });
 for(const [name,items] of [['验证建议',d.next_steps],['待确认事项',d.unknowns]]){
 if(!items?.length)continue;
 const box=el('details');box.append(el('summary',name));items.forEach(t=>box.append(el('p',local(t))));area.append(box)
 }
 if(d.reply_draft){copyLine(area,'回复草稿',d.reply_draft);area.append(el('div',d.reply_draft,'reply'))}
}
function receipt(){
 const a=data.approval?.approval,t=data.ticket,o=data.delivery.outbox;
 area.append(el('h3',o.status==='delivered'?'评论已交付至模拟仓库':'交付状态'),el('p','审批与写入均在演示环境中完成，真实 GitHub 仓库不受影响。','text'));
 for(const [k,v] of Object.entries({'Ticket':t.ticket_id,'Operation':t.operation_id,'模拟审批':a?.status,'审批人':a?.decided_by,'Outbox':o.status,'尝试次数':o.attempt_count,'模拟评论数':data.delivery.fixtureCommentCount,'内容哈希':a?.action_hash}))kv(area,k,v)
}
function show(i){
 current=i;
 all('[data-view]').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
 area.replaceChildren();
 if(!i){area.append(issue);return}
 if(data){if(i===1)report();else receipt();return}
 const names=i===1?['诊断报告','运行后，报告会列出判断依据、验证建议和可复制的回复草稿。']:['交付回执','完成模拟审批和写入后，可核对任务编号、操作记录和发件箱状态。'];
 area.append(el('h3',names[0]),el('p',names[1],'text'));
 const rows=i===1?[['输入','demo/repopilot #42'],['检查项','windows-latest / ubuntu-latest'],['工作流','.github/workflows/test.yml'],['访问权限','只读']]:[['目标仓库','demo/repopilot'],['操作','github.comment'],['审批方式','模拟审批'],['发布范围','仅限本次演示']];
 rows.forEach(([k,v])=>kv(area,k,v));
 const launch=el('button','', 'btn');launch.innerHTML=play+'<span>'+(loading?'等待结果':offline?'回放示例':'运行演示')+'</span>';launch.style.marginTop='18px';launch.disabled=loading;launch.onclick=start;area.append(launch)
}
all('[data-view]').forEach((b,i)=>b.onclick=()=>show(i));
function state(message,style='',bar=''){
 $('#status').textContent=message;$('#status').className=style;
 notice.textContent=bar;notice.className=style;
}
function progress(n){
 $('#count').textContent=n+' / 5';$('#count').className=n===5?'ok':'';
 all('[data-step]').forEach((b,i)=>{b.classList.toggle('done',i<n);b.querySelector(':scope > svg')?.remove();b.insertAdjacentHTML('beforeend',i<n?check:'<svg aria-hidden="true" class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <path d="m9 18 6-6-6-6" /> </svg>')})
}
async function start(){
 if(loading)return;
 loading=true;data=null;execution.disabled=true;execution.querySelector('span').textContent=offline?'正在回放':'运行中…';
 progress(0);show(0);state('等待回执','busy',offline?'正在加载已保存的示例。':'正在运行 Issue #42，等待服务器返回诊断和交付记录。');
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),30000);
 try{
 let result;
 if(offline)result=recorded;
 else{
 const r=await fetch('/demo/api/run',{method:'POST',signal:abort.signal});
 if(!r.ok)throw new Error(String(r.status));
 result=await r.json()
 }
 if(!['local-demo','sandbox'].includes(result?.mode)||!result?.ticket?.ticket_id||!result?.draft?.summary||!Array.isArray(result.draft.evidence)||!result.delivery?.outbox?.status)throw new Error('format');
 data=result;
 const sandbox=result.mode==='sandbox';
 $('#env').textContent=sandbox?'独立沙盒':offline?'本地回放':'模拟仓库';
 $('[data-step="1"] small').textContent=sandbox?'Session Ticket':'Durable Ticket';
 const done=result.delivery.outbox.status==='delivered';
 progress(done?5:result.approval?.approval?.status==='approved'?4:3);
 state(offline?'记录回放':done?'执行完成':'等待交付',done?'good':'',offline?'历史记录回放 · 本次未发起请求':sandbox?'沙盒诊断完成，模拟评论仅保留在本次会话中。':done?'诊断完成，评论已投递到模拟仓库。':'诊断完成，评论尚未交付。');
 show(1);
 if(!dialog.open&&$('.viewer').getBoundingClientRect().top>innerHeight*.45)$('.viewer').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
 }catch(e){
 data=null;progress(0);show(0);const reason=abort.signal.aborted?'请求超时':e.message==='format'?'返回记录不完整':'暂时无法获取结果';
 state('运行失败','bad',reason+'，请稍后重试。')
 }finally{
 clearTimeout(timeout);loading=false;execution.disabled=false;
 execution.innerHTML=again+'<span>'+(offline?'再次回放':data?'再次运行':'重新尝试')+'</span>'
 }
}
execution.onclick=start;
if(offline){$('#mode').textContent='离线回放，不访问网络';$('#env').textContent='本地回放';execution.querySelector('span').textContent='回放示例';state('历史示例')}

// A wireframe landscape drawn from a height field. No external resources or animation loop.
function drawRidge(){
 const cv=$('#ridge'),ctx=cv.getContext('2d');
 if(!ctx)return;
 const width=cv.clientWidth,height=cv.clientHeight,d=Math.min(devicePixelRatio||1,2);
 if(!width||!height)return;
 cv.width=width*d;cv.height=height*d;ctx.scale(width*d/800,height*d/310);
 const tau=Math.PI*2;
 const glow=ctx.createRadialGradient(470,165,0,470,165,285);
 glow.addColorStop(0,'#96bc5015');glow.addColorStop(1,'#8ed85000');ctx.fillStyle=glow;ctx.fillRect(0,0,800,310);
 let seed=932;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<480;i++){const x=rand()*800,y=rand()*275+10;ctx.fillStyle='rgba(198,235,160,'+rand()*.44+')';ctx.fillRect(x,y,1.2,1.2)}
 for(let x=35;x<790;x+=88){for(let y=43;y<285;y+=70){
 ctx.fillStyle='#d5f99a36';ctx.fillRect(x-3,y,6,.7);ctx.fillRect(x,y-3,.7,6)
 }}
 const gauss=(n,w)=>Math.exp(-(n*n)/(w*w));
 function point(i,j){
 const z=j/54, x=i*6.6-74+(z-.5)*(i*2.5-228);
 const h=150*gauss(x-484+92*(z-.28),99)*gauss(z-.29,.29)
 +82*gauss(x-262-45*z,92)*gauss(z-.55,.27)
 +90*gauss(x-698+90*z,125)*gauss(z-.68,.29)
 +31*gauss(x-460,67)*gauss(z-.81,.14);
 const f=9*Math.sin(.036*x+z*7)+6*Math.sin(.069*x-z*9)+2*Math.sin(.17*x-z*11)+10*Math.sin(.015*x+z*14);
 return [x,169+z*133-h-f*(.28+h*.007),h]
 }
 let prev;
 for(let j=0;j<=54;j++){
 const row=Array.from({length:151},(_,i)=>point(i,j));
 ctx.beginPath();row.forEach(([x,y])=>ctx.lineTo(x,y));ctx.lineTo(990,430);ctx.lineTo(-200,430);ctx.closePath();ctx.fillStyle='#10120f';ctx.fill();
 const fade=Math.min(1,(56-j)/18);
 for(let i=0;i<row.length-1;i++){
 const [x,y,h]=row[i];if(x< -10||x>810)continue;
 ctx.strokeStyle='rgba(191,240,125,'+Math.min(.95,(.16+h/185)*fade)+')';
 ctx.lineWidth=.95;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(row[i+1][0],row[i+1][1]);ctx.stroke();
 if(prev){ctx.strokeStyle='rgba(195,248,134,'+(.105+h/360)*fade+')';ctx.lineWidth=.74;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(prev[i][0],prev[i][1]);ctx.stroke()}
 }
 prev=row
 }
 const grad=ctx.createLinearGradient(0,205,0,308);grad.addColorStop(0,'#0f0f0f00');grad.addColorStop(1,'#0f0f0f');ctx.fillStyle=grad;ctx.fillRect(0,205,800,106);
 function dot(x,y,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()}
 const places=[point(54,29),point(82,15),point(107,31)];
 for(const [i,[x,y]] of places.entries()){
 const n=i===1?30:20;
 const halo=ctx.createRadialGradient(x,y,0,x,y,n);
 halo.addColorStop(0,'#c7ff93a0');halo.addColorStop(1,'#bcff7100');dot(x,y,n,halo);
 ctx.beginPath();ctx.arc(x,y,i===1?10:7,0,tau);ctx.lineWidth=1;ctx.strokeStyle='#defe9ca6';ctx.stroke();
 dot(x,y,i===1?4:3,'#eaffc2')
 }
}
drawRidge();new ResizeObserver(drawRidge).observe($('.terrain'));
</script>
</body></html>
`;
