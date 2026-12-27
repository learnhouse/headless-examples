import type {
  ActivityDetail,
  Certification,
  Course,
  CourseStructure,
  SearchResults,
} from "./api";

/**
 * Server-side LearnHouse client.
 *
 * Every demo talks to LearnHouse through this module, via the Cloudflare
 * Pages Functions in functions/api (server only). The API token never
 * reaches the browser.
 * Responses are cached in memory for a short time so a demo stays snappy
 * even when the backend is slow or far away.
 */

export const API_URL = (
  process.env.LEARNHOUSE_API_URL || "http://127.0.0.1:1338"
).replace(/\/$/, "");
const API_TOKEN = process.env.LEARNHOUSE_API_TOKEN || "";
export const ORG_SLUG = process.env.LEARNHOUSE_ORG_SLUG || "default";
const ENV_ORG_UUID = process.env.LEARNHOUSE_ORG_UUID || "";
/**
 * The functions in functions/api answer anyone, and a token can read drafts.
 * So drafts stay out unless this is switched on, for a private preview.
 */
const INCLUDE_UNPUBLISHED = process.env.LEARNHOUSE_INCLUDE_UNPUBLISHED === "true";

// Fresh for a minute; after that the stale copy is still served while a
// background refresh runs, so pages never wait on a slow upstream twice.
const FRESH_MS = 60_000;

export class LearnHouseError extends Error {
  constructor(
    message: string,
    public status: number,
    public upstream: string,
    public detail?: string
  ) {
    super(message);
  }
}

type CacheEntry = {
  freshUntil: number;
  value: Promise<unknown>;
  settled: boolean;
  refreshing: boolean;
};
const globalCache = globalThis as unknown as {
  __lhCache?: Map<string, CacheEntry>;
  __lhWarmedAt?: number;
};
const cache = (globalCache.__lhCache ??= new Map());

export function authHeaders(): HeadersInit {
  return API_TOKEN ? { Authorization: `Bearer ${API_TOKEN}` } : {};
}

const RETRY_STATUS = new Set([502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * GET from LearnHouse. Gateway errors and dropped connections are retried
 * twice with a short backoff: on Cloudflare a cold isolate has no cache yet,
 * so a burst of page loads would otherwise surface the API's brief blips.
 */
async function request<T>(path: string, timeoutMs = 20_000): Promise<T> {
  const url = `${API_URL}/api/v1${path}`;
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: authHeaders(),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch (err) {
      if (attempt < 2 && !(err instanceof Error && err.name === "TimeoutError")) {
        await sleep(300 * (attempt + 1) ** 2);
        continue;
      }
      throw err;
    }
    if (res.ok) return res.json() as Promise<T>;
    if (attempt < 2 && RETRY_STATUS.has(res.status)) {
      await res.body?.cancel();
      await sleep(300 * (attempt + 1) ** 2);
      continue;
    }
    const body = await res.text().catch(() => "");
    throw new LearnHouseError(
      `LearnHouse API responded with ${res.status}`,
      res.status,
      url,
      body.slice(0, 500) || undefined
    );
  }
}

/**
 * IDs come from the URL, so make sure they are a single plain path
 * segment before they go into an upstream path that carries our token.
 */
function id(value: string): string {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(value)) {
    throw new LearnHouseError("Invalid id", 400, "");
  }
  return value;
}

function store<T>(path: string, value: Promise<T>) {
  const entry: CacheEntry = { freshUntil: Date.now() + FRESH_MS, value, settled: false, refreshing: false };
  cache.set(path, entry);
  value.then(
    () => (entry.settled = true),
    () => cache.get(path) === entry && cache.delete(path)
  );
  return entry;
}

/**
 * GET with an in-memory stale-while-revalidate cache. Concurrent callers
 * share one request; an expired entry is returned as-is while a single
 * background request replaces it (a failed refresh keeps the old copy).
 */
function cached<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit) {
    if (hit.freshUntil > Date.now() || !hit.settled) return hit.value as Promise<T>;
    if (!hit.refreshing) {
      hit.refreshing = true;
      request<T>(path).then(
        (data) => store(path, Promise.resolve(data)),
        () => (hit.refreshing = false)
      );
    }
    return hit.value as Promise<T>;
  }
  return store(path, request<T>(path)).value as Promise<T>;
}

const COURSE_LIMIT = 50;

/** Same answer for a draft as for an id that doesn't exist. */
function visible<T extends { published?: boolean }>(item: T): T {
  if (!INCLUDE_UNPUBLISHED && item.published === false) {
    throw new LearnHouseError("LearnHouse API responded with 404", 404, "");
  }
  return item;
}

