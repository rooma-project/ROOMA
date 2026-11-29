// Comparison calculations are independent of React and formatting.
export const MAX_COMPARE_ROOMS = 3;

export interface ComparisonCost {
  price: number;
  utilities: number;
  deposit: number;
}

export function comparisonCosts(room: ComparisonCost) {
  const monthly = room.price + room.utilities;
  return { monthly, moveIn: monthly + room.deposit, yearly: monthly * 12 };
}

export function monthlyCostGap(rooms: readonly ComparisonCost[]): number | null {
  if (rooms.length < 2) return null;
  const totals = rooms.map(room => comparisonCosts(room).monthly);
  return Math.max(...totals) - Math.min(...totals);
}

export function parseCompareIds(snapshot: string): number[] {
  try {
    const data: unknown = JSON.parse(snapshot);
    if (!Array.isArray(data)) return [];
    return [...new Set(data.filter((id): id is number =>
      typeof id === "number" && Number.isSafeInteger(id) && id > 0
    ))].slice(0, MAX_COMPARE_ROOMS);
  } catch { return []; }
}

export function toggleCompareId(ids: readonly number[], id: number): number[] | null {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  if (ids.includes(id)) return ids.filter(item => item !== id);
  return ids.length >= MAX_COMPARE_ROOMS ? null : [...ids, id];
}
