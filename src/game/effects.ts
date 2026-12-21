import { Texture } from "pixi.js";
// Draw once per dusty item, using its alpha so dust never covers the room.
export function dustyTexture(texture: Texture) {
  const { x, y, width, height } = texture.frame;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "saturate(30%) brightness(.86)";
  ctx.drawImage(
    texture.source.resource,
    x,
    y,
    width,
    height,
    0,
    0,
    width,
    height,
  );
  ctx.filter = "none";
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "#a59381a0";
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 110; i++) {
    const r = i < 20 ? 12 + (i % 9) : 1 + (i % 4);
    ctx.beginPath();
    ctx.arc(
      (31 * i + 5 * i * i) % width,
      (71 * i + 13 * i * i) % height,
      r,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = i % 3 ? "#ffedcd66" : "#6c534644";
    ctx.fill();
  }
  ctx.fillStyle = "#fff6e6";
  ctx.font = "900 64px Nunito, sans-serif";
  ctx.textAlign = "center";
  ctx.shadowColor = "#573c31";
  ctx.shadowBlur = 6;
  ctx.fillText("?", width / 2, height * 0.62);
  return Texture.from(canvas);
}

export function puff(el: HTMLElement, x: number, y: number, width: number) {
  for (let i = 0; i < 10; i++) {
    const dot = document.createElement("span");
    const angle = (i * Math.PI) / 5;
    dot.style.cssText = `pointer-events:none;position:absolute;left:${x}px;top:${y}px;width:${width * 0.19}px;aspect-ratio:1;border-radius:50%;background:#ffecd5;box-shadow:0 0 6px #fff5da`;
    el.append(dot);
    dot.animate(
      [
        { transform: "translate(-50%,-50%)", opacity: 0.9 },
        {
          transform: `translate(${width * Math.cos(angle) * 0.65}px,${width * (Math.sin(angle) * 0.55 - 0.4)}px) scale(.1)`,
          opacity: 0,
        },
      ],
      { duration: 420, easing: "ease-out" },
    ).onfinish = () => dot.remove();
  }
}
