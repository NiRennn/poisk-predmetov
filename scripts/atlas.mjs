import sharp from "sharp";
import fs from "node:fs";
import names from "../src/brands/catalog.json" with { type: "json" };
const dir = "public/default/";
// Bake a thin cocoa line into the inside of each silhouette. Keep the
// original alpha channel for hit testing, with no filters on live sprites.
async function itemFrame(name) {
  const size = 192;
  const rgba = await sharp(dir + name + ".png")
    .resize(size, size, { fit: "contain", background: "#0000" })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const ink = [92, 48, 34];
  const radius = 2.6;
  const samples = Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    return [
      Math.round(radius * Math.cos(angle)),
      Math.round(radius * Math.sin(angle)),
    ];
  });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4;
      if (!rgba[offset + 3]) continue;
      let minAlpha = 255;
      for (const [dx, dy] of samples) {
        const u = x + dx,
          v = y + dy;
        if (u < 0 || v < 0 || u >= size || v >= size) {
          minAlpha = 0;
          break;
        }
        minAlpha = Math.min(minAlpha, rgba[(v * size + u) * 4 + 3]);
      }
      const opacity = 0.62 * (1 - minAlpha / 255);
      for (let c = 0; c < 3; c++) {
        rgba[offset + c] = Math.round(
          rgba[offset + c] * (1 - opacity) + ink[c] * opacity,
        );
      }
    }
  }
  return { input: rgba, raw: { width: size, height: size, channels: 4 } };
}

for (let i = 0; i < Object.keys(names).length / 4; i++) {
  let frames = {},
    images = [];
  for (const [r, key] of Object.keys(names)
    .slice(i * 4, i * 4 + 4)
    .entries())
    for (let j = 0; j < 6; j++) {
      const name = key + "_0" + (j + 1),
        x = j * 196 + 2,
        y = r * 196 + 2;
      images.push({
        ...(await itemFrame(name)),
        left: x,
        top: y,
      });
      frames[name] = {
        frame: { x, y, w: 192, h: 192 },
        sourceSize: { w: 192, h: 192 },
        spriteSourceSize: { x: 0, y: 0, w: 192, h: 192 },
        trimmed: false,
        rotated: false,
      };
    }
  const image = "sheet" + i + ".webp";
  await sharp({
    create: { width: 1176, height: 784, channels: 4, background: "#0000" },
  })
    .composite(images)
    .webp({ quality: 92 })
    .toFile(dir + image);
  fs.writeFileSync(
    dir + "sheet" + i + ".json",
    JSON.stringify({
      frames,
      meta: { image, scale: "1", size: { w: 1176, h: 784 } },
    }),
  );
}
