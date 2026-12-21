import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("art", { recursive: true });
const server = await createServer({ server: { port: 5194 } });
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
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => {
    throw e;
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const shot = async (n) => {
    await p.waitForTimeout(425);
    await p.screenshot({ path: "art/new-" + n + ".png" });
  };
  const save = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("Cozy Sort-rooms")).state);
  await p.goto(server.resolvedUrls.local[0]);
  await p.evaluate(() =>
    localStorage.setItem(
      "Cozy Sort-rooms",
      JSON.stringify({
        version: 1,
        state: {
          unlocked: 3,
          best: {
            0: { level: 0, stars: 3, points: 800 },
            1: { level: 1, stars: 2, points: 3400 },
          },
          coins: 1750,
          total: 4200,
        },
      }),
    ),
  );
  await p.reload();
  await shot("menu");
  assert.equal(await p.locator("nav button").count(), 2);
  assert.equal(await p.getByRole("button", { name: "Мой котёнок" }).count(), 0);
  const checkPreview = async (before, after) => {
    const dialog = p.getByRole("dialog");
    await dialog.waitFor();
    assert.deepEqual(
      await dialog
        .locator('[role="img"][aria-label^="Звёзды"]')
        .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))),
      [before, after].map((n) => "Звёзды " + n + " из 3"),
    );
    await dialog
      .getByText(after === 2 ? /максимум — 2 звезды/ : /максимум — 1 звезда/)
      .waitFor();
  };
  await click("Выбор уровня");
  await shot("house");
  assert.equal(await p.locator('[aria-label="4. Кухня"]').isDisabled(), true);
  await click("3. Гостиная");
  await click("Играть");
  const canvas = p.locator("canvas[data-pan]");
  await canvas.waitFor();
  await shot("dust");
  const [x, y, size] = await canvas.evaluate((e) =>
    e.dataset.pan.split(",").map(Number),
  );
  const a = 0.49 * size - x,
    b = 0.72 * size - y;
  await p.touchscreen.tap(a, b);
  await p.getByText(/Проведи по запылённой/).waitFor();
  await p.mouse.move(a, b);
  await p.mouse.down();
  await p.mouse.move(a + 60, b - 12, { steps: 10 });
  await p.mouse.up();
  await shot("clean");
  assert.ok(!(await save()).runs[2].board.dust.includes("1-pad_04"));
  await p.touchscreen.tap(a, b);
  await p.locator('[data-found="1"]').waitFor();
  const original = await save();
  await click("Доп. слот");
  await checkPreview(3, 2);
  await shot("cell-first");
  await click("Закрыть");
  assert.equal((await save()).coins, original.coins);
  await click("Разблокировать");
  await checkPreview(3, 2);
  await shot("box");
  await click("700");
  await click("Доп. слот");
  await checkPreview(2, 1);
  await shot("cell");
  await click("500");
  await p.mouse.move(214, 485);
  await p.mouse.wheel(0, -120);
  await p.waitForTimeout(280);
  const before = await save();
  assert.equal(before.coins, original.coins - 1200);
  await p.reload();
  await click("Продолжить");
  await canvas.waitFor();
  await shot("restored");
  assert.equal(await p.locator("[data-cell]").count(), 6);
  assert.equal(await p.locator("[data-mouth]").count(), 3);
  assert.equal(await p.locator("[data-found]").getAttribute("data-found"), "1");
  assert.deepEqual((await save()).runs[2].board, before.runs[2].board);
  assert.ok(
    Math.abs(
      (await canvas.evaluate((el) => Number(el.dataset.pan.split(",")[2]))) /
        size -
        before.runs[2].view.zoom,
    ) < 0.01,
  );
  await click("Доп. слот");
  await checkPreview(1, 1);
  // Return to the menu before seeding the reverse order so pagehide
  // can finish saving the first attempt.
  await p.reload();
  await p.evaluate(
    (state) =>
      localStorage.setItem(
        "Cozy Sort-rooms",
        JSON.stringify({ version: 1, state }),
      ),
    original,
  );
  await p.reload();
  await click("Продолжить");
  await canvas.waitFor();
  await click("Доп. слот");
  await click("500");
  await p.reload();
  await click("Продолжить");
  await canvas.waitFor();
  await click("Разблокировать");
  await checkPreview(2, 1);
  await click("700");
  assert.equal((await save()).coins, original.coins - 1200);
  console.log(
    "Menu, house, dust, both upgrade orders, star previews and autosave passed",
  );
} finally {
  await browser.close();
  await server.close();
}
