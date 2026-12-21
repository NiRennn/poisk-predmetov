import { it, expect } from "vitest";
import { levels } from "../brands/levels";
import { tutorialItems } from "./lesson";
import {
  start,
  move,
  upgrade,
  verify,
  status,
  solutionStep,
  stars,
  wipe,
  blocker,
} from "./engine";
it("charges one star per upgrade in either order and keeps at least one", () => {
  const b = start(levels[2]);
  expect(stars(b)).toBe(3);
  const box = upgrade(b, "box");
  const cell = upgrade(b, "cell");
  expect(stars(box)).toBe(2);
  expect(stars(cell)).toBe(2);
  expect(stars(upgrade(box, "box"))).toBe(2);
  expect(stars(upgrade(box, "cell"))).toBe(1);
  expect(stars(upgrade(cell, "cell"))).toBe(1);
  expect(stars(upgrade(cell, "box"))).toBe(1);
  expect(stars(upgrade(upgrade(cell, "box"), "cell"))).toBe(1);
});
it("keeps the star limit after boxes are filled", () => {
  const b = start(levels[2]);
  for (const initial of [upgrade(b, "box"), upgrade(b, "cell")]) {
    let board = initial;
    while (status(board) === "playing")
      board = move(board, solutionStep(board)!.id);
    expect(status(board)).toBe("won");
    expect(stars(board)).toBe(2);
  }
});
it("dust must be uncovered and cleaned before collecting an item", () => {
  for (const l of levels.slice(0, 2)) expect(start(l).dust).toEqual([]);
  for (const l of levels.slice(2)) {
    const b = start(l);
    const dusty = b.items.filter((i) => b.dust.includes(i.id));
    const covered = dusty.find((i) => blocker(b, i))!;
    expect(wipe(b, covered.id)).toBe(b);
    const top = dusty.find((i) => !blocker(b, i))!;
    const clean = wipe(b, top.id);
    expect(clean.dust).not.toContain(top.id);
    expect(clean.items).toBe(b.items);
    expect(move(clean, top.id).items).not.toContain(top);
  }
});
const [practice, ...rooms] = levels;
for (const l of levels)
  it(l.name, () => {
    expect(
      l.order.map((k) => l.items.filter((i) => i.categoryId === k).length),
    ).toEqual(l.order.map(() => l.boxSize));
    expect(verify(l)).toBe(true);
  });
it("keeps the first room solvable after the guided moves", () => {
  let board = start(practice);
  for (const sprite of tutorialItems) {
    const item = board.items.find((i) => i.spriteId === sprite)!;
    const next = move(board, item.id);
    expect(next).not.toBe(board);
    board = next;
  }
  expect(board.buffer.map((i) => i.spriteId)).toEqual(["book_03"]);
  expect(board.boxes.map((box) => box?.contents)).toEqual([
    ["plush_03"],
    ["shoe_01"],
  ]);
  expect(board.items).toHaveLength(6);
  expect(upgrade(board, "box")).toBe(board);
  expect(upgrade(board, "cell")).toBe(board);
  while (status(board) === "playing")
    board = move(board, solutionStep(board)!.id);
  expect(status(board)).toBe("won");
});
it("allows any legal order in practice, even when skipping the instructions", () => {
  const seen = new Set<string>();
  function explore(board: ReturnType<typeof start>) {
    // Future moves depend on the remaining pieces and which categories are open.
    const key = JSON.stringify([
      board.items.map((i) => i.id),
      board.boxes.map((box) => box?.key),
    ]);
    if (seen.has(key)) return;
    seen.add(key);
    expect(status(board)).not.toBe("lost");
    for (const item of board.items) {
      const next = move(board, item.id);
      if (next !== board) explore(next);
    }
  }
  explore(start(practice));
});
it("requires the tray before either starting box can close, with room for a mistake", () => {
  for (const [index, level] of rooms.entries()) {
    const opening = level.order.slice(0, 2);
    const byId = new Map(level.items.map((item) => [item.id, item]));
    for (const key of opening) {
      // Include objects stacked on other blockers, counting shared ones only once.
      const required = new Set(
        level.items.filter((item) => item.categoryId === key),
      );
      for (const item of required)
        for (const id of item.blockedBy) required.add(byId.get(id)!);
      const waiting = [...required].filter(
        (item) => !opening.includes(item.categoryId),
      );
      expect(waiting.length, level.name).toBeGreaterThanOrEqual(
        index < 3 ? 2 : 3,
      );
    }
    let b = start(level);
    while (status(b) === "playing") {
      b = move(b, solutionStep(b)!.id);
      expect(b.buffer.length, level.name).toBeLessThan(b.capacity);
    }
    expect(status(b)).toBe("won");
  }
});
it("checks room sizes and a path with the extra box", () => {
  expect(levels.map((l) => l.items.length)).toEqual([
    9, 36, 96, 120, 126, 132, 138, 144, 150, 156, 162, 168, 174, 180, 186,
  ]);
  for (const level of rooms) {
    let b = upgrade(start(level), "box");
    while (status(b) === "playing") b = move(b, solutionStep(b)!.id);
    expect(status(b)).toBe("won");
  }
});
it("catalog", () =>
  expect(
    new Set(levels.flatMap((l) => l.items.map((i) => i.spriteId))).size,
  ).toBe(240));
