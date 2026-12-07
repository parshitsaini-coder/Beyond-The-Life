export const T = {
  ink950: "#16150f", charcoal: "#252422", ink: "#403d39", cream: "#fffcf2",
  amber: "#fca311", sky: "#98c1d9", mist: "#c0d6df", coral: "#ff7a5c",
  accents: { Goals: "#ffb340", Daily: "#ff7a7a", Water: "#4dd0ff", Money: "#3ddc97", Fitness: "#ff8a3d", Story: "#c58bff", Analytics: "#5eead4", Friends: "#ff7ad9" },
  ease: [0.22, 1, 0.36, 1],
};

export const LANDING_CSS = `
.btl-landing{--ink-950:${T.ink950};--charcoal:${T.charcoal};--cream:${T.cream};--amber:${T.amber};--sky:${T.sky};
  --bg-hero:linear-gradient(180deg,#16150f,#252422);--bg-section:${T.cream};--text-hi:${T.cream};--text-mid:rgba(255,252,242,.72);
  --accent:var(--amber);--accent-glow:rgba(252,163,17,.35);--card-radius:28px;--chip-radius:999px;
  --btn-primary-bg:var(--amber);--btn-primary-bg-hover:#ffb52e;
  position:fixed;inset:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;
  scroll-behavior:smooth;font-family:Inter,system-ui,sans-serif;color:var(--text-hi);background:var(--ink-950)}
.btl-landing *{box-sizing:border-box}
.btl-landing :focus-visible{outline:3px solid var(--amber);outline-offset:3px}
.btl-landing .skip{position:absolute;left:-999px;top:8px;z-index:100;background:var(--amber);color:#16150f;padding:8px 14px;border-radius:999px;font-weight:700}
.btl-landing .skip:focus{left:8px}
.btl-landing h1,.btl-landing h2{font-family:Poppins,Inter,sans-serif;font-weight:800;letter-spacing:-.03em;margin:0}
.btl-landing .mono{font-family:'JetBrains Mono',monospace}
.btl-landing .serif{font-family:'Playfair Display',serif;font-style:italic;font-weight:700}
.btl-landing .hl{background:linear-gradient(90deg,#fca311,#ff7a5c);-webkit-background-clip:text;background-clip:text;color:transparent}
.btl-landing .btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:0 24px;border-radius:999px;font-weight:700;font-size:15px;border:0;cursor:pointer;transition:transform .25s cubic-bezier(.22,1,.36,1),background .2s,box-shadow .2s}
.btl-landing .btn:active{transform:scale(.96)}
.btl-landing .btn-primary{background:var(--btn-primary-bg);color:#16150f;box-shadow:0 10px 30px var(--accent-glow)}
.btl-landing .btn-primary:hover{background:var(--btn-primary-bg-hover);transform:translateY(-2px)}
.btl-landing .btn-ghost{background:rgba(255,252,242,.08);color:var(--cream);box-shadow:inset 0 0 0 1px rgba(255,252,242,.28)}
.btl-landing .btn-ghost:hover{background:rgba(255,252,242,.16)}
.btl-landing .btn[disabled]{opacity:.7;cursor:progress}
.btl-landing .aurora{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.btl-landing .blob{position:absolute;width:70vmax;height:70vmax;border-radius:50%;animation:btl-drift 28s ease-in-out infinite alternate}
@keyframes btl-drift{to{transform:translate3d(8vw,6vh,0) scale(1.12)}}
@keyframes btl-spin{to{transform:rotate(360deg)}}
@keyframes btl-flight{0%{transform:translate(-46vw,34vh) rotate(-24deg);opacity:0}8%{opacity:1}34%,100%{transform:translate(0,0) rotate(0);opacity:1}38%{opacity:1}}
@keyframes btl-hit{0%,30%{transform:scale(.9);opacity:0}34%{opacity:.8}60%,100%{transform:scale(1.7);opacity:0}}
@keyframes btl-shake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
@keyframes btl-fill{from{stroke-dashoffset:var(--c)}}
@keyframes btl-rise{from{opacity:0;transform:translateY(28px)}}
.btl-landing .rise{animation:btl-rise .9s cubic-bezier(.22,1,.36,1) both}
.btl-landing .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px}
.btl-landing .fcard{contain:content;border-radius:var(--card-radius);padding:28px;background:#fff;border:1px solid rgba(37,36,34,.1);transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s}
.btl-landing .fcard:hover{transform:translateY(-6px);box-shadow:0 24px 50px rgba(37,36,34,.14)}
.btl-landing .bar-btn{background:none;border:0;color:inherit;cursor:pointer;font:inherit;min-height:44px;padding:0 12px;border-radius:999px}
.btl-landing .bar-btn:hover{background:rgba(255,252,242,.1)}
@media (prefers-reduced-motion:reduce){.btl-landing,.btl-landing *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
html[data-anim-off~="all"] .btl-landing .blob,html[data-anim-off~="all"] .btl-landing .rise{animation:none!important}
`;
