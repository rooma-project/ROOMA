"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export type DesignOption = { value: string; label: string; detail?: string };

type Props = {
  label: string;
  value: string;
  options: readonly DesignOption[];
  onChange: (value: string) => void;
  icon: "location" | "wallet";
};

function FieldIcon({ icon }: { icon: Props["icon"] }) {
  return <svg className="rh-selectIcon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icon === "location" ? <><path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></> : <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18M16 14h2"/></>}
  </svg>;
}

const fold = (text: string) => text.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export default function DesignSelect({ label, value, options, onChange, icon }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: "", time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = Math.max(0, options.findIndex(option => option.value === value));
  const current = options[selected];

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

  return <div className="rh-field rh-select" ref={root} data-open={open}>
    <span id={`${id}-label`} className="rh-selectLabel">{label}</span>
    <button ref={trigger} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-labelledby={`${id}-label ${id}-value`} aria-activedescendant={open ? `${id}-option-${active}` : undefined} className="rh-selectTrigger" onClick={() => open ? setOpen(false) : show()} onKeyDown={keyDown} onBlur={() => setOpen(false)}>
      <FieldIcon icon={icon}/><span id={`${id}-value`} className="rh-selectValue">{current?.label ?? "Select"}</span>
      <svg className="rh-selectChevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    <div className="rh-selectMenu" id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} hidden={!open}>
      {options.map((option, index) => <div key={option.value} role="option" id={`${id}-option-${index}`} aria-selected={value === option.value} data-active={index === active} className="rh-selectOption" onPointerMove={event => { if (event.pointerType === "mouse") setActive(index); }} onPointerDown={event => event.preventDefault()} onClick={() => choose(index)}>
        <span className="rh-optionCopy"><strong>{option.label}</strong>{option.detail && <small>{option.detail}</small>}</span>
        <span className="rh-optionCheck" aria-hidden="true">{value === option.value && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>}</span>
      </div>)}
    </div>
  </div>;
}
