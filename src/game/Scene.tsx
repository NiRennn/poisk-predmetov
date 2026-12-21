import d from "./Dialog.module.css";
import { stack, pieceWidth } from "./stack";
import { useEffect, useRef, useState } from "react";
import {
  Application,
  Container,
  Assets,
  Sprite,
  Graphics,
  Rectangle,
  type Spritesheet,
  type Texture,
} from "pixi.js";
import c from "../ui.module.css";
import { brand, t } from "../brands/config";
import { gameStore as game, commit, finishTutorial, checkpoint } from "./store";
import { dustyTexture, puff } from "./effects";
import { Tutorial } from "./Tutorial";
import { tutorialItems, panStep } from "./lesson";
import {
  blocker,
  move,
  slot,
  wipe,
  type Board,
  type Item,
  type Level,
} from "./engine";
import { sound } from "../features/audio";

function alphaHit(texture: Texture) {
  const { x, y, width, height } = texture.frame;
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d")!;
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
  const data = ctx.getImageData(0, 0, width, height).data;
  return {
    contains(a: number, b: number) {
      const u = Math.floor(a + width / 2),
        v = Math.floor(b + height / 2);
      return (
        u >= 0 &&
        v >= 0 &&
        u < width &&
        v < height &&
        data[(v * width + u) * 4 + 3] >= 128
      );
    },
  };
}
async function mount(
  el: HTMLDivElement,
  l: Level,
  signal: AbortSignal,
  progress: (p: number) => void,
) {
  const urls = new Set(l.order.map(brand.atlas));
  let loaded = 0;
  function report<T>(value: T) {
    progress(++loaded / (urls.size + 2));
    return value;
  }
  const [bg, ...sheets] = await Promise.all([
    Assets.load<Texture>(l.room).then(report),
    ...Array.from(urls, (url) => Assets.load<Spritesheet>(url).then(report)),
  ] as const);
  if (signal.aborted) return;
  const app = new Application();
  await app.init({
    autoStart: false,
    resolution: Math.min(devicePixelRatio, 2),
    autoDensity: true,
    backgroundAlpha: 0,
    preference: "webgl",
  });
  const destroy = () => app.destroy(true, { children: true });
  if (signal.aborted) {
    destroy();
    return;
  }
  el.append(app.canvas);
  const stage = app.stage.addChild(new Container()),
    room = stage.addChild(new Sprite(bg));
  const viewport = app.stage.addChild(new Graphics());
  stage.mask = viewport;
  const shadows = stage.addChild(new Graphics());
  const ordered = [...l.items].sort((a, b) => a.zIndex - b.zIndex);
  const sprites = new Map<string, Sprite>();
  const dust = new Map<string, { original: Texture; coated: Texture }>();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let entrance = reduced ? 1 : 0,
    wipeTarget: Item | undefined;

  let w = 0,
    h = 0,
    timer = 0;
  function animate(ms: number, draw: (p: number) => void, render = true) {
    return new Promise<void>((resolve) => {
      const start = performance.now();
      function tick(now: number) {
        if (signal.aborted) return;
        const p = Math.max(0, Math.min(1, (now - start) / ms));
        draw(p);
        if (render) app.render();
        if (p < 1) requestAnimationFrame(tick);
        else resolve();
      }
      tick(start);
    });
  }
  function target(selector: string) {
    const r = el
        .parentElement!.parentElement!.querySelector(selector)!
        .getBoundingClientRect(),
      a = app.canvas.getBoundingClientRect();
    return {
      x: r.left + r.width / 2 - a.left,
      y: r.top + r.height / 2 - a.top,
    };
  }
  // A flight is in screen coordinates above the HUD. Only the room follows the camera.
  // Reserve destinations at tap time. Only HUD updates wait for earlier arrivals.
  let reserved: Board | undefined;
  let arrivals = Promise.resolve();
  let pending = 0;
  function fly(
    s: Sprite,
    to: { x: number; y: number; width?: number; tilt?: number; rim?: number },
  ) {
    const { x, y, width, angle, texture } = s;
    const layer = document.createElement("canvas");
    const f = texture.frame;
    layer.width = f.width;
    layer.height = f.height;
    layer
      .getContext("2d")!
      .drawImage(
        texture.source.resource,
        f.x,
        f.y,
        f.width,
        f.height,
        0,
        0,
        f.width,
        f.height,
      );
    layer.style.cssText =
      "position:absolute;inset:0 auto auto 0;z-index:3;pointer-events:none;transform-origin:0 0";
    el.append(layer);
    s.visible = false;
    sync();
    const box = to.rim !== undefined;
    const size = to.width ?? Math.min(w * 0.085, 40);
    const rim = to.rim ?? to.y;
    function cleanup() {
      layer.remove();

      signal.removeEventListener("abort", cleanup);
    }
    signal.addEventListener("abort", cleanup, { once: true });
    return animate(
      box ? 540 : 420,
      (p) => {
        const travel = Math.min(1, p / (box ? 0.76 : 1));
        const u = travel * travel * (3 - 2 * travel);
        const drop = box ? Math.max(0, (p - 0.76) / 0.24) : 0;
        const centerX = x + (to.x - x) * u;
        const centerY =
          y +
          (to.y - y) * u -
          (box ? size * 0.72 * u : 0) -
          Math.min(60, h * 0.085) * Math.sin(Math.PI * travel) +
          drop * drop * size * 0.72;
        const edge =
          width * (1 - u + 0.15 * Math.sin(Math.PI * travel)) + size * u;
        const tilt = angle * (1 - u) + (to.tilt ?? 0) * u;
        layer.style.transform =
          "translate(" +
          centerX +
          "px," +
          centerY +
          "px) rotate(" +
          tilt +
          "deg) scale(" +
          edge / f.width +
          ") translate(-50%,-50%)";
        if (drop > 0) {
          const cut = 50 + ((rim - centerY) * 100) / edge;
          const slope = Math.tan((tilt * Math.PI) / 180) * 50;
          layer.style.clipPath =
            "polygon(0 0,100% 0,100% " +
            (cut - slope) +
            "%,0 " +
            (cut + slope) +
            "%)";
        }
      },
      false,
    ).then(cleanup);
  }
  function mouth(index: number, position: number) {
    const r = el
      .parentElement!.parentElement!.querySelector(
        '[data-box="' + index + '"] [data-mouth]',
      )!
      .getBoundingClientRect();
    const a = canvas.getBoundingClientRect();
    const [left, rise, tilt] = stack[position % stack.length];
    return {
      x: r.left + (r.width * left) / 100 - a.left,
      tilt,
      width: (r.width * pieceWidth) / 100,
      rim: r.bottom - a.top,
      y: r.bottom - a.top - (r.width * rise) / 100,
    };
  }
  async function pick(i: Item) {
    const g = game.getState();
    const board = reserved ?? g.board;
    if (g.status !== "playing" || !board.items.includes(i)) return;
    if (g.tutorial && i.spriteId !== tutorialItems[g.found + pending]) return;
    clearTimeout(timer);
    if (board.dust.includes(i.id) && !blocker(board, i)) {
      game.setState({ notice: t.dust });
      timer = window.setTimeout(() => game.setState({ notice: "" }), 3000);
      return;
    }
    const next = move(board, i.id),
      s = sprites.get(i.id)!;
    if (next === board) {
      const over = blocker(board, i);
      sound("wrong");
      game.setState({
        notice: over ? "" : t.full,
      });
      const focus = over ?? i;
      const sprite = sprites.get(focus.id)!;
      await animate(
        250,
        (p) =>
          (sprite.x = focus.x * side - panX + 5 * Math.sin(4 * Math.PI * p)),
      );
      if (!over)
        timer = window.setTimeout(() => game.setState({ notice: "" }), 1500);
      return;
    }
    reserved = next;
    pending++;
    game.setState({ busy: true, notice: "" });
    sound("pick");
    const k = slot(board, i),
      selector =
        k < 0
          ? '[data-cell="' + board.buffer.length + '"]'
          : '[data-box="' + k + '"]';
    const flight = fly(
      s,
      k >= 0 ? mouth(k, board.boxes[k]!.contents.length) : target(selector),
    );
    arrivals = arrivals.then(async () => {
      await flight;
      if (!signal.aborted) await land(i, board, next, k, selector);
    });
  }
  async function land(
    i: Item,
    board: Board,
    next: Board,
    k: number,
    selector: string,
  ) {
    const destination =
      el.parentElement?.parentElement?.querySelector(selector);
    destination?.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.09)" },
        { transform: "scale(1)" },
      ],
      { duration: 220 },
    );

    if (signal.aborted) return;
    if (k >= 0 && board.boxes[k]?.contents.length === board.boxSize - 1) {
      game.setState({
        board: {
          ...board,
          items: next.items,
          boxes: board.boxes.map((box, j) =>
            j === k && box
              ? { ...box, contents: [...box.contents, i.spriteId] }
              : box,
          ),
        },
      });
      await new Promise((resolve) => setTimeout(resolve, 180));
      if (signal.aborted) return;
      const box =
        el.parentElement!.parentElement!.querySelector<HTMLElement>(selector)!;
      box.dataset.closed = "true";
      // Keep the full box mounted until the lid lands and the sealed box exits.
      const closing = box.querySelector("button")!.getAnimations()[0];
      if (closing) {
        const impact = window.setTimeout(
          () => {
            if (!signal.aborted) sound("close");
          },
          Number(closing.effect?.getTiming().duration) * 0.49,
        );
        await closing.finished.catch(() => {});
        clearTimeout(impact);
      }
      if (signal.aborted) return;
      delete box.dataset.closed;
      const transfer = board.buffer.filter(
        (a) => a.categoryId === next.boxes[k]?.key,
      );
      if (transfer.length) {
        game.setState({
          board: {
            ...next,
            boxes: next.boxes.map((b, j) =>
              j === k && b ? { ...b, contents: [] } : b,
            ),
            buffer: board.buffer,
          },
        });
        await animate(30, () => {});
        if (signal.aborted) return;
        const flights = transfer.map((a, index) => {
          const sprite = sprites.get(a.id)!,
            j = board.buffer.indexOf(a);
          const cell =
            el.parentElement!.parentElement!.querySelector<HTMLElement>(
              '[data-cell="' + j + '"]',
            )!;
          cell.style.opacity = "0";
          const from = target('[data-cell="' + j + '"]');
          sprite.visible = true;
          sprite.alpha = 1;
          sprite.width = sprite.height = 32;
          sprite.position.set(from.x, from.y);
          return fly(sprite, mouth(k, index)).then(
            () => (cell.style.opacity = ""),
          );
        });
        await Promise.all(flights);
      }
    }
    if (!signal.aborted) {
      canvas.style.clipPath = "inset(" + top + "px 0 0 0)";
      pending--;
      const dust = reserved!.dust;
      if (!pending) reserved = undefined;
      commit({ ...next, dust }, pending > 0);
    }
  }
  for (const i of ordered) {
    const texture = sheets.find((sheet) => sheet.textures[i.spriteId])!
      .textures[i.spriteId];
    const s = stage.addChild(new Sprite(texture));
    if (game.getState().board.dust.includes(i.id)) {
      dust.set(i.id, { original: texture, coated: dustyTexture(texture) });
      s.on("pointerdown", () => {
        const g = game.getState();
        if (
          g.status === "playing" &&
          (reserved ?? g.board).dust.includes(i.id) &&
          !blocker(reserved ?? g.board, i)
        )
          wipeTarget = i;
      });
    }
    s.anchor.set(0.5);
    s.angle = i.rotation;
    s.hitArea = alphaHit(texture);
    s.eventMode = "static";
    s.cursor = "pointer";
    s.on("pointertap", () => {
      if (!dragged) void pick(i);
    });
    sprites.set(i.id, s);
  }

  const canvas = app.canvas;
  let side = 0,
    top = 0,
    panX = 0,
    panY = 0,
    dragged = false,
    ready = false;
  const saved = game.getState().view;
  let zoom = saved?.zoom ?? 1;
  let vx = 0,
    vy = 0,
    last = 0,
    coast = 0,
    saveTimer = 0,
    swiped = 0;
  function saveView() {
    if (ready && !signal.aborted)
      checkpoint({ x: (panX + w / 2) / side, y: (panY + h / 2) / side, zoom });
  }
  function glide(now: number) {
    if (signal.aborted || pointers.size || game.getState().status !== "playing")
      return;
    const dt = Math.max(1, Math.min(32, now - last));
    last = now;
    const decay = Math.exp(-dt / 84);
    vx *= decay;
    vy *= decay;
    panX -= vx * dt;
    panY -= vy * dt;
    view();
    if (Math.hypot(vx, vy) > 0.035) coast = requestAnimationFrame(glide);
    else saveView();
  }
  let swipeStart: number | undefined;
  const pointers = new Map<number, { x: number; y: number }>();
  const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
  function view() {
    panX = clamp(panX, side - w);
    panY = Math.max(-side * 0.28, Math.min(side - h, panY));
    room.width = side;
    room.height = side * 1.28;
    sync();
  }
  function scaleAt(factor: number, x: number, y: number) {
    const next = Math.max(1, Math.min(2.5, zoom * factor));
    const ratio = next / zoom;
    panX = (panX + x) * ratio - x;
    panY = (panY + y) * ratio - y;
    side *= ratio;
    zoom = next;
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (
        game.getState().status !== "playing" ||
        e.button !== 0 ||
        pointers.size >= 2
      )
        return;
      dragged = pointers.size > 0;
      cancelAnimationFrame(coast);
      vx = vy = swiped = 0;
      last = performance.now();
      if (dragged) wipeTarget = undefined;
      if (entrance < 1) {
        entrance = 1;
        sync();
      }
      const { tutorial, found, busy } = game.getState();
      swipeStart =
        tutorial && found === panStep && !busy && !dragged ? panX : undefined;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const point = pointers.get(e.pointerId);
      if (!point) return;
      const dx = e.clientX - point.x,
        dy = e.clientY - point.y;
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      dragged = true;
      if (wipeTarget) {
        swiped += Math.hypot(dx, dy);
        const s = sprites.get(wipeTarget.id)!;
        if (
          swiped >= Math.min(42, s.width * 0.42) &&
          (reserved ?? game.getState().board).dust.includes(wipeTarget.id)
        ) {
          const g = game.getState();
          const cleaned = wipe(reserved ?? g.board, wipeTarget.id);
          if (reserved) reserved = cleaned;
          game.setState({
            board: { ...g.board, dust: cleaned.dust },
            notice: "",
          });
          checkpoint();
          puff(el, s.x, s.y, s.width);
          sound("pick");
        }
        point.x = e.clientX;
        point.y = e.clientY;
        return;
      }
      const other = Array.from(pointers.values()).find((p) => p !== point);
      if (other) {
        const rect = canvas.getBoundingClientRect();
        const distance = Math.hypot(point.x - other.x, point.y - other.y);
        const next = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (distance > 3 && next > 3)
          scaleAt(
            next / distance,
            (other.x + point.x) / 2 - rect.left,
            (other.y + point.y) / 2 - rect.top - top,
          );
        panX -= dx / 2;
        panY -= dy / 2;
      } else {
        const now = performance.now(),
          dt = Math.max(12, now - last);
        vx = Math.max(-0.72, Math.min(0.72, dx / dt)) * 0.55 + vx * 0.45;
        vy = Math.max(-0.72, Math.min(0.72, dy / dt)) * 0.55 + vy * 0.45;
        last = now;
        panX -= dx;
        panY -= dy;
      }
      point.x = e.clientX;
      point.y = e.clientY;
      view();
    },
    { signal },
  );
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const) {
    canvas.addEventListener(
      name,
      (e) => {
        if (!pointers.delete(e.pointerId)) return;
        const wasWiping = !!wipeTarget;
        wipeTarget = undefined;
        if (name === "pointerup" && dragged && !pointers.size && !wasWiping) {
          saveView();
          if (
            !reduced &&
            !game.getState().tutorial &&
            performance.now() - last < 65
          )
            coast = requestAnimationFrame(glide);
        }
        if (
          name === "pointerup" &&
          swipeStart !== undefined &&
          Math.abs(panX - swipeStart) >= w * 0.08 &&
          game.getState().tutorial
        ) {
          finishTutorial();
          game.setState({ notice: t.ready });
          timer = window.setTimeout(() => game.setState({ notice: "" }), 4000);
        }
        swipeStart = undefined;
      },
      {
        signal,
      },
    );
  }
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (game.getState().status !== "playing") return;
      cancelAnimationFrame(coast);
      clearTimeout(saveTimer);
      saveTimer = window.setTimeout(saveView, 160);
      const rect = canvas.getBoundingClientRect();
      scaleAt(
        Math.exp(-e.deltaY * (e.deltaMode === 0 ? 0.0015 : 0.04)),
        e.clientX - rect.left,
        e.clientY - rect.top - top,
      );
      view();
    },
    { signal, passive: false },
  );
  function sync() {
    const g = game.getState();
    const target = g.tutorial
      ? ordered.find((i) => i.spriteId === tutorialItems[g.found])
      : undefined;
    if (target && !g.busy) {
      // Allow panning and zoom, but keep the selected item between the HUD and lesson.
      const x = target.x * side;
      const y = target.y * side;
      panX = clamp(
        x - Math.max(w * 0.2, Math.min(w * 0.8, x - panX)),
        side - w,
      );
      const minY = Math.min(h * 0.55, w * 0.76);
      const maxY = Math.max(minY, h - w * 0.53);
      panY = Math.max(
        -side * 0.28,
        Math.min(side - h, y - Math.max(minY, Math.min(maxY, y - panY))),
      );
      el.style.setProperty("--target-x", x - panX + "px");
      el.style.setProperty("--target-y", top + y - panY + "px");
      el.style.setProperty("--target-size", target.scale * side + "px");
      el.style.setProperty("--target-angle", target.rotation + "deg");
    }
    room.tint = target ? 0x99827b : 0xffffff;
    room.position.set(-panX, top - panY - side * 0.28);
    canvas.dataset.pan = [panX, panY, side, top].join(",");

    const visibleBoard = reserved ?? g.board;
    shadows.clear();
    for (const i of ordered) {
      const s = sprites.get(i.id)!;
      s.visible = visibleBoard.items.includes(i);
      if (!s.visible) continue;
      s.position.set(side * i.x - panX, top + side * i.y - panY);
      const skin = dust.get(i.id);
      if (skin)
        s.texture = visibleBoard.dust.includes(i.id)
          ? skin.coated
          : skin.original;
      const p = clamp(entrance * 1.65 - i.y * 0.65, 1);
      s.width = s.height =
        i.scale *
        side *
        (1 - 0.32 * (1 - p) ** 3 + 0.06 * Math.sin(p * Math.PI));
      s.alpha = Math.min(1, p * 2);

      if (!i.hanging)
        shadows
          .ellipse(s.x, s.y + s.width * 0.39, s.width * 0.39, s.width * 0.072)
          .fill({ color: 0x50280c, alpha: 0.16 * s.alpha });
      s.tint =
        target && i !== target
          ? 0x99827b
          : blocker(visibleBoard, i)
            ? 0xf3e7d9
            : 0xffffff;
    }

    app.render();
  }
  function resize() {
    w = el.clientWidth;
    h = el.clientHeight;
    const full = el.parentElement!.parentElement!.clientHeight;
    top = full - h;
    app.renderer.resize(w, full);
    const next = Math.max(h / 1.26, w * 1.36) * zoom;
    panX = ready
      ? clamp(((panX + w / 2) * next) / side - w / 2, next - w)
      : saved
        ? clamp(saved.x * next - w / 2, next - w)
        : (next - w) / 2;
    panY = ready
      ? Math.max(-next * 0.28, Math.min(next - h, panY))
      : saved
        ? Math.max(-next * 0.28, Math.min(next - h, saved.y * next - h / 2))
        : Math.min(next - h, -next * 0.21);
    side = next;
    ready = true;
    room.width = side;
    room.height = side * 1.28;
    viewport.clear().rect(0, top, w, h).fill(0xffffff);
    stage.hitArea = new Rectangle(0, top, w, h);
    canvas.style.clipPath = "inset(" + top + "px 0 0 0)";
    sync();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();
  const off = game.subscribe(sync);
  let intro = 0;
  const started = performance.now();
  function appear(now: number) {
    if (entrance >= 1 || signal.aborted) return;
    entrance = clamp((now - started) / 410, 1);
    sync();
    if (entrance < 1) intro = requestAnimationFrame(appear);
  }
  if (!saved) intro = requestAnimationFrame(appear);
  else {
    entrance = 1;
    sync();
  }
  window.addEventListener("pagehide", saveView, { signal });
  signal.addEventListener(
    "abort",
    () => {
      off();
      ro.disconnect();
      clearTimeout(timer);
      clearTimeout(saveTimer);
      cancelAnimationFrame(coast);
      cancelAnimationFrame(intro);
      for (const { coated } of dust.values()) coated.destroy(true);
      destroy();
    },
    { once: true },
  );
}
export function Scene({ level }: { level: Level }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, set] = useState("loading");
  const [fraction, progress] = useState(0);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    mount(ref.current!, level, controller.signal, progress)
      .then(() => set("ready"))
      .catch((e) => {
        console.error(e);
        set("error");
      });
    return () => controller.abort();
  }, [level, attempt]);
  return (
    <div
      ref={ref}
      style={{ width: "100%", height: "100%", position: "static" }}
    >
      {state === "loading" ? (
        <div
          className={c.loading}
          style={{ backgroundImage: "url(" + brand.logo + ")" }}
        >
          <span>{t.loading}</span>
          <progress value={fraction} max={1} />
        </div>
      ) : state === "error" ? (
        <button
          className={d.secondary}
          onClick={() => {
            set("loading");
            retry(attempt + 1);
          }}
        >
          {t.error} · {t.retry}
        </button>
      ) : (
        <Tutorial />
      )}
    </div>
  );
}
