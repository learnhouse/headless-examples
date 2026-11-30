// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import { fileURLToPath } from "node:url";
import { islandsPlugin } from "./src/lh/islands/vite-plugin.ts";
import { headless } from "./src/lh/integration.ts";
import { devServer } from "./src/lh/dev-server.ts";

const root = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");
const r = (p) => fileURLToPath(new URL(p, import.meta.url));

// Client code reads process.env.NEXT_PUBLIC_* (was inlined by Next.js).
const publicEnv = Object.fromEntries(
  ["NEXT_PUBLIC_EMBED_URL", "NEXT_PUBLIC_ORG_SLUG"].map((k) => [`process.env.${k}`, JSON.stringify(process.env[k] ?? "")]),
);

export default defineConfig({
  site: "https://demos.learnhouse.app",
  output: "static",
  trailingSlash: "never",
  // page.html rather than page/index.html: Cloudflare Pages serves /page.
  build: { format: "file", concurrency: 1 },
  compressHTML: false,
  devToolbar: { enabled: false },
  integrations: [react(), headless()],
  vite: {
    plugins: [islandsPlugin(root), devServer()],
    define: publicEnv,
    resolve: {
      alias: [
        { find: /^next\/link$/, replacement: r("./src/shims/next-link.tsx") },
        { find: /^next\/navigation$/, replacement: r("./src/shims/next-navigation.ts") },
        { find: /^next\/dynamic$/, replacement: r("./src/shims/next-dynamic.tsx") },
        { find: /^next\/image$/, replacement: r("./src/shims/next-image.tsx") },
        { find: /^next$/, replacement: r("./src/shims/next-types.ts") },
        { find: /^server-only$/, replacement: r("./src/shims/server-only.ts") },
        { find: /^@\/src\//, replacement: `${root}/src/` },
        { find: /^@\//, replacement: `${root}/src/` },
      ],
    },
  },
});
