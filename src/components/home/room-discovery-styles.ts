export const discoveryStyles = `
 
.eld{background:var(--rooma-canvas);color:var(--rooma-ink);min-width:0;flex:1}
.eld *{box-sizing:border-box}.eld-shell{max-width:1360px;margin:auto;padding:28px clamp(16px,4vw,56px) 48px;min-width:0}
.eld-head,.eld-result-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px 16px;margin-bottom:16px}
.eld-head h1{font-size:clamp(1.65rem,3vw,2.35rem);font-weight:680;line-height:1.18;margin:0;overflow-wrap:anywhere}.eld-head p,.eld-note,.eld-result-head p{font-size:.875rem;color:var(--rooma-muted);margin:6px 0;line-height:1.5}
.eld-toolbar{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:12px;align-items:end;position:relative;z-index:3;margin-bottom:10px}
.eld-link,.eld-primary,.eld-secondary{display:inline-flex;gap:8px;align-items:center;justify-content:center;min-height:44px;max-width:100%;padding:10px 14px;font-size:.875rem;font-weight:600;border-radius:10px;text-align:center;overflow-wrap:anywhere;cursor:pointer;text-decoration:none;transition:background-color 120ms ease}
.eld-link{color:var(--rooma-link);padding-inline:4px}.eld-link:hover{text-decoration:underline}.eld-primary{color:var(--rooma-on-accent);background:var(--rooma-lime);border:1px solid transparent}.eld-primary:hover{background:var(--rooma-accent-hover)}.eld-secondary{color:var(--rooma-ink);background:var(--rooma-surface);border:1px solid var(--rooma-control)}.eld-secondary:hover{background:var(--rooma-raised)}
.eld-panel{position:relative;border:1px solid var(--rooma-line);border-radius:12px;background:var(--rooma-surface);margin-block:10px;min-width:0}.eld-panel[open]{z-index:2}.eld-panel:focus-within{z-index:3}.eld-panel summary{display:flex;gap:10px;align-items:center;padding:12px 16px;min-height:48px;cursor:pointer;font-size:.95rem;font-weight:600;list-style:none}.eld-panel summary::-webkit-details-marker{display:none}.eld-panel summary span{flex:1;min-width:0;overflow-wrap:anywhere}.eld-panel[open] summary>svg:last-child{transform:rotate(180deg)}
.eld-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:14px;padding:12px 16px 18px;border-top:1px solid var(--rooma-line)}.eld-field,.eld-query label{display:grid;gap:6px;color:var(--rooma-muted);font-weight:550;font-size:.85rem;overflow-wrap:anywhere}.eld input{display:block;width:100%;min-width:0;min-height:48px;font:inherit;font-size:1rem;padding:10px 12px;border:1px solid var(--rooma-control);border-radius:10px;color:var(--rooma-ink);background:var(--rooma-canvas)}.eld input::placeholder{color:var(--rooma-muted)}.eld input[aria-invalid=true]{border-color:#B45B4C}
.eld-query{padding:12px 16px 16px;border-top:1px solid var(--rooma-line);display:grid;gap:8px}.eld-query>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}.eld-query p,.eld-review p{font-size:.85rem;color:var(--rooma-muted);margin:0;overflow-wrap:anywhere}.eld-review{display:grid;gap:8px;padding:12px 16px 16px;border-top:1px solid var(--rooma-line);justify-items:start;overflow-wrap:anywhere}
.eld-chips{display:flex;flex-wrap:wrap;gap:6px;margin-block:14px}.eld-chips button{display:inline-flex;align-items:center;gap:6px;min-height:44px;max-width:100%;border:1px solid var(--rooma-line);border-radius:999px;padding:8px 12px;color:var(--rooma-ink);background:var(--rooma-surface);font-size:.8rem;cursor:pointer;overflow-wrap:anywhere;text-align:start}.eld-chips button:hover{background:var(--rooma-soft)}
.eld-result-head{margin-top:14px;margin-bottom:12px}.eld-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px 20px;min-width:0}.eld-empty{border:1px solid var(--rooma-line);border-radius:14px;background:var(--rooma-surface);padding:24px;display:grid;gap:12px;justify-items:start;overflow-wrap:anywhere}.eld-empty h2{font-size:1.2rem;font-weight:650;margin:0}.eld-empty p{margin:0;color:var(--rooma-muted)}.eld-empty>div{display:flex;flex-wrap:wrap;gap:8px}.eld-note{margin-top:22px}.eld-skeleton{display:grid;gap:10px}.eld-skeleton>div{aspect-ratio:4/3;border-radius:14px;background:var(--rooma-raised)}.eld-skeleton span{display:block;width:70%;height:14px;border-radius:4px;background:var(--rooma-raised)}.eld-skeleton span:last-child{width:45%}
.eld :is(a,button,input,summary):focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px}
@media(max-width:1023px){.eld-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.eld-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:599px){.eld-shell{padding-block:20px 32px}.eld-grid,.eld-fields,.eld-toolbar{grid-template-columns:minmax(0,1fr)}.eld-toolbar>a{justify-self:start}.eld-query>div{grid-template-columns:minmax(0,1fr)}.eld-panel summary,.eld-fields,.eld-query,.eld-review{padding-inline:12px}.eld-grid{gap:24px}.eld-head{margin-bottom:12px}}
@media(prefers-reduced-motion:reduce){.eld *{transition:none!important;animation:none!important}}
/* Shared custom select, scoped to discovery. */

.eld .rh-select{position:relative;display:grid;gap:6px;min-width:0;align-self:stretch}
.eld .rh-select[data-open=true]{z-index:5}
.eld .rh-selectLabel{font-size:.85rem;font-weight:600;color:var(--rooma-muted);overflow-wrap:anywhere}
.eld .rh-selectTrigger{display:grid;grid-template-columns:20px minmax(0,1fr) 16px;align-items:center;gap:10px;width:100%;min-height:48px;padding:10px 12px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-canvas);color:var(--rooma-ink);text-align:start;font:inherit;font-weight:550;cursor:pointer;transition:background-color 120ms,border-color 120ms}
.eld .rh-selectTrigger:hover{background:var(--rooma-raised)}
.eld .rh-select[data-open=true] .rh-selectTrigger{border-color:var(--rooma-link);background:var(--rooma-surface)}
.eld .rh-selectIcon,.eld .rh-selectChevron{color:var(--rooma-muted);flex:none}
.eld .rh-selectChevron{transition:transform 120ms ease}
.eld .rh-select[data-open=true] .rh-selectChevron{transform:rotate(180deg)}
.eld .rh-selectValue{min-width:0;overflow-wrap:anywhere;font-size:.95rem;line-height:1.35}
.eld .rh-selectMenu{position:absolute;inset-inline:0;inset-block-start:calc(100% + 6px);z-index:10;padding:5px;max-height:min(290px,45vh);overflow-y:auto;overscroll-behavior-y:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;border:1px solid var(--rooma-line);border-radius:12px;background:var(--rooma-surface);color:var(--rooma-ink);box-shadow:0 8px 24px #0002;scrollbar-width:thin}
.eld .rh-selectMenu[hidden]{display:none!important}
.eld .rh-selectOption{display:grid;grid-template-columns:minmax(0,1fr) 20px;align-items:center;gap:8px;min-height:46px;padding:9px 10px;border-radius:7px;cursor:pointer;touch-action:pan-y;color:var(--rooma-ink)}
.eld .rh-selectOption[data-active=true],.eld .rh-selectOption[aria-selected=true]{background:var(--rooma-soft)}
.eld .rh-optionCopy{min-width:0;display:grid;gap:2px;overflow-wrap:anywhere}
.eld .rh-optionCopy strong{font-size:.9rem;font-weight:550;line-height:1.4}
.eld .rh-optionCopy small{font-size:.75rem;color:var(--rooma-muted)}
.eld .rh-optionCheck{display:grid;place-items:center;background:transparent!important;color:var(--rooma-link)!important;width:20px;height:20px}
@media(max-width:599px){.eld .rh-selectValue{font-size:1rem}.eld .rh-selectLabel{font-size:.82rem}}
@media(prefers-reduced-motion:reduce){.eld .rh-selectTrigger,.eld .rh-selectChevron{transition:none}}

`;
