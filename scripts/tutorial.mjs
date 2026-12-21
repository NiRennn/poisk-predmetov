import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";
import { levels } from "../src/brands/levels.ts";

mkdirSync("art", { recursive: true });
const server = await createServer({ server: { port: 5195 } });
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
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => {
    throw e;
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const lesson = p.locator("[data-tutorial]");
  const check = async (step) => {
    await p.locator('[data-tutorial="' + step + '"]').waitFor();
    await p.waitForTimeout(300);
    await p.screenshot({ path: "art/lesson-" + step + ".png" });
  };
  await p.goto(server.resolvedUrls.local[0]);
  await click("Играть");
  await check(1);
  await p.locator('[data-box="1"] button > i').click();
  await p.getByRole("dialog").waitFor();
  assert.equal(await p.getByRole("dialog").locator("img").count(), 3);
  await click("Закрыть");
  await check(1);
  await p.touchscreen.tap(70, 430);
  assert.equal(await lesson.getAttribute("data-tutorial"), "1");
  for (let step = 1; step <= 3; step++) {
    const r = await lesson.locator("img").boundingBox();
    await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    await check(step + 1);
  }
  await p
    .locator('[data-box="1"] [data-mouth] img[src$="shoe_01.png"]')
    .waitFor();
  await p.locator('[data-cell="0"] img[src$="book_03.png"]').waitFor();
  await p
    .locator('[data-box="0"] [data-mouth] img[src$="plush_03.png"]')
    .waitFor();
  await p.mouse.move(220, 430);
  await p.mouse.down();
  await p.mouse.move(100, 430, { steps: 5 });
  await p.mouse.up();
  await lesson.waitFor({ state: "detached" });
  assert.equal(await p.locator("[data-found]").getAttribute("data-found"), "3");
  assert.equal(await p.locator("[data-box]").count(), 2);
  const canvas = p.locator("canvas[data-pan]");
  const pan = () =>
    canvas.evaluate((el) => el.dataset.pan.split(",").map(Number));
  const remaining = [
    "shoe_03",
    "plush_02",
    "shoe_02",
    "plush_01",
    "book_01",
    "book_02",
  ];
  for (const [index, key] of remaining.entries()) {
    const item = levels[0].items.find((i) => i.spriteId === key);
    const [panX, , size] = await pan();
    const delta = Math.max(-150, Math.min(150, 187 - (item.x * size - panX)));
    await p.mouse.move(187, 490);
    await p.mouse.down();
    await p.mouse.move(187 + delta, 490, { steps: 5 });
    await p.mouse.up();
    await p.waitForTimeout(300);
    const [x, y] = await pan();
    await p.touchscreen.tap(item.x * size - x, item.y * size - y);
    if (index === 2) {
      await p.locator("[data-closed]").waitFor();
      await p.locator("[data-closed]").evaluate((e) =>
        e.getAnimations({ subtree: true }).forEach((a) => {
          a.pause();
          a.currentTime = 683;
        }),
      );
      await p.screenshot({ path: "art/new-sparkles.png" });
      await p
        .locator("[data-closed]")
        .evaluate((e) =>
          e.getAnimations({ subtree: true }).forEach((a) => a.play()),
        );
    }
    await p.locator('[data-found="' + (index + 4) + '"]').waitFor();
    if (index === 2) {
      await p
        .locator('[data-box="1"] [data-mouth] img[src$="book_03.png"]')
        .waitFor();
      assert.equal(await p.locator("[data-cell] img").count(), 0);
    }
  }
  await p.getByText("GREAT!").waitFor();
  await p.waitForTimeout(2660);
  await p.screenshot({ path: "art/new-stars.png" });
  await p.waitForTimeout(1900);
  await p.screenshot({ path: "art/new-sleep.png" });
  assert.equal(
    await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("Cozy Sort-rooms")).state.best[0].stars,
    ),
    3,
  );
  await click("+30");
  await p.locator("header strong").filter({ hasText: "Уровень 2" }).waitFor();
  await canvas.waitFor();
  assert.equal(await p.locator("[data-box]").count(), 3);
  assert.equal(await p.getByText("0/6", { exact: true }).count(), 2);
  await p.screenshot({ path: "art/lesson-bedroom.png" });
  await p.reload();
  await click("Продолжить");
  await p.locator("canvas[data-pan]").waitFor();
  assert.equal(await lesson.count(), 0);
  await p.reload();
  await click("Настройки");
  await click("Как играть");
  await lesson.waitFor();
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: "art/lesson-small.png" });
  await click("Настройки");
  await click("Язык");
  await click("English");
  await p.getByRole("dialog").locator("button").first().click();
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.waitForTimeout(400);
  await p.locator("[data-found]").screenshot({ path: "art/lesson-wide.png" });
  await click("Skip");
  await lesson.waitFor({ state: "detached" });
  await p.reload();
  await click("Resume");
  await p.locator("canvas[data-pan]").waitFor();
  assert.equal(await lesson.count(), 0);
  await p.reload();
  await p.evaluate(() =>
    localStorage.setItem(
      "Cozy Sort-rooms",
      JSON.stringify({
        state: {
          coins: 743,
          unlocked: 3,
          total: 89,
          best: { 1: { level: 1, points: 89 } },
        },
        version: 0,
      }),
    ),
  );
  await p.reload();
  await click("Play");
  await p.locator("header strong").filter({ hasText: "Level 4" }).waitFor();
  const save = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("Cozy Sort-rooms")),
  );
  assert.equal(save.version, 1);
  assert.equal(save.state.coins, 743);
  assert.equal(save.state.total, 89);
  assert.deepEqual(save.state.best, { 2: { level: 2, points: 89 } });
  console.log("Tutorial completed, replayed and skipped");
} finally {
  await browser.close();
  await server.close();
}
