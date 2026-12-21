import { brand, t } from "../brands/config";
import { finishTutorial, gameStore } from "./store";
import { panStep, tutorialItems } from "./lesson";
import c from "./Tutorial.module.css";

export function Tutorial() {
  const { found, busy, tutorial, status } = gameStore();
  if (!tutorial || status !== "playing") return null;
  const [title, body] = t.lesson[found];
  const swipe = found === panStep;
  return (
    <div className={c.guide} data-tutorial={found + 1}>
      {!busy && (
        <div
          key={found}
          className={swipe ? c.swipe : c.target}
          aria-hidden="true"
        >
          {!swipe && <img src={brand.icon(tutorialItems[found])} alt="" />}
          <svg className={c.hand} viewBox="0 0 64 72">
            <path
              d="M22 60C14 52 5 41 5 36Q5 29 12 31L21 38V10C21 2 32 2 32 10V27C33 20 43 21 43 28C46 24 53 26 53 33C57 31 62 35 61 41L59 51Q58 57 53 61Z"
              fill="#fff9ec"
              stroke="#693c27"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M32 27V34M43 28V36M53 33V39"
              stroke="#a56c49"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <rect
              x="20"
              y="56"
              width="36"
              height="13"
              rx="5"
              fill="#82b391"
              stroke="#543829"
              strokeWidth="3"
            />
            <path
              d="M25 62H51"
              stroke="#fff4cc"
              strokeDasharray="3 3"
              strokeWidth="2"
            />
          </svg>
        </div>
      )}
      <section className={c.card} aria-live="polite">
        <div className={c.heading}>
          <span>
            {found + 1} / {panStep + 1}
          </span>
          <strong>{title}</strong>
          <button onClick={finishTutorial}>{t.skip}</button>
        </div>
        <p>
          {swipe && matchMedia("(pointer:fine)").matches ? t.desktopPan : body}
        </p>
      </section>
    </div>
  );
}
