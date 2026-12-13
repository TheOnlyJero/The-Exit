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

const draw = {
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
