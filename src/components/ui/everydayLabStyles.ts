import { everydayThemeCss, everydayMetrics as m } from '@/lib/everydayTokens';

export const everydayLabStyles = `
${everydayThemeCss('light')}
${everydayThemeCss('dark')}
.el-lab{background:var(--el-canvas);color:var(--el-ink);min-height:100svh;font-family:var(--font-geist-sans),Arial,sans-serif;line-height:1.5;}
.el-lab *{box-sizing:border-box;}
.el-lab a{color:inherit;text-decoration:none;}
.el-lab button,.el-lab input,.el-lab select{font:inherit;}
.el-lab :is(button,a,input,select):focus-visible{outline:2px solid var(--el-focus);outline-offset:3px;}
.el-lab button{cursor:pointer;}
.el-lab button:disabled{cursor:not-allowed;opacity:.55;}
.el-lab .el-shell{max-width:1240px;margin-inline:auto;padding:24px clamp(16px,4vw,48px) 64px;}
.el-lab .el-header,.el-lab .el-row{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;}
.el-lab .el-header{border-bottom:1px solid var(--el-line);padding-bottom:20px;}
.el-lab .el-logo{font-size:32px;font-weight:800;letter-spacing:-.09em;line-height:1;}
.el-lab .el-dot{color:var(--el-link);}
.el-lab .el-muted{color:var(--el-muted);font-size:14px;line-height:1.55;}
.el-lab .el-kicker{font-size:12px;font-weight:650;letter-spacing:.05em;color:var(--el-muted);}
.el-lab .el-intro{padding-block:40px 32px;max-width:780px;}
.el-lab h1{font-size:clamp(32px,4.5vw,56px);line-height:1.08;letter-spacing:-.045em;font-weight:700;margin:12px 0;overflow-wrap:anywhere;}
.el-lab h2{font-size:24px;line-height:1.25;letter-spacing:-.025em;font-weight:650;margin:0;}
.el-lab h3{font-size:18px;line-height:1.35;font-weight:650;margin:0;}
.el-lab .el-section{border-top:1px solid var(--el-line);padding-block:28px;display:grid;gap:20px;}
.el-lab .el-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:${m.target}px;padding:10px 16px;border:1px solid var(--el-control);border-radius:${m.radius.control}px;background:var(--el-surface);color:var(--el-ink);font-size:14px;font-weight:600;line-height:1.3;text-align:center;transition:background ${m.motion.normal}ms,border-color ${m.motion.normal}ms;overflow-wrap:anywhere;}
.el-lab .el-btn:hover:not(:disabled){background:var(--el-raised);}
.el-lab .el-primary,.el-lab .el-primary:hover:not(:disabled){background:var(--el-accent);color:var(--el-on-accent);border-color:var(--el-accent);}
.el-lab .el-primary:hover:not(:disabled){box-shadow:inset 0 0 0 1px var(--el-on-accent);}
.el-lab .el-btn[aria-pressed=true]{border-color:var(--el-focus);box-shadow:inset 0 0 0 1px var(--el-focus);}
.el-lab .el-switch{display:flex;gap:4px;padding:4px;border:1px solid var(--el-line);background:var(--el-raised);border-radius:14px;}
.el-lab .el-switch .el-btn{border-color:transparent;background:transparent;}
.el-lab .el-switch .el-btn[aria-pressed=true]{background:var(--el-surface);border-color:var(--el-control);box-shadow:none;}
.el-lab .el-swatches{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:12px;}
.el-lab .el-swatch{display:grid;gap:6px;min-width:0;font-size:13px;}
.el-lab .el-color{height:64px;border-radius:8px;border:1px solid var(--el-line);}
.el-lab .el-panel{padding:20px;border:1px solid var(--el-line);border-radius:${m.radius.panel}px;background:var(--el-surface);min-width:0;}
.el-lab .el-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;}
.el-lab .el-stack{display:grid;gap:12px;align-content:start;}
.el-lab .el-field{display:grid;gap:6px;font-size:14px;font-weight:600;min-width:0;}
.el-lab :is(input,select){width:100%;min-width:0;min-height:${m.target}px;padding:10px 12px;border:1px solid var(--el-control);border-radius:${m.radius.control}px;background:var(--el-surface);color:var(--el-ink);font-weight:400;}
.el-lab input::placeholder{color:var(--el-muted);opacity:1;}
.el-lab .el-search{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) auto;gap:12px;align-items:end;}
.el-lab .el-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;}
.el-lab .el-card{position:relative;display:grid;align-content:start;gap:10px;min-width:0;}
.el-lab .el-photo{position:relative;aspect-ratio:4/3;overflow:hidden;border-radius:${m.radius.card}px;background:var(--el-raised);}
.el-lab .el-photo img{object-fit:cover;}
.el-lab .el-card-link{display:grid;gap:8px;border-radius:${m.radius.card}px;}
.el-lab .el-card-link:hover h3{text-decoration:underline;text-underline-offset:3px;}
.el-lab .el-heart{position:absolute;inset-block-start:10px;inset-inline-end:10px;z-index:1;width:44px;height:44px;display:grid;place-items:center;border:1px solid #242424;background:#FFFFFF;color:#242424;border-radius:50%;}
.el-lab .el-heart[aria-pressed=true]{background:#C8E66B;}
.el-lab .el-price{font-size:16px;font-weight:650;}
.el-lab .el-ruler{display:flex;gap:12px;align-items:end;flex-wrap:wrap;}
.el-lab .el-measure{display:grid;gap:4px;justify-items:center;font-size:12px;color:var(--el-muted);}
.el-lab .el-measure i{display:block;background:var(--el-accent);height:16px;border:1px solid var(--el-control);}
.el-lab .el-note{border-inline-start:3px solid var(--el-control);padding-inline-start:12px;}
@media(max-width:760px){.el-lab .el-two,.el-lab .el-search{grid-template-columns:1fr;}.el-lab .el-cards{grid-template-columns:repeat(2,minmax(0,1fr));}.el-lab .el-intro{padding-block:28px;}}
@media(max-width:480px){.el-lab .el-cards{grid-template-columns:1fr;}.el-lab .el-header{gap:12px;}.el-lab .el-panel{padding:16px;}}
@media(prefers-reduced-motion:reduce){.el-lab *, .el-lab *::before, .el-lab *::after{transition:none!important;animation:none!important;}}
`;
