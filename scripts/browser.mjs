import sharp from "sharp";
const previewOnly = process.argv.includes("--preview");
const port = previewOnly ? 5196 : 5199;
import { chromium } from "playwright-core";
import { levels } from "../src/brands/levels.ts";
import { start, move, solutionStep } from "../src/game/engine.ts";
import { createServer } from "vite";
import fs from "node:fs";
fs.mkdirSync("art", { recursive: true });
const server = await createServer({ server: { port, strictPort: true } });
await server.listen();
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    deviceScaleFactor: previewOnly ? 2 : 1,
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => {
    throw e;
  });
  p.on("console", (m) => {
    if (m.type() !== "debug") console.log(m.text());
  });
  await p.goto("http://localhost:" + port + "/");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = (name) => p.screenshot({ path: "art/" + name + ".png" });
  await p.waitForTimeout(600);
  await shot("menu");
  await click("Настройки");
  await click("Закрыть");
  let captured = false;
  await click("Играть");
  await click("Пропустить");
  const stackOnly = process.argv.includes("--stack");
  levelsLoop: for (const [n, l] of levels.entries()) {
    await p.setViewportSize(
      [
        { width: 320, height: 568 },
        { width: 390, height: 844 },
        { width: 500, height: 900 },
      ][n % 3],
    );
    await p.locator("canvas").waitFor({ timeout: 15000 });
    await p.waitForTimeout(500);
    await shot("room" + n);

    const canvas = p.locator("canvas[data-pan]");
    const r = await canvas.boundingBox();
    if (
      r.height !== p.viewportSize().height ||
      (await p.locator("progress").count())
    )
      throw Error("layout");
    const pan = () =>
      canvas.evaluate((e) => e.dataset.pan.split(",").map(Number));
    if (n === 1) {
      await click("Настройки");
      await p.waitForTimeout(380);
      await shot("settings");
      await click("Язык");
      await click("English");
      await click("Language");
      await click("Русский");
      await click("Закрыть");
      await p.getByRole("button", { name: "Доп. слот" }).first().click();
      await p.waitForTimeout(380);
      await shot("slot");
      const preview = p.getByRole("dialog");
      if (
        (await preview.locator("button[aria-label='Доп. слот']").count()) !== 2
      )
        throw Error("preview missing slots");
      await click("Закрыть");
      await click("Разблокировать");
      await p.waitForTimeout(380);
      await shot("purchase");
      const category = await preview.locator("b").textContent();
      await click("700");
      await p
        .locator('[data-box="2"] b')
        .filter({ hasText: category })
        .waitFor();
      await p.getByText("360", { exact: true }).waitFor();
      await click("Повторить");
      await p.getByRole("dialog").getByText("Повторить").click();
    }
    let b = start(l);
    let peak = 0;
    while (b.items.length) {
      const i = solutionStep(b);
      for (let j = 0; j < 5; j++) {
        const [x, y, size] = await pan();
        const a = i.x * size - x,
          d = i.y * size - y;
        if (
          a > 20 &&
          a < r.width - 20 &&
          d > r.width * 0.61 &&
          d < r.height - 15
        )
          break;
        const dx = Math.max(
          -r.width * 0.42,
          Math.min(r.width * 0.42, r.width / 2 - a),
        );
        const dy = Math.max(
          -r.height * 0.24,
          Math.min(r.height * 0.24, r.height * 0.65 - d),
        );
        await p.mouse.move(r.x + r.width * 0.5, r.height * 0.65);
        await p.mouse.down();
        await p.mouse.move(r.x + r.width * 0.5 + dx, r.height * 0.65 + dy, {
          steps: 3,
        });
        await p.mouse.up();
      }
      const [x, y, size] = await pan();
      for (const [dx, dy] of [
        [0, 0],
        [0.32, 0],
        [0, -0.31],
        [-0.31, 0],
        [0, 0.3],
      ]) {
        const a = r.x + i.x * size - x + dx * size * i.scale,
          d = i.y * size - y + dy * size * i.scale;
        if (b.dust.includes(i.id)) {
          await p.mouse.move(a, d);
          await p.mouse.down();
          await p.mouse.move(a + (a > r.width / 2 ? -55 : 55), d, { steps: 6 });
          await p.mouse.up();
          const clean = await p.evaluate(
            ({ n, id }) => {
              const run = JSON.parse(localStorage.getItem("Cozy Sort-rooms"))
                .state.runs[n];
              return run && !run.board.dust.includes(id);
            },
            { n, id: i.id },
          );
          if (clean) break;
          if (dy === 0.3) throw Error("Dust " + i.id);
          continue;
        }
        if (n === 1) await p.mouse.click(a, d);
        else await p.touchscreen.tap(a, d);
        if (
          !captured &&
          b.boxes.some(
            (box) =>
              box?.contents.length === b.boxSize - 1 &&
              box.key === i.categoryId,
          )
        ) {
          await p.locator("[data-closed]").waitFor();
          await p
            .locator("[data-closed]")
            .evaluate((e) =>
              e.getAnimations({ subtree: true }).forEach((a) => a.pause()),
            );
          if (previewOnly) {
            const frames = [];
            const grab = async () =>
              frames.push(
                await sharp(
                  await p.screenshot({
                    clip: { x: 0, y: 0, width: 320, height: 176 },
                  }),
                )
                  .removeAlpha()
                  .raw()
                  .toBuffer(),
              );
            for (let ms = 0; ms < 1120; ms += 40) {
              await p
                .locator("[data-closed]")
                .evaluate(
                  (e, t) =>
                    e
                      .getAnimations({ subtree: true })
                      .forEach((a) => (a.currentTime = t)),
                  ms,
                );
              await grab();
            }
            await p
              .locator("[data-closed]")
              .evaluate((e) =>
                e.getAnimations({ subtree: true }).forEach((a) => a.play()),
              );
            await p.waitForTimeout(160);
            await grab();
            await sharp(Buffer.concat(frames), {
              raw: {
                width: 640,
                height: 352 * frames.length,
                pageHeight: 352,
                channels: 3,
              },
            })
              .gif({
                loop: 0,
                delay: frames.map((_, j) =>
                  j === 0 || j === frames.length - 1 ? 700 : 40,
                ),
              })
              .toFile("art/closing.gif");
            break levelsLoop;
          }
          for (const [name, time] of [
            ["fall", 370],
            ["land", 570],
            ["shut", 820],
            ["exit", 1040],
          ]) {
            await p
              .locator("[data-closed]")
              .evaluate(
                (e, t) =>
                  e
                    .getAnimations({ subtree: true })
                    .forEach((a) => (a.currentTime = t)),
                time,
              );
            await shot(name);
          }
          await p
            .locator("[data-closed]")
            .evaluate((e) =>
              e.getAnimations({ subtree: true }).forEach((a) => a.play()),
            );
          captured = true;
        }
        await p.waitForTimeout(60);
        await p.waitForFunction(
          () => document.querySelector("[data-found]").ariaBusy === "false",
        );
        const count = Number(
          await p.locator("[data-found]").getAttribute("data-found"),
        );
        if (count === l.items.length - b.items.length + 1) break;
        if (dy === 0.3) {
          await shot("fail");
          throw Error(i.id);
        }
      }
      b = move(b, i.id);
      const counts = await p
        .locator("[data-box]")
        .evaluateAll((boxes) =>
          boxes.map((box) => box.querySelectorAll("[data-mouth] img").length),
        );
      for (const [k, box] of b.boxes.entries())
        if (counts[k] !== (box?.contents.length ?? 0))
          throw Error("stack mismatch");
      if (Math.max(...counts) > peak) {
        peak = Math.max(...counts);
        await p.waitForTimeout(300);
        await shot("stack" + n + "-" + peak);
      }
      if (stackOnly && peak === b.boxSize - 1) break;
    }
    if (stackOnly) break;
    await p.getByText("GREAT!").waitFor();
    await p.waitForTimeout(2930);
    await shot("before" + n);
    await p.waitForTimeout(1480);
    await shot("after" + n);
    console.log("won", n);
    await click("+30");
    await p.waitForTimeout(3000);
  }
  if (!stackOnly && !previewOnly) {
    await p.reload();
    await click("Играть");
    await p
      .getByText(String(330 + 30 * levels.length), { exact: true })
      .waitFor();
  }
} finally {
  await browser.close();
  await server.close();
}
