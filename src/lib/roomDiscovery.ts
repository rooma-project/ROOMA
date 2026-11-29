import type { Room } from "@/data/rooms";
import { foldSearch, type SmartFilters } from "./smartSearch";

export type DiscoveryFilters = {
  location: string; minPrice: string; maxPrice: string; minSize: string;
  furnished: string; budgetMode: string; sort: string;
};
export const defaultFilters: DiscoveryFilters = {
  location: "", minPrice: "", maxPrice: "", minSize: "", furnished: "all", budgetMode: "rent", sort: "default",
};
export function invalidDiscovery(f: DiscoveryFilters): boolean {
  return [f.minPrice, f.maxPrice, f.minSize].some(v => v !== "" && (!v.trim() || !Number.isFinite(Number(v)) || Number(v) < 0)) ||
    (f.minPrice !== "" && f.maxPrice !== "" && Number(f.minPrice) > Number(f.maxPrice));
}
export function discoverRooms(rooms: readonly Room[], f: DiscoveryFilters): Room[] {
  if (invalidDiscovery(f)) return [];
  const cost = (r: Room) => r.price + (f.budgetMode === "total" ? r.utilities : 0);
  return rooms.filter(r =>
    foldSearch(r.location).includes(foldSearch(f.location.trim())) &&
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
