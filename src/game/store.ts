import { create } from "zustand";
import { persist } from "zustand/middleware";
import { brand } from "../brands/config";
import {
  start,
  status,
  upgrade,
  stars,
  wipe,
  type Upgrade,
  type Board,
} from "./engine";
export const settingsStore = create(
  persist(
    () => ({ language: "ru", sound: true, music: false, vibration: true }),
    {
      name: brand.name + "-preferences",
    },
  ),
);
export type Result = {
  stars?: number;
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
  runs: Record<number, SavedRun>;
  recent?: number;
  tutorialSeen: boolean;
  best: Record<number, Result>;
  unlocked: number;
  total: number;
  coins: number;
};
export const progressStore = create<Progress>()(
  persist(
    (): Progress => ({
      runs: {},
      best: {},
      coins: brand.economy.initial,
      unlocked: 1,
      total: 0,
      tutorialSeen: false,
    }),
    {
      name: brand.name + "-rooms",
      version: 1,
      migrate(saved) {
        // The bedroom used to occupy index zero. Preserve its score and all
        // later rooms without awarding points for the new practice room.
        const old = saved as Partial<Progress>;
        const best: Progress["best"] = {};
        for (const result of Object.values(old.best ?? {})) {
          const level = result.level + 1;
          best[level] = { ...result, level };
        }
        const unlocked = old.unlocked ?? 1;
        const played = unlocked > 1 || !!old.tutorialSeen || !!old.best?.[0];
        return {
          runs: {},
          best,
          unlocked: played ? Math.min(unlocked + 1, brand.levels.length) : 1,
          coins: old.coins ?? brand.economy.initial,
          total: old.total ?? 0,
          tutorialSeen: played,
        };
      },
      // Earlier releases capped unlocks at the last room available at the time.
      merge(saved, current) {
        const progress: Progress = {
          ...current,
          ...(saved as Partial<Progress>),
        };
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
      const old = s.best[r.level];
      const record = {
        ...(old && old.points > r.points ? old : r),
        stars: Math.max(old?.stars ?? 0, r.stars ?? 1),
      };
      const best = { ...s.best, [r.level]: record };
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
  view?: Camera;
  attempt: number;
  tutorial: boolean;
  board: Board;
  claimed: boolean;

  status: ReturnType<typeof status> | "paused";
  since: number;
  elapsed: number;
  busy: boolean;

  notice: string;
};
function initial(level: number, tutorial = false): Game {
  return {
    view: undefined,
    attempt: 0,
    level,
    tutorial,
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
export type Camera = { x: number; y: number; zoom: number };
type SavedRun = Pick<
  Game,
  "elapsed" | "tutorial" | "found" | "actions" | "view"
> & {
  board: Omit<Board, "items" | "buffer"> & {
    items: string[];
    buffer: string[];
  };
};
function clearRun(level: number) {
  progressStore.setState((s) => {
    const runs = { ...s.runs };
    delete runs[level];
    return { runs, recent: s.recent === level ? undefined : s.recent };
  });
}
// Store only stable states. During flights the board contains temporary boxes.
export function checkpoint(view?: Camera) {
  const g = gameStore.getState();
  if (g.busy || g.status === "lost" || g.claimed) return;
  const { board, found, actions, tutorial, level } = g;
  const elapsed =
    g.status === "playing"
      ? g.elapsed + performance.now() - g.since
      : g.elapsed;
  const save: SavedRun = {
    found,
    actions,
    tutorial,
    elapsed,
    view: view ?? progressStore.getState().runs[level]?.view ?? g.view,
    board: {
      ...board,
      items: board.items.map((i) => i.id),
      buffer: board.buffer.map((i) => i.id),
    },
  };
  progressStore.setState((s) => ({
    recent: level,
    runs: { ...s.runs, [level]: save },
  }));
}
export function begin(n: number, replayTutorial = false, restart = false) {
  const { tutorialSeen, unlocked, best } = progressStore.getState();
  const firstRoom = !tutorialSeen && unlocked === 1 && !best[0];
  const next = initial(
    n,
    !!brand.levels[n].practice && (replayTutorial || firstRoom),
  );
  next.attempt = gameStore.getState().attempt + 1;
  const saved = progressStore.getState().runs[n];
  if (saved && !restart && !replayTutorial) {
    const lookup = new Map(next.board.items.map((i) => [i.id, i]));
    const restore = (id: string) => lookup.get(id)!;
    const board = {
      ...saved.board,
      items: saved.board.items.map(restore),
      buffer: saved.board.buffer.map(restore),
    };
    if ([...board.items, ...board.buffer].every(Boolean)) {
      Object.assign(next, saved, {
        board,
        status: status(board),
        seconds: Math.floor(saved.elapsed / 1000),
      });
    }
  }
  gameStore.setState(next);
  if (saved && (restart || replayTutorial)) clearRun(n);
  if (saved && !restart && !replayTutorial) checkpoint();
}

export function finishTutorial() {
  progressStore.setState({ tutorialSeen: true });
  // Reading the instructions shouldn't cost points.
  gameStore.setState({
    tutorial: false,
    elapsed: 0,
    since: performance.now(),
    seconds: 0,
  });
  checkpoint();
}
export function cleanItem(id: string) {
  const g = gameStore.getState();
  if (g.busy || g.status !== "playing") return;
  const board = wipe(g.board, id);
  if (board === g.board) return;
  gameStore.setState({ board, notice: "" });
  checkpoint();
}
export function pause() {
  const g = gameStore.getState();
  if (g.busy) return;
  if (g.status === "playing")
    gameStore.setState({
      status: "paused",
      elapsed: g.elapsed + performance.now() - g.since,
    });
  if (g.status === "playing") checkpoint();
  if (g.status === "paused")
    gameStore.setState({ status: "playing", since: performance.now() });
}
export function commit(board: Board) {
  const g = gameStore.getState(),
    found = g.found + 1,
    actions = g.actions + 1;
  const elapsed = g.elapsed + performance.now() - g.since;
  const seconds = Math.floor(elapsed / 1000);
  const points = Math.max(
    0,
    found * 100 - (actions - found) * 10 - Math.floor(seconds / 10),
  );
  const result = {
    stars: stars(board),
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
    elapsed,
    since: performance.now(),

    status: status(board),
    busy: false,

    notice: "",
  });
  if (status(board) === "lost") clearRun(g.level);
  else checkpoint();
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
  checkpoint();
  return true;
}

export function claim() {
  const g = gameStore.getState();
  if (g.status !== "won" || g.claimed) return;
  gameStore.setState({ claimed: true });
  clearRun(g.level);
  progressStore.setState((s) => ({ coins: s.coins + brand.economy.reward }));
}
