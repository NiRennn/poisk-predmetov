import { useEffect, useState, type CSSProperties } from "react";
import { brand, t } from "../brands/config";
import { begin, claim, gameStore } from "./store";
import { Coin } from "./Hud";
import { sound } from "../features/audio";
import c from "./Victory.module.css";
import d from "./Dialog.module.css";
import { Stars } from "./Stars";
import { stars } from "./engine";

export function Victory({ home }: { home: () => void }) {
  const { level, claimed, board } = gameStore();
  const l = brand.levels[level];
  const [transition, set] = useState(false);
  const [ready, enable] = useState(false);
  useEffect(() => {
    sound("close");
    const id = setTimeout(() => enable(true), 2900);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!claimed) return;
    const money = setTimeout(() => sound("close"), 690);
    const fade = setTimeout(() => set(true), 1450);
    const next = setTimeout(
      () => (level + 1 < brand.levels.length ? begin(level + 1) : home()),
      2500,
    );
    return () => {
      clearTimeout(money);
      clearTimeout(fade);
      clearTimeout(next);
    };
  }, [claimed, level, home]);
  return (
    <>
      <div className={c.stars}>
        {Array.from({ length: 44 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              top: ((i * 63.7) % 98) + "%",
              animationDelay: (i % 11) * 0.086 + "s",
            }}
          />
        ))}
      </div>
      <div className={c.win}>
        <div className={c.title}>
          <strong>{t.won}</strong>
          {level === 8 ? t.coastOpen : t.level + " " + (level + 1)}
        </div>
        <div className={c.photo}>
          <div className={c.crop}>
            <div
              className={c.picture}
              style={{ backgroundImage: "url(" + l.room + ")" }}
            >
              <div className={c.nap}>
                <img src="/default/sleep.webp" alt="" />
              </div>
              <div className={c.before}>
                {l.items.map((i) => (
                  <img
                    key={i.id}
                    style={{
                      left: i.x * 100 + "%",
                      top: i.y * 100 + "%",
                      width: i.scale * 100 + "%",
                      transform:
                        "translate(-50%,-50%) rotate(" + i.rotation + "deg)",
                    }}
                    src={brand.icon(i.spriteId)}
                  />
                ))}
              </div>
            </div>
          </div>
          <svg className={c.clip} viewBox="0 0 30 55">
            <path
              d="M22 18v22a9 9 0 0 1-18 0V12a12 12 0 0 1 24 0v28M12 38V13"
              fill="none"
              stroke="#81ca23"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <svg className={c.broom} viewBox="0 0 50 80">
            <path
              d="M23 52V8q0-9 8-5t0 12l-2 37"
              stroke="#8b45b2"
              fill="#c082ff"
              strokeWidth="4"
            />
            <path
              d="M18 45h17l12 28q-22 9-44 0Z"
              fill="#ffd672"
              stroke="#af672b"
              strokeWidth="2"
            />
            <rect x="13" y="46" rx="4" width="26" height="9" fill="#bc68ec" />
          </svg>
        </div>
        <div className={c.awards}>
          <Stars count={stars(board)} animate />
        </div>
        <div className={c.kitten}>
          <img src="/default/jump.webp" alt="" />
        </div>
        <button
          className={d.green}
          onClick={claim}
          disabled={!ready || claimed}
        >
          +{brand.economy.reward}
          <Coin />
        </button>
        {Array.from({ length: 22 }, (_, i) => (
          <i
            className={c.spark}
            key={i}
            style={{
              left: ((i * 43) % 98) + "%",
              top: 20 + ((i * 37) % 58) + "%",
              background: ["#f5f135", "#e249ee", "#6dffff", "#72ff39"][i % 4],
              animationDelay: 2 + (i % 8) * 0.19 + "s",
            }}
          />
        ))}
        {claimed &&
          Array.from({ length: 9 }, (_, i) => (
            <span
              className={c.flying}
              key={i}
              style={
                {
                  animationDelay: i * 0.07 + "s",
                  "--x": -12 - (i % 4) * 6 + "cqw",
                } as CSSProperties
              }
            >
              <Coin />
            </span>
          ))}
      </div>
      {transition && <div className={c.transition}>{brand.name}</div>}
    </>
  );
}
