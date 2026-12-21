import { useState, type ReactNode } from "react";
import { t } from "../brands/config";
import { settingsStore } from "./store";
import c from "./Dialog.module.css";
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <div className={c.shade}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={c.panel}
      >
        <h2>{title}</h2>
        <button className={c.cross} aria-label={t.cancel} onClick={close}>
          ×
        </button>
        <div className={c.body}>{children}</div>
      </section>
    </div>
  );
}
export function Settings({
  close,
  home,
  restart,
  tutorial,
}: {
  close: () => void;
  home?: () => void;
  restart?: () => void;
  tutorial?: () => void;
}) {
  const s = settingsStore(),
    [languages, set] = useState(false);
  if (languages)
    return (
      <Dialog title={t.language} close={() => set(false)}>
        {["ru", "en"].map((lang) => (
          <button
            key={lang}
            className={s.language === lang ? c.green : c.secondary}
            onClick={() => {
              settingsStore.setState({ language: lang });
              set(false);
            }}
          >
            {lang === "ru" ? "Русский" : "English"}
          </button>
        ))}
      </Dialog>
    );
  return (
    <Dialog title={t.settings} close={close}>
      <div className={c.options}>
        {(home
          ? (["sound", "vibration"] as const)
          : (["sound", "music", "vibration"] as const)
        ).map((k) => (
          <label key={k}>
            <svg
              viewBox="0 0 32 32"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <path
                d={
                  k === "sound"
                    ? "M15 4L8 10H4V22H8L15 28Z M21 12Q25 16 21 20M26 8Q33 16 26 24"
                    : k === "music"
                      ? "M11 24V8L26 4V20M11 24a4 4 0 1 1-4-4H11M26 20a4 4 0 1 1-4-4H26"
                      : "M10 5H22V27H10ZM3 7l2 5-2 5 2 5-2 4M29 7l-2 5 2 5-2 5 2 4"
                }
              />
            </svg>
            {t[k]}
            <input
              type="checkbox"
              checked={s[k]}
              onChange={() => settingsStore.setState({ [k]: !s[k] })}
            />
          </label>
        ))}
        <button className={c.green} onClick={() => set(true)}>
          {t.language}
        </button>
        {tutorial && (
          <button className={c.secondary} onClick={tutorial}>
            {t.tutorial}
          </button>
        )}
      </div>
      {home && (
        <div className={c.actions}>
          <button className={c.secondary} onClick={home}>
            {t.home}
          </button>
          <button className={c.green} onClick={restart}>
            {t.restart}
          </button>
        </div>
      )}
    </Dialog>
  );
}
