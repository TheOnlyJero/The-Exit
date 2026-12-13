// Draws the block textures. Usage: CODIXEL=<codixel>/core/pixel.js node tools/build_textures.js
const P = require(process.env.CODIXEL);
const path = require("path");
const names = require("./textures.json");
const OUT = path.join(__dirname, "..", "resource_pack", "textures", "blocks");

const gray = (...v) => v.map((g) => [g, g, g + (g < 200 ? 4 : 1)]);
const WALL = gray(150, 163, 188, 200, 210, 220, 232);
const FLOOR = gray(176, 188, 198, 207, 215, 224, 236);
const CEIL = gray(128, 138, 148, 156, 164, 174);
const DARK = gray(78, 90, 102, 134);
const YELLOW = P.hueRamp(7, { hue: 54, shift: 14, sat: 0.82, satDrop: 0.08, light: [0.3, 0.66] });

// Fixed per-pixel mottling, the way vanilla block textures are speckled.
const hash = (x, y, seed) => {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const speck = (x, y, seed, p = 0.22) => {
  const v = hash((x + (y & 1)) >> 1, y, seed); // pairs of pixels, not single dots
  return v < p ? -1 : v > 1 - p * 0.7 ? 1 : 0;
};
const pick = (r, i) => r[Math.max(0, Math.min(r.length - 1, i))];
const make = (fn) => {
  const b = new P.Buf(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) b.pset(x, y, fn(x, y));
  return b;
};

const wall = (x, y) => {
  const i = x % 4, j = y % 4;
  if (i === 3 || j === 3) return pick(WALL, hash(x, y, 7) < 0.3 ? 0 : 1);
  const tone = hash(x >> 2, y >> 2, 3) < 0.3 ? 3 : 4; // some tiles are a shade darker
  if (i === 1 && j === 0) return pick(WALL, tone + 2);
  if (i === 0 && j === 0) return pick(WALL, tone + 1);
  if (i === 2 && j === 2) return pick(WALL, tone - 1);
  return pick(WALL, tone + speck(x, y, 11));
};

const floor = (x, y) => {
  const i = x % 8, j = y % 8;
  if (i === 7 || j === 7) return pick(FLOOR, hash(x, y, 5) < 0.3 ? 0 : 1);
  if (i + j === 5 && i >= 1 && i <= 4) return pick(FLOOR, 5);
  if (i === 0 || j === 0) return pick(FLOOR, 4 + speck(x, y, 9, 0.18));
  if (i === 6 || j === 6) return pick(FLOOR, 2 + speck(x, y, 13, 0.18));
  return pick(FLOOR, 3 + speck(x, y, 17));
};

// One yellow floor square. kind: v bars run down, h bars run across, d studs on a bend.
const yellow = (x, y, kind) => {
  const i = x % 8, j = y % 8;
  if (i === 7 || j === 7) return YELLOW[hash(x, y, 19) < 0.3 ? 0 : 1];
  if (i === 0 || j === 0) return pick(YELLOW, 5 + speck(x, y, 23, 0.18));
  if (i === 6 || j === 6) return pick(YELLOW, 2 + speck(x, y, 29, 0.18));
  const raised = kind === "v" ? i === 2 || i === 4
    : kind === "h" ? j === 2 || j === 4
    : (i === 2 || i === 4) && (j === 2 || j === 4);
  return raised ? YELLOW[6] : pick(YELLOW, 4 + speck(x, y, 31));
};

const slats = (v, x, y) => pick(CEIL, [4, 3, 3, 1][v % 4] + speck(x, y, 37, 0.14));
const light = (across, along, x, y) => {
  if (across === 4 || across === 11) return pick(CEIL, 1);
  if (across === 5 || across === 10) return pick(CEIL, 5);
  if (across === 6 || across === 9) return hash(x, y, 41) < 0.3 ? [240, 241, 236] : [232, 234, 230];
  if (across === 7 || across === 8) return hash(x, y, 43) < 0.2 ? [244, 248, 240] : [255, 255, 252];
  return slats(across, x, y);
};

const tone = (ramp, x, y, s) => { const v = hash((x + (y & 1)) >> 1, y, s); return ramp[v < 0.2 ? 0 : v > 0.85 ? 2 : 1]; };
const WOOD_LIT = [[124, 92, 52], [140, 105, 60], [156, 120, 72]], WOOD_DARK = [[70, 49, 27], [82, 58, 32], [94, 68, 39]];
const PAPER = [[214, 205, 180], [224, 216, 192], [232, 225, 203]], INK = [[28, 25, 24], [36, 32, 30], [50, 45, 41]];

// 2 x 2 blocks, 16 px per block, like a vanilla painting.
const poster = new P.Buf(32, 32);
const set = (x, y, c) => poster.pset(x, y, c);
for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
  const edge = Math.min(x, y, 31 - x, 31 - y);
  const lit = Math.min(x, y) === edge && x + y < 31;
  set(x, y, edge === 0 ? tone(WOOD_DARK, x, y, 1) : edge === 1 ? tone(lit ? WOOD_LIT : WOOD_DARK, x, y, 2) : tone(PAPER, x, y, 3));
}
for (let x = 2; x < 30; x++) set(x, 2, PAPER[0]); // shadow the frame casts on the paper
for (let y = 2; y < 30; y++) set(2, y, PAPER[0]);
// Head and shoulders with a blank face.
const row = (y, x0, x1) => { for (let x = x0; x <= x1; x++) set(x, y, tone(INK, x, y, 4)); };
[[13, 18], [12, 20], [11, 20]].forEach(([a, b], i) => row(4 + i, a, b)); // hair
for (let y = 7; y <= 12; y++) { row(y, 11, 12); row(y, 19, 20); }
row(10, 10, 10); row(10, 21, 21);
row(13, 12, 13); row(13, 18, 19); row(14, 13, 18); row(15, 13, 18);
row(16, 11, 20); row(17, 8, 23); row(18, 7, 24); row(19, 7, 24);
for (let y = 7; y <= 12; y++) for (let x = 13; x <= 18; x++) set(x, y, tone(PAPER, x, y, 5));
const FONT = {
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"], I: ["#", "#", "#", "#", "#"],
  S: ["###", "#..", "###", "..#", "###"], N: ["#..#", "##.#", "#.##", "#..#", "#..#"], G: ["###", "#..", "#.#", "#.#", "###"],
};
let cx = 3;
for (const ch of "MISSING") {
  FONT[ch].forEach((line, j) => [...line].forEach((c, i) => c === "#" && set(cx + i, 21 + j, INK[0])));
  cx += FONT[ch][0].length + 1;
}
for (const [y, x0, x1] of [[27, 6, 10], [27, 12, 17], [27, 19, 25], [29, 9, 14], [29, 16, 22]]) for (let x = x0; x <= x1; x++) set(x, y, INK[2]);

