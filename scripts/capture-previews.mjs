// Captures the portal's demo previews into public/previews/<id>.jpg.
//
//   bun dev --port 3100            # in another terminal, with data loaded
//   node scripts/capture-previews.mjs [baseUrl] [id ...]
//
// Needs Playwright. It is not a dependency of this repo: point PW_PATH at
// any installed `playwright` or `playwright-core` package, e.g.
//   PW_PATH=../learnhouse-ad/node_modules/playwright-core node scripts/capture-previews.mjs
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH ? path.resolve(process.env.PW_PATH) : "playwright");

const base = (process.argv[2] && process.argv[2].startsWith("http") ? process.argv[2] : "http://localhost:3100").replace(/\/$/, "");
const only = process.argv.slice(2).filter((a) => !a.startsWith("http"));
const out = path.resolve("public/previews");

const settle = (page, ms = 2500) => page.waitForLoadState("networkidle").catch(() => {}).then(() => page.waitForTimeout(ms));

// The first course with a few lessons, so every preview shows real content.
async function pickCourse(page) {
  const res = await page.request.get(`${base}/api/courses`);
  const { courses } = await res.json();
  for (const c of courses) {
    const tree = await (await page.request.get(`${base}/api/courses/${c.course_uuid}`)).json();
    const lessons = (tree.chapters || []).flatMap((ch) => ch.activities);
    if (lessons.length >= 3) return { course: c.course_uuid, lessons: lessons.map((a) => a.activity_uuid) };
  }
  throw new Error("No course with at least 3 lessons found");
}

const SHOTS = {
  docs: async (page, d) => {
    await page.goto(`${base}/docs/${d.course}/${d.lessons[0]}`);
    await settle(page, 3500);
  },
  onboarding: async (page) => {
    await page.goto(`${base}/onboarding`);
    await settle(page, 4000);
  },
  reader: async (page) => {
    await page.goto(`${base}/reader`);
    await settle(page, 4000);
  },
  practice: async (page, d) => {
    await page.goto(`${base}/practice/${d.course}/session?mode=quiz`);
    await settle(page, 4000);
    await page.keyboard.press("1");
    await page.waitForTimeout(1000);
  },
  slides: async (page, d) => {
    await page.goto(`${base}/slides/${d.course}#6`);
    await settle(page, 4000);
  },
  kids: async (page, d) => {
    await page.goto(`${base}/kids/courses/${d.course}`);
    await settle(page, 3000);
    await page.locator(".quest").scrollIntoViewIfNeeded().catch(() => {});
    await page.mouse.wheel(0, -480);
    await page.waitForTimeout(800);
  },
  mobile: async (page) => {
    await page.goto(`${base}/mobile`);
    await settle(page, 3000);
  },
  vr: async (page, d) => {
    await page.goto(`${base}/vr/courses/${d.course}`);
    await settle(page, 6000);
  },
  retro: async (page) => {
    await page.goto(`${base}/retro`);
    await settle(page, 2000);
    const input = page.locator(".term__input");
    for (const cmd of ["ls", "cd 1", "ls"]) {
      await input.fill(cmd);
      await input.press("Enter");
      await page.waitForTimeout(1500);
    }
  },
  // Not a demo route: the official LearnHouse UI, for the portal's last card.
  university: async (page) => {
    await page.goto(process.env.UNIVERSITY_URL || "https://university.learnhouse.io");
    await settle(page, 3000);
  },
  luxe: async (page, d) => {
    await page.goto(`${base}/luxe/courses/${d.course}`);
    await settle(page, 4000);
    await page.locator(".issue").scrollIntoViewIfNeeded().catch(() => {});
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(800);
  },
};

// Every demo id in the registry. Ids without a custom shot above just
// load their home route and settle.
const registry = await readFile(path.resolve("src/lib/themes.ts"), "utf8");
const ALL_IDS = [...registry.matchAll(/^\s+id: "([\w-]+)",$/gm)].map((m) => m[1]);
const generic = (id) => async (page) => {
  await page.goto(`${base}/${id}`);
  await settle(page, 4000);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  // WebGL for the VR scene in headless mode.
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
});
// Hide the Next.js dev badge and the "All demos" pill from the shots.
await context.addInitScript(() => {
  const style = document.createElement("style");
  style.textContent = "nextjs-portal, .demo-back { display: none !important; }";
  document.addEventListener("DOMContentLoaded", () => document.head.appendChild(style));
});

await mkdir(out, { recursive: true });
const page = await context.newPage();
const data = await pickCourse(page);

const ids = [...new Set([...ALL_IDS, ...Object.keys(SHOTS)])];
for (const id of ids) {
  if (only.length && !only.includes(id)) continue;
  const shoot = SHOTS[id] || generic(id);
  try {
    await shoot(page, data);
    await page.screenshot({ path: path.join(out, `${id}.jpg`), type: "jpeg", quality: 82 });
    console.log(`✓ ${id}`);
  } catch (err) {
    console.error(`✗ ${id}: ${err.message}`);
  }
}

await browser.close();
