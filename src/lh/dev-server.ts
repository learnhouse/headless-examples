import fs from "node:fs";
import path from "node:path";
import type { Plugin, ViteDevServer } from "vite";

// `astro dev` only serves pages. In production Cloudflare Pages runs
// functions/ for the API and for course/lesson URLs; this does the same in
// dev, with the same modules, so `bun run dev` works on its own.

const API: [RegExp, string, string[]][] = [
  [/^\/api\/courses$/, "functions/api/courses/index.ts", []],
  [/^\/api\/courses\/([^/]+)$/, "functions/api/courses/[uuid]/index.ts", ["uuid"]],
  [/^\/api\/courses\/([^/]+)\/content$/, "functions/api/courses/[uuid]/content.ts", ["uuid"]],
  [/^\/api\/courses\/([^/]+)\/certifications$/, "functions/api/courses/[uuid]/certifications.ts", ["uuid"]],
  [/^\/api\/activities\/([^/]+)$/, "functions/api/activities/[uuid].ts", ["uuid"]],
  [/^\/api\/search$/, "functions/api/search.ts", []],
];

/** .dev.vars, then .env.local (KEY=value lines) into process.env. */
function loadEnv(root: string) {
  for (const f of [".dev.vars", ".env.local", ".env"]) {
    const file = path.join(root, f);
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
    }
  }
}

/** Dynamic routes of src/app as [pattern, shell path]. */
function shellRoutes(root: string): { re: RegExp; shell: string }[] {
  const out: { re: RegExp; shell: string; dyn: number }[] = [];
  const walk = (dir: string, segs: string[]) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith("_") || e.name === "api") continue;
      const next = [...segs, e.name];
      const full = path.join(dir, e.name);
      if (fs.existsSync(path.join(full, "page.tsx")) && next.some((s) => /^\[\w+\]$/.test(s) && s !== "[theme]")) {
        const re = new RegExp("^/" + next.map((s) => (s === "[theme]" ? "([^/]+)" : /^\[\w+\]$/.test(s) ? "[^/]+" : s)).join("/") + "$");
        const shell = "/" + next.map((s) => (s === "[theme]" ? "$THEME" : s.replace(/^\[(\w+)\]$/, "__$1"))).join("/");
        out.push({ re, shell, dyn: next.filter((s) => s.startsWith("[")).length });
      }
      walk(full, next);
    }
  };
  walk(path.join(root, "src/app"), []);
  return out.sort((a, b) => a.dyn - b.dyn);
}

async function callFunction(server: ViteDevServer, file: string, request: Request, params: Record<string, string | string[]>) {
  const mod = await server.ssrLoadModule(path.join(server.config.root, file));
  return (mod.onRequestGet as (ctx: unknown) => Promise<Response>)({ request, params, env: process.env });
}

export function devServer(): Plugin {
  return {
    name: "lh-dev-functions",
    apply: "serve",
    configureServer(server) {
      const root = server.config.root;
      loadEnv(root);
      const shells = shellRoutes(root);
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        try {
          let hit: [string, Record<string, string | string[]>] | null = null;
          for (const [re, file, names] of API) {
            const m = re.exec(url.pathname);
            if (m) hit = [file, Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])]))];
          }
          if (url.pathname.startsWith("/api/content/")) {
            hit = ["functions/api/content/[[path]].ts", { path: url.pathname.slice("/api/content/".length).split("/").map(decodeURIComponent) }];
          }
          if (hit) {
            const headers = new Headers();
            for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
            const out = await callFunction(server, hit[0], new Request(url, { headers }), hit[1]);
            res.statusCode = out.status;
            out.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(Buffer.from(await out.arrayBuffer()));
            return;
          }
          // Course and lesson URLs → their page shell (functions/[[path]].ts in production).
          const staticPage = fs.existsSync(path.join(root, "src/app", url.pathname, "page.tsx"));
          if (!staticPage) {
            for (const s of shells) {
              const m = s.re.exec(url.pathname);
              if (m) {
                req.url = s.shell.replace("$THEME", m[1] ?? "") + url.search;
                break;
              }
            }
          }
        } catch (err) {
          return next(err);
        }
        next();
      });
    },
  };
}
