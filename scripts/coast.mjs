import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { levels } from "../src/brands/levels.ts";
import { start, move, solutionStep } from "../src/game/engine.ts";
mkdirSync("art", { recursive: true });
const server = await createServer({ server: { port: 5199 } });
await server.listen();
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
  });
  p.setDefaultTimeout(7500);
  p.on("pageerror", (e) => {
    throw e;
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = async (n) => {
    await p.waitForTimeout(600);
    await p.screenshot({ path: "art/coast-" + n + ".png" });
  };
  const canvas = p.locator("canvas[data-pan]");
  const seed = async (count) => {
    await p.evaluate(
      (count) =>
        localStorage.setItem(
          "Cozy Sort-rooms",
          JSON.stringify({
            version: 1,
            state: {
              unlocked: 9,
              tutorialSeen: true,
              coins: 1030,
              best: Object.fromEntries(
                Array.from({ length: count }, (_, level) => [
                  level,
                  { level, stars: 3, points: 1000 },
                ]),
              ),
            },
          }),
        ),
      count,
    );
    await p.reload();
    await click("Выбор уровня");
  };
  await p.goto(server.resolvedUrls.local[0]);
  await seed(8);
  assert.ok(await p.getByText("Побережье после уровня 9").isDisabled());
  await shot("home");
  // Resume a real endgame position one tap before the chapter transition.
  let board = start(levels[8]);
  while (board.items.length > 1) board = move(board, solutionStep(board).id);
  const last = board.items[0];
  await p.evaluate(
    (run) => {
      const data = JSON.parse(localStorage.getItem("Cozy Sort-rooms"));
      data.state.runs = { 8: run };
      data.state.recent = 8;
      localStorage.setItem("Cozy Sort-rooms", JSON.stringify(data));
    },
    {
      board: {
        ...board,
        items: [last.id],
        buffer: board.buffer.map((i) => i.id),
      },
      found: 149,
      actions: 149,
      elapsed: 90000,
      tutorial: false,
      view: { zoom: 1, x: last.x, y: last.y },
    },
  );
  await p.reload();
  await click("Продолжить");
  await canvas.waitFor();
  await p.waitForTimeout(500);
  const [x, y, size] = await canvas.evaluate((e) =>
    e.dataset.pan.split(",").map(Number),
  );
  await p.touchscreen.tap(last.x * size - x, last.y * size - y);
  await p.getByText("Побережье открыто!").waitFor();
  await p.waitForTimeout(3200);
  await shot("transition");
  await click("+30");
  await p.locator("header strong").filter({ hasText: "Уровень 10" }).waitFor();
  await canvas.waitFor();
  await click("Домой");
  await click("Выбор уровня");
  await p.getByText("10. Солнечный пляж").waitFor();
  await seed(9);
  assert.ok(await p.getByRole("button", { name: /^11./ }).isDisabled());
  await shot("unlocked");
  await click("‹ Мой дом");
  await click("Побережье ›");
  await click("Играть");
  await canvas.waitFor();
  await shot(10);
  const spacing = await p
    .locator("header")
    .evaluate(
      (el) =>
        el.nextElementSibling.getBoundingClientRect().top -
        el.getBoundingClientRect().bottom,
    );
  assert.ok(spacing >= 10 && spacing <= 20);
  await click("Настройки");
  assert.equal(
    await p.getByRole("dialog").getByRole("button", { name: "Домой" }).count(),
    0,
  );
  await click("Закрыть");
  await click("Повторить");
  await shot("restart");
  await click("Продолжить");
  await click("Повторить");
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Повторить" })
    .click();
  await canvas.waitFor();
  await click("Домой");
  await click("Продолжить");
  await canvas.waitFor();
  await click("Домой");
  await seed(14);
  await shot("end");
  for (let n = 11; n <= 15; n++) {
    await p.getByRole("button", { name: new RegExp("^" + n + "\\.") }).click();
    await click("Играть");
    await canvas.waitFor();
    await shot(n);
    await click("Домой");
    await click("Выбор уровня");
  }
  console.log(
    "Coast unlock, all six scenes, home, resume, restart and header gap passed",
    spacing,
  );
} finally {
  await browser.close();
  await server.close();
}
