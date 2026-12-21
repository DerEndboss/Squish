// Renders the app icons, the favicon and the social card into public/ with the local Chromium.
// Usage: npm run icons   (outputs are committed, so this only runs when the artwork changes); add --og-only for just the social card
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launch } from "./browser.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pub = (p) => resolve(root, "public", p);
const font = (pkg, file) =>
  `data:font/woff2;base64,${readFileSync(resolve(root, "node_modules", pkg, "files", file)).toString("base64")}`;

// The artwork reads its colours from the design tokens, so the icons never drift from the app.
const tokens = readFileSync(resolve(root, "src", "tokens.css"), "utf8");
const light = tokens.slice(0, tokens.indexOf('\n:root[data-theme="dark"]'));
const token = (name) => light.match(new RegExp(`--${name}:\\s*([^;]+);`))[1].trim();
const RED = token("color-accent");
const INK = token("color-ink");
const PAPER = token("color-app");
const CANVAS = token("color-canvas");
const FIELD = token("color-field");
const LINE = token("color-line");
const LINE_STRONG = token("color-line-strong");
const HOVER = token("color-hover");
const MUTED = token("color-muted");
const WHITE = "#ffffff";

/** The mark: three layers pressed together (the middle one squeezed narrower). Same shapes as src/app/Mark.jsx, drawn in
 *  a 64 unit box with white fills; change both together. */
function glyph(color = WHITE) {
  return `<rect x="13" y="15" width="38" height="9" rx="4.5" fill="${color}"/>
  <rect x="20" y="28.5" width="24" height="7" rx="3.5" fill="${color}"/>
  <rect x="13" y="40" width="38" height="9" rx="4.5" fill="${color}"/>`;
}

// Favicon: the flat red tile and the white mark.
export const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${RED}"/>${glyph()}</svg>
`;

/** App icon: the tile with the mark. `round` is the corner radius in the 64 unit box (0 = full bleed for maskable and Apple),
 *  `scale` the size of the mark inside the tile (smaller on full-bleed tiles, which a launcher crops). */
function iconHtml({ size, round, scale }) {
  const inset = 32 - 32 * scale;
  return `<!doctype html><body style="margin:0;background:transparent">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${round}" fill="${RED}"/>
  <g transform="translate(${inset} ${inset}) scale(${scale})">${glyph()}</g>
