const S = ".btl-landing";
export const FX_CSS = `
${S} .splash{position:fixed;inset:0;z-index:20;border:0;background:#252422;color:#fffcf2;display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center;font:800 28px Poppins,sans-serif}
${S} main>header{position:relative}
${S} .sky{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1}
${S} .aurora{position:absolute;width:70%;aspect-ratio:1;left:-10%;top:-20%;background:radial-gradient(circle,#fca31155,transparent 65%);animation:drift 12s ease-in-out infinite alternate}
${S} .aurora.two{left:45%;top:30%;background:radial-gradient(circle,#98c1d955,transparent 65%);animation-delay:-6s}
${S} .sky b{position:absolute;bottom:0;width:4px;height:4px;border-radius:50%;background:#fca311;animation:rise linear infinite}
${S} .word{display:inline-block;margin-right:.22em}
${S} .marquee{overflow:hidden;padding:20px 0;mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
${S} .track{display:flex;width:max-content;animation:slide 28s linear infinite;margin:8px 0}
${S} .rev{animation-direction:reverse}${S} .marquee:hover .track{animation-play-state:paused}
${S} .track span{border:2px solid;border-radius:999px;padding:8px 24px;margin-right:16px;white-space:nowrap}
${S} .scene{grid-column:1/-1;min-height:220px;border-radius:28px;background:linear-gradient(145deg,#403d39,#252422);color:#fffcf2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;overflow:hidden}
${S} .paused *{animation-play-state:paused!important}
${S} .task{width:min(280px,100%);display:flex;gap:12px;align-items:center}
${S} .task i{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;color:#252422;font-style:normal}
${S} .clock{width:150px;height:150px;border:6px solid #fffcf2;border-radius:50%;position:relative}
${S} .hand{position:absolute;left:67px;bottom:69px;width:5px;height:58px;transform-origin:bottom;animation:spin 4s linear infinite}
${S} .hand.slow{height:40px;background:#fffcf2;animation-duration:48s}
${S} .bottle{width:100px;height:180px;border:4px solid #fffcf2;border-radius:30px;position:relative;overflow:hidden}
${S} .wave{position:absolute;width:240px;height:240px;left:-72px;top:70px;border-radius:42%;background:#4dd0ffaa;animation:spin 6s linear infinite}
${S} .w2{top:80px;animation-duration:9s}
${S} .bottle b{position:absolute;bottom:0;width:8px;height:8px;border-radius:50%;background:#fffcf2;animation:bubble 3s ease-in infinite}
${S} .coin{animation:flip 2.5s linear infinite;transform-box:fill-box;transform-origin:center}
${S} .count{animation:count 10s linear infinite}
${S} .type{margin:0;white-space:nowrap;font:italic 20px 'Playfair Display',serif;animation:type 1.2s steps(22) both}
${S} .heat{display:grid;grid-template-columns:repeat(12,1fr);gap:5px;width:min(320px,100%)}
${S} .heat i{aspect-ratio:1;border-radius:4px;animation:wave 2.4s ease-in-out infinite alternate}
${S} .vs{display:flex;gap:24px;align-items:center}
${S} .vs span{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;color:#252422;font-weight:800}
${S} .vs span:nth-child(2){color:#fca311;font-size:36px}
${S} #login{position:relative;overflow:hidden}
${S} #login::before{content:"";position:absolute;width:700px;height:700px;left:calc(50% - 350px);top:calc(50% - 350px);border-radius:50%;background:repeating-radial-gradient(circle,transparent 0 55px,#fffcf21a 56px 60px);animation:breathe 5s ease-in-out infinite alternate;pointer-events:none}
${S} #login .card{position:relative}
${S} .btn{position:relative;overflow:hidden}
${S} .btn::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,#fff8 50%,transparent 65%);transform:translateX(-100%)}
${S} .btn:hover::after{transform:translateX(100%);transition:transform .7s}
@keyframes drift{to{transform:translate(18%,14%) scale(1.2)}}
@keyframes rise{from{transform:none;opacity:0}20%{opacity:.8}to{transform:translateY(-80vh);opacity:0}}
@keyframes slide{to{transform:translateX(-50%)}}
@keyframes bubble{to{transform:translateY(-110px);opacity:0}}
@keyframes flip{to{transform:rotateY(360deg)}}
@keyframes count{from{stroke-dashoffset:0}to{stroke-dashoffset:100}}
@keyframes type{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
@keyframes wave{from{opacity:.15;transform:scale(.7)}to{opacity:1;transform:none}}
@keyframes breathe{to{transform:scale(1.15)}}
`;

