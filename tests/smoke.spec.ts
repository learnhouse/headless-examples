import { expect, test } from "@playwright/test";

test("portal lists the demos", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page).toHaveTitle(/LearnHouse Headless/);
  await expect(page.locator('a[href="/docs"]').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("API proxy returns courses", async ({ request }) => {
  const res = await request.get("/api/courses");
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.courses.length).toBeGreaterThan(0);
});

test("course pages are served from their shell and read the id from the URL", async ({ page, request }) => {
  const { courses } = await (await request.get("/api/courses")).json();
  const course = courses[0];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto(`/catalog/${course.course_uuid}`);
  expect(res?.status()).toBe(200);
  await expect(page.getByText(course.name).first()).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("themed pages get their theme in the HTML", async ({ page }) => {
  await page.goto("/retro");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "retro");
});

test("pages read the query string (?q=) after load", async ({ page }) => {
  await page.goto("/kids/search?q=course");
  await expect(page.locator("input").first()).toHaveValue("course");
  await expect(page).toHaveURL(/\/kids\/search\?q=course$/);
});

test("unknown paths are 404", async ({ request }) => {
  expect((await request.get("/no-such-demo")).status()).toBe(404);
  expect((await request.get("/practice/a/b/c/d")).status()).toBe(404);
});

test("redirect-only routes redirect", async ({ request }) => {
  const res = await request.get("/school/anything", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers().location).toMatch(/\/school$/);
});
