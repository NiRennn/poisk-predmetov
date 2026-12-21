import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { levels } from "../src/brands/levels.ts";
const server = await createServer({ server: { port: 5198 } });
await server.listen();
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 737 },
    hasTouch: true,
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto(server.resolvedUrls.local[0]);
  await p.evaluate(() =>
    localStorage.setItem(
      "Cozy Sort-rooms",
      JSON.stringify({ version: 1, state: { tutorialSeen: true } }),
    ),
  );
  await p.reload();
  await p.getByText("Играть", { exact: true }).click();
  const canvas = p.locator("canvas[data-pan]");
  await canvas.waitFor();
  await p.waitForTimeout(550);
  const [x, y, size] = await canvas.evaluate((e) =>
    e.dataset.pan.split(",").map(Number),
  );
  const tap = async (key) => {
    const item = levels[0].items.find((i) => i.spriteId === key);
    await p.touchscreen.tap(item.x * size - x, item.y * size - y);
  };
  for (const key of ["shoe_01", "book_03", "plush_03"]) await tap(key);
  assert.equal(await p.locator("canvas:not([data-pan])").count(), 3);
  await p.locator('[data-found="3"][aria-busy="false"]').waitFor();
  assert.equal(await p.locator("[data-cell] img").count(), 1);
  for (const key of [
    "shoe_03",
    "plush_02",
    "shoe_02",
    "plush_01",
    "book_01",
    "book_02",
  ])
    await tap(key);
  await p.locator('[data-found="9"][aria-busy="false"]').waitFor();
  const result = await p.evaluate(
    () => JSON.parse(localStorage.getItem("Cozy Sort-rooms")).state.best[0],
  );
  assert.equal(result.found, 9);
  assert.equal(result.stars, 3);
  console.log(
    "Concurrent picks, tray transfer, box changes and victory passed",
  );
} finally {
  await browser.close();
  await server.close();
}
