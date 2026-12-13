// Draws the Logbook screen textures. Usage: CODIXEL=<codixel>/core/pixel.js node tools/build_ui.js
// One art pixel is one UI unit; ui/server_form.json uses the same coordinates.
const P = require(process.env.CODIXEL);
const path = require("path");
const PAGE = [214, 218, 200], SHADE = [196, 201, 182], LINE = [120, 126, 108], INK = [24, 24, 24], COVER = [16, 16, 16], WHITE = [236, 238, 228];
const OUT = path.join(__dirname, "..", "resource_pack", "textures", "ui");
const make = (w, h) => {
  const b = new P.Buf(w, h);
  b.fill = (x, y, fw, fh, c) => { for (let j = y; j < y + fh; j++) for (let i = x; i < x + fw; i++) b.pset(i, j, c); };
  return b;
};

const page = make(150, 190);
page.fill(0, 0, 150, 190, COVER);
page.fill(10, 1, 139, 188, PAGE);
page.fill(10, 1, 1, 188, SHADE);
page.fill(147, 2, 2, 187, SHADE);
page.fill(18, 8, 124, 22, INK);
page.fill(19, 9, 122, 20, PAGE);
P.text(page, 80 - Math.floor((8 * 4 * 2 - 2) / 2), 14, "LOG BOOK", INK, 2);
page.fill(18, 33, 124, 1, LINE);
page.fill(18, 35, 124, 1, LINE);
for (let i = 0; i < 6; i++) P.text(page, 23, 52 + i * 20 + 8, String(i + 1), INK, 1);
for (let i = 0; i <= 6; i++) page.fill(18, 52 + i * 20, 124, 1, INK);
for (const x of [18, 31, 141]) page.fill(x, 52, 1, 121, INK);
P.save(page, path.join(OUT, "anomaly_logbook.png"));

const tint = make(4, 4);
tint.fill(0, 0, 4, 4, [40, 48, 20, 48]);
P.save(tint, path.join(OUT, "anomaly_row_hover.png"));

for (const [name, back] of [["anomaly_close", INK], ["anomaly_close_hover", LINE]]) {
  const b = make(20, 10);
  b.fill(0, 0, 20, 10, back);
  P.text(b, 8, 2, "X", WHITE, 1);
  P.save(b, path.join(OUT, `${name}.png`));
}
