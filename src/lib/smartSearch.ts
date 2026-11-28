import { sampleMarket } from "./markets";

/** Rule-based discovery, independent of React and any AI provider. */
export interface SearchMarket {
  city: string;
  currency: string;
  currencyTokens: readonly string[];
  areas: readonly { name: string; aliases: readonly string[] }[];
}
export const istanbulSearchMarket: SearchMarket = {
  city: sampleMarket.city,
  currency: sampleMarket.currency,
  currencyTokens: sampleMarket.currencyTokens,
  areas: sampleMarket.areas,
};
export const foldSearch = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export type SmartFilters = { area: string | null; maxBudget: number | null; budgetMode: "rent" | "total"; furnished: boolean | null; minSize: number | null };
export type SearchIntent = { filters: SmartFilters; issues: string[]; remaining: string; hasFilters: boolean };

function amountValue(raw: string): number | null {
  // Accept whole numbers and conventional thousands separators, never decimal guesses.
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+|\d{1,3}(?: \d{3})+)$/.test(raw)) return null;
  const n = Number(raw.replace(/[., ]/g, ""));
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

export function parseSmartSearch(query: string, market: SearchMarket = istanbulSearchMarket): SearchIntent {
  let rest = foldSearch(query).replace(/\s+/g, " ").trim();
  const issues: string[] = [];
  const foreignCurrencies = ["eur", "usd", "gbp", "nok", "rub", "sar", "cad", "aud", "jpy", "cny", "€", "$", "£", "₽", "¥"];
  if (foreignCurrencies.some(token => !market.currencyTokens.includes(token) && new RegExp(/^[a-z]+$/.test(token) ? `\\b${escapeRegex(token)}\\b` : escapeRegex(token)).test(rest))) issues.push(`This search currently supports ${market.currency}. Enter a budget in the local currency.`);
  if (/\d\s*(?:k|bin|thousand|million)\b/.test(rest)) issues.push("Write the full budget amount, e.g. 20000 instead of 20k.");
  const filters: SmartFilters = { area: null, maxBudget: null, budgetMode: "rent", furnished: null, minSize: null };
  const strip = (pattern: RegExp) => { rest = rest.replace(pattern, " "); };
  const areas = market.areas.filter(a => [a.name, ...a.aliases].some(alias => new RegExp(`\\b${escapeRegex(foldSearch(alias))}\\b`).test(rest)));
  if (areas.length > 1) issues.push("Choose one neighbourhood per search.");
  else if (areas.length === 1) { filters.area = areas[0].name; for (const alias of [areas[0].name, ...areas[0].aliases]) strip(new RegExp(`\\b${escapeRegex(foldSearch(alias))}\\b`, "g")); }
  // Do not interpret negated furnishing as a positive requirement.
  const noFurniture = /\b(?:unfurnished|not furnished|esyasiz)\b/g;
  const hasNo = new RegExp(noFurniture.source).test(rest);
  strip(noFurniture);
  const yesFurniture = /\b(?:furnished|esyali)\b/g;
  const hasYes = new RegExp(yesFurniture.source).test(rest);
  strip(yesFurniture);
  if (hasNo && hasYes) issues.push("Choose either furnished or unfurnished.");
  else if (hasNo || hasYes) filters.furnished = hasYes;
  const total = /\b(?:monthly total|total monthly cost|rent and utilities|rent plus utilities|including utilities|bills included|faturalar dahil|toplam aylik maliyet|aylik toplam)\b/g;
  if (new RegExp(total.source).test(rest)) { filters.budgetMode = "total"; strip(total); }
  const currency = market.currencyTokens.map(x => escapeRegex(foldSearch(x))).join("|");
  const num = "[0-9]+(?:[., ][0-9]+)*";
  const money = `(?:${currency})?\\s*(${num})\\s*(?:${currency})?`;
  const upper = new RegExp(`\\b(?:under|below|up to|at most|max(?:imum)?(?: rent| budget)?|en fazla|maksimum(?: kira| butce)?)\\s+${money}(?![\\d.,])|${money}\\s+(?:altinda|ve alti)\\b`, "g");
  const budgets = Array.from(rest.matchAll(upper));
  if (budgets.length > 1) issues.push("Use a single maximum budget.");
  else if (budgets.length === 1) {
    const n = amountValue((budgets[0][1] ?? budgets[0][2]).trim());
    if (n === null) issues.push("Use a whole budget, e.g. 18000 or 18.000.");
    else filters.maxBudget = n;
  }
  strip(upper);
  const size = /\b(?:at least|min(?:imum)?(?: size)?|en az)\s+(\d+(?:[.,]\d+)?)\s*(?:m2|m²|sqm|square metres|square meters|metrekare)(?!\w)/g;
  const sizes = Array.from(rest.matchAll(size));
  if (sizes.length > 1) issues.push("Use a single minimum room size.");
  else if (sizes.length === 1) { const n = Number(sizes[0][1].replace(",", ".")); if (Number.isFinite(n) && n >= 0) filters.minSize = n; else issues.push("Enter a valid room size."); }
  strip(size);
  // Only discard known connective words, never unsupported constraints or numbers.
  strip(new RegExp(`\\b${escapeRegex(foldSearch(market.city))}\\b`, "g"));
  strip(/\b(?:find|me|a|an|the|room|rooms|student|in|please|i|want|need|with|and|for|rent|budget|monthly|per month|show|looking|look|oda|odalar|bana|bir|bul|ariyorum|istiyorum|ogrenci|kira|butce|aylik|ve|icin|olan|olsun|de|da)\b/g);
  const remaining = rest.replace(/[!?;:'’"()]/g, " ").replace(/\s+/g, " ").trim().replace(/^[,\s]+|[,\s]+$/g, "");
  const hasFilters = filters.area !== null || filters.maxBudget !== null || filters.furnished !== null || filters.minSize !== null;
  return { filters, issues, remaining, hasFilters };
}

export function searchSampleRooms<T extends { location: string; price: number; utilities: number; furnished: boolean; size: number }>(rooms: readonly T[], filters: SmartFilters): T[] {
  return rooms.filter(room =>
    (filters.area === null || foldSearch(room.location).includes(foldSearch(filters.area))) &&
    (filters.maxBudget === null || room.price + (filters.budgetMode === "total" ? room.utilities : 0) <= filters.maxBudget) &&
    (filters.furnished === null || room.furnished === filters.furnished) &&
    (filters.minSize === null || room.size >= filters.minSize)
  );
}
