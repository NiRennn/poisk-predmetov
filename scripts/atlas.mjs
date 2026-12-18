import sharp from "sharp";
import fs from "node:fs";
import names from "../src/brands/catalog.json" with { type: "json" };
const dir = "public/default/";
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
        input: await sharp(dir + name + ".png")
          .resize(192, 192, { fit: "contain", background: "#0000" })
          .png()
          .toBuffer(),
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
