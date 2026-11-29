// Isolated styles using the same style-element approach as the V2 homepage.
export const navbarStyles = `
.rn-header { position:relative; z-index:40; background:#faf7f2; color:#202820; border-bottom:1px solid #e2e0d7; font-family:var(--font-geist-sans,Arial),Arial,sans-serif; }
.rn-header *, .rn-header *::before, .rn-header *::after { box-sizing:border-box; }
.rn-header a { color:inherit; text-decoration:none; }
.rn-shell { max-width:1440px; min-height:82px; padding:12px clamp(16px,3vw,46px); margin-inline:auto; display:flex; align-items:center; justify-content:space-between; gap:14px; }
.rn-logo { font-size:clamp(2rem,3vw,2.65rem); font-weight:850; line-height:1; letter-spacing:-.09em; flex:none; }
.rn-logo span { color:#789b2a; }
.rn-desktop { display:none; align-items:center; gap:2px; border:1px solid #e5e3da; border-radius:999px; padding:5px; background:#fff; }
.rn-link { position:relative; display:flex; align-items:center; justify-content:center; gap:6px; min-height:44px; padding:10px clamp(9px,1vw,15px); white-space:nowrap; border-radius:999px; font-size:.78rem; font-weight:640; transition:background .2s,color .2s,transform .2s; }
.rn-link svg { width:17px; height:17px; flex:none; }
.rn-link[aria-current] { background:#e9efdc; color:#202820; }
.rn-account { display:none; align-items:center; gap:10px; flex:none; }
.rn-signin,.rn-join,.rn-toggle { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:46px; padding:11px 17px; border-radius:999px; font-size:.82rem; font-weight:720; white-space:nowrap; transition:background .2s,transform .22s,box-shadow .22s; }
.rn-signin { border:1px solid transparent; }
.rn-join { background:#d4f65a; border:1px solid #c5e54b; }
.rn-join svg { transition:transform .22s; width:17px; height:17px; }
.rn-toggle { color:inherit; background:#fff; border:1px solid #deded4; cursor:pointer; font-family:inherit; }
.rn-toggle[aria-expanded=true] { background:#e9efdc; }
.rn-menuIcon { position:relative; width:20px; height:20px; }
.rn-menuIcon i { position:absolute; left:1px; right:1px; height:1.7px; background:currentColor; border-radius:4px; top:6px; transition:transform .23s cubic-bezier(.2,.8,.2,1); }
.rn-menuIcon i+i { top:12px; }
.rn-toggle[aria-expanded=true] .rn-menuIcon i:first-child { transform:translateY(3px) rotate(45deg); }
.rn-toggle[aria-expanded=true] .rn-menuIcon i+i { transform:translateY(-3px) rotate(-45deg); }
.rn-mobile { padding:0 clamp(12px,4vw,40px) 16px; max-height:72dvh; overflow:auto; }
.rn-mobile[hidden] { display:none; }
.rn-mobileInner { display:grid; gap:3px; border:1px solid #e2e0d7; background:#fff; border-radius:24px; padding:14px; box-shadow:0 14px 34px #20282012; animation:rn-enter .25s cubic-bezier(.2,.8,.2,1) both; }
.rn-eyebrow { font-size:.68rem; font-weight:740; letter-spacing:.08em; color:#666e61; margin:4px 10px 8px; }
.rn-mobileLink { display:grid; grid-template-columns:auto 1fr auto; gap:12px; align-items:center; padding:6px 10px; min-height:52px; border-radius:15px; font-size:.95rem; font-weight:650; transition:background .2s; }
.rn-mobileLink[aria-current] { background:#e9efdc; }
.rn-mobileLink > svg { width:16px; height:16px; color:#666e61; }
.rn-iconBubble { display:grid; place-items:center; width:39px; height:39px; border-radius:13px; background:#faf7f2; }
.rn-mobileLink[aria-current] .rn-iconBubble { background:#d4f65a; }
.rn-mobileAccount { display:grid; grid-template-columns:1fr 1fr; gap:8px; border-top:1px solid #e2e0d7; margin-top:8px; padding-top:12px; }
.rn-mobileAccount .rn-signin { border-color:#deded4; }
.rn-header :is(a,button):focus-visible { outline:2px solid #202820; outline-offset:3px; box-shadow:0 0 0 2px #fff; }
@keyframes rn-enter { from { opacity:0; transform:translateY(-7px) scale(.99); } to { opacity:1; transform:none; } }
@media (min-width:1280px) { .rn-desktop,.rn-account { display:flex; } .rn-toggle,.rn-mobile { display:none; } }
@media (max-width:400px) { .rn-shell { min-height:70px; } .rn-mobileAccount { grid-template-columns:1fr; } }
@media (hover:hover) and (pointer:fine) { .rn-link:hover,.rn-mobileLink:hover,.rn-signin:hover { background:#f0f2e8; } .rn-join:hover { background:#e2ff86; transform:translateY(-2px); box-shadow:0 5px 13px #2028201c; } .rn-join:hover svg { transform:translate(2px,-2px); } .rn-toggle:hover { background:#f0f2e8; } }
.rn-join:active,.rn-toggle:active { transform:scale(.97); }
@media(prefers-reduced-motion:reduce) { .rn-header *, .rn-header *::before, .rn-header *::after { animation:none!important; transition:none!important; } .rn-join:hover,.rn-join:active,.rn-toggle:active,.rn-join:hover svg { transform:none; } }
`;

