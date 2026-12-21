import { useId } from "react";
import { brand, t } from "../brands/config";
import {
  gameStore,
  progressStore,
  pause,
  purchase,
  settingsStore,
} from "./store";
import { stack, pieceWidth } from "./stack";
import { upgrade, stars, type Board, type Upgrade } from "./engine";
import { Stars, Sparkles } from "./Stars";
import c from "./Hud.module.css";
import { Dialog } from "./Dialog";
import d from "./Dialog.module.css";

function Lid() {
  const id = useId();
  return (
    <svg
      className={c.lid}
      data-lid
      aria-hidden="true"
      viewBox="0 0 110 36"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id + "-top"} x2="0" y2="1">
          <stop stopColor="#fffef8" />
          <stop offset="1" stopColor="#e8d9c2" />
        </linearGradient>
        <linearGradient id={id + "-front"} x2="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".18" stopColor="#fffcf5" />
          <stop offset=".88" stopColor="#eee1cc" />
          <stop offset="1" stopColor="#d1bea5" />
        </linearGradient>
      </defs>
      <g stroke="#614739" strokeWidth="1.45" strokeLinejoin="round">
        <path d="M1 14 11 1H99L109 14Z" fill={`url(#${id}-top)`} />
        <path
          d="M1 14H109V33Q109 35 107 35H3Q1 35 1 33Z"
          fill={`url(#${id}-front)`}
        />
      </g>
    </svg>
  );
}

