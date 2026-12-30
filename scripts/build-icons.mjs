// Draws the app icons and iPhone launch images. Run with: npm run icons
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const BG = "#0b0d0c";
const LIME = "#c8f53a";
const mark = (color) => `
  <path d="M52.8 20a24 24 0 1 0 3.2 12H36" fill="none" stroke="${color}" stroke-width="9" stroke-linejoin="round"/>
  <circle cx="32" cy="32" r="5.5" fill="${color}"/>`;

/** The mark centred on a tile, `scale` being its share of the tile's width. */
const tile = (width, height, size, bg, color, radius = 0) => Buffer.from(`
  <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" rx="${radius}" fill="${bg}"/>
    <svg x="${(width - size) / 2}" y="${(height - size) / 2}" width="${size}" height="${size}" viewBox="0 0 64 64">${mark(color)}</svg>
  </svg>`);

const icons = new URL("../public/icons/", import.meta.url).pathname;
const splash = new URL("../public/splash/", import.meta.url).pathname;
mkdirSync(icons, { recursive: true });
mkdirSync(splash, { recursive: true });

writeFileSync(`${icons}icon.svg`, tile(64, 64, 48, LIME, BG, 14).toString().trim());
const png = (svg, file) => sharp(svg).png({ compressionLevel: 9, palette: true }).toFile(file);
await png(tile(192, 192, 140, LIME, BG, 42), `${icons}icon-192.png`);
await png(tile(512, 512, 372, LIME, BG, 112), `${icons}icon-512.png`);
await png(tile(512, 512, 280, LIME, BG), `${icons}icon-maskable-512.png`);
await png(tile(180, 180, 116, LIME, BG), `${icons}apple-touch-icon.png`);

const sizes = JSON.parse(readFileSync(new URL("../lib/splash.json", import.meta.url), "utf8"));
for (const { width, height, ratio } of sizes) {
  const [w, h] = [width * ratio, height * ratio];
  await png(tile(w, h, Math.round(96 * ratio), BG, LIME), `${splash}${w}x${h}.png`);
}
console.log(`Icons and ${sizes.length} launch images written.`);
