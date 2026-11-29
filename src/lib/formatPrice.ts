import { sampleMarket } from "./markets";

export interface PriceFormatOptions {
  currency?: string;
  locale?: string;
}
const sampleFormatter = new Intl.NumberFormat(sampleMarket.priceLocale, {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Format the supplied amount in its original currency. Never converts money. */
export function formatPrice(amount: number, options: PriceFormatOptions = {}): string {
  const currency = (options.currency ?? sampleMarket.currency).toUpperCase();
  const locale = options.locale ?? sampleMarket.priceLocale;
  // Preserve the original Istanbul UI's ₺15.000 display.
  if (currency === sampleMarket.currency && locale === sampleMarket.priceLocale) {
    return `₺${sampleFormatter.format(amount)}`;
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "symbol",
  }).format(amount);
}
