/** A market is independent of the user's interface language. */
export interface MarketArea {
  id: string;
  name: string;
  aliases: readonly string[];
}
export interface Market {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  currency: string;
  priceLocale: string;
  currencyTokens: readonly string[];
  timeZone: string;
  map: { latitude: number; longitude: number; zoom: number };
  areas: readonly MarketArea[];
  status: "demo" | "active";
}

export const markets: readonly Market[] = [
  {
    id: "tr-istanbul",
    city: "Istanbul",
    country: "Türkiye",
    countryCode: "TR",
    currency: "TRY",
    priceLocale: "tr-TR",
    currencyTokens: ["₺", "try", "tl"],
    timeZone: "Europe/Istanbul",
    map: { latitude: 41.03, longitude: 29.015, zoom: 12 },
    areas: [
      { id: "kadikoy", name: "Kadıköy", aliases: ["kadikoy"] },
      { id: "besiktas", name: "Beşiktaş", aliases: ["besiktas"] },
      { id: "sisli", name: "Şişli", aliases: ["sisli"] },
    ],
    status: "demo",
  },
];

// This identifies the existing sample data, NOT the visitor’s default city.
export const SAMPLE_MARKET_ID = "tr-istanbul";
/** Legacy compatibility only. Do not use to select a visitor region. */
export const DEFAULT_MARKET_ID = SAMPLE_MARKET_ID;
export function getMarket(id: string): Market | undefined {
  return markets.find(market => market.id === id);
}
export const sampleMarket: Market = markets[0];
/** Legacy alias for existing demo data consumers. */
export const pilotMarket = sampleMarket;
export function mapCenter(market: Market): [number, number] {
  return [market.map.latitude, market.map.longitude];
}

export const foldCity = (value: string) => value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
export function marketForCity(city: string): Market | undefined {
  return markets.find(m => [m.city, `${m.city}, ${m.country}`, `${m.city}, ${m.countryCode}`].some(name => foldCity(name) === foldCity(city)));
}
export function marketForTimeZone(zone: string): Market | undefined {
  const matches = markets.filter(m => m.timeZone === zone);
  return matches.length === 1 ? matches[0] : undefined;
}
export function timeZoneLabel(zone: string): string {
  if (!zone || !zone.includes("/") || zone.startsWith("Etc/")) return "";
  return zone.split("/").at(-1)!.replace(/_/g, " ");
}
