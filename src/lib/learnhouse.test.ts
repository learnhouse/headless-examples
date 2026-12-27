import { afterEach, beforeEach, expect, test } from "bun:test";

// A LearnHouse with one published course and one draft, read with a token that
// can see both, and that ignores the "unpublished" switches in the query.
const live = { id: 1, course_uuid: "course_live", name: "Live", published: true };
const draft = { id: 2, course_uuid: "course_draft", name: "Draft", published: false };
const chapters = [{ activities: [{ activity_uuid: "activity_live" }] }];
const upstream: Record<string, unknown> = {
  "/courses/org_slug/default/page/1/limit/50": [live, draft],
  "/courses/course_live/meta": { ...live, chapters },
  "/courses/course_draft/meta": { ...draft, chapters },
  "/activities/activity_live": { activity_uuid: "activity_live", course_id: 1, published: true },
  "/activities/activity_unfinished": { activity_uuid: "activity_unfinished", course_id: 1, published: false },
  "/activities/activity_in_draft": { activity_uuid: "activity_in_draft", course_id: 2, published: true },
  "/certifications/course/course_live": [{ certification_uuid: "cert_live" }],
  "/certifications/course/course_draft": [{ certification_uuid: "cert_draft" }],
};

const realFetch = globalThis.fetch;
let asked: string[] = [];
let load = 0;

async function client(includeUnpublished?: string): Promise<typeof import("./learnhouse")> {
  if (includeUnpublished === undefined) delete process.env.LEARNHOUSE_INCLUDE_UNPUBLISHED;
  else process.env.LEARNHOUSE_INCLUDE_UNPUBLISHED = includeUnpublished;
  return import(`./learnhouse?${load++}`);
}

beforeEach(() => {
  process.env.LEARNHOUSE_ORG_SLUG = "default";
  (globalThis as { __lhCache?: unknown }).__lhCache = undefined;
  asked = [];
  globalThis.fetch = (async (input: string) => {
    const url = new URL(input);
    asked.push(url.pathname + url.search);
    const body = upstream[url.pathname.replace("/api/v1", "")];
    return body ? Response.json(body) : new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.LEARNHOUSE_INCLUDE_UNPUBLISHED;
});

test("drafts stay out by default", async () => {
  const lh = await client();
  expect((await lh.listCourses()).map((c) => c.course_uuid)).toEqual(["course_live"]);
  expect((await lh.getCourse("course_live")).name).toBe("Live");
  expect((await lh.getActivity("activity_live")).course_id).toBe(1);
  expect(await lh.getCertifications("course_live")).toHaveLength(1);
  for (const read of [
    () => lh.getCourse("course_draft"),
    () => lh.getCourseContent("course_draft"),
    () => lh.getCertifications("course_draft"),
    () => lh.getActivity("activity_unfinished"),
    () => lh.getActivity("activity_in_draft"),
  ]) {
    await expect(read()).rejects.toMatchObject({ status: 404 });
  }
  expect(asked.some((url) => url.includes("unpublished=true") || url.includes("unpublished_activities=true"))).toBe(false);
});

test("only the exact value true turns drafts on", async () => {
  expect(await (await client("false")).listCourses()).toHaveLength(1);
  expect(await (await client("1")).listCourses()).toHaveLength(1);
});

test("LEARNHOUSE_INCLUDE_UNPUBLISHED=true shows drafts", async () => {
  const lh = await client("true");
  expect(await lh.listCourses()).toHaveLength(2);
  expect((await lh.getCourse("course_draft")).name).toBe("Draft");
  expect((await lh.getActivity("activity_unfinished")).activity_uuid).toBe("activity_unfinished");
  expect((await lh.getActivity("activity_in_draft")).course_id).toBe(2);
  expect(asked.some((url) => url.includes("include_unpublished=true"))).toBe(true);
  expect(asked.some((url) => url.includes("with_unpublished_activities=true"))).toBe(true);
});