export const footerStyles = `
.rf-footer { background:#202820; color:#faf7f2; font-family:var(--font-geist-sans,Arial),Arial,sans-serif; margin-top:auto; }
.rf-footer *, .rf-footer *::before, .rf-footer *::after { box-sizing:border-box; }
.rf-footer a { color:inherit; text-decoration:none; }
.rf-shell { max-width:1440px; margin-inline:auto; padding:clamp(32px,5vw,68px) clamp(20px,5vw,72px) 24px; }
.rf-top { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr); gap:24px; align-items:stretch; }
.rf-brand { display:grid; align-content:start; justify-items:start; gap:16px; }
.rf-logo { font-size:clamp(2.3rem,4vw,3.2rem); font-weight:850; line-height:1; letter-spacing:-.085em; }
.rf-logo span { color:#d4f65a; }
.rf-tagline { margin:0; font-size:clamp(2.1rem,5vw,4.6rem); line-height:1.04; letter-spacing:-.06em; font-weight:750; }
.rf-tagline em { font-family:Georgia,serif; font-weight:400; color:#d4f65a; letter-spacing:-.045em; }
.rf-description { max-width:44ch; margin:0; color:#c7cec2; line-height:1.6; font-size:.94rem; }
.rf-note { display:grid; align-content:start; justify-items:start; gap:14px; padding:clamp(20px,3vw,36px); background:#dcd6fa; color:#202820; border-radius:26px; }
.rf-note > svg { transition:transform .4s cubic-bezier(.2,.8,.2,1); }
.rf-note > span { font-size:.64rem; letter-spacing:.09em; font-weight:750; }
.rf-note strong { font-size:clamp(1.35rem,2.5vw,2rem); line-height:1.13; letter-spacing:-.045em; }
.rf-note a { display:inline-flex; align-items:center; gap:8px; background:#202820; color:#fff; border-radius:999px; min-height:44px; padding:10px 16px; font-size:.83rem; font-weight:650; transition:background .2s; }
.rf-nav { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:24px; padding:36px 0; margin-top:32px; border-block:1px solid #465146; }
.rf-group h2 { margin:0 0 14px; font-size:.7rem; font-weight:750; letter-spacing:.1em; color:#d4f65a; text-transform:uppercase; }
.rf-group ul { list-style:none; padding:0; margin:0; display:grid; gap:2px; }
.rf-group a { display:inline-flex; align-items:center; gap:8px; min-height:44px; color:#e0e6dc; font-size:.92rem; transition:color .2s; }
.rf-group a span { color:#d4f65a; opacity:.65; transform:translate(-2px,2px); transition:transform .2s,opacity .2s; }
.rf-bottom { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; padding-top:22px; color:#c7cec2; font-size:.75rem; }
.rf-city { display:flex; align-items:center; gap:7px; }
.rf-city > span { width:8px; height:8px; border-radius:50%; background:#d4f65a; }
.rf-home { display:inline-flex; gap:6px; align-items:center; min-height:44px; }
.rf-footer a:focus-visible { outline:2px solid #d4f65a; outline-offset:4px; box-shadow:none; }
.rf-note a:focus-visible { outline-color:#202820; }
@media(max-width:720px) { .rf-top { grid-template-columns:1fr; } .rf-nav { grid-template-columns:repeat(2,minmax(0,1fr)); gap:26px 14px; } .rf-bottom { align-items:flex-start; } }
@media(max-width:350px) { .rf-nav { grid-template-columns:1fr; } }
@media(hover:hover) and (pointer:fine) { .rf-note:hover > svg { transform:rotate(45deg); } .rf-note a:hover { background:#3e4b3b; } .rf-group a:hover { color:#d4f65a; } .rf-group a:hover span { opacity:1; transform:none; } .rf-home:hover { color:#d4f65a; } }
@media(prefers-reduced-motion:reduce) { .rf-footer *, .rf-footer *::before, .rf-footer *::after { animation:none!important; transition:none!important; } .rf-note:hover > svg { transform:none; } }
`;
