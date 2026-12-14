import type { Room } from "@/data/rooms";
import { foldSearch, type SmartFilters } from "./smartSearch";

export type DiscoveryFilters = {
  location: string; minPrice: string; maxPrice: string; minSize: string;
  furnished: string; budgetMode: string; sort: string;
};
export const defaultFilters: DiscoveryFilters = {
  location: "", minPrice: "", maxPrice: "", minSize: "", furnished: "all", budgetMode: "rent", sort: "default",
};
/**
 * `location` may hold several areas. They are stored in the same string
 * field (so saved searches keep their shape), separated by LOCATION_SEPARATOR.
 * An empty value means every area.
 */
export const LOCATION_SEPARATOR = " | ";
export function locationList(value: string): string[] {
  return [...new Set(value.split("|").map(part => part.trim()).filter(Boolean))];
}
/** Adds the area, or removes it when it is already selected. */
export function toggleLocation(value: string, area: string): string {
  const list = locationList(value);
  const key = foldSearch(area.trim());
  const next = list.some(item => foldSearch(item) === key)
    ? list.filter(item => foldSearch(item) !== key)
    : [...list, area.trim()];
  return next.join(LOCATION_SEPARATOR);
}
export function matchesLocation(roomLocation: string, value: string): boolean {
  const list = locationList(value);
  if (!list.length) return true;
  const text = foldSearch(roomLocation);
  return list.some(area => text.includes(foldSearch(area)));
}
export function invalidDiscovery(f: DiscoveryFilters): boolean {
  return [f.minPrice, f.maxPrice, f.minSize].some(v => v !== "" && (!v.trim() || !Number.isFinite(Number(v)) || Number(v) < 0)) ||
    (f.minPrice !== "" && f.maxPrice !== "" && Number(f.minPrice) > Number(f.maxPrice));
}
export function discoverRooms(rooms: readonly Room[], f: DiscoveryFilters): Room[] {
  if (invalidDiscovery(f)) return [];
  const cost = (r: Room) => r.price + (f.budgetMode === "total" ? r.utilities : 0);
  return rooms.filter(r =>
    matchesLocation(r.location, f.location) &&
    (f.minPrice === "" || cost(r) >= Number(f.minPrice)) &&
    (f.maxPrice === "" || cost(r) <= Number(f.maxPrice)) &&
    (f.minSize === "" || r.size >= Number(f.minSize)) &&
    (f.furnished === "all" || (f.furnished === "yes" && r.furnished) || (f.furnished === "no" && !r.furnished))
  ).sort((a,b) => {
    switch(f.sort) {
      case "price-asc": return a.price - b.price;
      case "price-desc": return b.price - a.price;
      case "size-asc": return a.size - b.size;
      case "size-desc": return b.size - a.size;
      default: return 0;
    }
  });
}
export function filtersFromIntent(f: SmartFilters): DiscoveryFilters {
  return {...defaultFilters, location: f.area ?? "", maxPrice: f.maxBudget === null ? "" : String(f.maxBudget), budgetMode: f.budgetMode, furnished: f.furnished === null ? "all" : f.furnished ? "yes" : "no", minSize: f.minSize === null ? "" : String(f.minSize)};
}