// Wall clock, one block. Black rim and red second hand, as in the photo.
const clock = (hour, minute, second) => {
  const b = new P.Buf(16, 16), c = 7.5;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - c, y - c);
    if (d > 7.9) continue;
    b.pset(x, y, d > 6.4 ? (x + y < 14 ? [46, 43, 42] : tone(INK, x, y, 6)) : d > 5.4 && x + y < 13 ? [204, 204, 206] : tone([[232, 232, 232], [242, 242, 242], [250, 250, 250]], x, y, 7));
  }
  for (const [x, y] of [[7, 2], [8, 2], [13, 7], [13, 8], [7, 13], [8, 13], [2, 7], [2, 8]]) b.pset(x, y, [96, 96, 100]);
  const hand = (turn, len, col) => { const a = turn * Math.PI * 2; b.line(c + 0.5 * Math.sign(Math.sin(a)), c + 0.5 * -Math.sign(Math.cos(a)), c + Math.sin(a) * len, c - Math.cos(a) * len, col); };
  hand(second / 60, 5, [204, 36, 34]);
  hand((hour % 12 + minute / 60) / 12, 3.6, [22, 20, 20]);
  hand(minute / 60, 5.4, [22, 20, 20]);
  for (const [x, y] of [[7, 7], [8, 7], [7, 8], [8, 8]]) b.pset(x, y, [22, 20, 20]);
  return b;
};
const quarter = (x, y) => P.crop(poster, x, y, 16, 16);

const draw = {
  poster_tl: quarter(0, 0),
  poster_tr: quarter(16, 0),
  poster_bl: quarter(0, 16),
  poster_br: quarter(16, 16),
  clock: clock(10, 10, 35),
  clock_wrong: clock(3, 0, 35),
  // the same tube, dark
  light_x_off: make((x, y) => (x >= 6 && x <= 9 ? pick(CEIL, x === 6 || x === 9 ? 1 : 3) : light(x, y, x, y))),
  wall_tile: make(wall),
  wall_base: make((x, y) => {
    if (y < 12) return wall(x, y);
    if (y === 12) return pick(DARK, 3);
    return pick(DARK, 1 + speck(x, y, 47));
  }),
  floor_glare: make((x, y) => {
    const d = Math.hypot((x - 7.5) / 8, (y - 7.5) / 7);
    const k = [0, 0.2, 0.4, 0.6][P.band(Math.min(1, Math.max(0, 1 - d) * 1.4), 4, x, y, 0.15)];
    return P.mix(floor(x, y), [255, 255, 255], k);
  }),
  ceiling_z: make((x, y) => slats(y, x, y)),
  ceiling_x: make((x, y) => slats(x, y, x)),
  light_z: make((x, y) => light(y, x, x, y)),
  light_x: make((x, y) => light(x, y, x, y)),
};

for (const name of names) {
  let buf = draw[name];
  if (!buf) {
    const code = name.match(/^floor_([0vhd]{4})$/)[1];
    buf = make((x, y) => {
      const kind = code[(y >> 3) * 2 + (x >> 3)];
      return kind === "0" ? floor(x, y) : yellow(x, y, kind);
    });
  }
  P.save(buf, path.join(OUT, `${name}.png`));
}
console.log(`${names.length} textures written`);
