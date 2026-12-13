// Vygeneruje PNG ikony pro PWA ze scripts/icon.svg:  node scripts/make-icons.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";
const svg = readFileSync(new URL("./icon.svg", import.meta.url));
const out = (n) => new URL(`../public/icons/${n}`, import.meta.url).pathname;
await sharp(svg).resize(192).png().toFile(out("icon-192.png"));
await sharp(svg).resize(512).png().toFile(out("icon-512.png"));
await sharp(svg).resize(180).png().toFile(out("apple-touch-icon.png"));
// maskable: menší srdce s okrajem (safe zone 80 %)
await sharp({ create: { width: 512, height: 512, channels: 4, background: "#2c6e62" } })
  .composite([{ input: await sharp(svg).resize(410).png().toBuffer(), gravity: "center" }])
  .png()
  .toFile(out("maskable-512.png"));
await sharp(svg).resize(48).png().toFile(new URL("../app/icon.png", import.meta.url).pathname);
console.log("Ikony hotové");
