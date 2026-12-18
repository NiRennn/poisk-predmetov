import catalog from "./catalog.json";
import { levels } from "./levels";
const text = {
  unlock: "Разблокировать",
  box: "Доп. ящик",
  cell: "Доп. слот",
  buy: "Открыть",
  short: "Недостаточно монет",
  duration: "До конца текущей попытки",
  cancel: "Закрыть",
  coins: "Монеты",
  boxInfo: "Разблокировать еще один ящик.",
  cellInfo: "Добавить пустые слоты в лоток.",
  language: "Язык",
  reward: "Награда",
  play: "Играть",
  rooms: "Выбор уровня",
  settings: "Настройки",
  scores: "Мои результаты",
  back: "Назад",
  pause: "Пауза",
  resume: "Продолжить",
  restart: "Повторить",
  home: "Домой",
  won: "GREAT!",
  lost: "Нет свободных ходов",
  next: "Следующая комната",
  sound: "Звук",
  music: "Музыка",
  vibration: "Вибрация",
  level: "Уровень",
  points: "Очки",
  time: "Время",
  moves: "Ходы",
  found: "Собрано",
  done: "Пройдено",
  empty: "Здесь появятся результаты после первой уборки",
  blocked: "Сначала уберите верхний предмет",
  full: "Выберите предмет для открытой коробки",
  loading: "Открываем комнату…",
  error: "Не удалось открыть комнату",
  retry: "Повторить",
};
export interface BrandConfig {
  economy: { initial: number; box: number; cell: number; reward: number };
  name: string;
  logo: string;
  palette: Record<string, string>;
  font: string;
  levels: typeof levels;
  text: typeof text;
  catalog: Record<string, string>;
  atlas: (key: string) => string;
  icon: (name: string) => string;
  boxes: string[];
  sounds: Record<"pick" | "close" | "wrong" | "music", number[]>;
}
export const brand: BrandConfig = {
  economy: { initial: 1030, box: 700, cell: 500, reward: 30 },
  name: "Cozy Sort",
  logo: "/default/8.webp",
  palette: {
    ink: "#633b28",
    cream: "#fff5dc",
    accent: "#34654c",
    sand: "#f4dab1",
  },
  font: "Nunito, sans-serif",
  levels,
  text,
  catalog,
  atlas: (key) =>
    "/default/sheet" +
    Math.floor(Object.keys(catalog).indexOf(key) / 4) +
    ".json",
  icon: (name) => "/default/" + name + ".png",
  boxes: ["/default/open.png", "/default/closed.png"],
  sounds: {
    pick: [523, 660],
    close: [659, 784, 1047],
    wrong: [247, 196],
    music: [262, 330, 392, 494, 440, 392, 330, 294],
  },
};
const en: typeof text = {
  unlock: "Unlock",
  box: "Extra box",
  cell: "Extra slot",
  buy: "Open",
  short: "Not enough coins",
  duration: "For this attempt",
  cancel: "Close",
  coins: "Coins",
  boxInfo: "Unlock another box.",
  cellInfo: "Add an empty slot to the tray.",
  language: "Language",
  reward: "Reward",
  play: "Play",
  rooms: "Select level",
  settings: "Settings",
  scores: "My scores",
  back: "Back",
  pause: "Pause",
  resume: "Resume",
  restart: "Retry",
  home: "Home",
  won: "GREAT!",
  lost: "No moves left",
  next: "Next room",
  sound: "Sound",
  music: "Music",
  vibration: "Vibration",
  level: "Level",
  points: "Points",
  time: "Time",
  moves: "Moves",
  found: "Found",
  done: "Completed",
  empty: "Finish a room to see your scores",
  blocked: "Remove the top item first",
  full: "Pick an item for an open box",
  loading: "Loading…",
  error: "Could not load room",
  retry: "Retry",
};
const russianRooms = levels.map((l) => l.name);
const englishCatalog = Object.fromEntries(
  Object.keys(catalog).map((k, i) => [
    k,
    "Books,Mugs,Pillows,Shoes,Socks,Toys,Cars,Pencils,Bags,Headsets,Plants,Clocks,Cameras,Creams,Bottles,Plates,Fruit,Cookies,Hats,Gifts,Purses,Guitars,Balls,Sweaters,Gamepads,Radios,Umbrellas,Mitts,Kettles,Pots,Spatulas,Toasters,Jam,Cupcakes,Veggies,Milk".split(
      ",",
    )[i],
  ]),
);
export let t = brand.text;
export function setLanguage(lang: string) {
  t = lang === "en" ? en : text;
  brand.catalog = lang === "en" ? englishCatalog : catalog;
  levels.forEach(
    (l, i) =>
      (l.name =
        lang === "en"
          ? ([
              "Bedroom",
              "Living room",
              "Kitchen",
              "Sewing studio",
              "Winter garden",
              "Playroom",
              "Bakery",
              "Music loft",
            ][i] ?? russianRooms[i])
          : russianRooms[i]),
  );
  document.documentElement.lang = lang;
}
