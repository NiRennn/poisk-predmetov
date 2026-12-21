import { layouts } from "../src/brands/layout.ts";
import sharp from "sharp";
import fs from "node:fs";
// Rasterize the transformed opaque silhouettes onto the same square grid as the camera.
const blocked = {},
  resolution = 1500;
// Ignore translucent outlines. An edge touch shouldn't lock an entire item.
const minCoverage = 0.025;
for (const l of layouts) {
  const shapes = [];
  for (const item of l.items) {
    const { x, y, scale, rotation, spriteId, id } = item;
    const mask = await sharp("public/default/" + spriteId + ".png")
      .resize(192, 192, { fit: "contain", background: "#0000" })
      .ensureAlpha()
      .extractChannel(3)
      .raw()
      .toBuffer();
    const a = (rotation * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a),
      pixels = new Set();
    for (
      let row = Math.floor((y - scale * 0.72) * resolution);
      row < (y + scale * 0.72) * resolution;
      row++
    ) {
      for (
        let col = Math.floor((x - scale * 0.72) * resolution);
        col < (x + scale * 0.72) * resolution;
        col++
      ) {
        const dx = ((col / resolution - x) * 192) / scale,
          dy = ((row / resolution - y) * 192) / scale;
        const u = Math.floor(96 + dx * c + dy * s),
          v = Math.floor(96 + dy * c - dx * s);
        if (u >= 0 && u < 192 && v >= 0 && v < 192 && mask[v * 192 + u] >= 128)
          pixels.add(row * resolution + col);
      }
    }
    for (const lower of shapes) {
      const reach = 0.72 * (lower.scale + scale);
      if (Math.abs(lower.x - x) > reach || Math.abs(lower.y - y) > reach)
        continue;
      const required = Math.ceil(
        minCoverage * Math.min(pixels.size, lower.pixels.size),
      );
      let count = 0;
      for (const p of pixels)
        if (lower.pixels.has(p) && ++count >= required) {
          (blocked[lower.id] ??= []).unshift(id);
          break;
        }
    }
    shapes.push({ id, pixels, x, y, scale });
  }
  console.log(l.name, shapes.filter((i) => blocked[i.id]).length, "covered");
}
fs.writeFileSync("src/brands/overlaps.json", JSON.stringify(blocked, null, 2));
