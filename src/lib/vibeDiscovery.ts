// Illustrative discovery scenarios, not measured neighbourhood attributes.
export const vibes = [
  { id: "cafe", label: "Café culture", description: "A coffee and a change of scenery.", color: "#F5B39B", icon: "coffee" },
  { id: "quiet", label: "Quiet & focused", description: "Room to study and recharge.", color: "#DCD6FA", icon: "book" },
  { id: "social", label: "Social life", description: "Shared moments and new people.", color: "#D4F65A", icon: "people" },
  { id: "nature", label: "Outdoor time", description: "A little fresh air in the city.", color: "#DCE9D1", icon: "leaf" },
  { id: "budget", label: "Budget friendly", description: "Make more room in your budget.", color: "#F7E2AF", icon: "wallet" },
  { id: "commute", label: "Easy commute", description: "Keep daily journeys simple.", color: "#CFE5F5", icon: "train" },
] as const;
export type VibeId = (typeof vibes)[number]["id"];
export const scenarios = [
  { id: "kadikoy", name: "Kadıköy", title: "A little more discovery.", color: "#F5B39B", tags: ["cafe", "social", "nature"] },
  { id: "besiktas", name: "Beşiktaş", title: "Make room for connection.", color: "#DCD6FA", tags: ["social", "cafe", "commute"] },
  { id: "sisli", name: "Şişli", title: "Your own rhythm.", color: "#CFE5F5", tags: ["quiet", "commute"] },
] as const satisfies readonly {id: string; name: string; title: string; color: string; tags: readonly VibeId[]}[];
export const foldLocation = (text: string) => text.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function discoverVibes<T extends { location: string; price: number; utilities: number }>(rooms: readonly T[], selected: readonly VibeId[], maxMonthly: number | null) {
  const available = rooms.filter(room => maxMonthly === null || room.price + room.utilities <= maxMonthly);
  // Budget preference is grounded only in sample room totals, not district-wide affordability.
  const cheapest = Math.min(...available.map(room => room.price + room.utilities));
  return scenarios.map(scenario => {
    const sampleRooms = available.filter(room => foldLocation(room.location).includes(foldLocation(scenario.name)));
    const tags: readonly VibeId[] = scenario.tags;
    const matching = vibes.filter(vibe => selected.includes(vibe.id) && (vibe.id === "budget" ? sampleRooms.some(room => room.price + room.utilities === cheapest) : tags.includes(vibe.id)));
    return { ...scenario, rooms: sampleRooms, matching };
  }).filter(result => result.rooms.length > 0 && (selected.length === 0 || result.matching.length > 0))
    .sort((a,b) => b.matching.length-a.matching.length);
}
