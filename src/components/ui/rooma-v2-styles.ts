// Temporary scoped CSS for Design Lab: bypasses CSS Modules compilation.
export const roomaV2Styles = `
/* ROOMA 2027: scoped design system. Existing V1 pages remain unchanged. */
.rv-theme {
  --rv-canvas: #faf7f2;
  --rv-surface: #fff;
  --rv-ink: #202820;
  --rv-muted: #666e61;
  --rv-lime: #d4f65a;
  --rv-peach: #f5b39b;
  --rv-lavender: #dcd6fa;
  --rv-sky: #cfe5f5;
  --rv-border: #deded4;
  --rv-radius: 24px;
  --rv-shadow: 0 12px 36px rgb(32 40 32 / 7%);
  --rv-ease: cubic-bezier(.2,.8,.2,1);
  color: var(--rv-ink);
  background: var(--rv-canvas);
  font-family: var(--font-geist-sans), Arial, sans-serif;
  min-height: 100dvh;
  color-scheme: light;
}
.rv-shell { width: min(1240px, 100%); margin-inline: auto; padding: 28px clamp(18px, 5vw, 64px) 64px; }
.rv-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:16px; padding-bottom:24px; border-bottom:1px solid var(--rv-border); }
.rv-logo { font-size: 2.4rem; font-weight: 850; letter-spacing: -.085em; line-height:1; }
.rv-dot { color: #527118; }
.rv-eyebrow { font-size: .72rem; font-weight: 700; letter-spacing:.12em; text-transform:uppercase; color:var(--rv-muted); }
.rv-hero { padding-block:clamp(48px, 8vw, 96px); display:grid; gap:20px; max-width:820px; }
.rv-headline { font-size:clamp(2.65rem, 7vw, 6.2rem); line-height:1.06; letter-spacing:-.072em; font-weight:780; overflow-wrap: anywhere; }
.rv-editorial { display:block; font-family:Georgia, 'Times New Roman', serif; font-style:italic; font-weight:400; letter-spacing:-.055em; }
.rv-lead { max-width: 55ch; font-size:clamp(1rem, 2vw, 1.2rem); line-height:1.65; color:var(--rv-muted); }
.rv-actions { display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
.rv-button { display:inline-flex; align-items:center; justify-content:center; gap:9px; min-height:48px; padding:12px 21px; border:1px solid transparent; border-radius:999px; font-weight:680; font-size:.9rem; line-height:1.35; text-align:center; text-decoration:none; cursor:pointer; transition: transform 180ms var(--rv-ease), background-color 180ms var(--rv-ease), box-shadow 180ms var(--rv-ease); }
.rv-primary { background:var(--rv-lime); color:var(--rv-ink); }
.rv-dark { background:var(--rv-ink); color:#fff; }
.rv-outline { background:transparent; color:var(--rv-ink); border-color:var(--rv-ink); }
.rv-button:active:not(:disabled) { transform:scale(.97); }
.rv-button:disabled { opacity:.5; cursor:not-allowed; }
@media (hover:hover) and (pointer:fine) { .rv-button:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 7px 16px rgb(32 40 32 / 12%); } }
.rv-theme :is(a,button,input):focus-visible { outline:2px solid #202820; outline-offset:4px; box-shadow:0 0 0 3px #fff; }
.rv-section { margin-top:48px; display:grid; gap:18px; }
.rv-sectionTitle { font-size:clamp(1.6rem, 3vw, 2.4rem); font-weight:760; letter-spacing:-.055em; line-height:1.15; }
.rv-swatches { display:grid; grid-template-columns:repeat(auto-fit,minmax(118px,1fr)); gap:12px; }
.rv-swatch { display:grid; gap:7px; min-width:0; font-size:.82rem; }
.rv-color { min-height:78px; border:1px solid var(--rv-border); border-radius:18px; }
.rv-hex { font-family:var(--font-geist-mono),monospace; font-size:.72rem; color:var(--rv-muted); }
.rv-bento { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
.rv-tile { min-width:0; min-height:218px; border-radius:var(--rv-radius); padding:clamp(20px,3vw,32px); display:flex; flex-direction:column; gap:12px; justify-content:space-between; }
.rv-lavender { background:var(--rv-lavender); }
.rv-peach { background:var(--rv-peach); }
.rv-sky { background:var(--rv-sky); }
.rv-forest { background:var(--rv-ink); color:var(--rv-canvas); }
.rv-tileTitle { font-size:clamp(1.5rem,3.5vw,2.5rem); font-weight:740; letter-spacing:-.05em; line-height:1.12; }
.rv-tileText { font-size:.94rem; line-height:1.5; }
.rv-symbol { font-size:2rem; line-height:1; }
.rv-sample { display:inline-flex; align-self:flex-start; border-radius:999px; padding:6px 10px; background:rgb(255 255 255 / 72%); color:#202820; font-size:.72rem; font-weight:700; }
.rv-card { border-radius:var(--rv-radius); background:var(--rv-surface); border:1px solid var(--rv-border); box-shadow:var(--rv-shadow); overflow:hidden; max-width:480px; }
.rv-photo { position:relative; isolation:isolate; aspect-ratio:16/10; overflow:hidden; background:#e7e5de; }
.rv-photoImage { display:block; width:100%; height:100%; object-fit:cover; }
.rv-heart { position:absolute; right:14px; top:14px; display:grid; place-items:center; width:48px; height:48px; border:1px solid var(--rv-border); border-radius:50%; color:var(--rv-ink); background:#fff; cursor:pointer; transition:transform 180ms var(--rv-ease), background-color 180ms var(--rv-ease); }
.rv-heart[aria-pressed='true'] { background:var(--rv-peach); }
.rv-heart:active { transform:scale(.9); }
.rv-cardBody { padding:24px; display:grid; gap:12px; }
.rv-cardTitle { font-size:1.55rem; line-height:1.2; font-weight:750; letter-spacing:-.045em; }
.rv-price { font-size:1.65rem; font-weight:750; letter-spacing:-.04em; }
.rv-secondary { color:var(--rv-muted); font-size:.88rem; line-height:1.5; }
.rv-progress { height:10px; border-radius:999px; overflow:hidden; background:rgb(255 255 255 / 18%); }
.rv-progressFill { width:92%; height:100%; background:var(--rv-lime); border-radius:inherit; }
.rv-footer { margin-top:48px; border-top:1px solid var(--rv-border); padding-top:20px; color:var(--rv-muted); font-size:.8rem; }
@media (max-width:600px) { .rv-bento { grid-template-columns:1fr; } .rv-tile { min-height:180px; } .rv-swatches { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (prefers-reduced-motion:reduce) { .rv-theme *, .rv-theme *::before, .rv-theme *::after { animation:none !important; transition:none !important; scroll-behavior:auto !important; } .rv-button:hover:not(:disabled), .rv-button:active:not(:disabled), .rv-heart:active { transform:none; } }

.rv-theme, .rv-theme * { box-sizing: border-box; }
.rv-theme :is(h1,h2,h3,p) { margin: 0; }
.rv-theme .rv-button { font-family: inherit; }
`;
