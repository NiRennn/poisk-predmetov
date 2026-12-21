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
  boxSize: number;
  practice?: boolean;
  order: string[];
  items: Item[];
};
export type Board = {
  boxSize: number;
  practice: boolean;
  items: Item[];
  boxes: ({ key: string; contents: string[] } | null)[];
  queue: string[];
  buffer: Item[];
  dust: string[];
  capacity: number;
};
const baseSlots = 5;
const baseBoxes = 2;
export function start(l: Level): Board {
  const dusty = l.order.length >= 16;
  const exposed = l.items.filter(
    (i) =>
      !i.blockedBy.length && l.order.slice(0, baseBoxes).includes(i.categoryId),
  );
  const first = exposed.sort(
    (a, b) => Math.abs(a.x - 0.5) - Math.abs(b.x - 0.5),
  )[0];
  return {
    boxSize: l.boxSize,
    practice: !!l.practice,
    items: l.items,
    boxes: l.order.slice(0, baseBoxes).map((key) => ({ key, contents: [] })),
    queue: l.order.slice(baseBoxes),
    buffer: [],
    dust: dusty
      ? l.items
          .filter((i, k) => i === first || (i.blockedBy.length && k % 21 === 9))
          .map((i) => i.id)
      : [],
    capacity: baseSlots,
  };
}
export function stars(b: Board) {
  // Empty boxes keep their positions after a category is completed.
  const purchases = b.capacity - baseSlots + (b.boxes.length - baseBoxes);
  return Math.max(1, 3 - purchases);
}
export function wipe(b: Board, id: string): Board {
  const item = b.items.find((i) => i.id === id);
  if (!item || !b.dust.includes(id) || blocker(b, item)) return b;
  return { ...b, dust: b.dust.filter((key) => key !== id) };
}
export function blocker(b: Board, i: Item) {
  // Items are stored back to front. Prefer the visible top of the stack.
  for (let k = b.items.length - 1; k >= 0; k--) {
    if (i.blockedBy.includes(b.items[k].id)) return b.items[k];
  }
}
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
  if (b.dust.includes(id)) return wipe(b, id);
  const items = b.items.filter((a) => a !== i),
    k = slot(b, i);
  if (k < 0) return { ...b, items, buffer: [...b.buffer, i] };
  const boxes = b.boxes.slice(),
    box = boxes[k]!;
  if (box.contents.length + 1 < b.boxSize) {
    boxes[k] = { ...box, contents: [...box.contents, i.spriteId] };
    return { ...b, items, boxes };
  }
  return refill({ ...b, items }, k);
}
// The tray may already contain the entire next category.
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
    if (contents.length !== b.boxSize) {
      boxes[k] = { key, contents };
      break;
    }
  }
  return { ...b, boxes, buffer, queue };
}
export type Upgrade = "box" | "cell";
export function upgrade(b: Board, type: Upgrade): Board {
  if (b.practice) return b;
  if (type === "cell")
    return b.capacity < 7 ? { ...b, capacity: b.capacity + 1 } : b;
  return b.boxes.length === baseBoxes && b.queue.length
    ? refill(b, baseBoxes)
    : b;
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
    l.order.some(
      (k) => l.items.filter((i) => i.categoryId === k).length !== l.boxSize,
    )
  )
    return false;
  let b = start(l);
  while (status(b) === "playing") b = move(b, solutionStep(b)!.id);
  return status(b) === "won";
}