export const CARD_CSS = `
${S} .hero{grid-template-columns:1fr 1fr;min-height:min(640px,calc(100% - 70px));padding-block:32px}
${S} h1{font-size:clamp(34px,4.6vw,62px)}
${S} .hero p{max-width:440px;font-size:16px}
${S} .target{max-width:340px}
${S} h2{font-size:clamp(26px,3vw,40px);text-align:center;margin-bottom:32px}
${S} .light{padding:64px 0}
${S} .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
${S} .fx-wrap{min-width:0}
${S} .fx{position:relative;height:100%;padding:2px;overflow:hidden;border-radius:24px;box-shadow:0 18px 40px #25242233}
${S} .fx:hover{box-shadow:0 24px 60px var(--c)}
${S} .fx::before{content:"";position:absolute;inset:-60%;background:conic-gradient(transparent 55%,var(--c),#fffcf2,transparent 85%);animation:spin 4s linear infinite}
${S} .fx-in{position:relative;height:100%;border-radius:22px;padding:22px;background:#252422;color:#fffcf2;overflow:hidden}
${S} .fx-in::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(240px circle at var(--x,50%) var(--y,0),var(--c),transparent 70%);opacity:0;transition:opacity .3s}
${S} .fx:hover .fx-in::after{opacity:.2}
${S} .fx h3{font-size:22px;margin-bottom:6px;color:var(--c)}
${S} .fx p{margin:0}
${S} .fx ul{padding-left:18px;font-size:14px}
${S} .fx .scene{min-height:200px;border-radius:18px;transition:transform .4s}
${S} .fx:hover .scene{transform:scale(1.04)}
${S} .fx .gifs{margin-top:12px}
${S} .paused .fx::before{animation-play-state:paused}
@media(max-width:820px){${S} .hero,${S} .grid{grid-template-columns:minmax(0,1fr)}${S} .target{max-width:240px}}
`;

export const WARP_CSS = `
.btl-landing .warp{position:fixed;inset:0;z-index:30;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px;color:#fffcf2;background:radial-gradient(circle,#4a3514,#252422 45%,#16150f)}
.btl-landing .warp h2,.btl-landing .warp p,.btl-landing .warp .link{position:relative;z-index:2;margin:6px 0}
.btl-landing .stage{position:relative;width:260px;height:260px;margin-bottom:16px;z-index:1}
.btl-landing .stage svg{position:absolute;inset:30px;width:200px;height:200px;overflow:visible}
.btl-landing .orbit{position:absolute;border:3px solid transparent;border-radius:50%;animation:spin linear infinite}
.btl-landing .streak{position:absolute;left:50%;top:50%;width:90px;height:2px;transform-origin:0 50%;animation:streak 1.6s ease-in infinite}
.btl-landing .shock{position:absolute;left:calc(50% - 60px);top:calc(50% - 160px);width:120px;height:120px;border:3px solid #fca311;border-radius:50%;pointer-events:none}
.btl-landing .spark{position:absolute;left:50%;top:calc(50% - 100px);width:9px;height:9px;border-radius:2px;pointer-events:none}
.btl-landing .sky{left:calc(50% - 50vw);right:auto;width:100vw;mask-image:linear-gradient(transparent,#000 18%,#000 65%,transparent)}
@keyframes streak{from{transform:rotate(var(--a)) translateX(60px) scaleX(.1);opacity:0}30%{opacity:1}to{transform:rotate(var(--a)) translateX(75vmax) scaleX(2);opacity:0}}
`;

export const ROW_CSS = `
.btl-landing .grid{grid-template-columns:minmax(0,1fr);gap:40px}
.btl-landing .fx-in{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:32px;align-items:center;padding:24px}
.btl-landing .fx-wrap:nth-child(even) .shot{order:2}
.btl-landing .shot{margin:0;min-width:0;border-radius:18px;overflow:hidden;background:#16150f;box-shadow:0 0 0 1px #fffcf226,0 20px 40px #0008}
.btl-landing .shot-bar{display:flex;align-items:center;gap:6px;padding:10px 14px;background:#35332f;font-size:12px}
.btl-landing .shot-bar i{width:10px;height:10px;border-radius:50%;background:var(--c)}
.btl-landing .shot-bar i:nth-child(2){opacity:.6}.btl-landing .shot-bar i:nth-child(3){opacity:.3}
.btl-landing .shot-bar span{margin-left:8px}
.btl-landing .shot img{display:block;width:100%;height:auto}
.btl-landing .shot-body{display:grid;grid-template-columns:44px minmax(0,1fr)}
.btl-landing .shot-side{display:flex;flex-direction:column;align-items:center;gap:14px;padding-top:16px;background:#252422}
.btl-landing .shot-side b{width:20px;height:20px;border-radius:7px;background:#fffcf22b}
.btl-landing .shot .scene{min-height:260px;border-radius:0}
.btl-landing .info h3{font-size:30px}
.btl-landing .info .about{color:#d9d4c7;margin-top:10px}
@media(max-width:820px){.btl-landing .fx-in{grid-template-columns:minmax(0,1fr);gap:18px;padding:16px}.btl-landing .fx-wrap:nth-child(even) .shot{order:0}}
`;

