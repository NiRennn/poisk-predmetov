import type { Item, Level } from "../game/engine";
// Each entry is category, centre x/y and size in percent, angle and optional wall mounting.
// Placement order controls the sprite variant, independently of stacking.
type Placement = [number, number, number, number, number, boolean?];
// Each set of six gets the same bounded size range, starting at a different variant.
const sizes = [1.08, 0.85, 1.15, 0.96, 1.04, 0.92];
// Offsets in room percentages for stacks that should visibly overlap.
const offsets: Record<string, [number, number]> = {
  "3-purse_03": [0, 1.6],
  "4-bottle_05": [-1.4, -1.5],
  "4-fruit_04": [3.2, -0.8],
  "6-milk_04": [2, -0.8],
  "7-camera_05": [2.4, 0],
};
// The first three hand-placed rooms use a different box order from their sprite list.
const queues = [
  "plush shoe sock book pillow bag",
  "ball pad purse plush radio guitar umbrella car pencil clock plant camera phones hat book sweater",
  "veg cake jam kettle spatula mitt milk clock purse toaster fruit mug cream bottle gift cookie plate book plant pot",
];
// Fixed seed and span in queue positions. A larger span lets items from
// later boxes cover earlier targets. Rebuild overlaps after editing these.
const layers = [
  [1276, 5],
  [1485, 6.5],
  [635, 7.5],
  [1816, 7],
  [1509, 6.5],
  [165, 6.5],
  [1715, 7.5],
  [878, 6],
  [3, 6],
  [239, 6],
  [66, 6],
  [154, 6],
  [361, 6],
  [447, 6],
];
function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function room(
  name: string,
  file: number,
  order: string,
  places: Placement[],
): Level {
  const keys = order.split(" "),
    counts = keys.map(() => 0);
  const queue =
    file === 12
      ? ["shades", "boat", "radio", "shell", "hat", "mug", ...keys.slice(6)]
      : (queues[file]?.split(" ") ?? keys);
  const [seed, span] = layers[file];
  const random = generator(seed);
  // Keep the coast stacking independent of the order of the furniture surfaces.
  const ranks = new Map<string, number>();
  if (file >= 8)
    for (const key of [...keys].sort())
      for (let n = 1; n <= 6; n++) ranks.set(key + "_0" + n, random());
  const items: Item[] = places.map(([n, x, y, size, rotation, hanging]) => {
    const categoryId = keys[n],
      variant = counts[n]++,
      spriteId = categoryId + "_0" + (variant + 1);
    const factor = sizes[(file + n + variant) % sizes.length];
    const id = file + "-" + spriteId;
    const [dx, dy] = offsets[id] ?? [0, 0];
    const width = Math.min(20, Math.max(7.5, size * factor));
    const inset = width * 0.53;
    const inside = (p: number) => Math.max(inset, Math.min(100 - inset, p));
    return {
      id,
      categoryId,
      spriteId,
      x: inside(x + dx) / 100,
      y: inside(y + dy) / 100,
      scale: width / 100,
      rotation,
      zIndex:
        queue.indexOf(categoryId) + (ranks.get(spriteId) ?? random()) * span,
      hanging,
      blockedBy: [],
    };
  });
  // Later categories tend to sit below earlier ones. Render back to front.
  items.sort((a, b) => b.zIndex - a.zIndex);
  items.forEach((item, index) => (item.zIndex = index));
  return {
    name,
    room: "/default/panorama" + file + ".webp",
    boxSize: 6,
    order: queue,
    items,
  };
}
// Endpoints on a furniture surface or the floor, then the number of items.
type Surface = [number, number, number, number, number];
function furnishedRoom(
  name: string,
  file: number,
  order: string,
  surfaces: Surface[],
) {
  // Fixed seed keeps the saved silhouette intersections valid across retries.
  const random = generator(937 * file);
  const keys = order.split(" ");
  const spots = surfaces
    .flatMap(([x, y, u, v, count]) =>
      Array.from({ length: count }, (_, i) => {
        const t = (i + random()) / count;
        const spread = count < 9 ? 2 : count < 15 ? 5 : 9;
        return {
          x: x + (u - x) * t + (random() - 0.5) * spread,
          y: y + (v - y) * t + (random() - 0.5) * spread,
          rank: random(),
        };
      }),
    )
    .sort((a, b) => a.rank - b.rank);
  if (spots.length !== keys.length * 6) throw Error(name);
  // Keep the assignment of variants to furniture independent of the stacking seed.
  const pieces = keys
    .flatMap((key, n) =>
      Array.from({ length: 6 }, () => ({ key, n, rank: n + random() * 5 })),
    )
    .sort((a, b) => b.rank - a.rank);
  return room(
    name,
    file,
    order,
    pieces.map(({ key, n }, i) => {
      const { x, y } = spots[i];
      const large = ["guitar", "sweater", "pillow", "umbrella", "bag"].includes(
        key,
      );
      const small = ["pencil", "cookie", "sock", "fruit", "cream"].includes(
        key,
      );
      const size = (large ? 12 : small ? 8 : 10) + random() * 2.2 + y * 0.016;
      const tilt = ["plant", "clock", "milk", "jam", "cake"].includes(key)
        ? 16
        : large
          ? 76
          : 49;
      return [n, x, y, file >= 8 ? size * 0.82 : size, (random() - 0.5) * tilt];
    }),
  );
}
// Hand-placed back to front so the first three taps uncover one another.
const practiceItems: [string, number, number, number, number][] = [
  ["plush_01", 32, 21, 14, -8],
  ["plush_02", 64, 21, 15, 8],
  ["book_01", 25, 68, 16, -12],
  ["book_02", 74, 65, 16, 16],
  ["shoe_02", 33, 72, 15, 12],
  ["shoe_03", 67, 70, 14, -18],
  ["plush_03", 54, 34, 16, 8],
  ["book_03", 46, 38, 15, 24],
  ["shoe_01", 50, 42, 14, -8],
];
const practice: Level = {
  name: "Обучение",
  room: "/default/6.webp",
  practice: true,
  order: ["plush", "shoe", "book"],
  boxSize: 3,
  items: practiceItems.map(([spriteId, x, y, size, rotation], zIndex) => ({
    id: "practice-" + spriteId,
    categoryId: spriteId.split("_")[0],
    spriteId,
    x: x / 100,
    y: y / 100,
    scale: size / 100,
    rotation,
    zIndex,
    blockedBy: [],
  })),
};
export const layouts = [
  practice,
  room("Спальня", 0, "plush book shoe pillow sock bag", [
    // hooks, nightstand, window
    [5, 45.7, 16.3, 13, 6, true],
    [5, 54.7, 12.6, 11, -7, true],
    [1, 54, 22, 10, 26],
    [0, 58, 18.6, 9, 0],
    [4, 21, 37.4, 8, -51],
    // headboard and upper quilt
    [3, 63, 31, 18, 14],
    [3, 79, 36, 19, -9],
    [4, 68, 34, 8, 35],
    [0, 75, 37, 13, 12],
    [1, 57, 38, 12, -16],
    [0, 51, 40, 11, -18],
    // middle of bed
    [5, 41, 46, 16, -24],
    [1, 46, 48, 13, 30],
    [2, 50, 45, 11, -8],
    [3, 63, 49, 17, -20],
    [4, 59, 50, 10, 60],
    [2, 67, 53, 13, 8],
    [0, 77, 47, 12, -8],
    // foot
    [3, 25, 51, 17, 26],
    [1, 28, 54, 11, -4],
    [4, 36, 55, 10, 32],
    [5, 42, 60, 15, 12],
    [0, 36, 59, 12, -15],
    [2, 48, 57.4, 11, -20],
    // desk
    [1, 87, 68, 14, 28],
    [4, 91, 67, 10, 32],
    [0, 93, 59, 12, -6],
    // floor
    [5, 13, 83, 18, -18],
    [2, 20, 85, 13, 17],
    [2, 9, 92, 14, -20],
    [3, 48, 88, 20, 19],
    [1, 52, 89, 13, -12],
    [4, 57, 86, 10, 20],
    [5, 67, 82, 16, 6],
    [2, 67, 93, 13, -10],
    [3, 28, 93, 13, -10],
  ]),
  room(
    "Гостиная",
    1,
    "car plant clock phones camera pencil hat purse guitar ball sweater pad radio umbrella book plush",
    [
      // Larger items beneath the small objects
      [10, 20, 47, 16, -22],
      [10, 38, 38, 16, 16],
      [10, 83, 51, 17, -20],
      [10, 32, 74, 15, -18],
      [10, 79, 80, 17, 14],
      [10, 26, 90, 16, 15],
      [14, 58, 25, 10, 26],
      [14, 29, 46, 12, 23],
      [14, 90, 49, 12, 18],
      [14, 45, 68, 13, -21],
      [14, 56, 89, 13, -8],
      [14, 16, 72, 13, 16],

      [3, 53.8, 17, 11, 5, true],
      [6, 64, 16, 11, -12, true],
      [1, 57, 21, 10, 0],
      [4, 63, 25, 9, 12],
      [2, 74, 25, 11, 0],
      [5, 69, 29, 8, 55],
      // sofa
      [6, 34, 38, 17, -13],
      [3, 39, 39, 14, 24],
      [0, 42, 43, 11, -10],
      [4, 29, 44, 12, -15],
      [5, 25, 46, 9, 48],
      [2, 21, 41, 12, -9],
      [3, 12, 48, 15, 20],
      [6, 16, 51, 15, 15],
      [0, 19, 49, 11, -9],
      [5, 11, 53, 10, 16],
      // armchair and floor
      [3, 85, 49, 17, -14],
      [4, 81, 50, 12, -8],
      [0, 86, 53, 11, 7],
      [6, 91, 45, 14, 16],
      [1, 65, 46, 14, 0],
      [2, 60, 49, 10, 9],
      // table
      [6, 36, 72, 17, 16],
      [4, 40, 74, 12, 15],
      [5, 34, 77, 10, 38],
      [0, 31, 73, 11, -14],
      [1, 51, 64, 15, 0],
      [3, 55, 69, 14, 12],
      [2, 48, 71, 12, -6],
      [5, 57, 73, 9, 34],
      [4, 65, 66, 12, 16],
      [0, 63, 70, 12, 6],
      // rug
      [1, 12, 78, 17, 0],
      [2, 17, 82, 12, -12],
      [5, 22, 85, 12, 13],
      [6, 40, 92, 15, -9],
      [3, 51, 91, 16, -20],
      [0, 46, 94, 12, -12],
      [1, 83, 77, 18, 0],
      [4, 78, 83, 13, -15],
      [2, 72, 90, 14, 18],
      [1, 60, 86, 14, 0],
      // Instruments and umbrellas lean on the seats or lie on the rug
      [8, 14, 44, 21, -24],
      [8, 39, 42, 19, 21],
      [8, 86, 47, 21, -14],
      [8, 72, 75, 20, 34],
      [8, 22, 82, 21, 5],
      [8, 58, 90, 19, 23],
      [13, 47, 49, 16, -18],
      [13, 27, 51, 15, 37],
      [13, 78, 56, 15, 26],
      [13, 15, 76, 15, 8],
      [13, 69, 87, 16, 70],
      [13, 41, 92, 16, 50],
      [12, 75, 27, 11, -7],
      [12, 37, 44, 12, 8],
      [12, 84, 54, 12, 10],
      [12, 16, 82, 13, 12],
      [12, 54, 63, 12, -8],
      [12, 84, 84, 13, -16],
      [7, 59, 18, 12, 1, true],
      [7, 20, 43, 12, -17],
      [7, 90, 51, 13, 17],
      [7, 39, 69, 12, -9],
      [7, 11, 89, 13, -8],
      [7, 62, 81, 13, 18],
      [15, 31, 38, 12, 7],
      [15, 66, 23, 10, -7],
      [15, 58, 51, 11, -9],
      [15, 77, 79, 13, 13],
      [15, 45, 93, 13, -12],
      [15, 28, 79, 13, 13],
      [11, 14, 49, 10, 12],
      [11, 44, 45, 10, -24],
      [11, 88, 55, 10, 9],
      [11, 49, 72, 11, 15],
      [11, 70, 91, 11, 28],
      [11, 22, 88, 11, -11],
      [9, 35, 47, 9, 13],
      [9, 74, 56, 10, 8],
      [9, 7, 76, 11, -20],
      [9, 51, 88, 10, -10],
      [9, 90, 77, 11, 16],
      [9, 36, 73, 9, 13],
    ],
  ),
  room(
    "Кухня",
    2,
    "fruit mug plate cookie bottle gift cream mitt kettle pot spatula toaster jam cake veg milk plant book purse clock",
    [
      // Cookware, books and plants
      [9, 8, 35, 13, -6],
      [9, 69, 30, 13, 4],
      [9, 34, 63, 15, 0],
      [9, 54, 57, 15, 6],
      [9, 74, 87, 16, 11],
      [9, 19, 84, 16, -5],
      [16, 6, 30, 10, -5],
      [16, 34, 23, 10, 0],
      [16, 46, 18, 11, 0],
      [16, 58, 53, 12, 1],
      [16, 12, 85, 12, 7],
      [16, 90, 72, 12, 5],
      [17, 24, 71, 13, -23],
      [17, 39, 70, 13, -14],
      [17, 54, 65, 13, 13],
      [17, 65, 78, 14, 19],
      [17, 35, 89, 14, -16],
      [17, 79, 83, 14, 18],
      [4, 6, 36, 10, -4],
      [1, 12, 38, 9, 5],
      [6, 18, 29, 8, -13],
      [4, 37, 25, 10, 3],
      [5, 46, 22, 11, 6],
      [1, 43, 26, 9, -7],
      [4, 49, 19, 9, 3],
      [4, 57, 22, 10, 0],
      [0, 61, 26, 9, 14],
      [6, 81, 32, 10, 12],
      [1, 78, 36, 9, -6],
      // dining table
      [2, 48, 56, 16, -14],
      [3, 44, 55, 8, 17],
      [0, 51, 57, 10, -9],
      [5, 61, 54, 14, 12],
      [6, 57, 57, 9, -14],
      [1, 64, 57, 11, 13],
      [2, 34, 65, 17, 17],
      [3, 29, 64, 8, 12],
      [0, 35, 62, 11, -12],
      [3, 39, 67, 8, 25],
      [2, 47, 71, 16, 15],
      [0, 43, 72, 12, 19],
      [1, 51, 68, 11, 18],
      [6, 54, 68, 9, -16],
      [2, 60, 64, 13, -9],
      [3, 63, 65, 9, 15],
      // chairs and rug
      [5, 22, 71, 13, -8],
      [4, 16, 74, 12, -8],
      [2, 67, 77, 14, 8],
      [0, 69, 75, 11, 13],
      [3, 65, 79, 8, 10],
      [5, 12, 87, 16, -12],
      [6, 17, 90, 11, 21],
      [4, 30, 91, 14, 61],
      [2, 50, 90, 17, -9],
      [1, 46, 88, 12, -18],
      [3, 54, 92, 9, 9],
      [5, 84, 72, 16, 14],
      [0, 79, 76, 12, -6],
      [6, 87, 79, 11, 18],
      [5, 66, 91, 15, -6],
      // Counters, chairs and floor
      [11, 13, 36, 12, 4],
      [11, 40, 26, 11, -3],
      [11, 79, 34, 12, 0],
      [11, 42, 60, 13, 14],
      [11, 60, 67, 13, -9],
      [11, 24, 90, 14, 8],
      [18, 21, 70, 13, -13],
      [18, 68, 74, 12, 21],
      [18, 8, 81, 14, -9],
      [18, 42, 89, 15, 6],
      [18, 87, 80, 13, 12],
      [18, 56, 94, 12, -18],
      [19, 62, 25, 10, -7],
      [19, 32, 61, 11, 5],
      [19, 52, 54, 10, -12],
      [19, 33, 90, 12, 14],
      [19, 69, 86, 11, -14],
      [19, 16, 83, 11, 3],
      [15, 28, 29, 9, -3],
      [15, 50, 21, 10, 8],
      [15, 58, 59, 10, 14],
      [15, 47, 69, 11, -11],
      [15, 8, 74, 11, 16],
      [15, 82, 76, 11, -13],
      [7, 53, 17, 9, 22, true],
      [7, 64, 19, 9, -11, true],
      [7, 30, 68, 10, -7],
      [7, 63, 71, 10, 10],
      [7, 26, 83, 10, 41],
      [7, 51, 88, 11, 36],
      [10, 20, 33, 11, 34],
      [10, 72, 32, 11, 42],
      [10, 39, 66, 12, 62],
      [10, 60, 56, 11, -17],
      [10, 12, 91, 13, 45],
      [10, 76, 81, 13, 4],
      [12, 7, 39, 8, -11],
      [12, 37, 26, 9, 9],
      [12, 68, 29, 9, 5],
      [12, 55, 63, 9, -5],
      [12, 70, 79, 10, -12],
      [12, 38, 94, 10, 23],
      [8, 32, 26, 11, 4],
      [8, 80, 31, 10, -8],
      [8, 43, 55, 12, -15],
      [8, 22, 74, 12, 11],
      [8, 62, 88, 13, 5],
      [8, 87, 87, 13, -12],
      [13, 14, 38, 7, -4],
      [13, 47, 25, 7, 8],
      [13, 41, 68, 8, 9],
      [13, 64, 62, 8, -11],
      [13, 31, 86, 9, -12],
      [13, 76, 90, 9, 11],
      [14, 24, 31, 8, 11],
      [14, 50, 60, 8, 8],
      [14, 32, 65, 9, -6],
      [14, 81, 78, 10, -13],
      [14, 48, 93, 10, 19],
      [14, 17, 88, 10, 13],
    ],
  ),
  furnishedRoom(
    "Ателье",
    3,
    "hat sock pencil gift purse shoe clock plush camera book bag phones plant mug cream bottle radio sweater umbrella pillow pad",
    [
      [7, 35, 46, 23, 21],
      [65, 33, 91, 40, 17],
      [29, 49, 65, 57, 23],
      [37, 44, 71, 51, 13],
      [10, 64, 16, 83, 10],
      [89, 58, 79, 79, 14],
      [26, 77, 64, 84, 17],
      [37, 89, 80, 91, 11],
    ],
  ),
  furnishedRoom(
    "Зимний сад",
    4,
    "plant fruit bottle camera umbrella mug veg hat book jam cookie bag ball clock cream gift purse sweater radio kettle pillow shoe",
    [
      [51, 16, 74, 20, 13],
      [54, 29, 66, 34, 7],
      [15, 39, 42, 30, 17],
      [81, 29, 92, 37, 8],
      [9, 55, 33, 70, 17],
      [26, 52, 61, 44, 16],
      [42, 62, 81, 53, 18],
      [49, 75, 84, 67, 16],
      [16, 79, 57, 90, 13],
      [76, 85, 91, 81, 7],
    ],
  ),
  furnishedRoom(
    "Игровая",
    5,
    "car plush ball pad pencil sock guitar gift shoe hat purse camera bottle book clock cookie mug bag pillow phones sweater radio umbrella",
    [
      [34, 28, 56, 25, 11],
      [65, 35, 88, 41, 17],
      [9, 48, 29, 43, 12],
      [30, 55, 62, 49, 17],
      [12, 62, 44, 71, 17],
      [53, 63, 86, 54, 19],
      [58, 76, 90, 67, 17],
      [16, 79, 52, 89, 14],
      [65, 88, 86, 85, 14],
    ],
  ),
  furnishedRoom(
    "Пекарня",
    6,
    "cake cookie milk jam mitt kettle fruit spatula bottle mug toaster veg gift cream plate pot book plant clock radio pencil camera purse bag",
    [
      [51, 11, 60, 13, 4],
      [51, 19, 60, 21, 4],
      [14, 34, 31, 29, 11],
      [48, 28, 92, 38, 24],
      [19, 48, 83, 59, 32],
      [22, 52, 80, 62, 12],
      [9, 62, 11, 82, 10],
      [23, 70, 75, 81, 22],
      [27, 83, 65, 91, 16],
      [91, 68, 85, 89, 9],
    ],
  ),
  furnishedRoom(
    "Музыкальная мансарда",
    7,
    "guitar phones radio camera pencil clock pad book mug plush hat purse umbrella ball gift cookie shoe plant bottle car sock bag sweater pillow fruit",
    [
      [10, 23, 38, 17, 14],
      [18, 35, 40, 30, 10],
      [60, 26, 92, 35, 20],
      [46, 51, 59, 52, 10],
      [9, 58, 32, 49, 16],
      [12, 65, 44, 77, 20],
      [64, 48, 90, 55, 13],
      [52, 70, 81, 61, 17],
      [22, 86, 56, 90, 15],
      [63, 81, 90, 72, 15],
    ],
  ),
  furnishedRoom(
    "Солнечный пляж",
    8,
    "shell shades ball boat cone umbrella bottle bag shoe hat camera cream fruit book sock plush radio phones purse gift cookie pillow mug car guitar pencil",
    [
      [12, 21, 24, 24, 9],
      [25, 34, 52, 29, 17],
      [12, 44, 74, 45, 24],
      [29, 54, 90, 54, 28],
      [10, 65, 58, 66, 21],
      [14, 79, 52, 76, 16],
      [59, 66, 88, 78, 18],
      [23, 91, 78, 88, 23],
    ],
  ),
  furnishedRoom(
    "Причал",
    9,
    "boat bag shades shell camera bottle cone radio shoe car mug guitar book fruit hat ball clock pencil gift plush cream umbrella purse sock pad sweater phones",
    [
      [40, 25, 66, 25, 13],
      [76, 19, 90, 11, 7],
      [20, 38, 77, 39, 22],
      [10, 55, 37, 48, 17],
      [40, 53, 85, 57, 23],
      [16, 70, 62, 65, 22],
      [71, 66, 88, 84, 12],
      [12, 84, 57, 87, 21],
      [31, 76, 76, 83, 25],
    ],
  ),
  furnishedRoom(
    "Джелатерия",
    10,
    "cone fruit milk cookie shell cake mug jam shades plate boat kettle bottle gift purse bag pencil plant cream plush clock camera mitt book hat spatula radio umbrella",
    [
      [17, 18, 42, 18, 12],
      [6, 33, 16, 30, 6],
      [24, 36, 82, 30, 23],
      [15, 49, 46, 48, 18],
      [53, 44, 87, 53, 18],
      [11, 69, 55, 60, 24],
      [59, 64, 88, 77, 17],
      [22, 76, 64, 78, 25],
      [28, 91, 82, 89, 25],
    ],
  ),
  furnishedRoom(
    "Арт-студия",
    11,
    "pencil shell book boat cone mug camera shades bag gift plant pillow clock guitar sweater ball shoe purse bottle hat plush pad radio cookie fruit phones umbrella cream car",
    [
      [17, 16, 57, 11, 14],
      [70, 22, 78, 22, 5],
      [9, 36, 63, 29, 25],
      [26, 47, 83, 43, 25],
      [11, 50, 21, 77, 14],
      [37, 62, 86, 56, 22],
      [27, 74, 72, 69, 23],
      [66, 79, 89, 89, 14],
      [16, 89, 62, 88, 32],
    ],
  ),
  furnishedRoom(
    "Парусник",
    12,
    "radio boat shell hat mug shades clock bottle camera guitar cone pencil bag sweater book gift car plush shoe sock purse fruit cookie phones ball pad umbrella cream pillow plate",
    [
      [6, 26, 16, 24, 7],
      [32, 29, 49, 24, 10],
      [55, 34, 83, 32, 14],
      [15, 44, 53, 42, 20],
      [57, 46, 90, 55, 20],
      [10, 58, 52, 61, 24],
      [32, 72, 81, 69, 27],
      [12, 87, 53, 82, 24],
      [61, 83, 89, 88, 19],
      [15, 76, 21, 81, 15],
    ],
  ),
  furnishedRoom(
    "Маяк",
    13,
    "camera clock shades shell boat book radio gift cone pencil mug plant umbrella bag pillow hat bottle sweater fruit shoe sock ball plush phones guitar cookie cream purse jam car pad",
    [
      [7, 27, 17, 25, 6],
      [29, 20, 55, 20, 9],
      [68, 23, 76, 24, 5],
      [10, 45, 45, 37, 20],
      [47, 38, 83, 42, 21],
      [20, 53, 68, 54, 25],
      [9, 69, 46, 63, 20],
      [53, 68, 89, 61, 21],
      [14, 81, 68, 79, 29],
      [30, 92, 86, 87, 30],
    ],
  ),
];
