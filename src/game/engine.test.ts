import { it, expect } from "vitest";
import { levels } from "../brands/levels";
import { start, move, upgrade, verify, status, solutionStep } from "./engine";
for (const l of levels)
  it(l.name, () => {
    expect(
      l.order.map((k) => l.items.filter((i) => i.categoryId === k).length),
    ).toEqual(l.order.map(() => 6));
    expect(verify(l)).toBe(true);
  });
it("requires the tray before either starting box can close, with room for a mistake", () => {
  for (const [index, level] of levels.entries()) {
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
    36, 96, 120, 126, 132, 138, 144, 150,
  ]);
  for (const level of levels) {
    let b = upgrade(start(level), "box");
    while (status(b) === "playing") b = move(b, solutionStep(b)!.id);
    expect(status(b)).toBe("won");
  }
});
it("catalog", () =>
  expect(
    new Set(levels.flatMap((l) => l.items.map((i) => i.spriteId))).size,
  ).toBe(216));
it("blocking, overflow and automatic transfer", () => {
  let b = start(levels[0]);
  const locked = b.items.find((i) => i.blockedBy.length)!;
  expect(move(b, locked.id)).toBe(b);
  b = start({
    ...levels[0],
    order: ["plush", "book", "pillow", "shoe", "sock", "bag"],
    items: levels[0].items.map((i) => ({ ...i, blockedBy: [] })),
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
      20,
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
it("can lose in kitchen", () => {
  let b = start(levels[2]);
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
    ...levels[0],
    items: levels[0].items.map((i) => ({ ...i, blockedBy: [] })),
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
    ...levels[0],
    items: levels[0].items.map((i) => ({ ...i, blockedBy: [] })),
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
