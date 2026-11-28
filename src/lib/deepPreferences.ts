// Optional priorities, separate from the original nine matching inputs.
export const deepSections = [
  { id: "order", keys: ["cleaningSchedule", "dishes", "bathroom", "clutter", "recycling"] },
  { id: "privacy", keys: ["quietHours", "study", "guestNotice", "overnightNotice", "privateItems"] },
  { id: "responsibility", keys: ["bills", "sharedPurchases", "temperature", "communication", "agreements"] },
] as const;
export type DeepKey = (typeof deepSections)[number]["keys"][number];
export const deepKeys = deepSections.flatMap(section => [...section.keys]);
export const priorityValues = [1, 2, 3, 4, 5] as const;
export type Priority = (typeof priorityValues)[number];
export type DeepDraft = Partial<Record<DeepKey, Priority>>;
export const deepStorageKey = "rooma:demo-deep-preferences:v1";
export function parseDeepPreferences(value: unknown): DeepDraft {
  const result: DeepDraft = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return result;
  const record = value as Record<string, unknown>;
  for (const key of deepKeys) {
    const rating = record[key];
    if (priorityValues.some(item => item === rating)) result[key] = rating as Priority;
  }
  return result;
}
export function countDeepPreferences(value: DeepDraft): number {
  return Object.keys(parseDeepPreferences(value)).length;
}
