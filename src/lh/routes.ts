import { THEMES } from "@/lib/themes";

// The page tree of src/app, read the way the Next.js App Router did:
// folders are path segments, `[name]` folders are dynamic, `_name` folders
// are private, and each page renders inside every layout above it (the root
// layout is src/layouts/Document.astro plus ThemeProvider in render.tsx).

type Loader = () => Promise<unknown>;

const PAGES = import.meta.glob<unknown>("/src/app/**/page.tsx");
const LAYOUTS = import.meta.glob<unknown>("/src/app/**/layout.tsx");

/** Pages that only redirect (Next.js redirect() in a server component); see integration.ts. */
export const REDIRECT_PAGES: Record<string, [string, number]> = {
  "/school/[courseUuid]": ["/school", 307],
};

export type Route = {
  /** e.g. `/kids/courses/[uuid]`: [theme] filled in, other dynamic segments kept. */
  pattern: string;
  /** Dynamic segments filled in the browser. */
  dynamic: string[];
  /** Segments fixed at build time ([theme]). */
  fixed: Record<string, string>;
  page: Loader;
  layouts: Loader[];
};

const themeIds = THEMES.filter((t) => t.kind === "theme").map((t) => t.id);

export function routes(): Route[] {
  const out: Route[] = [];
  for (const [file, page] of Object.entries(PAGES)) {
    const segs = file.replace(/^\/src\/app\/?/, "").replace(/\/?page\.tsx$/, "").split("/").filter(Boolean);
    if (segs.some((s) => s.startsWith("_") || s.startsWith("(")) || segs[0] === "api") continue;
    const layouts: Loader[] = [];
    for (let i = 1; i <= segs.length; i++) {
      const l = LAYOUTS[`/src/app/${segs.slice(0, i).join("/")}/layout.tsx`];
      if (l) layouts.push(l);
    }
    const pattern = "/" + segs.join("/");
    if (REDIRECT_PAGES[pattern]) continue;
    const dynamic = segs.filter((s) => /^\[\w+\]$/.test(s) && s !== "[theme]").map((s) => s.slice(1, -1));
    if (segs.includes("[theme]")) {
      for (const id of themeIds) {
        out.push({ pattern: pattern.replace("[theme]", id), dynamic, fixed: { theme: id }, page, layouts });
      }
    } else {
      out.push({ pattern, dynamic, fixed: {}, page, layouts });
    }
  }
  // A static route wins over a themed one with the same path (e.g. /docs).
  const seen = new Set<string>();
  return out
    .sort((a, b) => Object.keys(a.fixed).length - Object.keys(b.fixed).length)
    .filter((r) => (seen.has(r.pattern) ? false : (seen.add(r.pattern), true)));
}

/** File a route is built to: dynamic segments become `__name`. */
export function shellPath(pattern: string): string {
  return pattern.replace(/\[(\w+)\]/g, "__$1");
}
