// Scoped home styles; common light/dark tokens come from theme.css.
export const homeStyles = `
.el-home{background:var(--rooma-canvas);color:var(--rooma-ink);min-width:0;flex:1}
.el-home *{box-sizing:border-box}
.elh-shell{max-width:1360px;margin-inline:auto;padding:32px clamp(16px,4vw,56px) 48px;min-width:0}
.elh-intro{display:grid;gap:14px}
.elh-heading h1{font-size:clamp(1.7rem,3vw,2.75rem);font-weight:690;line-height:1.14;letter-spacing:-.035em;margin:0;overflow-wrap:anywhere}
.elh-heading h1 span{font-weight:500}
.elh-heading p{font-size:1rem;line-height:1.5;color:var(--rooma-muted);margin:10px 0 0;max-width:72ch}
.elh-region{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;border-top:1px solid var(--rooma-line);padding-top:10px;font-size:.875rem}
.elh-region>div{display:flex;align-items:center;gap:9px;min-width:0;overflow-wrap:anywhere}
.elh-region small{display:block;color:var(--rooma-muted);font-size:.75rem;margin-top:2px}
.elh-link{display:inline-flex;align-items:center;gap:7px;min-height:44px;color:var(--rooma-link);font-size:.875rem;font-weight:600;text-decoration:none;overflow-wrap:anywhere;max-width:100%}
.elh-link:hover,.elh-card h3 a:hover,.elh-how h3 a:hover{text-decoration:underline;text-underline-offset:3px}
.elh-search{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) auto;gap:12px;align-items:end;padding:14px;background:var(--rooma-surface);border:1px solid var(--rooma-line);border-radius:14px;min-width:0}
.elh-primary{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:10px 20px;border:1px solid transparent;border-radius:10px;background:var(--rooma-lime);color:var(--rooma-on-accent);font-weight:650;cursor:pointer;transition:background-color 180ms ease;overflow-wrap:anywhere;text-align:center}
.elh-primary:hover{background:var(--rooma-accent-hover)}
.elh-shortcuts,.elh-categories{display:flex;gap:8px;flex-wrap:wrap;min-width:0}
.elh-shortcuts a,.elh-categories button{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 13px;font-size:.875rem;font-weight:550;color:var(--rooma-ink);border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-surface);text-decoration:none;cursor:pointer;max-width:100%;overflow-wrap:anywhere}
.elh-shortcuts a:hover,.elh-categories button:hover{background:var(--rooma-raised)}
.elh-categories button[aria-pressed=true]{background:var(--rooma-soft);border-color:var(--rooma-link);font-weight:650}
.elh-section{margin-top:32px;min-width:0}
.elh-section-head{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;margin-bottom:10px}
.elh-section h2{font-size:clamp(1.4rem,2.2vw,1.9rem);font-weight:680;line-height:1.2;letter-spacing:-.02em;margin:0;overflow-wrap:anywhere;scroll-margin-top:100px}
.elh-results{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:8px 0;color:var(--rooma-muted);font-size:.85rem;min-height:30px}
.elh-results p,.elh-note,.elh-muted{margin:0;color:var(--rooma-muted);font-size:.875rem;line-height:1.5;overflow-wrap:anywhere}
.elh-note{margin-block:8px}.elh-intro .elh-note{margin:0}
.elh-text-button{min-height:44px;color:var(--rooma-link);font-size:.875rem;text-decoration:underline;text-underline-offset:3px;cursor:pointer;background:none;border:0}
.elh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;min-width:0}
.elh-card{min-width:0;display:flex;flex-direction:column;gap:10px}
.elh-photo{position:relative;aspect-ratio:4/3;isolation:isolate;border-radius:14px;overflow:hidden;background:var(--rooma-raised)}
.elh-photo>a{display:block;position:absolute;inset:0}.elh-photo img{object-fit:cover}.elh-photo>a:focus-visible{outline-offset:-4px}
.elh-save{position:absolute;inset-block-start:8px;inset-inline-end:8px;z-index:1;max-width:calc(100% - 16px)}
.el-home .elh-save button{width:44px;min-height:44px;padding:0;border-radius:50%;box-shadow:0 2px 6px #0002;margin-inline-start:auto}
.elh-save [role=alert]{padding:8px;background:var(--rooma-surface);color:var(--rooma-ink);border:1px solid var(--rooma-line);border-radius:8px;max-width:220px;overflow-wrap:anywhere}
.elh-card-copy{display:grid;gap:5px;min-width:0;padding-inline:2px}
.elh-location{font-size:.875rem;margin:0;font-weight:600;overflow-wrap:anywhere}
.elh-card h3,.elh-person h3,.elh-how h3,.elh-empty h3{font-size:1.05rem;line-height:1.35;font-weight:650;margin:0;overflow-wrap:anywhere}
.elh-card h3 a,.elh-how h3 a{color:var(--rooma-ink);text-decoration:none}
.elh-price{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap;margin:4px 0 0}.elh-price strong{font-size:1.15rem;font-weight:700}.elh-price span{font-size:.8rem;color:var(--rooma-muted)}
.el-home .elh-compare{margin-top:5px;justify-items:start}.el-home .elh-compare button{width:auto;min-height:44px;border-radius:10px;padding:7px 12px;font-size:.8rem;max-width:100%;overflow-wrap:anywhere}.el-home .elh-compare a{text-align:start;min-height:44px;display:inline-flex;align-items:center}
.elh-person{min-width:0;border:1px solid var(--rooma-line);background:var(--rooma-surface);border-radius:14px;padding:14px}
.elh-person-link{display:grid;grid-template-columns:44px minmax(0,1fr) 18px;gap:12px;align-items:start;text-decoration:none;color:inherit}.elh-person-link:hover h3{text-decoration:underline}
.elh-avatar{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--rooma-raised);color:var(--rooma-ink);font-weight:650}
.elh-person-budget{margin:8px 0 0;font-size:.85rem;overflow-wrap:anywhere}
.elh-discover{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.elh-discover a{display:grid;grid-template-columns:20px minmax(0,1fr) 16px;gap:12px;align-items:center;min-height:56px;padding:12px 14px;background:var(--rooma-surface);border:1px solid var(--rooma-line);border-radius:10px;color:var(--rooma-ink);font-size:.9rem;overflow-wrap:anywhere;text-decoration:none}
.elh-discover a:hover{background:var(--rooma-raised)}
.elh-how{padding-top:22px;border-top:1px solid var(--rooma-line)}.elh-how .elh-grid{margin-top:16px}.elh-how article{position:relative;display:grid;gap:8px;align-content:start;padding-inline-end:26px}.elh-how article>svg{position:absolute;inset-inline-end:0;inset-block-start:4px;color:var(--rooma-muted)}.elh-how p{color:var(--rooma-muted);font-size:.875rem;line-height:1.5;margin:0;overflow-wrap:anywhere}.elh-step-number{font-size:.8rem;color:var(--rooma-muted)}
.elh-empty{display:grid;gap:10px;justify-items:start;background:var(--rooma-surface);border:1px solid var(--rooma-line);border-radius:14px;padding:20px;color:var(--rooma-muted);overflow-wrap:anywhere}.elh-empty h3{color:var(--rooma-ink)}.elh-empty p{margin:0}
.el-home :is(a,button,h2[tabindex]):focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px}.el-home .elh-photo>a:focus-visible{outline-offset:-4px}
.el-home:lang(ar) h1,.el-home:lang(ja) h1,.el-home:lang(ko) h1,.el-home:lang(zh) h1{letter-spacing:normal}
@media(max-width:899px){.elh-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.elh-search{grid-template-columns:repeat(2,minmax(0,1fr))}.elh-search .elh-primary{grid-column:1/-1}}
@media(max-width:599px){.elh-shell{padding-block:20px 32px}.elh-intro{gap:10px}.elh-heading h1 span{display:block;margin-top:4px}.elh-heading p{font-size:.9rem;margin-top:7px}.elh-search{padding:10px;gap:10px}.elh-grid{grid-template-columns:minmax(0,1fr);gap:20px}.elh-section{margin-top:24px}.elh-shortcuts{gap:6px}.elh-shortcuts a{font-size:.8rem;padding:7px 9px}.elh-categories{gap:6px}.elh-categories button{font-size:.8rem;padding:7px 10px}.elh-discover{grid-template-columns:minmax(0,1fr)}.elh-how .elh-grid{gap:16px}.elh-region{font-size:.8rem}.elh-section-head{margin-bottom:8px}}
@media(max-width:360px){.elh-search{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.el-home *{transition:none!important;animation:none!important}}

/* Home uses the existing keyboard-accessible DesignSelect, with isolated styles. */
.el-home .elh-search{position:relative;z-index:2;overflow:visible}
.el-home .elh-search .rh-select{position:relative;display:grid;gap:6px;min-width:0;align-self:stretch}
.el-home .elh-search .rh-select[data-open=true]{z-index:5}
.el-home .elh-search .rh-selectLabel{font-size:.85rem;font-weight:600;color:var(--rooma-muted);overflow-wrap:anywhere}
.el-home .elh-search .rh-selectTrigger{display:grid;grid-template-columns:20px minmax(0,1fr) 16px;align-items:center;gap:10px;width:100%;min-height:48px;padding:10px 12px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-canvas);color:var(--rooma-ink);text-align:start;font:inherit;font-weight:550;cursor:pointer;transition:background-color 120ms,border-color 120ms}
.el-home .elh-search .rh-selectTrigger:hover{background:var(--rooma-raised)}
.el-home .elh-search .rh-select[data-open=true] .rh-selectTrigger{border-color:var(--rooma-link);background:var(--rooma-surface)}
.el-home .elh-search .rh-selectIcon,.el-home .elh-search .rh-selectChevron{color:var(--rooma-muted);flex:none}
.el-home .elh-search .rh-selectChevron{transition:transform 120ms ease}
.el-home .elh-search .rh-select[data-open=true] .rh-selectChevron{transform:rotate(180deg)}
.el-home .elh-search .rh-selectValue{min-width:0;overflow-wrap:anywhere;font-size:.95rem;line-height:1.35}
.el-home .elh-search .rh-selectMenu{position:absolute;inset-inline:0;inset-block-start:calc(100% + 6px);z-index:10;padding:5px;max-height:min(290px,45vh);overflow-y:auto;overscroll-behavior-y:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;border:1px solid var(--rooma-line);border-radius:12px;background:var(--rooma-surface);color:var(--rooma-ink);box-shadow:0 8px 24px #0002;scrollbar-width:thin}
.el-home .elh-search .rh-selectMenu[hidden]{display:none!important}
.el-home .elh-search .rh-selectOption{display:grid;grid-template-columns:minmax(0,1fr) 20px;align-items:center;gap:8px;min-height:46px;padding:9px 10px;border-radius:7px;cursor:pointer;touch-action:pan-y;color:var(--rooma-ink)}
.el-home .elh-search .rh-selectOption[data-active=true],.el-home .elh-search .rh-selectOption[aria-selected=true]{background:var(--rooma-soft)}
.el-home .elh-search .rh-optionCopy{min-width:0;display:grid;gap:2px;overflow-wrap:anywhere}
.el-home .elh-search .rh-optionCopy strong{font-size:.9rem;font-weight:550;line-height:1.4}
.el-home .elh-search .rh-optionCopy small{font-size:.75rem;color:var(--rooma-muted)}
.el-home .elh-search .rh-optionCheck{display:grid;place-items:center;background:transparent!important;color:var(--rooma-link)!important;width:20px;height:20px}
@media(max-width:599px){.el-home .elh-search{grid-template-columns:minmax(0,1fr)}.el-home .elh-search .rh-selectValue{font-size:1rem}.el-home .elh-search .rh-selectLabel{font-size:.82rem}}
@media(prefers-reduced-motion:reduce){.el-home .elh-search .rh-selectTrigger,.el-home .elh-search .rh-selectChevron{transition:none}}
`;
