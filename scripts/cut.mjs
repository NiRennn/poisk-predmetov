import sharp from "sharp";
import fs from "node:fs";
import names from "../src/brands/catalog.json" with { type: "json" };
const dir = process.argv[2];
for (const [i, prefix] of process.argv.slice(3).entries()) {
  if (prefix === "-") continue;
  const file =
    dir + fs.readdirSync(dir).find((f) => f.startsWith("exec-" + prefix));
  const extra = process.argv.includes("--extra");
  if (prefix === "--extra") continue;
  if (!extra && i >= 5 && i <= 8) {
    await sharp(file)
      .resize(960)
      .webp({ quality: 89 })
      .toFile("public/default/" + i + ".webp");
    continue;
  }
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const ids = new Int32Array(w * h),
    parts = [];
  let id = 0;
  for (let n = 0; n < ids.length; n++) {
    if (ids[n] || data[n * 4 + 3] < 45) continue;
    let q = [n],
      l = w,
      t = h,
      r = 0,
      b = 0;
    ids[n] = ++id;
    for (let j = 0; j < q.length; j++) {
      const k = q[j],
        x = k % w,
        y = Math.floor(k / w);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
      for (let a of [k - 1, k + 1, k - w, k + w])
        if (!ids[a] && data[a * 4 + 3] >= 45) {
          ids[a] = id;
          q.push(a);
        }
    }
    if (q.length > 1000)
      parts.push({ id, l, r, t, b, x: (l + r) / 2, y: (t + b) / 2 });
  }
  console.log(prefix, parts.length);
  if (parts.length !== (i === 9 ? 2 : 24)) {
    console.log(parts);
    continue;
  }
  parts.sort((a, b) => a.y - b.y);
  for (let row = 0; row < parts.length / 6; row++) {
    for (const [j, p] of parts
      .slice(row * 6, row * 6 + 6)
      .sort((a, b) => a.x - b.x)
      .entries()) {
      let width = p.r - p.l + 5,
        height = p.b - p.t + 5,
        buf = Buffer.alloc(width * height * 4);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          let k = (y + p.t - 2) * w + x + p.l - 2;
          if (ids[k] === p.id)
            data.copy(buf, (y * width + x) * 4, k * 4, k * 4 + 4);
        }
      let name =
        i === 9
          ? ["open", "closed"][j]
          : Object.keys(names)[4 * (extra ? i + 5 : i) + row] + "_0" + (j + 1);
      await sharp(buf, { raw: { width, height, channels: 4 } })
        .resize(192, 192, { fit: "contain", background: "#0000" })
        .png()
        .toFile("public/default/" + name + ".png");
    }
  }
}
