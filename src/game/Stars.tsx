import { settingsStore } from "./store";
import c from "./Stars.module.css";

export function Stars({
  count,
  animate = false,
}: {
  count: number;
  animate?: boolean;
}) {
  const en = settingsStore((s) => s.language === "en");
  return (
    <span
      className={c.stars}
      data-animate={animate || undefined}
      role="img"
      aria-label={en ? `${count} of 3 stars` : `Звёзды ${count} из 3`}
    >
      {[0, 1, 2].map((n) => (
        <svg key={n} viewBox="0 0 42 42" aria-hidden="true">
          <path
            d="M21 3L27 14 40 16 31 25 33 38 21 32 9 38 11 25 2 16 15 14Z"
            fill={n < count ? "#ffcd42" : "#d4c3ae"}
            stroke={n < count ? "#a35820" : "#957763"}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {n < count && (
            <path
              d="M8 18L17 16 21 9"
              fill="none"
              stroke="#fff5a8"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
        </svg>
      ))}
    </span>
  );
}
export function Sparkles() {
  return (
    <span className={c.burst} aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} style={{ rotate: i * 36 + "deg" }} />
      ))}
    </span>
  );
}
