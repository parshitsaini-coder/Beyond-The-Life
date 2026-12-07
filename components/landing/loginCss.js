const L = ".btl-landing";
export const LOGIN_CSS = `
${L} .login-box{width:100%;max-width:420px;margin:auto;position:relative;z-index:1}
${L} .login-shell{position:relative;padding:2px;border-radius:30px;overflow:hidden;box-shadow:0 30px 80px #000a,0 0 70px #fca31133}
${L} .login-shell::before{content:"";position:absolute;inset:-60%;background:conic-gradient(transparent 50%,#fca311,#ff7ad9,#4dd0ff,transparent 90%);animation:spin 6s linear infinite}
${L} .login-shell .login{position:relative;max-width:none;border-radius:28px;padding:32px 28px;background:linear-gradient(160deg,#3a3732,#1c1b18 70%)}
${L} .login-shell .login::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(260px circle at var(--x,50%) var(--y,0),#fca31130,transparent 70%)}
${L} .login h2{font-size:30px;margin:14px 0 6px;text-align:center}
${L} .login p{margin:0 0 18px;color:#d9d4c7}
${L} .login p[role=status]{margin:8px 0 0}${L} .login p.err{color:#ffc2b8}
${L} .login .btn{width:100%;position:relative;z-index:1;min-height:54px;background:linear-gradient(100deg,#fca311,#ffc04d,#ff8a5c,#fca311);background-size:300%;animation:flow 5s linear infinite;box-shadow:0 10px 30px #fca31155}
${L} .login .g{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#252422;color:#fffcf2;font-size:16px}
${L} .login .link{position:relative;z-index:1}
${L} .chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:14px 0 4px;font-size:12px}
${L} .chips span{padding:4px 12px;border-radius:999px;background:#fffcf214}
${L} #login{padding:80px 20px;overflow:hidden;background:radial-gradient(ellipse at 65% 50%,#fca3112e,transparent 60%)}
${L} #login::before{display:none}
${L} .join{max-width:980px;margin:auto;display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
${L} .join h2{text-align:left;font-size:clamp(28px,3.4vw,42px)}
${L} .steps{list-style:none;padding:0;margin:0}
${L} .steps li{display:flex;gap:16px;padding:12px 0}
${L} .steps b{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#fca311;color:#252422}
${L} .steps small{margin:0}
${L} .orbitbox{position:relative;padding:44px 0}
${L} .ring{position:absolute;left:calc(50% - 270px);top:calc(50% - 270px);width:540px;height:540px;border:1px dashed #fffcf233;border-radius:50%;animation:spin 30s linear infinite;pointer-events:none}
${L} .ring i{position:absolute;width:14px;height:14px;border-radius:50%;box-shadow:0 0 18px currentColor;background:currentColor}
@keyframes flow{to{background-position:300% 0}}
@media(max-width:820px){${L} .join{grid-template-columns:minmax(0,1fr);gap:24px}}
`;
