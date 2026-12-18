import { layouts } from "./layout.ts";
import overlaps from "./overlaps.json" with { type: "json" };
const blockers: Record<string, string[]> = overlaps;
const queues = [
  "plush shoe sock book pillow bag",
  "ball pad purse plush radio guitar umbrella car pencil clock plant camera phones hat book sweater",
  "veg cake jam kettle spatula mitt milk clock purse toaster fruit mug cream bottle gift cookie plate book plant pot",
];
export const levels = layouts.map((l, n) => ({
  ...l,
  order: queues[n]?.split(" ") ?? l.order,
  items: l.items.map((i) => ({ ...i, blockedBy: blockers[i.id] ?? [] })),
}));
