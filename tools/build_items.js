// Draws the Logbook icons. Usage: CODIXEL=<codixel>/core/pixel.js node tools/build_items.js
const P = require(process.env.CODIXEL);
const path = require("path");
const C = {
  o: [18, 16, 14], c: [50, 46, 41], C: [78, 72, 63], d: [34, 31, 28], e: [58, 53, 47],
  G: [247, 224, 128], g: [199, 162, 62], p: [224, 219, 198], q: [166, 160, 138],
  P: [218, 222, 204], Q: [196, 201, 182], l: [132, 137, 118], s: [158, 163, 145], k: [28, 28, 28],
};
const draw = (rows) => {
  const b = new P.Buf(16, 16);
  rows.forEach((row, y) => { if (row.length !== 16) throw new Error(`row ${y}: ${row}`); [...row].forEach((ch, x) => ch !== "." && b.pset(x, y, C[ch])); });
  return b;
};
const closed = draw([
  "................",
  "..ooooooooooo...",
  ".oCCCCCCCCCCCo..",
  ".oCdecccceccco..",
  ".oCdccGGGgccdo..",
  ".oCdccccccccdo..",
  ".oCdecccccecdo..",
  ".oCdcGGGGGgcdo..",
  ".oCdccccccccdo..",
  ".oCdccGGGgccdo..",
  ".oCdccecccccdo..",
  ".oCdccccccecdo..",
  ".oddddddddddddo.",
  "..oppppppppppqo.",
  "...oddddddddddo.",
  "....oooooooooo..",
]);
const open = draw([
  "................",
  "................",
  ".oooooo..oooooo.",
  "okPPPPPooPPPPPko",
  "okPllllsQllllQko",
  "okPPPPPsQPPPPQko",
  "okPllllsQllllQko",
  "okPPPPPsQPPPPQko",
  "okPllllsQllllQko",
  "okPPPPPsQPPPPQko",
  "okPllllsQllllQko",
  "okPPPPPsQPPPPQko",
  "okQQQQQssQQQQQko",
  "okkkkkkookkkkkko",
  ".ooooooo.oooooo.",
  "................",
]);
const OUT = path.join(__dirname, "..", "resource_pack", "textures", "items");
P.save(closed, path.join(OUT, "logbook.png"));
P.save(open, path.join(OUT, "logbook_open.png"));
