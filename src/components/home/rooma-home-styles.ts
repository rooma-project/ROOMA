// Scoped to the V2 homepage; uses the verified Design Lab style-injection approach.
export const homeStyles = `
.rh-home *, .rh-home *::before, .rh-home *::after { box-sizing: border-box; }
.rh-home :where(h1,h2,h3,p) { margin:0; }
.rh-home a { color:inherit; }
.rh-home .rv-dark { color:#fff; }
.rh-shell { max-width:1440px; margin-inline:auto; padding:clamp(20px,4vw,64px) clamp(16px,5vw,72px) 60px; }
.rh-hero { display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr); gap:clamp(28px,5vw,76px); align-items:center; }
.rh-intro { display:grid; gap:24px; min-width:0; }
.rh-kicker { display:flex; align-items:center; gap:9px; font-size:.71rem; letter-spacing:.1em; font-weight:750; }
.rh-kicker span { font-size:1.35rem; color:#527118; }
.rh-headline { font-size:clamp(3.2rem,6.9vw,7.3rem); line-height:.95; letter-spacing:-.075em; font-weight:780; }
.rh-headline span { display:block; font-family:Georgia,serif; font-style:italic; font-weight:400; font-size:.65em; line-height:1.18; letter-spacing:-.055em; margin-top:12px; }
.rh-lead { font-size:clamp(1rem,1.4vw,1.18rem); line-height:1.6; color:var(--rv-muted); max-width:48ch; }
.rh-search { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; gap:8px; padding:8px; background:white; border:1px solid var(--rv-border); border-radius:25px; box-shadow:var(--rv-shadow); align-items:center; }
.rh-field { display:grid; gap:4px; min-width:0; padding:8px 10px; }
.rh-field + .rh-field { border-left:1px solid var(--rv-border); }
.rh-field > .rh-selectLabel { font-size:.64rem; font-weight:750; letter-spacing:.07em; color:var(--rv-muted); }

.rh-quick { display:flex; flex-wrap:wrap; align-items:center; gap:8px 16px; font-size:.82rem; }
.rh-quick span { color:var(--rv-muted); }
.rh-quick a { font-weight:650; text-decoration:underline; text-underline-offset:4px; }
.rh-heroArt { position:relative; isolation:isolate; min-width:0; padding:0 0 34px 12px; }
.rh-heroPhoto { aspect-ratio:4/4.6; border-radius:clamp(24px,4vw,48px); overflow:hidden; background:#e7e5de; }
.rh-heroPhoto img, .rh-roomPhoto img { display:block; }
.rh-photoLabel { position:absolute; right:16px; top:16px; background:var(--rv-canvas); border-radius:999px; padding:9px 12px; font-size:.62rem; font-weight:750; letter-spacing:.05em; }
.rh-float { position:absolute; bottom:0; left:0; display:flex; gap:14px; align-items:center; max-width:90%; background:var(--rv-lime); border:1px solid rgb(32 40 32 / 12%); border-radius:24px; padding:20px; box-shadow:0 10px 25px rgb(32 40 32 / 12%); transform:rotate(-3deg); }
.rh-spark { font-size:2.7rem; line-height:1; }
.rh-float strong { display:block; font-size:1.25rem; line-height:1.1; letter-spacing:-.04em; }
.rh-float p { font-size:.72rem; margin-top:6px; }
.rh-strip { display:flex; flex-wrap:wrap; gap:14px; justify-content:space-between; align-items:center; border-block:1px solid var(--rv-border); margin-top:48px; padding:18px 0; font-size:.7rem; font-weight:740; letter-spacing:.08em; }
.rh-section { margin-top:clamp(48px,8vw,110px); display:grid; gap:20px; }
.rh-sectionHead { display:flex; align-items:end; justify-content:space-between; flex-wrap:wrap; gap:18px; }
.rh-sectionHead > div { display:grid; gap:10px; }
.rh-title { font-size:clamp(2.2rem,4.4vw,4.5rem); line-height:1.04; font-weight:760; letter-spacing:-.065em; scroll-margin-top:28px; }
.rh-title em,.rh-cta em { font-family:Georgia,serif; font-weight:400; }
.rh-sub { font-size:1rem; line-height:1.55; color:var(--rv-muted); }
.rh-results { display:flex; align-items:center; justify-content:space-between; gap:12px; font-size:.83rem; color:var(--rv-muted); }
.rh-textButton { border:0; background:none; text-decoration:underline; color:var(--rv-ink); font:inherit; padding:10px; }
.rh-roomGrid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
.rh-room { min-width:0; display:flex; flex-direction:column; background:white; border:1px solid var(--rv-border); border-radius:26px; overflow:hidden; box-shadow:var(--rv-shadow); }
.rh-roomPhoto { display:block; position:relative; aspect-ratio:16/11; overflow:hidden; background:#e7e5de; }
.rh-roomPhoto img { transition:transform .35s var(--rv-ease); }
.rh-tag { position:absolute; top:12px; left:12px; padding:7px 10px; background:var(--rv-canvas); border-radius:999px; font-size:.72rem; font-weight:650; }
.rh-roomBody { display:flex; flex-direction:column; gap:12px; flex:1; padding:clamp(16px,2vw,24px); }
.rh-roomBody h3 { font-size:clamp(1.2rem,1.8vw,1.55rem); font-weight:740; letter-spacing:-.035em; line-height:1.2; }
.rh-chips { display:flex; flex-wrap:wrap; gap:7px; }
.rh-chips span { padding:6px 10px; border-radius:999px; background:var(--rv-canvas); font-size:.78rem; }
.rh-roomPrice { display:flex; align-items:baseline; flex-wrap:wrap; gap:6px; margin-top:auto; padding-top:12px; }
.rh-roomPrice strong { font-size:1.8rem; letter-spacing:-.05em; }
.rh-roomPrice span { color:var(--rv-muted); font-size:.75rem; }
.rh-total { display:flex; flex-wrap:wrap; justify-content:space-between; gap:5px; padding:11px 0; border-block:1px solid var(--rv-border); font-size:.8rem; }
.rh-favorite button { border-radius:999px; }
.rh-empty { display:grid; justify-items:start; gap:14px; background:white; border:1px dashed var(--rv-border); border-radius:26px; padding:32px; }
.rh-empty h3 { font-size:1.4rem; font-weight:750; }
.rh-bento { display:grid; grid-template-columns:1.1fr .9fr; grid-template-rows:1fr 1fr; gap:16px; }
.rh-feature { position:relative; overflow:hidden; min-width:0; border-radius:28px; padding:clamp(20px,3vw,38px); display:flex; flex-direction:column; justify-content:space-between; gap:20px; }
.rh-featureLabel { font-weight:750; font-size:.68rem; letter-spacing:.08em; }
.rh-feature > div:last-child { display:grid; gap:12px; justify-items:start; }
.rh-feature h3 { font-size:clamp(1.7rem,3vw,3rem); font-weight:760; letter-spacing:-.055em; line-height:1.08; }
.rh-feature p { font-size:.95rem; line-height:1.5; max-width:42ch; }
.rh-dna { background:var(--rv-lavender); grid-row:span 2; min-height:530px; }
.rh-orbit { width:min(90%,270px); margin-inline:auto; color:#51447a; }
.rh-chem { background:var(--rv-ink); color:white; }
.rh-score { display:grid; gap:4px; }
.rh-score strong { color:var(--rv-lime); font-size:3.1rem; line-height:1; letter-spacing:-.06em; }
.rh-score span { font-size:.72rem; }
.rh-scoreTrack { height:7px; border-radius:999px; background:#586153; margin-top:6px; overflow:hidden; }
.rh-scoreTrack i { display:block; width:92%; height:100%; border-radius:inherit; background:var(--rv-lime); }
.rh-vibe { background:var(--rv-peach); }
.rh-vibeTags { display:flex; flex-wrap:wrap; gap:7px; }
.rh-vibeTags span { background:rgb(255 255 255 / 56%); border-radius:999px; padding:7px 12px; font-size:.77rem; font-weight:650; }
.rh-steps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; }
.rh-steps article { display:grid; gap:14px; align-content:start; padding:24px; border-top:1px solid var(--rv-border); }
.rh-steps article > span { color:#527118; font-size:.83rem; font-weight:750; }
.rh-steps h3 { font-size:1.5rem; font-weight:750; letter-spacing:-.04em; }
.rh-steps p { color:var(--rv-muted); font-size:.92rem; line-height:1.55; }
.rh-steps a { font-size:.87rem; font-weight:700; text-decoration:underline; text-underline-offset:4px; }
.rh-cta { margin-top:clamp(40px,7vw,80px); padding:clamp(24px,5vw,64px); background:var(--rv-ink); color:white; border-radius:32px; display:flex; flex-wrap:wrap; align-items:end; justify-content:space-between; gap:24px; }
.rh-cta p { font-size:.72rem; color:var(--rv-lime); font-weight:750; letter-spacing:.09em; margin-bottom:18px; }
.rh-cta h2 { font-size:clamp(2.25rem,5vw,5rem); letter-spacing:-.065em; font-weight:760; line-height:1.04; }
.rh-cta .rv-primary,.rh-chem .rv-primary { color:var(--rv-ink); }
.rh-home h2[tabindex]:focus-visible { outline:2px solid #202820; outline-offset:4px; }
.rh-home :is(.rh-chem,.rh-cta) a:focus-visible { outline-color:var(--rv-lime); box-shadow:none; }
@media (hover:hover) and (pointer:fine) { .rh-roomPhoto:hover img { transform:scale(1.035); } }
@media (max-width:1100px) { .rh-search { grid-template-columns:1fr 1fr; } .rh-search > button { grid-column:1/-1; } }
@media (max-width:900px) { .rh-hero { grid-template-columns:1fr; } .rh-headline { font-size:clamp(3rem,10vw,6rem); } .rh-heroPhoto { aspect-ratio:16/10; } .rh-roomGrid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:650px) { .rh-roomGrid,.rh-bento,.rh-steps { grid-template-columns:1fr; } .rh-bento { grid-template-rows:auto; } .rh-dna { grid-row:auto; min-height:0; } .rh-feature { min-height:265px; } .rh-orbit { width:150px; } .rh-heroPhoto { aspect-ratio:4/3; } .rh-float { padding:13px; } .rh-float strong { font-size:1.05rem; } .rh-spark { font-size:2rem; } .rh-strip { justify-content:center; font-size:.62rem; } .rh-steps article { padding:18px 0; } .rh-photoLabel { font-size:.58rem; } }
@media (max-width:370px) { .rh-search { grid-template-columns:1fr; } .rh-field + .rh-field { border-left:0; border-top:1px solid var(--rv-border); } .rh-headline { font-size:2.75rem; } }
@media (prefers-reduced-motion:reduce) { .rh-home *, .rh-home *::before, .rh-home *::after { animation:none!important; transition:none!important; scroll-behavior:auto!important; } }

/* V2.2 interaction polish: custom search fields and short, purposeful motion. */
.rh-intro { position:relative; z-index:2; }
.rh-search { position:relative; z-index:3; overflow:visible; }
.rh-select { position:relative; padding:6px 8px; }
.rh-select[data-open="true"] { z-index:5; }
.rh-selectLabel { padding-left:10px; }
.rh-selectTrigger { display:flex; align-items:center; gap:9px; width:100%; min-width:0; min-height:44px; text-align:left; border:1px solid transparent; border-radius:14px; background:transparent; color:var(--rv-ink); font:inherit; font-weight:650; font-size:.88rem; padding:9px; transition:background .2s var(--rv-ease),border-color .2s var(--rv-ease); }
.rh-selectValue { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; }
.rh-selectIcon { flex:none; color:#527118; }
.rh-selectChevron { flex:none; color:var(--rv-muted); transition:transform .25s var(--rv-ease); }
.rh-select[data-open="true"] .rh-selectTrigger { background:#f0f4e4; border-color:#d6ddc7; }
.rh-select[data-open="true"] .rh-selectChevron { transform:rotate(180deg); }
.rh-selectMenu { position:absolute; top:calc(100% + 8px); left:0; width:max(100%, 244px); max-width:calc(100vw - 42px); max-height:min(320px,45dvh); overflow:auto; overscroll-behavior:contain; z-index:10; padding:6px; background:var(--rv-surface); border:1px solid var(--rv-border); border-radius:20px; box-shadow:0 18px 48px rgb(32 40 32 / 16%),0 4px 12px rgb(32 40 32 / 6%); transform-origin:top center; animation:rh-menu-in 190ms var(--rv-ease) both; }
.rh-selectMenu[hidden] { display:none; }
.rh-select + .rh-select .rh-selectMenu { left:auto; right:0; }
.rh-selectOption { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:46px; padding:11px 12px; border-radius:13px; cursor:pointer; color:var(--rv-ink); transition:background 150ms ease; }
.rh-selectOption[aria-selected="true"] { background:#f2f6e5; }
.rh-selectOption[data-active="true"] { background:#e8f1d3; outline:1px solid #aab99a; outline-offset:-1px; }
.rh-optionCopy { display:grid; gap:3px; min-width:0; }
.rh-optionCopy strong { font-size:.88rem; font-weight:690; overflow-wrap:anywhere; }
.rh-optionCopy small { color:var(--rv-muted); font-size:.72rem; line-height:1.3; }
.rh-optionCheck { width:26px; height:26px; border-radius:50%; display:grid; place-items:center; flex:none; }
.rh-selectOption[aria-selected="true"] .rh-optionCheck { background:var(--rv-lime); }
.rh-search > .rv-button { min-height:52px; }
.rh-search > .rv-button svg { transition:transform .24s var(--rv-ease); }
.rh-room { transition:transform .28s var(--rv-ease),box-shadow .28s var(--rv-ease); }
.rh-roomPhoto img { transition:transform .65s var(--rv-ease); }
.rh-favorite button { min-height:48px; font:inherit; font-size:.88rem; font-weight:680; border:1px solid var(--rv-border); background:white; color:var(--rv-ink); transition:background .2s ease,transform .2s var(--rv-ease),border-color .2s ease; }
.rh-favorite button[aria-pressed="true"] { background:#f8dfd3; border-color:#e5b59d; }
.rh-favorite button[aria-pressed="true"] svg { animation:rh-heart-pop .36s var(--rv-ease); }
.rh-favorite button:active { transform:scale(.97); }
.rh-feature { transition:box-shadow .3s var(--rv-ease); }
.rh-orbit { transform-origin:center; transition:transform .85s var(--rv-ease); }
.rh-inView .rh-scoreTrack i { transform-origin:left; animation:rh-score-fill .95s var(--rv-ease) both; }
.rh-inView .rh-orbit { animation:rh-orbit-in .8s var(--rv-ease); }
.rh-intro > :is(.rh-kicker,.rh-headline,.rh-lead,.rh-search,.rh-quick) { animation:rh-enter .5s var(--rv-ease) backwards; }
.rh-intro > .rh-headline { animation-delay:65ms; }
.rh-intro > .rh-lead { animation-delay:130ms; }
.rh-intro > .rh-search { animation-delay:195ms; }
.rh-intro > .rh-quick { animation-delay:260ms; }
.rh-heroPhoto { animation:rh-photo-in .65s var(--rv-ease) backwards; }
.rh-float { animation:rh-float-in .65s var(--rv-ease) .15s backwards; transition:transform .35s var(--rv-ease); }
@keyframes rh-menu-in { from { opacity:0; transform:translateY(-5px) scale(.98); } to { opacity:1; transform:none; } }
@keyframes rh-enter { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:none; } }
@keyframes rh-photo-in { from { opacity:0; transform:scale(.98); } to { opacity:1; transform:none; } }
@keyframes rh-float-in { from { opacity:0; transform:translateY(14px) rotate(-6deg); } to { opacity:1; transform:rotate(-3deg); } }
@keyframes rh-heart-pop { 0%,100% { transform:scale(1); } 45% { transform:scale(1.22); } }
@keyframes rh-score-fill { from { transform:scaleX(0); } to { transform:scaleX(1); } }
@keyframes rh-orbit-in { from { opacity:.55; transform:rotate(-24deg) scale(.94); } to { opacity:1; transform:none; } }
@media (hover:hover) and (pointer:fine) {
  .rh-selectTrigger:hover { background:#f3f4ed; }
  .rh-search > .rv-button:hover svg { transform:scale(1.12); }
  .rh-room:hover { transform:translateY(-4px); box-shadow:0 18px 44px rgb(32 40 32 / 12%); }
  .rh-room:hover .rh-roomPhoto img { transform:scale(1.045); }
  .rh-favorite button:hover { border-color:#8b9880; }
  .rh-feature:hover { box-shadow:0 12px 28px rgb(32 40 32 / 10%); }
  .rh-dna:hover .rh-orbit { transform:rotate(12deg); }
  .rh-heroArt:hover .rh-float { transform:rotate(-1deg) translateY(-3px); }
}
@media (max-width:650px) {
  .rh-search { grid-template-columns:minmax(0,1fr); }
  .rh-field + .rh-field { border-left:0; border-top:1px solid var(--rv-border); }
  .rh-selectMenu, .rh-select + .rh-select .rh-selectMenu { width:100%; max-width:100%; left:0; right:auto; }
}
@media (prefers-reduced-motion:reduce) {
  .rh-home *, .rh-home *::before, .rh-home *::after { animation:none!important; transition:none!important; scroll-behavior:auto!important; }
  .rh-home :is(.rh-room,.rh-roomPhoto img,.rh-orbit,.rh-favorite button,.rh-search > .rv-button svg):is(:hover,:active), .rh-room:hover .rh-roomPhoto img, .rh-dna:hover .rh-orbit { transform:none!important; }
  .rh-heroArt:hover .rh-float { transform:rotate(-3deg); }
}
@media (forced-colors:active) { .rh-selectOption[data-active="true"] { outline:2px solid Highlight; } .rh-selectOption[aria-selected="true"] .rh-optionCheck { border:1px solid Highlight; } }
`;
