"use client";
import { useId, type CSSProperties } from "react";
import { formatPrice } from "@/lib/formatPrice";

type Props = { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void; name?: string; };
export default function DesignRange({ label, value, min, max, step = 500, onChange, name }: Props) {
  const id = useId();
  const percent = max > min ? Math.max(0, Math.min(100, (value-min)/(max-min)*100)) : 0;
  return <div>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <output htmlFor={id} className="rounded-full bg-[#D4F65A] px-3 py-1 font-bold tabular-nums">{formatPrice(value)}</output>
    </div>
    <input className="rf-range" style={{"--rf-fill":`${percent}%`} as CSSProperties} id={id} name={name} type="range" min={min} max={max} step={step} value={value} aria-valuetext={formatPrice(value)} onChange={event=>onChange(Number(event.currentTarget.value))}/>
    <div className="flex justify-between text-xs text-[#666E61]"><span>{formatPrice(min)}</span><span>{formatPrice(max)}</span></div>
  </div>;
}