</svg></body>`;
}

function ogHtml() {
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Inter";src:url(${font("@fontsource-variable/inter", "inter-latin-wght-normal.woff2")});font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:"Inter",sans-serif;color:${INK};background:${PAPER}}
.brand{position:absolute;left:72px;top:60px;display:flex;align-items:center;gap:16px;font-size:36px;font-weight:600;letter-spacing:-0.02em}
.brand svg{width:48px;height:48px}
h1{position:absolute;left:72px;top:170px;width:520px;font-size:60px;line-height:1.08;font-weight:600;letter-spacing:-0.03em}
p.sub{position:absolute;left:72px;top:330px;width:480px;font-size:26px;line-height:1.4;color:${MUTED}}
.formats{position:absolute;left:72px;bottom:60px;display:flex;gap:10px}
.formats span{display:flex;align-items:center;height:36px;padding:0 14px;border:1px solid ${LINE_STRONG};border-radius:6px;background:${FIELD};font-size:16px;font-weight:500}
.win{position:absolute;left:640px;top:84px;width:520px;height:462px;display:grid;grid-template-columns:120px 1fr 132px;grid-template-rows:36px 1fr 20px;border:1px solid ${LINE_STRONG};border-radius:10px;background:${PAPER};overflow:hidden;box-shadow:0 2px 6px rgb(60 45 30 / 0.07),0 24px 48px -12px rgb(60 45 30 / 0.28)}
.side{grid-row:1/4;padding:12px 8px;border-right:1px solid ${LINE};display:grid;align-content:start;gap:6px}
.side b{height:22px;border-radius:5px;background:${LINE};display:block}
.side b.on{background:${HOVER};box-shadow:inset 2px 0 0 ${RED}}
.top{grid-column:2/4;border-bottom:1px solid ${LINE};display:flex;align-items:center;justify-content:space-between;padding:0 12px}
.top i{display:block;height:8px;width:90px;border-radius:4px;background:${LINE_STRONG}}
.top em{display:block;height:20px;width:72px;border-radius:5px;background:${RED}}
.canvas{background:${CANVAS};display:grid;place-items:center;padding:16px}
.photo{position:relative;width:100%;aspect-ratio:3/2;border-radius:4px;overflow:hidden;background:linear-gradient(180deg,#f3c7a0,#fbe9d4);border:1px solid ${LINE_STRONG}}
.photo u{position:absolute;display:block;text-decoration:none}
.sun{width:54px;height:54px;border-radius:50%;background:#fff4e2;right:34px;top:36px}
.h1{left:-30px;bottom:-70px;width:260px;height:150px;border-radius:50%;background:#c4837a}
.h2{right:-40px;bottom:-84px;width:300px;height:160px;border-radius:50%;background:#a4554f}
.h3{left:60px;bottom:-110px;width:320px;height:150px;border-radius:50%;background:#6b2f2f}
.insp{border-left:1px solid ${LINE};padding:14px 12px;display:grid;align-content:start;gap:14px}
.insp div{display:grid;gap:6px}.insp div i{display:block;height:6px;width:56px;border-radius:3px;background:${LINE_STRONG}}
.insp div b{display:block;height:4px;border-radius:2px;background:${LINE_STRONG};position:relative}
.insp div b::before{content:"";position:absolute;left:0;top:0;bottom:0;width:62%;border-radius:2px;background:${RED}}
.insp div s{display:block;height:20px;border-radius:5px;border:1px solid ${LINE_STRONG};background:${FIELD}}
.status{grid-column:2/4;border-top:1px solid ${LINE};display:flex;align-items:center;padding:0 12px}
.status i{display:block;height:5px;width:70px;border-radius:3px;background:${LINE_STRONG}}
</style><body>
<div class="brand"><svg viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${RED}"/>${glyph()}</svg>Squish</div>
<h1>Convert, shrink and edit images.</h1>
<p class="sub">One workbench for images and SVG. Nothing leaves your browser.</p>
<div class="formats"><span>JPEG</span><span>PNG</span><span>WebP</span><span>AVIF</span><span>SVG</span></div>
<div class="win">
  <div class="side"><b class="on"></b><b></b><b style="margin-top:14px"></b><b></b><b></b></div>
  <div class="top"><i></i><em></em></div>
  <div class="canvas"><div class="photo"><u class="sun"></u><u class="h1"></u><u class="h2"></u><u class="h3"></u></div></div>
  <div class="insp"><div><i></i><s></s></div><div><i></i><b></b></div><div><i></i><b></b></div><div><i></i><s></s></div></div>
  <div class="status"><i></i></div>
</div>
</body>`;
}

async function render(browser, html, width, height, path, omitBackground = true) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground });
  await page.close();
}

/** An .ico that embeds PNG images (supported by every browser since IE 9). */
function buildIco(entries) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(entries.length, 4);
  let offset = 6 + 16 * entries.length;
  const dirs = entries.map(({ size, png }) => {
    const d = Buffer.alloc(16);
    d[0] = size === 256 ? 0 : size;
    d[1] = size === 256 ? 0 : size;
    d.writeUInt16LE(1, 4);
    d.writeUInt16LE(32, 6);
    d.writeUInt32LE(png.length, 8);
    d.writeUInt32LE(offset, 12);
    offset += png.length;
    return d;
  });
  return Buffer.concat([head, ...dirs, ...entries.map((e) => e.png)]);
}

async function main() {
  if (process.argv.includes("--og-only")) {
    const browser = await launch();
    await render(browser, ogHtml(), 1200, 630, pub("og.png"), false);
    await browser.close();
    console.log("og.png written to public/");
    return;
  }
  mkdirSync(pub("icons"), { recursive: true });
  writeFileSync(pub("favicon.svg"), faviconSvg);
  const browser = await launch();
  const tiles = [
    ["icons/icon-192.png", 192, 14, 1],
    ["icons/icon-512.png", 512, 14, 1],
    ["icons/maskable-512.png", 512, 0, 0.66],
    ["apple-touch-icon.png", 180, 0, 0.8],
  ];
  for (const [file, size, round, scale] of tiles) await render(browser, iconHtml({ size, round, scale }), size, size, pub(file));
  const ico = [];
  for (const size of [16, 32, 48]) {
    const tmp = pub(`icons/.tmp-${size}.png`);
    await render(browser, iconHtml({ size, round: 14, scale: 1 }), size, size, tmp);
    ico.push({ size, png: readFileSync(tmp) });
    unlinkSync(tmp);
  }
  writeFileSync(pub("favicon.ico"), buildIco(ico));
  await render(browser, ogHtml(), 1200, 630, pub("og.png"), false);
  await browser.close();
  console.log("icons, favicon and og.png written to public/");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
