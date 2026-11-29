// Scoped styles, loaded with the same method as the working V2 homepage.
const styles = `
.rf-form {
  --rf-ink:#202820; --rf-muted:#666e61; --rf-canvas:#faf7f2;
  --rf-line:#d5d8cb; --rf-lime:#d4f65a; --rf-ease:cubic-bezier(.2,.8,.2,1);
  color:var(--rf-ink); font-family:var(--font-geist-sans),Arial,sans-serif;
  color-scheme:light;
}
.rf-form .rf-panel { background:#fff; border:1px solid var(--rf-line); border-radius:26px; box-shadow:0 12px 30px rgb(32 40 32 / 5%); }
.rf-form .rf-field { display:block; width:100%; min-width:0; min-height:50px; padding:13px 16px; border:1px solid #a9afa2; border-radius:15px; background:var(--rf-canvas); color:var(--rf-ink); font:inherit; font-size:1rem; line-height:1.45; transition:border-color .18s,box-shadow .18s,background .18s; }
.rf-form textarea.rf-field { resize:vertical; min-height:124px; }
.rf-form .rf-field::placeholder { color:#666e61; opacity:1; }
.rf-form .rf-field:hover:not(:disabled) { border-color:#666e61; }
.rf-form .rf-field:focus { background:#fff; border-color:#527118; outline:2px solid #527118; outline-offset:2px; box-shadow:0 0 0 5px #d4f65a44; }
.rf-form .rf-field:disabled { opacity:.65; cursor:not-allowed; }
.rf-form .rf-field[aria-invalid=true] { border-color:#a12929; }
.rf-form .rf-choice { position:relative; display:flex; align-items:center; gap:12px; min-width:0; min-height:52px; padding:14px; background:var(--rf-canvas); border:1px solid #a9afa2; border-radius:16px; cursor:pointer; color:var(--rf-ink); font-size:.9rem; font-weight:600; line-height:1.4; transition:background .2s,border-color .2s,transform .2s var(--rf-ease),box-shadow .2s; }
.rf-form .rf-choice:hover { border-color:#527118; }
.rf-form .rf-choice:has(input:checked) { background:#eaf3cf; border-color:#527118; box-shadow:inset 0 0 0 1px #527118; }
.rf-form .rf-choice:has(input:focus-visible) { outline:2px solid #202820; outline-offset:3px; }
.rf-form .rf-choice input { appearance:none; position:relative; display:grid; place-content:center; flex:none; margin:0; width:22px; height:22px; border:1.5px solid #70786a; border-radius:50%; background:#fff; cursor:pointer; }
.rf-form .rf-choice input[type=checkbox] { border-radius:7px; }
.rf-form .rf-choice input:checked { background:var(--rf-ink); border-color:var(--rf-ink); }
.rf-form .rf-choice input:checked::after { content:''; display:block; width:10px; height:6px; border:solid #fff; border-width:0 0 2px 2px; transform:translateY(-1px) rotate(-45deg); }
.rf-form .rf-choice input:focus-visible { outline:2px solid #202820; outline-offset:3px; }
.rf-form .rf-choice:has(input:disabled) { opacity:.55; cursor:not-allowed; }
.rf-form .rf-choice input:disabled { cursor:not-allowed; }
.rf-form .rf-options { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,136px),1fr)); gap:10px; }
.rf-form .rf-submit { display:inline-flex; align-items:center; justify-content:center; min-height:52px; padding:15px 26px; border-radius:999px; border:1px solid transparent; background:var(--rf-lime); color:var(--rf-ink); font-weight:750; cursor:pointer; transition:transform .18s var(--rf-ease),box-shadow .18s,background .18s,color .18s; }
.rf-form .rf-submit:hover:not(:disabled) { background:var(--rf-ink); color:#fff; box-shadow:0 7px 18px #2028201c; }
.rf-form .rf-submit:active:not(:disabled) { transform:scale(.98); }
.rf-form .rf-submit:focus-visible { outline:2px solid #202820; outline-offset:3px; box-shadow:0 0 0 3px white; }
.rf-form .rf-submit:disabled { opacity:.55; cursor:not-allowed; }
.rf-form .rf-total { background:var(--rf-lime); border-radius:20px; }
.rf-form .rf-notice { border-radius:16px; }
.rf-form .rf-upload { border-radius:22px; background:var(--rf-canvas); border-color:#a9afa2; }
.rf-form .rf-upload:hover { background:#eaf3cf; border-color:#527118; }
.rf-form .rf-panel:has(#photos:focus-visible) .rf-upload { outline:2px solid #202820; outline-offset:4px; }
.rf-form .rf-preview { border-radius:18px; }
.rf-form .rf-preview button { border-radius:50%; }
.rf-form .rf-progress { display:block; width:100%; height:10px; appearance:none; border:0; border-radius:99px; overflow:hidden; background:#e9e9e0; }
.rf-form .rf-progress::-webkit-progress-bar { background:#e9e9e0; border-radius:99px; }
.rf-form .rf-progress::-webkit-progress-value { background:#527118; border-radius:99px; transition:width .35s var(--rf-ease); }
.rf-form .rf-progress::-moz-progress-bar { background:#527118; border-radius:99px; }
.rf-form .rf-range { display:block; width:100%; height:44px; appearance:none; background:transparent; cursor:pointer; }
.rf-form .rf-range::-webkit-slider-runnable-track { height:8px; border-radius:999px; background:linear-gradient(to right,#527118 0%,#527118 var(--rf-fill,0%),#e2e5db var(--rf-fill,0%),#e2e5db 100%); }
.rf-form .rf-range::-webkit-slider-thumb { appearance:none; width:26px; height:26px; margin-top:-9px; border:2px solid #527118; border-radius:50%; background:#d4f65a; box-shadow:0 2px 6px #20282026; }
.rf-form .rf-range::-moz-range-track { height:8px; border-radius:999px; background:#e2e5db; }
.rf-form .rf-range::-moz-range-progress { height:8px; border-radius:999px; background:#527118; }
.rf-form .rf-range::-moz-range-thumb { width:22px; height:22px; border:2px solid #527118; border-radius:50%; background:#d4f65a; box-shadow:0 2px 6px #20282026; }
.rf-form .rf-range:focus-visible { outline:2px solid #202820; outline-offset:3px; border-radius:10px; }
@media (hover:hover) and (pointer:fine) { .rf-form .rf-choice:hover:not(:has(input:disabled)) { transform:translateY(-1px); } }
@media (prefers-reduced-motion:reduce) { .rf-form *, .rf-form *::before, .rf-form *::after { transition:none!important; animation:none!important; } .rf-form .rf-choice:hover,.rf-form .rf-submit:active { transform:none!important; } }
@media (forced-colors:active) { .rf-form .rf-choice input,.rf-form .rf-range { appearance:auto; } .rf-form .rf-choice input::after { display:none!important; } .rf-form .rf-choice:has(input:checked) { border:2px solid Highlight; } .rf-form .rf-field:focus,.rf-form .rf-choice:has(input:focus-visible) { outline:2px solid Highlight; } }
`;
export default function FormStyles() { return <style>{styles}</style>; }
