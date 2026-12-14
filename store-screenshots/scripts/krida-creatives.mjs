#!/usr/bin/env node
/**
 * Render Krida's App Store creatives (product page header 3840x1646 and search
 * result 3840x2560) in ID and EN from the deck screenshots, with CSS device bezels.
 *
 *   node scripts/krida-creatives.mjs
 *
 * Writes public/screenshots/apple/creatives/{id,en}/{header,search_result}.png.
 * Uses the iPad t0* shots and the iPhone p07-shop and l03-game-congklak (the
 * Congklak capture in landscape) shots.
 */
import { chromium } from "playwright";
import { join, dirname } from "node:path";
import { writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SHOTS = join(ROOT, "public/screenshots/apple");
const ICON = join(ROOT, "../../project-krida-kmp/docs/brand/icon.svg");
const url = (p) => pathToFileURL(p).href;

const TAGLINE = {
  id: "Permainan tradisional. Voxel 3D.",
  en: "Traditional games. Warm 3D.",
};

const BG = "radial-gradient(120% 140% at 30% 0%, #f7e0c6 0%, #f0c49a 45%, #e49a62 100%)";

// iPad (landscape) and iPhone bezels drawn in CSS: dark rim, rounded screen.
function ipad({ src, x, y, w, z = 1, shadow = true }) {
  const h = (w * 2064) / 2752;
  const pad = w * 0.028;
  return `<div style="position:absolute;left:${x}px;top:${y}px;z-index:${z};
    width:${w + 2 * pad}px;height:${h + 2 * pad}px;padding:${pad}px;box-sizing:border-box;
    background:#1d1b1a;border-radius:${w * 0.055}px;box-shadow:0 0 0 ${w * 0.004}px #6b625c${
      shadow ? `,0 ${w * 0.03}px ${w * 0.08}px rgba(90,45,15,.35)` : ""
    }">
    <img src="${src}" style="display:block;width:${w}px;height:${h}px;object-fit:cover;border-radius:${w * 0.03}px"></div>`;
}

function iphoneLandscape({ src, x, y, w, z = 2 }) {
  const h = (w * 1320) / 2868;
  const pad = w * 0.022;
  return `<div style="position:absolute;left:${x}px;top:${y}px;z-index:${z};
    width:${w + 2 * pad}px;height:${h + 2 * pad}px;padding:${pad}px;box-sizing:border-box;
    background:#1d1b1a;border-radius:${h * 0.2}px;box-shadow:0 0 0 ${w * 0.004}px #6b625c,0 ${w * 0.03}px ${w * 0.08}px rgba(90,45,15,.4)">
    <img src="${src}" style="display:block;width:${w}px;height:${h}px;object-fit:cover;border-radius:${h * 0.16}px"></div>`;
}

function iphonePortrait({ src, x, y, h, z = 2 }) {
  const w = (h * 1320) / 2868;
  const pad = h * 0.022;
  return `<div style="position:absolute;left:${x}px;top:${y}px;z-index:${z};
    width:${w + 2 * pad}px;height:${h + 2 * pad}px;padding:${pad}px;box-sizing:border-box;
    background:#1d1b1a;border-radius:${w * 0.2}px;box-shadow:0 0 0 ${h * 0.004}px #6b625c,0 ${h * 0.03}px ${h * 0.08}px rgba(90,45,15,.4)">
    <img src="${src}" style="display:block;width:${w}px;height:${h}px;object-fit:cover;border-radius:${w * 0.16}px"></div>`;
}

function page(w, h, body) {
  return `<!doctype html><html><head><meta charset="utf-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&display=block" rel="stylesheet">
  <style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${BG}}</style>
  </head><body><div style="position:relative;width:${w}px;height:${h}px;overflow:hidden">${body}</div></body></html>`;
}

function header(loc, cg) {
  const s = (n) => url(join(SHOTS, "ipad", loc, `${n}.png`));
  return page(3840, 1646, [
    ipad({ src: s("t01-game-ular"), x: -520, y: 430, w: 1560, z: 1 }),
    ipad({ src: s("t06-game-ludo"), x: 2800, y: 430, w: 1560, z: 1 }),
    ipad({ src: s("t02a-home"), x: 1040, y: 250, w: 1760, z: 2 }),
    iphoneLandscape({ src: cg, x: 470, y: 1060, w: 1250, z: 3 }),
    iphonePortrait({ src: url(join(SHOTS, "iphone", loc, "p07-shop.png")), x: 2900, y: 330, h: 1500, z: 3 }),
  ].join(""));
}

function search(loc, cg) {
  const s = (n) => url(join(SHOTS, "ipad", loc, `${n}.png`));
  const title = `<div style="position:absolute;left:0;right:0;top:230px;display:flex;align-items:center;justify-content:center;gap:110px">
    <img src="${url(ICON)}" style="width:400px;height:400px;border-radius:90px;box-shadow:0 30px 80px rgba(90,45,15,.3)">
    <div style="font-family:Fraunces,serif;font-weight:600;font-size:190px;letter-spacing:-2px;color:#2a1d14">${TAGLINE[loc]}</div></div>`;
  return page(3840, 2560, [
    title,
    ipad({ src: s("t02a-home"), x: 560, y: 830, w: 2100, z: 1 }),
    iphoneLandscape({ src: cg, x: 2200, y: 1640, w: 1420, z: 2 }),
  ].join(""));
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const tmp = await mkdtemp(join(tmpdir(), "krida-creatives-"));
  for (const loc of ["id", "en"]) {
    const cg = url(join(SHOTS, "iphone", loc, "l03-game-congklak.png"));
    for (const [name, html, w, h] of [
      ["header", header(loc, cg), 3840, 1646],
      ["search_result", search(loc, cg), 3840, 2560],
    ]) {
      await p.setViewportSize({ width: w, height: h });
      // A file page, so the file:// images are allowed to load.
      const file = join(tmp, `${loc}-${name}.html`);
      await writeFile(file, html);
      await p.goto(url(file), { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      const out = join(SHOTS, "creatives", loc, `${name}.png`);
      await p.screenshot({ path: out });
      console.log("wrote", out);
    }
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
