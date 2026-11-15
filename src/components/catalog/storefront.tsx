"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  CheckCircle,
  FunnelSimple,
  MagnifyingGlass,
  X,
} from "@phosphor-icons/react";
import { getThumbnailUrl, parseLearnings, parseTags } from "@/lib/api";
import {
  LENGTHS,
  type LengthBucket,
  type ShelfEntry,
  formatMinutes,
  lengthOf,
  plural,
  useShelf,
} from "./data";
import { ShelfShell, useEnrollments } from "./shell";

type Sort = "featured" | "name" | "short" | "long" | "lessons" | "updated";

const SORTS: { id: Sort; label: string }[] = [
  { id: "featured", label: "Featured" },
  { id: "name", label: "Name, A to Z" },
  { id: "short", label: "Shortest first" },
  { id: "long", label: "Longest first" },
  { id: "lessons", label: "Most lessons" },
  { id: "updated", label: "Recently updated" },
];

const TOPIC_PREVIEW = 10;

/* The header's "My courses" link points at #mine. */
function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

interface Topic {
  key: string;
  label: string;
  count: number;
}

function topicsOf(entries: ShelfEntry[]): Topic[] {
  const map = new Map<string, Topic>();
  for (const e of entries) {
    const seen = new Set<string>();
    for (const raw of parseTags(e.course.tags)) {
      const key = raw.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const t = map.get(key) ?? { key, label: raw, count: 0 };
      // Prefer a cased spelling ("AI", "RSS") when one exists.
      if (raw !== key && t.label === key) t.label = raw;
      t.count++;
      map.set(key, t);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Where a search query hits a course, best field first. */
function matchOf(e: ShelfEntry, q: string): { hit: boolean; lesson?: string } {
  if (!q) return { hit: true };
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const c = e.course;
  const fields = [
    c.name,
    c.description ?? "",
    c.about ?? "",
    parseTags(c.tags).join(" "),
    parseLearnings(c.learnings).join(" "),
  ]
    .join(" ")
    .toLowerCase();
  if (words.every((w) => fields.includes(w))) return { hit: true };
  const lessons = e.structure?.chapters.flatMap((ch) => [ch.name, ...ch.activities.map((a) => a.name)]) ?? [];
  const lesson = lessons.find((name) => words.every((w) => name.toLowerCase().includes(w)));
  if (lesson) return { hit: true, lesson };
  const everything = `${fields} ${lessons.join(" ").toLowerCase()}`;
  return { hit: words.every((w) => everything.includes(w)) };
}

export default function Storefront() {
  const { entries, orgUuid, error, loading, ready } = useShelf();
  const { enrolled } = useEnrollments();

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("featured");
  const [topics, setTopics] = useState<string[]>([]);
  const [lengths, setLengths] = useState<LengthBucket[]>([]);
  const [depths, setDepths] = useState<number[]>([]);
  const [mineToggle, setMineToggle] = useState<boolean | null>(null);
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const mineOnly = mineToggle ?? hash === "#mine";

  const allTopics = useMemo(() => topicsOf(entries), [entries]);
  const depthOptions = useMemo(
    () =>
      [...new Set(entries.map((e) => e.stats?.chapters).filter((n): n is number => !!n))].sort(
        (a, b) => a - b
      ),
    [entries]
  );

  const passes = (e: ShelfEntry, skip?: "topic" | "length" | "depth" | "mine") => {
    if (skip !== "mine" && mineOnly && !enrolled[e.course.course_uuid]) return false;
    if (skip !== "topic" && topics.length) {
      const own = parseTags(e.course.tags).map((t) => t.toLowerCase());
      if (!topics.some((t) => own.includes(t))) return false;
    }
    if (skip !== "length" && lengths.length) {
      if (!e.stats || !lengths.includes(lengthOf(e.stats.minutes))) return false;
    }
    if (skip !== "depth" && depths.length) {
      if (!e.stats || !depths.includes(e.stats.chapters)) return false;
    }
    return true;
  };

  const q = query.trim();
  const results = entries
    .map((e, order) => ({ e, order, match: matchOf(e, q) }))
    .filter((r) => r.match.hit && passes(r.e))
    .sort((a, b) => {
      const sa = a.e.stats;
      const sb = b.e.stats;
      switch (sort) {
        case "name":
          return a.e.course.name.localeCompare(b.e.course.name);
        case "short":
          return (sa?.minutes ?? 999) - (sb?.minutes ?? 999);
        case "long":
          return (sb?.minutes ?? 0) - (sa?.minutes ?? 0);
        case "lessons":
          return (sb?.lessons ?? 0) - (sa?.lessons ?? 0);
        case "updated":
          return b.e.course.update_date.localeCompare(a.e.course.update_date);
        default:
          return a.order - b.order;
      }
    });

  // Facet counts respect every other active filter and the search.
  const countWith = (skip: "topic" | "length" | "depth", test: (e: ShelfEntry) => boolean) =>
    entries.filter((e) => matchOf(e, q).hit && passes(e, skip) && test(e)).length;

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const activeCount = topics.length + lengths.length + depths.length + (mineOnly ? 1 : 0);
  const clearAll = () => {
    setTopics([]);
    setLengths([]);
    setDepths([]);
    setMineToggle(false);
    setQuery("");
    if (hash === "#mine") history.replaceState(null, "", window.location.pathname);
  };

  const shownTopics = showAllTopics ? allTopics : allTopics.slice(0, TOPIC_PREVIEW);
  const enrolledCount = Object.keys(enrolled).length;

  const search = (
    <label className="sh-search">
      <MagnifyingGlass size={18} aria-hidden="true" />
      <span className="sh-sr">Search courses</span>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search courses, topics and lessons"
        autoComplete="off"
      />
      {query && (
        <button type="button" className="sh-search__clear" onClick={() => setQuery("")} aria-label="Clear search">
          <X size={14} weight="bold" />
        </button>
      )}
    </label>
  );

  return (
    <ShelfShell search={search}>
      <main id="main" className="sh-store">
        <section className="sh-hero" aria-labelledby="sh-hero-title">
          <p className="sh-eyebrow">LearnHouse University</p>
          <h1 id="sh-hero-title" className="sh-hero__title">
            Courses for people who run an academy
          </h1>
          <p className="sh-hero__lede">
            {loading
              ? "Stocking the shelves…"
              : `${plural(entries.length, "course")}, free to enroll. Filter by topic, length and depth, preview a lesson, then add it to your courses.`}
          </p>
        </section>

        <div className="sh-layout">
          <aside
            className={`sh-filters${filtersOpen ? " is-open" : ""}`}
            id="sh-filters"
            aria-label="Filters"
            onKeyDown={(e) => {
              if (e.key === "Escape" && filtersOpen) setFiltersOpen(false);
            }}
          >
            <div className="sh-filters__head">
              <h2 className="sh-filters__title">Filters</h2>
              {activeCount > 0 && (
                <button type="button" className="sh-textbtn" onClick={clearAll}>
                  Clear all
                </button>
              )}
            </div>

            <fieldset className="sh-facet">
              <legend>My courses</legend>
              <label className="sh-check">
                <input
                  type="checkbox"
                  checked={mineOnly}
                  onChange={(e) => setMineToggle(e.target.checked)}
                />
                <span>Enrolled only</span>
                <span className="sh-check__n">{enrolledCount}</span>
              </label>
            </fieldset>

            <fieldset className="sh-facet">
              <legend>Length</legend>
              {LENGTHS.map((l) => (
                <label key={l.id} className="sh-check">
                  <input
                    type="checkbox"
                    checked={lengths.includes(l.id)}
                    onChange={() => setLengths((x) => toggle(x, l.id))}
                    disabled={!ready}
                  />
                  <span>
                    {l.label} <span className="sh-check__hint">{l.hint}</span>
                  </span>
                  <span className="sh-check__n">
                    {ready ? countWith("length", (e) => !!e.stats && lengthOf(e.stats.minutes) === l.id) : "·"}
                  </span>
                </label>
              ))}
            </fieldset>

            <fieldset className="sh-facet">
              <legend>Depth</legend>
              {!ready && <p className="sh-facet__wait">Counting chapters…</p>}
              {ready &&
                depthOptions.map((n) => (
                  <label key={n} className="sh-check">
                    <input
                      type="checkbox"
                      checked={depths.includes(n)}
                      onChange={() => setDepths((x) => toggle(x, n))}
                    />
                    <span>{plural(n, "chapter")}</span>
                    <span className="sh-check__n">
                      {countWith("depth", (e) => e.stats?.chapters === n)}
                    </span>
                  </label>
                ))}
            </fieldset>

            <fieldset className="sh-facet">
              <legend>Topic</legend>
              {loading && <p className="sh-facet__wait">Loading topics…</p>}
              {shownTopics.map((t) => (
                <label key={t.key} className="sh-check">
                  <input
                    type="checkbox"
                    checked={topics.includes(t.key)}
                    onChange={() => setTopics((x) => toggle(x, t.key))}
                  />
                  <span className="sh-check__label">{t.label}</span>
                  <span className="sh-check__n">
                    {countWith("topic", (e) =>
                      parseTags(e.course.tags).some((x) => x.toLowerCase() === t.key)
                    )}
                  </span>
                </label>
              ))}
              {allTopics.length > TOPIC_PREVIEW && (
                <button
                  type="button"
                  className="sh-textbtn"
                  onClick={() => setShowAllTopics((v) => !v)}
                  aria-expanded={showAllTopics}
                >
                  {showAllTopics ? "Show fewer topics" : `Show all ${allTopics.length} topics`}
                </button>
              )}
            </fieldset>

            <button type="button" className="sh-btn sh-filters__done" onClick={() => setFiltersOpen(false)}>
              Show {plural(results.length, "course")}
            </button>
          </aside>

          <section className="sh-results" aria-labelledby="sh-results-title">
            <div className="sh-toolbar">
              <h2 id="sh-results-title" className="sh-toolbar__count" aria-live="polite">
                {loading ? "Loading courses" : plural(results.length, "course")}
                {q && !loading && <span> for &ldquo;{q}&rdquo;</span>}
              </h2>
              <button
                type="button"
                className="sh-btn sh-btn--ghost sh-filters-toggle"
                aria-expanded={filtersOpen}
                aria-controls="sh-filters"
                onClick={() => setFiltersOpen((v) => !v)}
              >
                <FunnelSimple size={16} aria-hidden="true" />
                Filters{activeCount ? ` (${activeCount})` : ""}
              </button>
              <label className="sh-sort">
                <span>Sort</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  {SORTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {activeCount > 0 && (
              <ul className="sh-chips" aria-label="Active filters">
                {mineOnly && (
                  <Chip label="Enrolled only" onRemove={() => setMineToggle(false)} />
                )}
                {lengths.map((l) => (
                  <Chip
                    key={l}
                    label={LENGTHS.find((x) => x.id === l)!.label}
                    onRemove={() => setLengths((x) => x.filter((y) => y !== l))}
                  />
                ))}
                {depths.map((d) => (
                  <Chip key={d} label={plural(d, "chapter")} onRemove={() => setDepths((x) => x.filter((y) => y !== d))} />
                ))}
                {topics.map((t) => (
                  <Chip
                    key={t}
                    label={allTopics.find((x) => x.key === t)?.label ?? t}
                    onRemove={() => setTopics((x) => x.filter((y) => y !== t))}
                  />
                ))}
              </ul>
            )}

            {error ? (
              <div className="sh-empty" role="alert">
                <h3>The store is closed for a moment</h3>
                <p>We couldn&rsquo;t reach LearnHouse ({error}). Reload to try again.</p>
              </div>
            ) : loading ? (
              <ul className="sh-grid" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className="sh-card sh-card--skel">
                    <div className="sh-card__media" />
                    <div className="sh-card__body">
                      <span className="sh-skel" style={{ width: "40%" }} />
                      <span className="sh-skel sh-skel--lg" style={{ width: "80%" }} />
                      <span className="sh-skel" style={{ width: "95%" }} />
                      <span className="sh-skel" style={{ width: "70%" }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : results.length === 0 ? (
              <div className="sh-empty">
                <h3>No courses match</h3>
                <p>
                  {mineOnly && enrolledCount === 0
                    ? "You haven’t enrolled in anything yet. Open a course and press Enroll to add it here."
                    : "Try fewer filters or a different search."}
                </p>
                <button type="button" className="sh-btn" onClick={clearAll}>
                  Clear filters and search
                </button>
              </div>
            ) : (
              <ul className="sh-grid">
                {results.map(({ e, match }) => (
                  <CourseCard
                    key={e.course.course_uuid}
                    entry={e}
                    orgUuid={orgUuid}
                    enrolled={!!enrolled[e.course.course_uuid]}
                    lessonHit={match.lesson}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </ShelfShell>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <li>
      <button type="button" className="sh-chip" onClick={onRemove} aria-label={`Remove filter: ${label}`}>
        {label}
        <X size={12} weight="bold" aria-hidden="true" />
      </button>
    </li>
  );
}

function CourseCard({
  entry,
  orgUuid,
  enrolled,
  lessonHit,
}: {
  entry: ShelfEntry;
  orgUuid: string;
  enrolled: boolean;
  lessonHit?: string;
}) {
  const { course, stats } = entry;
  const thumb = getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image);
  const tags = parseTags(course.tags).slice(0, 3);
  return (
    <li className="sh-card">
      <Link href={`/catalog/${course.course_uuid}`} className="sh-card__link">
        <div className="sh-card__media">
          {thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" loading="lazy" />
          )}
          {enrolled && (
            <span className="sh-badge">
              <CheckCircle size={14} weight="fill" aria-hidden="true" /> Enrolled
            </span>
          )}
        </div>
        <div className="sh-card__body">
          {tags.length > 0 && (
            <p className="sh-card__tags">
              {tags.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </p>
          )}
          <h3 className="sh-card__title">{course.name}</h3>
          {course.description && <p className="sh-card__desc">{course.description}</p>}
          {lessonHit && (
            <p className="sh-card__hit">
              <MagnifyingGlass size={13} aria-hidden="true" /> Lesson: {lessonHit}
            </p>
          )}
          <p className="sh-card__meta">
            {stats ? (
              <>
                <span>{plural(stats.chapters, "chapter")}</span>
                <span>{plural(stats.lessons, "lesson")}</span>
                <span>{formatMinutes(stats.minutes)}</span>
              </>
            ) : (
              <span className="sh-skel" style={{ width: "60%" }} />
            )}
          </p>
          <span className="sh-card__cta">
            {enrolled ? "Open course" : "View course"}
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </li>
  );
}