export async function listCourses(): Promise<Course[]> {
  const courses = await cached<Course[]>(
    `/courses/org_slug/${ORG_SLUG}/page/1/limit/${COURSE_LIMIT}?include_unpublished=${INCLUDE_UNPUBLISHED}`
  );
  return INCLUDE_UNPUBLISHED ? courses : courses.filter((c) => c.published !== false);
}

/** Course record plus its full chapter → activity tree, in one request. */
export async function getCourse(courseUuid: string): Promise<CourseStructure> {
  const data = visible(
    await cached<CourseStructure>(
      `/courses/${id(courseUuid)}/meta?with_unpublished_activities=${INCLUDE_UNPUBLISHED}&slim=true`
    )
  );
  return { ...data, org_uuid: data.org_uuid || ENV_ORG_UUID };
}

export async function getActivity(activityUuid: string): Promise<ActivityDetail> {
  const activity = visible(await cached<ActivityDetail>(`/activities/${id(activityUuid)}`));
  if (!INCLUDE_UNPUBLISHED) {
    // A finished lesson can sit in a course that is still a draft. The list
    // only settles that when it holds every course.
    const courses = await listCourses();
    if (courses.length < COURSE_LIMIT && !courses.some((c) => c.id === activity.course_id)) {
      visible({ published: false });
    }
  }
  return activity;
}

export function searchOrg(query: string, limit = 10): Promise<SearchResults> {
  const q = encodeURIComponent(query);
  return cached<SearchResults>(
    `/search/org_slug/${ORG_SLUG}?query=${q}&page=1&limit=${limit}`
  );
}

export async function getCertifications(courseUuid: string): Promise<Certification[]> {
  await getCourse(courseUuid); // 404 for a draft
  return cached<Certification[]>(`/certifications/course/${id(courseUuid)}`);
}

/**
 * Org UUID, needed to build content (thumbnail / media) paths. Uses
 * LEARNHOUSE_ORG_UUID when set, otherwise reads it off the first course.
 */
export async function getOrgUuid(courses?: Course[]): Promise<string> {
  if (ENV_ORG_UUID) return ENV_ORG_UUID;
  const list = courses ?? (await listCourses());
  if (list.length === 0) return "";
  const meta = await getCourse(list[0].course_uuid).catch(() => null);
  return meta?.org_uuid || "";
}

/**
 * Every activity of a course with its full content, fetched in parallel.
 * Lets a demo compute reading times, collect quizzes or build an outline
 * across a whole course without a request per lesson in the browser.
 */
export async function getCourseContent(
  courseUuid: string
): Promise<{ content: Record<string, ActivityDetail>; missing: string[] }> {
  const course = await getCourse(courseUuid);
  const uuids = course.chapters.flatMap((c) =>
    c.activities.map((a) => a.activity_uuid)
  );
  const out: Record<string, ActivityDetail> = {};
  const fetchAll = async (list: string[]) => {
    const queue = [...list];
    // Small worker pool so a big course doesn't open 50 sockets at once.
    await Promise.all(
      Array.from({ length: Math.min(4, queue.length) }, async () => {
        while (queue.length) {
          const uuid = queue.shift()!;
          try {
            out[uuid] = await getActivity(uuid);
          } catch {
            // Retried once below; still-missing ones are reported.
          }
        }
      })
    );
  };
  await fetchAll(uuids);
  await fetchAll(uuids.filter((u) => !out[u]));
  return { content: out, missing: uuids.filter((u) => !out[u]) };
}

// Upstream URLs and bodies stay in the server log, not in the response.
/**
 * Fetch every course tree and lesson body once in the background, so the
 * first visitor to each demo doesn't wait on a cold upstream. Runs at most
 * every 10 minutes per server process; errors are ignored.
 */
export function warmCache() {
  const now = Date.now();
  if (globalCache.__lhWarmedAt && now - globalCache.__lhWarmedAt < 10 * 60_000) return;
  globalCache.__lhWarmedAt = now;
  void (async () => {
    const courses = await listCourses().catch(() => []);
    for (const c of courses) {
      await getCourseContent(c.course_uuid).catch(() => null);
    }
  })();
}

export function errorResponse(err: unknown) {
  if (err instanceof LearnHouseError) {
    if (err.upstream) console.error(`[learnhouse] ${err.status} ${err.upstream}`, err.detail ?? "");
    return Response.json({ error: err.message }, { status: err.status });
  }
  console.error("[learnhouse]", err);
  const timedOut = err instanceof Error && err.name === "TimeoutError";
  return Response.json(
    { error: timedOut ? "LearnHouse API timed out" : "Could not reach the LearnHouse API" },
    { status: 502 }
  );
}
