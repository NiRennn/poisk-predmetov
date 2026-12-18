type Insets = Record<"top" | "bottom" | "left" | "right", number>;
type App = {
  ready(): void;
  expand(): void;
  viewportHeight: number;
  safeAreaInset?: Insets;
  contentSafeAreaInset?: Insets;
  onEvent: (event: string, handler: () => void) => void;
  HapticFeedback?: { impactOccurred(style: string): void };
  isVersionAtLeast(v: string): boolean;
  disableVerticalSwipes?(): void;
};
const api = () =>
  (window as Window & { Telegram?: { WebApp: App } }).Telegram?.WebApp;
export function telegram() {
  if (!/tgWebAppData/.test(location.hash + location.search)) return;
  const s = document.createElement("script");
  s.src = "https://telegram.org/js/telegram-web-app.js";
  s.onload = () => {
    const a = api();
    if (!a) return;
    a.ready();
    a.expand();
    if (a.isVersionAtLeast("7.7")) a.disableVerticalSwipes?.();
    function resize() {
      const style = document.documentElement.style;
      if (a?.viewportHeight) style.setProperty("--vh", a.viewportHeight + "px");
      for (const k of ["top", "bottom", "left", "right"] as const)
        style.setProperty(
          "--" + k,
          (a?.safeAreaInset?.[k] ?? 0) +
            (a?.contentSafeAreaInset?.[k] ?? 0) +
            "px",
        );
    }
    for (const e of [
      "viewportChanged",
      "safeAreaChanged",
      "contentSafeAreaChanged",
    ])
      a.onEvent(e, resize);
    resize();
  };
  document.head.append(s);
}
export function vibrate() {
  const a = api();
  if (a?.isVersionAtLeast("6.1")) a.HapticFeedback?.impactOccurred("light");
}