function Plus() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M12 5Q12 2 16 2T20 5V12H27Q30 12 30 16T27 20H20V27Q20 30 16 30T12 27V20H5Q2 20 2 16T5 12H12Z"
        stroke="#305b40"
        strokeWidth="2"
        fill="#77b883"
      />
      <path
        d="M5 14H13V6"
        fill="none"
        stroke="#d9efb3"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Coin() {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <circle
        cx="18"
        cy="18"
        r="16"
        stroke="#754320"
        strokeWidth="2"
        fill="#ffc21b"
      />
      <circle
        cx="18"
        cy="18"
        r="11"
        fill="#ffe43e"
        stroke="#eb9518"
        strokeWidth="2"
      />
      <path
        d="M6 14Q8 6 17 5"
        stroke="white"
        fill="none"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
  );
}
function CategoryBox({
  box,
  boxSize,
  disabled,
  onOpen,
}: {
  box: Board["boxes"][number];
  boxSize: number;
  disabled: boolean;
  onOpen?: () => void;
}) {
  const locked = !box;
  return (
    <button
      className={locked ? c.locked : c.box}
      disabled={disabled}
      onClick={onOpen}
    >
      <div className={c.mouth} />
      {box && (
        <>
          <div className={c.contents} data-mouth>
            {box.contents.map((id, index) => {
              const [x, rise, angle] = stack[index];
              return (
                <img
                  key={id}
                  src={brand.icon(id)}
                  alt=""
                  style={{
                    left: x + "%",
                    width: pieceWidth + "%",
                    bottom: 0,
                    transform:
                      "translate(-50%," +
                      (50 - (100 * rise) / pieceWidth) +
                      "%) rotate(" +
                      angle +
                      "deg)",
                  }}
                />
              );
            })}
          </div>
        </>
      )}
      {box && <Lid />}
      <b>{box ? brand.catalog[box.key] : t.unlock}</b>
      {box ? (
        <>
          <img src={brand.icon(box.key + "_01")} />
          <i>i</i>

          <span>
            {box.contents.length}/{boxSize}
          </span>
          <svg className={c.check} viewBox="0 0 42 32" aria-hidden="true">
            <path
              d="M5 15L16 26 37 5"
              stroke="#396329"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M5 15L16 26 37 5"
              stroke="#94ec37"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </>
      ) : (
        <Plus />
      )}
    </button>
  );
}
function Tray({
  board,
  disabled,
  onBuy,
}: {
  board: Board;
  disabled: boolean;
  onBuy?: () => void;
}) {
  return (
    <div className={c.tray}>
      {Array.from({ length: board.practice ? board.capacity : 7 }, (_, i) =>
        i < board.capacity ? (
          <div data-cell={onBuy ? i : undefined} key={i}>
            {board.buffer[i] && (
              <img src={brand.icon(board.buffer[i].spriteId)} />
            )}
          </div>
        ) : (
          <button
            aria-label={t.cell}
            key={i}
            disabled={disabled}
            onClick={onBuy}
          >
            <Plus />
          </button>
        ),
      )}
    </div>
  );
}
export function Hud({
  home,
  restart,
  panel,
  set,
}: {
  home: () => void;
  restart: () => void;
  panel: Upgrade | number | null;
  set: (v: Upgrade | number | null) => void;
}) {
  const g = gameStore(),
    b = g.board,
    coins = progressStore((s) => s.coins);
  const show = (v: Upgrade | number | null) => {
    if (g.busy) return;
    set(v);
    pause();
  };
  const price = typeof panel === "string" ? brand.economy[panel] : 0;
  const en = settingsStore((s) => s.language === "en");
  const limit = typeof panel === "string" ? stars(upgrade(b, panel)) : 0;
  const key = typeof panel === "number" ? b.boxes[panel]?.key : null;
  return (
    <>
      <div
        className={c.hud}
        data-practice={b.practice || undefined}
        data-lesson={g.tutorial ? g.found + 1 : undefined}
      >
        <header>
          <span aria-label={t.coins}>
            <Coin />
            {coins}
          </span>
          <button
            aria-label={t.home}
            disabled={g.busy || g.status !== "playing"}
            onClick={home}
          >
            <svg
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 15 16 4l13 11M6 13v15h7v-9h6v9h7V13" />
            </svg>
          </button>
          <strong>
            {t.level} {g.level + 1}
          </strong>
          <button
            aria-label={t.restart}
            disabled={g.busy || g.status !== "playing"}
            onClick={restart}
          >
            <svg
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 5v9h9M5 14a11 11 0 1 1 2 10" />
            </svg>
          </button>
          <button
            aria-label={t.settings}
            disabled={g.busy || g.status !== "playing"}
            onClick={pause}
          >
            <svg viewBox="0 0 32 32">
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                fillRule="evenodd"
                d="M13 2h6l1 3 3 2 3-.5 3 5-2 2.5v4l2 2.5-3 5-3-.5-3 2-1 3h-6l-1-3-3-2-3 .5-3-5L5 18v-4l-2-2.5 3-5L9 7l3-2ZM21 16a5 5 0 1 0-10 0 5 5 0 1 0 10 0"
              />
            </svg>
          </button>
        </header>
        <div className={c.boxes}>
          {(b.practice ? [0, 1] : [0, 1, 2]).map((k) => {
            const box = b.boxes[k],
              locked = k === 2 && b.boxes.length === 2 && b.queue.length > 0;
            return (
              <div key={k} data-box={k}>
                <Sparkles />
                {box || locked ? (
                  <CategoryBox
                    key={box?.key ?? "locked"}
                    box={box}
                    boxSize={b.boxSize}
                    disabled={
                      g.busy || g.status !== "playing" || (g.tutorial && locked)
                    }
                    onOpen={() => show(locked ? "box" : k)}
                  />
                ) : (
                  <div className={c.empty}>
                    <Lid />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <Tray
          board={b}
          disabled={g.busy || g.tutorial}
          onBuy={() => show("cell")}
        />
      </div>
      {panel !== null && (
        <Dialog
          title={key ? brand.catalog[key] : panel === "box" ? t.box : t.cell}
          close={() => show(null)}
        >
          {key ? (
            <div className={c.samples}>
              {b.items
                .filter((i) => i.categoryId === key)
                .map((i) => (
                  <img key={i.id} src={brand.icon(i.spriteId)} />
                ))}
            </div>
          ) : typeof panel === "string" ? (
            <>
              <div className={d.preview}>
                <div className={c.hud + " " + c.previewHud} inert>
                  {panel === "box" ? (
                    <div className={c.previewBox}>
                      <CategoryBox
                        boxSize={b.boxSize}
                        box={
                          upgrade(b, "box").boxes[2] ?? {
                            key: b.queue[0],
                            contents: [],
                          }
                        }
                        disabled
                      />
                    </div>
                  ) : (
                    <Tray board={b} disabled />
                  )}
                </div>
              </div>
              <p>{panel === "box" ? t.boxInfo : t.cellInfo}</p>
              <div className={c.rating}>
                <div>
                  <Stars count={stars(b)} /> → <Stars count={limit} />
                </div>
                {en
                  ? `This attempt only. Up to ${limit} ${limit === 1 ? "star" : "stars"} after purchase.`
                  : `До конца попытки. После покупки максимум — ${limit === 1 ? "1 звезда" : "2 звезды"}.`}
              </div>
              <button
                className={d.green}
                disabled={coins < price}
                onClick={() => {
                  if (purchase(panel)) set(null);
                }}
              >
                <Coin />
                {price}
              </button>
              {coins < price && <small>{t.short}</small>}
            </>
          ) : null}
        </Dialog>
      )}
    </>
  );
}