it("blocking, overflow and automatic transfer", () => {
  let b = start(rooms[0]);
  const locked = b.items.find((i) => i.blockedBy.length)!;
  expect(move(b, locked.id)).toBe(b);
  b = start({
    ...rooms[0],
    order: ["plush", "book", "pillow", "shoe", "sock", "bag"],
    items: rooms[0].items.map((i) => ({ ...i, blockedBy: [] })),
  });
  const pillows = b.items.filter((i) => i.categoryId === "pillow");
  for (const i of pillows) b = move(b, i.id);
  expect(b.buffer.length).toBe(5);
  expect(status(b)).toBe("playing");
  expect(status({ ...b, items: [pillows[5]] })).toBe("lost");
  for (const i of b.items.filter((i) => i.categoryId === "plush"))
    b = move(b, i.id);
  expect(b.buffer.length).toBe(0);
  expect(b.boxes[0]?.contents.length).toBe(5);
});
it("every covered item stays locked until all blockers are removed", () => {
  for (const l of levels) {
    const b = start(l);
    expect(b.items.filter((i) => i.blockedBy.length).length).toBeGreaterThan(
      l.practice ? 3 : 20,
    );
    for (const i of b.items)
      for (const id of i.blockedBy) {
        const over = b.items.find((a) => a.id === id)!;
        expect(over.zIndex).toBeGreaterThan(i.zIndex);
        const pair = { ...b, items: [i, over] };
        expect(move(pair, i.id)).toBe(pair);
        const alone = { ...b, items: [i] };
        expect(move(alone, i.id)).not.toBe(alone);
      }
  }
});
it("ignores edge contacts on the yellow studio backpack but respects the pencil", () => {
  const b = start(rooms[3]);
  const bag = b.items.find((item) => item.spriteId === "bag_04")!;
  const clear = {
    ...b,
    items: b.items.filter((item) =>
      ["bag_04", "mug_06", "phones_01", "camera_02", "mug_02"].includes(
        item.spriteId,
      ),
    ),
  };
  expect(move(clear, bag.id).buffer).toEqual([bag]);
  const pencil = b.items.find((item) => item.spriteId === "pencil_01")!;
  const covered = { ...clear, items: [...clear.items, pencil] };
  expect(move(covered, bag.id)).toBe(covered);
});
it("can lose in kitchen", () => {
  let b = start(rooms[2]);
  while (status(b) === "playing") {
    const choices = b.items.filter((i) => move(b, i.id) !== b);
    const i =
      choices.find((i) => !b.boxes.some((x) => x?.key === i.categoryId)) ??
      choices[0];
    b = move(b, i.id);
  }
  expect(status(b)).toBe("lost");
});

it("limits upgrades and clears a full category waiting in the buffer", () => {
  let b = start({
    ...rooms[0],
    items: rooms[0].items.map((i) => ({ ...i, blockedBy: [] })),
  });
  expect(b.boxes).toHaveLength(2);
  b = upgrade(upgrade(b, "cell"), "cell");
  expect(upgrade(b, "cell")).toBe(b);
  const waiting = b.queue[0];
  for (const i of b.items.filter((i) => i.categoryId === waiting))
    b = move(b, i.id);
  expect(b.buffer.length).toBe(6);
  const next = upgrade(b, "box");
  expect(next.buffer).toHaveLength(0);
  expect(next.boxes[2]?.key).toBe(b.queue[1]);
  expect(upgrade(next, "box")).toBe(next);
});
it("keeps all landed sprites in order and stacks every transferred item", () => {
  const b = start({
    ...rooms[0],
    items: rooms[0].items.map((i) => ({ ...i, blockedBy: [] })),
  });
  const direct = b.items.filter((i) => i.categoryId === b.boxes[0]?.key);
  const waiting = b.items.filter((i) => i.categoryId === b.queue[0]);
  let current = move(move(b, waiting[3].id), waiting[1].id);
  for (const i of direct.slice(0, 5)) {
    current = move(current, i.id);
    expect(current.boxes[0]?.contents).toEqual(
      direct.slice(0, direct.indexOf(i) + 1).map((a) => a.spriteId),
    );
  }
  current = move(current, direct[5].id);
  expect(current.boxes[0]).toEqual({
    key: b.queue[0],
    contents: [waiting[3].spriteId, waiting[1].spriteId],
  });
});
