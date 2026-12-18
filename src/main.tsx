import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/cyrillic-600.css";
import { Victory } from "./game/Victory";
import d from "./game/Dialog.module.css";
import { Dialog, Settings } from "./game/Dialog";
import "@fontsource/nunito/cyrillic-900.css";
import "@fontsource/nunito/latin-900.css";
import { brand, t, setLanguage } from "./brands/config";
import {
  gameStore as game,
  settingsStore,
  progressStore,
  begin,
  pause,
} from "./game/store";
import { lazy, Suspense } from "react";
const Scene = lazy(() =>
  import("./game/Scene").then((m) => ({ default: m.Scene })),
);
import { Hud } from "./game/Hud";
import type { Upgrade } from "./game/engine";
import { telegram } from "./features/telegram";
import { music, unlock } from "./features/audio";
import c from "./ui.module.css";
telegram();
document.title = brand.name;
for (const [k, v] of Object.entries({ ...brand.palette, font: brand.font }))
  document.documentElement.style.setProperty("--" + k, v);
const paths = {
  settings:
    "M10 2h4l.7 2.4 2.5 1.4 2.4-.5 2 3.4-1.6 1.9v2.8l1.6 1.9-2 3.4-2.4-.5-2.5 1.4L14 22h-4l-.7-2.4-2.5-1.4-2.4.5-2-3.4L4 13.4v-2.8L2.4 8.7l2-3.4 2.4.5 2.5-1.4ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  scores: "M7 4h10v5a5 5 0 0 1-10 0ZM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 2v6m-4 0h8",
};
function Icon({
  name,
  onClick,
  disabled = false,
}: {
  name: keyof typeof paths;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className={d.icon}
      aria-label={t[name]}
      title={t[name]}
      disabled={disabled}
      onClick={onClick}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
      >
        <path d={paths[name]} />
      </svg>
    </button>
  );
}
function Scores() {
  const { best, total } = progressStore();
  return (
    <>
      {Object.values(best).length ? (
        <>
          <p>
            {t.done} {Object.keys(best).length}/{brand.levels.length} ·{" "}
            {t.points} {total}
          </p>
          {Object.values(best)
            .sort((a, b) => b.points - a.points)
            .map((r) => (
              <section key={r.level}>
                {brand.levels[r.level].name} · {r.points}
                <small>
                  {t.found} {r.found} · {t.moves} {r.actions} ·{" "}
                  {Math.floor(r.seconds / 60)}:
                  {String(r.seconds % 60).padStart(2, "0")}
                </small>
              </section>
            ))}
        </>
      ) : (
        <p>{t.empty}</p>
      )}
    </>
  );
}
function Board({ home }: { home: () => void }) {
  const [panel, set] = useState<Upgrade | number | null>(null);
  const g = game(),
    l = brand.levels[g.level];
  const won = g.status === "won",
    lost = g.status === "lost";
  useEffect(() => {
    const hide = () => {
      if (document.hidden && game.getState().status === "playing") pause();
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  return (
    <div className={c.game} data-found={g.found} aria-busy={g.busy}>
      <div className={c.playfield}>
        <div className={c.room}>
          <Suspense fallback={t.loading}>
            <Scene key={g.level} level={l} />
          </Suspense>
          {g.notice && <span className={c.notice}>{g.notice}</span>}
        </div>
        <Hud panel={panel} set={set} />
        {won && <Victory home={home} />}
      </div>
      {g.status === "paused" && panel === null && (
        <Settings close={pause} restart={() => begin(g.level)} home={home} />
      )}
      {lost && (
        <Dialog title={t.lost} close={home}>
          <button className={d.green} onClick={() => begin(g.level)}>
            {t.restart}
          </button>
          <button className={d.secondary} onClick={home}>
            {t.home}
          </button>
        </Dialog>
      )}
    </div>
  );
}
function App() {
  setLanguage(settingsStore((s) => s.language));
  const [page, set] = useState<
    "home" | "game" | "settings" | "scores" | "rooms"
  >("home");
  const unlocked = progressStore((s) => s.unlocked);
  const enabled = settingsStore((s) => s.music);
  const paused = game((s) => s.status === "paused");
  useEffect(
    () => (enabled && !paused ? music() : undefined),
    [enabled, paused],
  );
  const play = (n: number) => {
    begin(n);
    set("game");
  };
  return (
    <main onPointerDown={unlock}>
      {page === "game" ? (
        <Board
          home={() => {
            begin(0);
            set("home");
          }}
        />
      ) : (
        <div
          className={c.menu}
          style={{ backgroundImage: "url(" + brand.logo + ")" }}
        >
          <h1>{brand.name}</h1>
          <nav>
            <Icon name="scores" onClick={() => set("scores")} />
            <Icon name="settings" onClick={() => set("settings")} />
          </nav>
          <div className={c.actions}>
            <button className={d.green} onClick={() => play(unlocked - 1)}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M5 5Q5 1 9 3L21 10Q24 12 21 14L9 21Q5 23 5 19Z"
                />
              </svg>
              {t.play}
            </button>
            <button className={d.secondary} onClick={() => set("rooms")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                {[2, 13].flatMap((x) =>
                  [2, 13].map((y) => (
                    <rect
                      key={x + "-" + y}
                      x={x}
                      y={y}
                      width="9"
                      height="9"
                      rx="2.5"
                    />
                  )),
                )}
              </svg>
              {t.rooms}
            </button>
          </div>
          {page === "settings" ? (
            <Settings close={() => set("home")} />
          ) : (
            page !== "home" && (
              <Dialog title={t[page]} close={() => set("home")}>
                <div className={c.list}>
                  {page === "scores" ? (
                    <Scores />
                  ) : (
                    brand.levels.map((l, i) => (
                      <button
                        className={c.row}
                        key={l.name}
                        disabled={i >= unlocked}
                        onClick={() => play(i)}
                      >
                        <img src={l.room} alt="" />
                        {i + 1}. {l.name}
                      </button>
                    ))
                  )}
                </div>
                <button className={d.secondary} onClick={() => set("home")}>
                  {t.back}
                </button>
              </Dialog>
            )
          )}
        </div>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
