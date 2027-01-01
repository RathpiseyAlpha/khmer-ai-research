/**
 * npm run icons: draws the icons of the installed app from public/icon.svg into public/.
 * Run it again only when the logo changes. sharp comes with Astro.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const at = (name) => new URL(`../public/${name}`, import.meta.url);
const logo = readFileSync(at('icon.svg'), 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');

/** The middle of the logo is (17, 16) in its own units; `view` is how many units the square shows, so less is bigger. */
async function draw(name, size, view, corner = 0) {
  const x = 17 - view / 2, y = 16 - view / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${x} ${y} ${view} ${view}"><rect x="${x}" y="${y}" width="${view}" height="${view}" rx="${corner * view}" fill="#ffffff"/>${logo}</svg>`;
  // Without see-through corners there is no alpha channel: an iPhone would paint it black.
  const picture = sharp(Buffer.from(svg));
  await (corner ? picture : picture.flatten({ background: '#ffffff' })).png({ compressionLevel: 9 }).toFile(fileURLToPath(at(name)));
}

// Computers show these as they are, so the tile brings its own round corners.
await draw('app-192.png', 192, 34, 0.2);
await draw('app-512.png', 512, 34, 0.2);
// Android cuts its own shape and keeps only the middle circle (80% of the width) for sure: the farthest dot ends at 37.5%.
await draw('app-512-maskable.png', 512, 42);
// The home screen of an iPhone or iPad rounds the corners itself.
await draw('apple-touch-icon.png', 180, 36);