export const NAV_CSS = `
.btl-landing .pill{display:flex;gap:6px;padding:5px;border-radius:999px;background:#fffcf20f;box-shadow:inset 0 1px 0 #fffcf240,0 8px 24px #0006}
.btl-landing .pill a.nl{position:relative;isolation:isolate;margin:0;padding:0 18px;gap:8px;min-height:44px;border-radius:999px;font-weight:600}
.btl-landing .pill a svg{transition:transform .35s}.btl-landing .pill a:hover svg{transform:rotate(-14deg) scale(1.3)}
.btl-landing .hot{position:absolute;inset:0;z-index:-1;border-radius:999px;background:#fffcf226;box-shadow:0 0 18px #fca31166}
.btl-landing .pill a.cta{color:#252422;overflow:hidden;background:linear-gradient(100deg,#fca311,#ffc04d,#ff8a5c,#fca311);background-size:300%;animation:flow 4s linear infinite}
.btl-landing .pill a.cta .hot{background:#fffcf255}
.btl-landing .foot{padding:48px 20px 120px;display:flex;flex-direction:column;align-items:center;gap:28px}
.btl-landing .word-mark{margin:0;display:flex;flex-wrap:wrap;justify-content:center;font:800 clamp(30px,6vw,68px) Poppins,sans-serif;perspective:600px}
.btl-landing .word-mark span{display:inline-block;cursor:default}
.btl-landing .word-mark b{display:inline-block;animation:glow 3s ease-in-out infinite}
.btl-landing .totop{display:flex;flex-direction:column;align-items:center;gap:8px;background:none;border:0;color:#fffcf2;font:600 14px Inter,sans-serif;cursor:pointer}
.btl-landing .dial{position:relative;width:64px;height:64px;display:grid;place-items:center;border-radius:50%;box-shadow:0 0 30px #fca31155}
.btl-landing .dial>svg:first-child{position:absolute;inset:0}
.btl-landing .dial>svg:last-child{animation:bob 1.4s ease-in-out infinite}
.btl-landing #login{background:radial-gradient(ellipse 50% 48% at 62% 50%,#fca3112e,transparent)}
@keyframes glow{0%,100%{color:#fffcf2;transform:none}50%{color:#fca311;transform:translateY(-6px)}}
@keyframes bob{50%{transform:translateY(-7px)}}
`;

export const BRAND_CSS = `
.btl-landing .brand{display:flex;align-items:center;gap:12px;padding:4px;background:none;border:0;border-radius:999px;color:#fffcf2;cursor:pointer;text-align:left}
.btl-landing .mark{position:relative;display:grid;place-items:center;width:54px;height:54px;border-radius:50%;overflow:hidden;box-shadow:0 0 22px #fca31166;animation:halo 2.4s ease-in-out infinite}
.btl-landing .mark::before{content:"";position:absolute;inset:-30%;background:conic-gradient(transparent 40%,#fca311,#ff7ad9,#4dd0ff,transparent 92%);animation:spin 3s linear infinite}
.btl-landing .mark svg{position:relative}
.btl-landing .orbit-dot{transform-origin:32px 32px;animation:spin 6s cubic-bezier(.65,0,.35,1) infinite}
.btl-landing .brand-text{display:flex;flex-direction:column;line-height:1.15}
.btl-landing .brand-text strong{display:flex;font:800 22px Poppins,sans-serif;letter-spacing:.04em}
.btl-landing .brand-text strong span{display:inline-block}
.btl-landing .brand-text small{margin:0;font-size:11px;font-weight:600;white-space:nowrap;color:transparent;background:linear-gradient(90deg,#d9d4c7,#fca311,#fffcf2,#d9d4c7);background-size:300%;background-clip:text;-webkit-background-clip:text;animation:flow 4s linear infinite}
@keyframes halo{50%{box-shadow:0 0 36px #fca311bb}}
@media(max-width:380px){.btl-landing .brand-text small{display:none}}
`;
