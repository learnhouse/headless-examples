import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

// Build steps for Cloudflare Pages that Astro does not do itself:
// - copy the resized images made by scripts/images.mjs into dist/_img;
// - list the page shells for functions/[[path]].ts (course and lesson URLs);
// - _redirects, _headers and _routes.json.

const CF_MAX_FILES = 20_000;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const HEADERS = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/_img/*
  Cache-Control: public, max-age=31536000, immutable

/previews/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
`;

export function headless(): AstroIntegration {
  return {
    name: "learnhouse-headless",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const root = process.cwd();

        // 1. Resized images.
        const manifest = JSON.parse(fs.readFileSync(path.join(root, "src/generated/images.json"), "utf8")) as Record<
          string,
          { hash: string; widths: number[] }
        >;
        const cache = path.join(root, "node_modules/.astro/lh-images");
        let copied = 0;
        for (const { hash, widths } of Object.values(manifest)) {
          for (const w of widths) {
            const src = path.join(cache, hash, `${w}.webp`);
            const dest = path.join(dist, "_img", hash, `${w}.webp`);
            if (!fs.existsSync(src)) throw new Error(`Missing image variant ${src}; run node scripts/images.mjs`);
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            fs.copyFileSync(src, dest);
            copied++;
          }
        }

        // 2. Page shells: /practice/__courseUuid.html serves /practice/<id>
        // (src/lh/routes.ts names dynamic segments `__name`).
        const shells = walk(dist)
          .filter((f) => f.endsWith(".html") && /\/__\w+/.test(f))
          .map((f) => {
            const file = "/" + path.relative(dist, f).split(path.sep).join("/").replace(/\.html$/, "");
            return { pattern: file.replace(/\/__(\w+)/g, "/[$1]"), file };
          })
          // Most specific first: fewer dynamic segments, then longer paths.
          .sort((a, b) => a.pattern.split("[").length - b.pattern.split("[").length || b.pattern.length - a.pattern.length);
        fs.mkdirSync(path.join(root, "functions"), { recursive: true });
        fs.writeFileSync(path.join(root, "functions/_shells.generated.json"), JSON.stringify(shells, null, 2) + "\n");

        // 3. Redirect-only pages (Next.js redirect() in a server component).
        // Kept in step with REDIRECT_PAGES in src/lh/routes.ts.
        const REDIRECT_PAGES: Record<string, [string, number]> = { "/school/[courseUuid]": ["/school", 307] };
        const redirects = Object.entries(REDIRECT_PAGES).map(
          ([from, [to, status]]) => `${from.replace(/\[(\w+)\]/g, ":$1")} ${to} ${status}`,
        );
        fs.writeFileSync(path.join(dist, "_redirects"), redirects.join("\n") + "\n");
        fs.writeFileSync(path.join(dist, "_headers"), HEADERS);
        // Functions run for the API and for paths that aren't files (shells, 404).
        fs.writeFileSync(
          path.join(dist, "_routes.json"),
          JSON.stringify({ version: 1, include: ["/*"], exclude: ["/_astro/*", "/_img/*", "/previews/*", "/*.svg", "/favicon.ico"] }, null, 2) + "\n",
        );

        const files = walk(dist).length;
        if (files > CF_MAX_FILES) throw new Error(`${files} files in dist; Cloudflare Pages allows ${CF_MAX_FILES}`);
        logger.info(`${copied} image variants, ${shells.length} page shells, ${files} files`);
      },
    },
  };
}
