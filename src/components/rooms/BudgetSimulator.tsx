"use client";

import { useId, useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { listingCopy } from "@/lib/listingCopy";
import { localizedPrice } from "@/lib/sampleContentCopy";

export default function BudgetSimulator({ rent, deposit, estimatedUtilities }: { rent: number; deposit: number; estimatedUtilities: number }) {
  const { locale, t } = useLanguage();
  const c = discoveryCopy(locale);
  const l = listingCopy[locale];
  const id = useId();
  const [utilities, setUtilities] = useState(estimatedUtilities);
  const monthly = rent + utilities;
  const max = Math.max(5000, Math.ceil(estimatedUtilities / 250) * 250);
  const price = (value: number) => localizedPrice(locale, value);
  return (
    <section aria-labelledby={`${id}-title`} className="min-w-0">
      <h2 id={`${id}-title`} className="text-xl font-semibold">{c.budgetTitle}</h2>
      <p className="mt-1 text-sm text-[var(--rooma-muted)]">{c.budgetNote}</p>
      <div className="mt-4 rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor={id} className="text-sm font-medium">{l.utilities}</label><output htmlFor={id} className="font-semibold"><bdi>{price(utilities)}</bdi></output></div>
        <input id={id} type="range" min={0} max={max} step={250} value={utilities} aria-valuetext={price(utilities)} onChange={event => setUtilities(Number(event.currentTarget.value))} className="block h-11 w-full cursor-pointer accent-[var(--rooma-link)]"/>
        <div className="flex justify-between text-xs text-[var(--rooma-muted)]"><bdi>{price(0)}</bdi><bdi>{price(max)}</bdi></div>
        <button type="button" className="min-h-11 text-sm text-[var(--rooma-link)] underline underline-offset-4" onClick={() => setUtilities(estimatedUtilities)}>{c.resetEstimate}</button>
        <dl className="mt-3 grid gap-3 border-t border-[var(--rooma-line)] pt-4 text-sm" aria-live="polite" aria-atomic="true">
          <div className="flex flex-wrap justify-between gap-2"><dt>{l.rent}</dt><dd><bdi>{price(rent)}</bdi></dd></div>
          <div className="flex flex-wrap justify-between gap-2"><dt>{l.deposit}</dt><dd><bdi>{price(deposit)}</bdi></dd></div>
          <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--rooma-line)] pt-3 font-semibold"><dt>{t("estimatedTotal")}</dt><dd><bdi>{price(monthly)}</bdi></dd></div>
          <div className="flex flex-wrap justify-between gap-2 font-semibold"><dt>{l.moveIn}</dt><dd><bdi>{price(monthly + deposit)}</bdi></dd></div>
        </dl>
      </div>
    </section>
  );
}
