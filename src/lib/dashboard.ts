/** The parts of the dashboard, in the order they start in. */
export const PARTS = [
  ["program", "Active Program"], ["streak", "Shared Streak"], ["weight", "Bodyweight"], ["habits", "Habits"], ["records", "Personal Records"],
  ["muscles", "Sets per Muscle"], ["lifetime", "Lifetime Stats"], ["medals", "Achievements"],
] as const;
export type Part = (typeof PARTS)[number][0];
/** What someone chose: their order, and the parts they switched off. */
export interface Layout { order: string[]; off: string[] }
export const START: Layout = { order: [], off: [] };

/** Every part in the chosen order. Parts added to the app later come last. */
export function arranged({ order }: Layout): Part[] {
  const known = PARTS.map(([id]) => id);
  return [...new Set([...order.filter((id): id is Part => known.includes(id as Part)), ...known])];
}
