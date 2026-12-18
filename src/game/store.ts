import { create } from "zustand";
import { persist } from "zustand/middleware";
import { brand } from "../brands/config";
import { start, status, upgrade, type Upgrade, type Board } from "./engine";
export const settingsStore = create(
  persist(
    () => ({ language: "ru", sound: true, music: false, vibration: true }),
    {
      name: brand.name + "-preferences",
    },
  ),
);
export type Result = {
  level: number;
  found: number;
  seconds: number;
  actions: number;

  points: number;
};
export interface Leaderboard {
  submit(result: Result): Promise<void>;
  list(): Promise<Result[]>;
}
type Progress = {
  best: Record<number, Result>;
  unlocked: number;
  total: number;
  coins: number;
};
export const progressStore = create<Progress>()(
  persist(
    () => ({ best: {}, coins: brand.economy.initial, unlocked: 1, total: 0 }),
    {
      name: brand.name + "-rooms",
      // Earlier releases capped unlocks at the last room available at the time.
      merge(saved, current) {
        const progress: Progress = { ...current, ...(saved as Partial<Progress>) };
        while (
          progress.unlocked < brand.levels.length &&
          progress.best[progress.unlocked - 1]
        )
          progress.unlocked++;
        return progress;
      },
    },
  ),
);
export const local: Leaderboard = {
  async list() {
    return Object.values(progressStore.getState().best).sort(
      (a, b) => b.points - a.points,
    );
  },
  async submit(r) {
    progressStore.setState((s) => {
      if (s.best[r.level]?.points >= r.points) return s;
      const best = { ...s.best, [r.level]: r };
      return {
        best,
        unlocked: Math.min(
          brand.levels.length,
          Math.max(s.unlocked, r.level + 2),
        ),
        total: Object.values(best).reduce((a, v) => a + v.points, 0),
      };
    });
  },
};
type Game = Result & {
  board: Board;
  claimed: boolean;

  status: ReturnType<typeof status> | "paused";
  since: number;
  elapsed: number;
  busy: boolean;

  notice: string;
};
function initial(level: number): Game {
  return {
    level,
    claimed: false,
    board: start(brand.levels[level]),

    found: 0,
    actions: 0,

    points: 0,
    seconds: 0,
    since: performance.now(),
    elapsed: 0,
    status: "playing",
    busy: false,

    notice: "",
  };
}
export const gameStore = create<Game>(() => initial(0));
export const begin = (n: number) => gameStore.setState(initial(n));
export function pause() {
  const g = gameStore.getState();
  if (g.busy) return;
  if (g.status === "playing")
    gameStore.setState({
      status: "paused",
      elapsed: g.elapsed + performance.now() - g.since,
    });
  if (g.status === "paused")
    gameStore.setState({ status: "playing", since: performance.now() });
}
export function commit(board: Board) {
  const g = gameStore.getState(),
    found = g.found + 1,
    actions = g.actions + 1;
  const seconds = Math.floor((g.elapsed + performance.now() - g.since) / 1000);
  const points = Math.max(
    0,
    found * 100 - (actions - found) * 10 - Math.floor(seconds / 10),
  );
  const result = {
    level: g.level,
    found,
    seconds,
    actions,

    points,
  };
  if (status(board) === "won") {
    void local.submit(result);
  }
  gameStore.setState({
    ...result,
    board,

    status: status(board),
    busy: false,

    notice: "",
  });
}

export function purchase(type: Upgrade) {
  const g = gameStore.getState(),
    price = brand.economy[type],
    coins = progressStore.getState().coins;
  if (g.busy || g.status !== "paused" || coins < price) return false;
  const board = upgrade(g.board, type);
  if (board === g.board) return false;
  progressStore.setState({ coins: coins - price });
  gameStore.setState({
    board,
    status: status(board),
    since: performance.now(),

    notice: "",
  });
  return true;
}

export function claim() {
  const g = gameStore.getState();
  if (g.status !== "won" || g.claimed) return;
  gameStore.setState({ claimed: true });
  progressStore.setState((s) => ({ coins: s.coins + brand.economy.reward }));
}
