// Builds resized WebP copies of the raster images in public/ for <Image>
// (src/shims/next-image.tsx), replacing the Next.js image optimizer.
//
//   public/new/x.jpg -> /_img/<width>/new/x.webp   for each width below
//
// Output is cached in node_modules/.astro/lh-images (Cloudflare Pages keeps
// that folder between builds) and copied into dist/_img after the build by
// src/lh/integration.ts. The manifest lists each image's size and widths.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PUBLIC = path.join(ROOT, 'public');
const CACHE = path.join(ROOT, 'node_modules/.astro/lh-images');
const MANIFEST = path.join(ROOT, 'src/generated/images.json');
export const WIDTHS = [384, 640, 828, 1080, 1280, 1920, 2560, 3840];
const QUALITY = 78;
const EXT = /\.(jpe?g|png|webp)$/i;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (EXT.test(e.name)) out.push(full);
  }
  return out;
}

async function run() {
  const files = walk(PUBLIC);
  const manifest = {};
  let made = 0;
  const queue = [...files];
  const workers = Array.from({ length: Math.max(2, Math.min(8, (await import('node:os')).cpus().length)) }, async () => {
    while (queue.length) {
      const file = queue.shift();
      const rel = '/' + path.relative(PUBLIC, file).split(path.sep).join('/');
      const buf = fs.readFileSync(file);
      const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 12);
      const meta = await sharp(buf).metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      if (!width || !height) continue;
      const widths = WIDTHS.filter((w) => w < width);
      if (width <= 3840 && !widths.includes(width)) widths.push(width);
      if (widths.length === 0) widths.push(Math.min(width, 3840));
      manifest[rel] = { w: width, h: height, widths };
      for (const w of widths) {
        const out = path.join(CACHE, hash, `${w}.webp`);
        if (fs.existsSync(out)) continue;
        fs.mkdirSync(path.dirname(out), { recursive: true });
        await sharp(buf).resize({ width: w, withoutEnlargement: true }).webp({ quality: QUALITY, effort: 4 }).toFile(out);
        made++;
      }
      manifest[rel].hash = hash;
    }
  });
  await Promise.all(workers);
  const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted) + '\n');
  console.log(`[images] ${files.length} images, ${made} new variants`);
}

await run();
