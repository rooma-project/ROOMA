"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export type DesignOption = { value: string; label: string; detail?: string };

type Props = {
  label: string;
  value: string;
  options: readonly DesignOption[];
  onChange: (value: string) => void;
  icon: "location" | "wallet" | "clock" | "calendar";
  /**
   * Multiple mode: `selectedValues` are ticked, clicking an option calls
   * onChange with that option (the parent toggles it) and keeps the menu open.
   */
  multiple?: boolean;
  selectedValues?: readonly string[];
  /**
   * Trigger text when nothing is selected. In single mode it is shown when
   * `value` matches no option (e.g. a cleared choice).
   */
  placeholder?: string;
};

function FieldIcon({ icon }: { icon: Props["icon"] }) {
  return <svg className="rh-selectIcon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icon === "calendar" ? <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></> : icon === "clock" ? <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></> : icon === "location" ? <><path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></> : <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18M16 14h2"/></>}
  </svg>;
}

const fold = (text: string) => text.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export default function DesignSelect({ label, value, options, onChange, icon, multiple = false, selectedValues = [], placeholder }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: "", time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = Math.max(0, options.findIndex(option => option.value === value));
  const current = options[selected];
  const isSelected = (option: DesignOption) => multiple ? selectedValues.includes(option.value) : value === option.value;
  const chosen = multiple ? options.filter(isSelected) : [];
  const triggerText = multiple
    ? chosen.length === 0 ? placeholder ?? label
      : chosen.length <= 2 ? chosen.map(option => option.label).join(", ")
      : `${chosen[0].label}, ${chosen[1].label} +${chosen.length - 2}`
    : placeholder !== undefined && !options.some(option => option.value === value) ? placeholder
    : current?.label ?? "Select";

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const menu = document.getElementById(`${id}-list`);
    const option = document.getElementById(`${id}-option-${active}`);
    if (!menu || !option) return;
    const bounds = menu.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.bottom > bounds.bottom - 6) menu.scrollTop += row.bottom - bounds.bottom + 6;
    else if (row.top < bounds.top + 6) menu.scrollTop -= bounds.top - row.top + 6;
  }, [open, active, id]);

  function show(index = selected) {
    if (!options.length) return;
    setActive(Math.max(0, Math.min(options.length - 1, index)));
    typed.current = { text: "", time: 0 };
    setOpen(true);
  }

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    if (multiple) { setActive(index); return; }
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key;
    if (key === "Tab") { setOpen(false); return; }
    if (key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); return; }
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (open) choose(active); else show();
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
      event.preventDefault();
      const last = options.length - 1;
      const next = key === "Home" ? 0 : key === "End" ? last : Math.max(0, Math.min(last, (open ? active : selected) + (key === "ArrowDown" ? 1 : -1)));
      if (open) setActive(next); else show(next);
      return;
    }
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const now = Date.now();
      const previous = now - typed.current.time < 650 ? typed.current.text : "";
      const query = previous + fold(key);
      const index = options.findIndex(option => fold(option.label).startsWith(query));
      if (!open) show(index >= 0 ? index : selected);
      else if (index >= 0) setActive(index);
      typed.current = { text: query, time: now };
    }
  }

  return <div className="rh-field rh-select rooma-design-select" ref={root} data-open={open}>
    <style>{selectStyles}</style>
    <span id={`${id}-label`} className="rh-selectLabel">{label}</span>
    <button ref={trigger} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-labelledby={`${id}-label ${id}-value`} aria-activedescendant={open ? `${id}-option-${active}` : undefined} className="rh-selectTrigger" onClick={() => open ? setOpen(false) : show()} onKeyDown={keyDown} onBlur={() => setOpen(false)}>
      <FieldIcon icon={icon}/><span id={`${id}-value`} className="rh-selectValue">{triggerText}</span>
      <svg className="rh-selectChevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    <div className="rh-selectMenu" id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} aria-multiselectable={multiple || undefined} hidden={!open}>
      {options.map((option, index) => <div key={option.value} role="option" id={`${id}-option-${index}`} aria-selected={isSelected(option)} data-active={index === active} className="rh-selectOption" onPointerMove={event => { if (event.pointerType === "mouse") setActive(index); }} onPointerDown={event => event.preventDefault()} onClick={() => choose(index)}>
        <span className="rh-optionCopy"><strong>{option.label}</strong>{option.detail && <small>{option.detail}</small>}</span>
        <span className="rh-optionCheck" aria-hidden="true">{isSelected(option) && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>}</span>
      </div>)}
    </div>
  </div>;
}

