export type Item = {
  id: string;
  categoryId: string;
  spriteId: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  zIndex: number;
  hanging?: boolean;
  blockedBy: string[];
};
export type Level = {
  name: string;
  room: string;
  order: string[];
  items: Item[];
};
export type Board = {
  items: Item[];
  boxes: ({ key: string; contents: string[] } | null)[];
  queue: string[];
  buffer: Item[];
  capacity: number;
};
export function start(l: Level): Board {
  return {
    items: l.items,
    boxes: l.order.slice(0, 2).map((key) => ({ key, contents: [] })),
    queue: l.order.slice(2),
    buffer: [],
    capacity: 5,
  };
}
export const blocker = (b: Board, i: Item) =>
  b.items.find((a) => i.blockedBy.includes(a.id));
export const slot = (b: Board, i: Item) =>
  b.boxes.findIndex((x) => x?.key === i.categoryId);
export const legal = (b: Board, i: Item) =>
  !blocker(b, i) && (b.buffer.length < b.capacity || slot(b, i) >= 0);
export function status(b: Board) {
  if (!b.items.length && !b.buffer.length) return "won";
  return b.items.some((i) => legal(b, i)) ? "playing" : "lost";
}
export function move(b: Board, id: string): Board {
  const i = b.items.find((a) => a.id === id);
  if (!i || !legal(b, i)) return b;
  const items = b.items.filter((a) => a !== i),
    k = slot(b, i);
  if (k < 0) return { ...b, items, buffer: [...b.buffer, i] };
  const boxes = b.boxes.slice(),
    box = boxes[k]!;
  if (box.contents.length < 5) {
    boxes[k] = { ...box, contents: [...box.contents, i.spriteId] };
    return { ...b, items, boxes };
  }
  return refill({ ...b, items }, k);
}
// With six or seven cells a whole category can already be waiting.
function refill(b: Board, k: number): Board {
  const boxes = b.boxes.slice(),
    queue = b.queue.slice();
  let buffer = b.buffer;
  boxes[k] = null;
  while (queue.length) {
    const key = queue.shift()!;
    const contents = buffer
      .filter((i) => i.categoryId === key)
      .map((i) => i.spriteId);
    buffer = buffer.filter((i) => i.categoryId !== key);
    if (contents.length !== 6) {
      boxes[k] = { key, contents };
      break;
    }
  }
  return { ...b, boxes, buffer, queue };
}
export type Upgrade = "box" | "cell";
export function upgrade(b: Board, type: Upgrade): Board {
  if (type === "cell")
    return b.capacity < 7 ? { ...b, capacity: b.capacity + 1 } : b;
  return b.boxes.length === 2 && b.queue.length ? refill(b, 2) : b;
}
// Prefer filling an open box, then expose a blocked target.
export function solutionStep(b: Board) {
  const active = b.items.filter((i) => slot(b, i) >= 0);
  const free = active.find((i) => legal(b, i));
  if (free) return free;
  const required = (key: string) => {
    const seen = new Set<Item>();
    function visit(i: Item) {
      if (seen.has(i)) return;
      seen.add(i);
      for (const j of b.items) if (i.blockedBy.includes(j.id)) visit(j);
    }
    active.filter((i) => i.categoryId === key).forEach(visit);
    return [...seen].filter((i) => slot(b, i) < 0);
  };
  const plans = b.boxes
    .flatMap((box) => (box ? [required(box.key)] : []))
    .sort((a, b) => a.length - b.length);
  return (
    plans.flat().find((i) => legal(b, i)) ?? b.items.find((i) => legal(b, i))
  );
}
export function verify(l: Level) {
  if (
    new Set(l.items.map((i) => i.id)).size !== l.items.length ||
    l.order.some((k) => l.items.filter((i) => i.categoryId === k).length !== 6)
  )
    return false;
  let b = start(l);
  while (status(b) === "playing") b = move(b, solutionStep(b)!.id);
  return status(b) === "won";
}
