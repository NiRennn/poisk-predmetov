import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync("art", { recursive: true });
const server = await createServer({ server: { port: 5197, strictPort: true } });
await server.listen();
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto("http://localhost:5197");
  await p.evaluate(() =>
    localStorage.setItem(
      "Cozy Sort-rooms",
      JSON.stringify({ state: { unlocked: 2 }, version: 1 }),
    ),
  );
  await p.reload();
  await p.getByText("Играть", { exact: true }).click();
  const canvas = p.locator("canvas[data-pan]");
  const state = () =>
    canvas.evaluate((el) => [
      ...el.dataset.pan.split(",").map(Number),
      document.querySelector("[data-found]").ariaBusy,
    ]);
  const before = await state();
  const tap = async (x, y) => {
    const [a, b, size] = await state();
    await p.touchscreen.tap(x * size - a, y * size - b);
  };
  const done = () =>
    p.waitForFunction(
      () => document.querySelector("[data-found]").ariaBusy === "false",
    );
  await tap(0.5, 0.45);
  await p.mouse.move(160, 520);
  await p.mouse.down();
  await p.mouse.move(210, 530, { steps: 2 });
  await p.mouse.up();
  const moved = await state();
  assert.equal(moved[4], "true");
  assert.ok(moved[0] < before[0] - 30);
  await p.mouse.wheel(0, -95);
  await p.waitForTimeout(60);
  const zoomed = await state();
  assert.equal(zoomed[4], "true");
  assert.ok(zoomed[2] > moved[2]);
  await done();
  await p.waitForTimeout(300);
  await p
    .locator('[data-box="1"] [data-mouth] img[src$="shoe_01.png"]')
    .waitFor();
  await p.screenshot({ path: "art/landed.png" });
  await tap(0.36, 0.59);
  const session = await p.context().newCDPSession(p);
  for (const [type, dist] of [
    ["touchStart", 40],
    ["touchMove", 70],
    ["touchEnd", 0],
  ]) {
    await session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: dist
        ? [
            { x: 185 - dist, y: 515, id: 1 },
            { x: 185 + dist, y: 515, id: 2 },
          ]
        : [],
    });
  }
  const pinched = await state();
  assert.equal(pinched[4], "true");
  assert.ok(pinched[2] > zoomed[2] * 1.3);
  await done();
  await p.waitForTimeout(300);
  await p
    .locator('[data-box="0"] [data-mouth] img[src$="plush_05.png"]')
    .waitFor();
  await p.screenshot({ path: "art/zoomed.png" });
  console.log({ before, moved, zoomed, pinched });
  // Inspect the later rooms in a separate test profile without replaying previous levels.
  await p.reload();
  await p.evaluate(() =>
    localStorage.setItem(
      "Cozy Sort-rooms",
      JSON.stringify({ state: { unlocked: 4 }, version: 1 }),
    ),
  );
  for (const name of ["3. Гостиная", "4. Кухня"]) {
    await p.reload();
    await p.getByText("Выбор уровня", { exact: true }).click();
    await p.getByRole("button", { name, exact: true }).click();
    await p.getByRole("dialog").getByRole("button", { name: "Играть" }).click();
    await canvas.waitFor();
    await p.waitForTimeout(500);
    await p.screenshot({ path: "art/dense" + name[0] + ".png" });
  }
} finally {
  await browser.close();
  await server.close();
}