// Base styles travel with the component, rather than relying on a page wrapper.
const selectStyles = `
html .rh-select.rooma-design-select{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0;width:100%;padding:0;align-self:end;align-content:end;box-sizing:border-box;}
html .rh-select.rooma-design-select[data-open=true]{z-index:40;}
html .rooma-design-select .rh-selectLabel{display:block;min-width:0;padding:0;margin:0;color:var(--rooma-ink);font-size:.875rem;font-weight:600;line-height:1.4;letter-spacing:normal;overflow-wrap:anywhere;}
html .rooma-design-select .rh-selectTrigger{box-sizing:border-box;display:grid;grid-template-columns:20px minmax(0,1fr) 16px;align-items:center;gap:10px;width:100%;min-width:0;min-height:48px;padding:10px 12px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-canvas);color:var(--rooma-ink);text-align:start;font:inherit;font-size:.95rem;font-weight:550;line-height:1.35;cursor:pointer;transition:background-color 150ms ease,border-color 150ms ease;}
html .rooma-design-select .rh-selectValue{display:block;min-width:0;overflow-wrap:anywhere;white-space:normal;line-height:1.35;}
html .rooma-design-select :is(.rh-selectIcon,.rh-selectChevron){display:block;flex:none;margin:0;max-width:100%;color:var(--rooma-muted);}
html .rooma-design-select .rh-selectChevron{transition:transform 150ms ease;}
html .rooma-design-select[data-open=true] .rh-selectChevron{transform:rotate(180deg);}
html .rooma-design-select[data-open=true] .rh-selectTrigger{border-color:var(--rooma-focus);background:var(--rooma-surface);}
html .rooma-design-select .rh-selectTrigger:focus-visible{outline:2px solid var(--rooma-focus);outline-offset:3px;}
html .rooma-design-select .rh-selectMenu{box-sizing:border-box;position:absolute;inset-inline:0;inset-block-start:calc(100% + 6px);inset-block-end:auto;width:100%;min-width:0;max-width:100%;max-height:min(280px,45dvh);z-index:41;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;touch-action:pan-y;padding:5px;border:1px solid var(--rooma-line);border-radius:12px;background:var(--rooma-surface);color:var(--rooma-ink);box-shadow:0 8px 24px #0002;scrollbar-width:thin;}
html .rooma-design-select .rh-selectMenu[hidden]{display:none!important;}
html .rooma-design-select .rh-selectOption{box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) 20px;align-items:center;gap:8px;min-height:44px;padding:9px 10px;border-radius:7px;cursor:pointer;touch-action:pan-y;color:var(--rooma-ink);}
html .rooma-design-select .rh-selectOption:is([data-active=true],[aria-selected=true]){background:var(--rooma-soft);}
html .rooma-design-select .rh-selectOption[data-active=true]{outline:1px solid var(--rooma-focus);outline-offset:-1px;}
html .rooma-design-select .rh-optionCopy{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere;}
html .rooma-design-select .rh-optionCopy strong{font-size:.875rem;font-weight:550;line-height:1.4;}
html .rooma-design-select .rh-optionCopy small{font-size:.75rem;line-height:1.4;color:var(--rooma-muted);}
html .rooma-design-select .rh-optionCheck{display:grid;place-items:center;flex:none;width:20px;height:20px;border-radius:5px;background:transparent!important;color:var(--rooma-link)!important;}
@media(hover:hover) and (pointer:fine){html .rooma-design-select .rh-selectTrigger:hover{background:var(--rooma-raised);}}
@media(prefers-reduced-motion:reduce){html .rooma-design-select :is(.rh-selectTrigger,.rh-selectChevron){transition:none;}}
@media(forced-colors:active){html .rooma-design-select .rh-selectOption[data-active=true]{outline:2px solid Highlight;}html .rooma-design-select .rh-selectOption[aria-selected=true] .rh-optionCheck{border:1px solid Highlight;}}
`;
