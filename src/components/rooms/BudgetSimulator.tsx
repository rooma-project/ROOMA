"use client";

import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { listingCopy } from "@/lib/listingCopy";
import { useState } from "react";
import DesignRange from "@/components/ui/DesignRange";
import FormStyles from "@/components/ui/FormStyles";
import { formatPrice } from "@/lib/formatPrice";

export default function BudgetSimulator({ rent, deposit, estimatedUtilities }: { rent: number; deposit: number; estimatedUtilities: number }) {
  const { locale, t } = useLanguage();
  const c = discoveryCopy(locale);
  const l = listingCopy[locale];
  const [utilities, setUtilities] = useState(estimatedUtilities);
  const monthly = rent + utilities;
  const moveIn = monthly + deposit;
  const max = Math.max(5000, Math.ceil(estimatedUtilities / 250) * 250);
  return (
    <section className="rf-form rounded-[26px] border border-[#d5d8cb] bg-white p-5 sm:p-7" aria-labelledby="budget-heading">
      <FormStyles />
      <p className="text-xs font-bold uppercase tracking-widest text-[#666E61]">ROOMA / {l.pricing}</p>
      <h2 id="budget-heading" className="mt-2 text-2xl font-bold tracking-tight">{c.budgetTitle}</h2>
      <p className="mt-2 text-sm text-[#666E61]">{l.rent + " + " + l.utilities}</p>
      <dl className="my-5 grid gap-3 text-sm">
        <div className="flex justify-between gap-3"><dt>{l.rent}</dt><dd className="font-semibold">{formatPrice(rent)}</dd></div>
        <div className="flex justify-between gap-3"><dt>{l.deposit}</dt><dd className="font-semibold">{formatPrice(deposit)}</dd></div>
      </dl>
      <DesignRange label={l.utilities} min={0} max={max} step={250} value={utilities} onChange={setUtilities} />
      <button type="button" className="mt-3 text-sm font-semibold underline underline-offset-4" onClick={() => setUtilities(estimatedUtilities)}>{c.resetEstimate}</button>
      <div className="mt-6 grid gap-3" aria-live="polite" aria-atomic="true">
        <div className="rounded-[20px] bg-[#D4F65A] p-5"><p className="text-xs font-bold uppercase tracking-wider">{t("estimatedTotal")}</p><p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{formatPrice(monthly)}</p></div>
        <div className="rounded-[20px] bg-[#202820] p-5 text-white"><p className="text-xs font-semibold uppercase tracking-wider text-[#DCD6FA]">{l.moveIn}</p><p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{formatPrice(moveIn)}</p><p className="mt-2 text-xs text-[#d9e0d5]">{l.rent + " + " + l.utilities + " + " + l.deposit}</p></div>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-[#666E61]">{c.budgetNote}</p>
    </section>
  );
}
