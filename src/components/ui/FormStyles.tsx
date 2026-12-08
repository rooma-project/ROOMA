// Scoped styles, loaded with the same method as the working V2 homepage.
const styles = `
.rf-form {
  --rf-ink:var(--rooma-ink); --rf-muted:var(--rooma-muted); --rf-canvas:var(--rooma-canvas);
  --rf-line:var(--rooma-line); --rf-lime:var(--rooma-lime); --rf-ease:cubic-bezier(.2,.8,.2,1);
  color:var(--rf-ink); font-family:var(--font-geist-sans),Arial,sans-serif;
  color-scheme:inherit;
}
.rf-form .rf-panel { background:var(--rooma-surface); border:1px solid var(--rf-line); border-radius:16px; box-shadow:none; }
.rf-form .rf-field { display:block; width:100%; min-width:0; min-height:50px; padding:13px 16px; border:1px solid var(--rooma-control); border-radius:10px; background:var(--rf-canvas); color:var(--rf-ink); font:inherit; font-size:1rem; line-height:1.45; transition:border-color .18s,box-shadow .18s,background .18s; }
.rf-form textarea.rf-field { resize:vertical; min-height:124px; }
.rf-form .rf-field::placeholder { color:var(--rooma-muted); opacity:1; }
.rf-form .rf-field:hover:not(:disabled) { border-color:var(--rooma-muted); }
.rf-form .rf-field:focus { background:var(--rooma-surface); border-color:var(--rooma-focus); outline:2px solid var(--rooma-focus); outline-offset:2px; box-shadow:none; }
.rf-form .rf-field:disabled { opacity:.65; cursor:not-allowed; }
.rf-form .rf-field[aria-invalid=true] { border-color:#a12929; }
.rf-form .rf-choice { position:relative; display:flex; align-items:center; gap:12px; min-width:0; min-height:52px; padding:14px; background:var(--rf-canvas); border:1px solid var(--rooma-control); border-radius:10px; cursor:pointer; color:var(--rf-ink); font-size:.9rem; font-weight:600; line-height:1.4; transition:background .2s,border-color .2s,transform .2s var(--rf-ease),box-shadow .2s; }
.rf-form .rf-choice:hover { border-color:var(--rooma-focus); }
.rf-form .rf-choice:has(input:checked) { background:var(--rooma-soft); border-color:var(--rooma-focus); box-shadow:inset 0 0 0 1px var(--rooma-focus); }
.rf-form .rf-choice:has(input:focus-visible) { outline:2px solid var(--rooma-ink); outline-offset:3px; }
.rf-form .rf-choice input { appearance:none; position:relative; display:grid; place-content:center; flex:none; margin:0; width:22px; height:22px; border:1.5px solid var(--rooma-control); border-radius:50%; background:var(--rooma-surface); cursor:pointer; }
.rf-form .rf-choice input[type=checkbox] { border-radius:7px; }
.rf-form .rf-choice input:checked { background:var(--rooma-lime); border-color:var(--rooma-focus); }
.rf-form .rf-choice input:checked::after { content:''; display:block; width:10px; height:6px; border:solid var(--rooma-on-accent); border-width:0 0 2px 2px; transform:rotate(-45deg); }
.rf-form .rf-choice input:focus-visible { outline:2px solid var(--rooma-ink); outline-offset:3px; }
.rf-form .rf-choice:has(input:disabled) { opacity:.55; cursor:not-allowed; }
.rf-form .rf-choice input:disabled { cursor:not-allowed; }
.rf-form .rf-options { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,136px),1fr)); gap:10px; }
.rf-form .rf-submit { display:inline-flex; align-items:center; justify-content:center; min-height:52px; padding:15px 26px; border-radius:10px; border:1px solid transparent; background:var(--rf-lime); color:var(--rooma-on-accent); font-weight:750; cursor:pointer; transition:transform .18s var(--rf-ease),box-shadow .18s,background .18s,color .18s; }
.rf-form .rf-submit:hover:not(:disabled) { background:var(--rooma-accent-hover); color:var(--rooma-on-accent); box-shadow:none; }
.rf-form .rf-submit:active:not(:disabled) { transform:scale(.98); }
.rf-form .rf-submit:focus-visible { outline:2px solid var(--rooma-ink); outline-offset:3px; box-shadow:none; }
.rf-form .rf-submit:disabled { opacity:.55; cursor:not-allowed; }
.rf-form .rf-total { background:var(--rf-lime); border-radius:14px; }
.rf-form .rf-notice { border-radius:16px; }
.rf-form .rf-upload { border-radius:10px; background:var(--rf-canvas); border-color:var(--rooma-control); }
.rf-form .rf-upload:hover { background:var(--rooma-soft); border-color:var(--rooma-focus); }
.rf-form .rf-panel:has(#photos:focus-visible) .rf-upload { outline:2px solid var(--rooma-ink); outline-offset:4px; }
.rf-form .rf-preview { border-radius:14px; }
.rf-form .rf-preview button { border-radius:50%; }
.rf-form .rf-progress { display:block; width:100%; height:10px; appearance:none; border:0; border-radius:99px; overflow:hidden; background:var(--rooma-line); }
.rf-form .rf-progress::-webkit-progress-bar { background:var(--rooma-line); border-radius:99px; }
.rf-form .rf-progress::-webkit-progress-value { background:var(--rooma-focus); border-radius:99px; transition:width .35s var(--rf-ease); }
.rf-form .rf-progress::-moz-progress-bar { background:var(--rooma-focus); border-radius:99px; }
.rf-form .rf-range { display:block; width:100%; height:44px; appearance:none; background:transparent; cursor:pointer; }
.rf-form .rf-range::-webkit-slider-runnable-track { height:8px; border-radius:999px; background:linear-gradient(to right,var(--rooma-focus) 0%,var(--rooma-focus) var(--rf-fill,0%),var(--rooma-line) var(--rf-fill,0%),var(--rooma-line) 100%); }
.rf-form .rf-range::-webkit-slider-thumb { appearance:none; width:26px; height:26px; margin-top:-9px; border:2px solid var(--rooma-focus); border-radius:50%; background:var(--rooma-lime); box-shadow:none; }
.rf-form .rf-range::-moz-range-track { height:8px; border-radius:999px; background:var(--rooma-line); }
.rf-form .rf-range::-moz-range-progress { height:8px; border-radius:999px; background:var(--rooma-focus); }
.rf-form .rf-range::-moz-range-thumb { width:22px; height:22px; border:2px solid var(--rooma-focus); border-radius:50%; background:var(--rooma-lime); box-shadow:none; }
.rf-form .rf-range:focus-visible { outline:2px solid var(--rooma-ink); outline-offset:3px; border-radius:10px; }
@media (hover:hover) and (pointer:fine) { .rf-form .rf-choice:hover:not(:has(input:disabled)) { transform:none; } }
@media (prefers-reduced-motion:reduce) { .rf-form *, .rf-form *::before, .rf-form *::after { transition:none!important; animation:none!important; } .rf-form .rf-choice:hover,.rf-form .rf-submit:active { transform:none!important; } }
@media (forced-colors:active) { .rf-form .rf-choice input,.rf-form .rf-range { appearance:auto; } .rf-form .rf-choice input::after { display:none!important; } .rf-form .rf-choice:has(input:checked) { border:2px solid Highlight; } .rf-form .rf-field:focus,.rf-form .rf-choice:has(input:focus-visible) { outline:2px solid Highlight; } }
`;
export default function FormStyles() { return <style>{styles}</style>; }
