import { layouts } from "./layout.ts";
import overlaps from "./overlaps.json" with { type: "json" };
const blockers: Record<string, string[]> = overlaps;
export const levels = layouts.map((l) => ({
  ...l,
  items: l.items.map((i) => ({ ...i, blockedBy: blockers[i.id] ?? [] })),
}));
