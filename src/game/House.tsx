import { HeaderButton } from "./HeaderButton";
import { useState } from "react";
import { brand, t } from "../brands/config";
import { progressStore, settingsStore } from "./store";
import { Stars } from "./Stars";
import c from "./House.module.css";
import d from "./Dialog.module.css";

// Coordinates follow the beams in the painted house, from the ground floor up.
const rows = [
  [0, 1, 2],
  [5, 4, 3],
  [7, 6, 8],
];
const coastRows = [
  [9, 10],
  [11, 12],
  [13, 14],
];
export function House({
  close,
  play,
}: {
  close: () => void;
  play: (n: number) => void;
}) {
  const { best, unlocked, runs, recent } = progressStore();
  const en = settingsStore((s) => s.language === "en");
  const [selected, set] = useState(recent ?? unlocked - 1);
  const coast = selected >= 9;
  const area = coast ? coastRows : rows;
  const sum = area
    .flat()
    .reduce((a, n) => a + (best[n] ? (best[n].stars ?? 1) : 0), 0);
  const houseTitle = en ? "My house" : "Мой дом",
    seaTitle = en ? "Seaside" : "Побережье";
  return (
    <div
      className={c.map}
      data-coast={coast || undefined}
      role="dialog"
      aria-label={t.rooms}
    >
      <div className={c.top}>
        <HeaderButton name="back" onClick={close} />
        <strong>{coast ? seaTitle : houseTitle}</strong>
        <span>
          ⭐ {sum}/{area.flat().length * 3}
        </span>
      </div>
      <button
        className={c.switchMap}
        disabled={unlocked <= 9}
        onClick={() => set(coast ? 8 : unlocked - 1)}
      >
        {coast
          ? "‹ " + houseTitle
          : unlocked > 9
            ? seaTitle + " ›"
            : en
              ? "Seaside after level 9"
              : "Побережье после уровня 9"}
      </button>
      <div className={coast ? c.sea : c.house}>
        {area.map((row, y) =>
          row.map((n, x) => {
            const r = best[n],
              locked = n >= unlocked;
            return (
              <button
                key={n}
                className={c.room}
                disabled={locked}
                data-done={!!r}
                aria-label={`${n + 1}. ${brand.levels[n].name}`}
                aria-pressed={n === selected}
                style={
                  coast
                    ? { left: (x ? 75 : 24) + "%", top: [72, 52, 29][y] + "%" }
                    : {
                        left: [3, 35.6, 66][x] + "%",
                        top: [65.4, 42, 19.8][y] + "%",
                        height: [24.3, 21.8, 20.5][y] + "%",
                        width: [30.7, 28.5, 31][x] + "%",
                      }
                }
                onClick={() => set(n)}
              >
                <strong>{n + 1}</strong>
                {locked ? (
                  <svg
                    viewBox="0 0 32 36"
                    width="32"
                    fill="#ffe5ae"
                    stroke="#573724"
                    strokeWidth="2"
                  >
                    <path d="M7 16V11a9 9 0 0 1 18 0v5h-5V11a4 4 0 0 0-8 0v5Z" />
                    <rect x="3" y="15" rx="4" width="26" height="19" />
                    <path d="M16 21v7" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                ) : r ? (
                  <Stars count={r.stars ?? 1} />
                ) : coast ? null : (
                  <img src="/default/peek.webp" alt="" />
                )}
              </button>
            );
          }),
        )}
      </div>
      <div className={c.destination}>
        <strong>
          {selected + 1}. {brand.levels[selected].name}
        </strong>
        <button className={d.green} onClick={() => play(selected)}>
          {runs[selected] ? t.resume : t.play}
        </button>
      </div>
    </div>
  );
}
