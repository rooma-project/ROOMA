/** Prototype POIs. Coordinates are illustrative, not verified locations. */
export type PulseCategory = "campus" | "transport" | "social";
export type PulsePoint = {
  id: string;
  category: PulseCategory;
  label: string;
  area: string;
  latitude: number;
  longitude: number;
};
export const pulseCategories = [
  { id: "campus", label: "Campuses", color: "#DCD6FA", symbol: "U" },
  { id: "transport", label: "Transport", color: "#CFE5F5", symbol: "T" },
  { id: "social", label: "Social spaces", color: "#F5B39B", symbol: "S" },
] as const;
const pointsByMarket: Record<string, readonly PulsePoint[]> = {
  "tr-istanbul": [
    { id: "demo-campus-1", category: "campus", label: "Example campus A", area: "Kadıköy", latitude: 40.995, longitude: 29.041 },
    { id: "demo-campus-2", category: "campus", label: "Example campus B", area: "Beşiktaş", latitude: 41.048, longitude: 29.012 },
    { id: "demo-transit-1", category: "transport", label: "Example transit hub A", area: "Kadıköy", latitude: 40.986, longitude: 29.025 },
    { id: "demo-transit-2", category: "transport", label: "Example transit hub B", area: "Şişli", latitude: 41.063, longitude: 28.995 },
    { id: "demo-social-1", category: "social", label: "Example social space A", area: "Kadıköy", latitude: 40.982, longitude: 29.033 },
    { id: "demo-social-2", category: "social", label: "Example social space B", area: "Beşiktaş", latitude: 41.037, longitude: 29.001 },
  ],
};
export function getPulsePoints(marketId: string): readonly PulsePoint[] {
  return Object.prototype.hasOwnProperty.call(pointsByMarket, marketId) ? pointsByMarket[marketId] : [];
}
export function straightLineKm(a: {latitude:number;longitude:number}, b: {latitude:number;longitude:number}): number {
  const rad = (n:number) => n * Math.PI / 180;
  const dLat = rad(b.latitude-a.latitude), dLon = rad(b.longitude-a.longitude);
  const h = Math.sin(dLat/2)**2 + Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dLon/2)**2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0,h))));
}

/** Trusted, static line icons shared by React controls and Leaflet markers. */
export const pulseIconPaths = {
  room: "M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
  campus: "M2 10l10-5 10 5-10 5z M6 12v5c3 3 9 3 12 0v-5 M22 10v7",
  transport: "M7 3h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z M4 11h16 M8 15h.01 M16 15h.01 M8 19l-2 3 M16 19l2 3",
  social: "M3 9h15v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M18 10h2a2 2 0 0 1 0 4h-2 M2 22h19 M8 2v3 M13 2v3",
  check: "M5 12l4 4L19 6",
  plus: "M12 5v14 M5 12h14",
  pin: "M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0z",
  layers: "M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5",
  list: "M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01",
  arrow: "M7 17L17 7 M7 7h10v10",
} as const;
export type PulseIconName = keyof typeof pulseIconPaths;
