"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type Course, type CourseStructure, getThumbnailUrl } from "@/lib/api";
import { fetchJson, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import DocsHeader from "./header";
import { ActivityTypeIcon, ArrowRight, ChevronRight, HistoryIcon, LifebuoyIcon, SearchIcon } from "./icons";
import { useModKey, usePalette } from "./palette";
import { NS, RECENT_PAGES, type RecentPage, articleHref, typeLabel } from "./util";

const QUICK_SEARCHES = ["Quizzes", "Certificates", "Podcasts", "Analytics"];

/**
 * Every course's chapter tree, filled in as each arrives. A few requests
 * at a time so a cold API isn't hit with the whole catalog at once.
 */
function useStructures(courses: Course[] | undefined, concurrency = 4) {
  const [map, setMap] = useState<Record<string, CourseStructure | null>>({});
  useEffect(() => {
    if (!courses) return;
    let alive = true;
    const queue = courses.map((c) => c.course_uuid);
    const worker = async () => {
      while (alive && queue.length) {
        const uuid = queue.shift()!;
        try {
          const s = await fetchJson<CourseStructure>(`/api/courses/${uuid}`);
          if (alive) setMap((m) => ({ ...m, [uuid]: s }));
        } catch {
          if (alive) setMap((m) => ({ ...m, [uuid]: null }));
        }
      }
    };
    for (let i = 0; i < concurrency; i++) worker();
    return () => {
      alive = false;
    };
  }, [courses, concurrency]);
  return map;
}

function articleCount(s: CourseStructure) {
  return s.chapters.reduce((n, ch) => n + ch.activities.length, 0);
}

const TINTS = ["#eef0ff", "#ecf7f3", "#fdf1e7", "#f3eefe", "#e9f3fd", "#fcedf1"];
const INKS = ["#4338ca", "#0f766e", "#b45309", "#6d28d9", "#1d4ed8", "#be185d"];

function Monogram({ name, size = 40 }: { name: string; size?: number }) {
  const h = [...name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % TINTS.length;
  const initials = name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return (
    <span
      className="ns-mono"
      style={{ background: TINTS[h], color: INKS[h], width: size, height: size }}
      aria-hidden="true"
    >
      {initials || "N"}
    </span>
  );
}

export function CourseMark({ course, orgUuid, size = 40 }: { course: Course; orgUuid: string; size?: number }) {
  const src = getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image);
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return <Monogram name={course.name} size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="ns-thumb"
      src={src}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      loading="lazy"
      onError={() => setFailed(src)}
    />
  );
}

export default function DocsHome() {
  const { data, error, loading } = useCourses();
  const structures = useStructures(data?.courses);
  const palette = usePalette();
  const mod = useModKey();
  const { state } = useProgress(NS);
  const courses = data?.courses || [];
  // Only offer pages whose collection still exists in this org.
  const recentPages = Array.isArray(state.extra[RECENT_PAGES])
    ? (state.extra[RECENT_PAGES] as RecentPage[])
        .filter((p) => courses.some((c) => c.course_uuid === p.courseUuid))
        .slice(0, 3)
    : [];

  const orgUuid = data?.orgUuid || "";

  // "Popular" = the opening article of each collection, in catalog order.
  const popular = courses
    .map((c) => {
      const s = structures[c.course_uuid];
      const chapter = s?.chapters.find((ch) => ch.activities.length > 0);
      return s && chapter ? { course: c, chapter, activity: chapter.activities[0] } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .slice(0, 8);
  const structuresSettled = courses.length > 0 && courses.every((c) => c.course_uuid in structures);

  return (
    <div className="ns-app">
      <DocsHeader />

      <main id="main">
        <section className="ns-hero" aria-labelledby="ns-hero-title">
          <div className="ns-hero__inner">
            <p className="ns-eyebrow">Northstar Help Center</p>
            <h1 id="ns-hero-title" className="ns-hero__title">
              How can we help?
            </h1>
            <p className="ns-hero__sub">
              Guides and references for every part of LearnHouse, from your first course to analytics and AI.
            </p>
            <button type="button" className="ns-hero__search" onClick={() => palette.open()}>
              <SearchIcon size={19} />
              <span className="ns-hero__search-label">Search for articles, collections or questions</span>
              <span className="ns-kbds" aria-hidden="true">
                <kbd>{mod}</kbd>
                <kbd>K</kbd>
              </span>
            </button>
            <div className="ns-hero__quick">
              <span className="ns-hero__quick-label">Popular searches</span>
              {QUICK_SEARCHES.map((q) => (
                <button key={q} type="button" className="ns-chip" onClick={() => palette.open(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="ns-page">
          {recentPages.length > 0 && (
            <section className="ns-section" aria-labelledby="ns-recent">
              <div className="ns-section__head">
                <h2 id="ns-recent" className="ns-section__title">
                  Pick up where you left off
                </h2>
              </div>
              <ul className="ns-recent">
                {recentPages.map((p) => (
                  <li key={p.activityUuid}>
                    <Link href={articleHref(p.courseUuid, p.activityUuid)} className="ns-recent__item">
                      <HistoryIcon size={15} className="ns-recent__icon" />
                      <span className="ns-recent__text">
                        <span className="ns-recent__name">{p.name}</span>
                        <span className="ns-recent__course">{p.courseName}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="ns-section" aria-labelledby="ns-collections">
            <div className="ns-section__head">
              <h2 id="ns-collections" className="ns-section__title">
                Browse by collection
              </h2>
              {courses.length > 0 && <span className="ns-section__meta">{courses.length} collections</span>}
            </div>

            {error && (
              <div className="ns-notice" role="alert">
                <p className="ns-notice__title">We couldn’t load the help center</p>
                <p className="ns-notice__text">The content service didn’t respond. Refresh the page to try again.</p>
              </div>
            )}

            <ul className="ns-collections">
              {loading &&
                Array.from({ length: 9 }, (_, i) => (
                  <li key={i} className="ns-card ns-card--ghost" aria-hidden="true">
                    <span className="ns-skel ns-skel--tile" />
                    <span className="ns-skel" style={{ width: "62%", height: 14, marginTop: 18 }} />
                    <span className="ns-skel" style={{ width: "90%", marginTop: 12 }} />
                    <span className="ns-skel" style={{ width: "70%", marginTop: 6 }} />
                  </li>
                ))}
              {courses.map((c) => {
                const s = structures[c.course_uuid];
                return (
                  <li key={c.course_uuid}>
                    <Link href={`/docs/${c.course_uuid}`} className="ns-card">
                      <CourseMark course={c} orgUuid={orgUuid} />
                      <span className="ns-card__name">{c.name}</span>
                      {c.description && <span className="ns-card__desc">{c.description}</span>}
                      <span className="ns-card__foot">
                        {s === undefined ? (
                          <span className="ns-skel" style={{ width: 64 }} aria-label="Counting articles" />
                        ) : s && articleCount(s) === 0 ? (
                          <span>No articles yet</span>
                        ) : s ? (
                          <span>
                            {articleCount(s)} article{articleCount(s) === 1 ? "" : "s"}
                          </span>
                        ) : (
                          <span>Collection</span>
                        )}
                        <ArrowRight size={15} className="ns-card__arrow" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="ns-split">
            <section className="ns-section" aria-labelledby="ns-popular">
              <div className="ns-section__head">
                <h2 id="ns-popular" className="ns-section__title">
                  Popular articles
                </h2>
              </div>
              <ul className="ns-popular">
                {popular.map(({ course, chapter, activity }) => (
                  <li key={activity.activity_uuid}>
                    <Link href={articleHref(course.course_uuid, activity.activity_uuid)} className="ns-popular__item">
                      <span className="ns-popular__icon">
                        <ActivityTypeIcon type={activity.activity_type} />
                      </span>
                      <span className="ns-popular__text">
                        <span className="ns-popular__name">{activity.name}</span>
                        <span className="ns-popular__ctx">
                          {course.name} <span aria-hidden="true">›</span> {chapter.name}
                        </span>
                      </span>
                      {activity.activity_type !== "TYPE_DYNAMIC" && (
                        <span className="ns-tag">{typeLabel(activity.activity_type)}</span>
                      )}
                      <ChevronRight size={15} className="ns-popular__chev" />
                    </Link>
                  </li>
                ))}
                {!structuresSettled &&
                  !error &&
                  Array.from({ length: Math.max(0, 6 - popular.length) }, (_, i) => (
                    <li key={`g${i}`} className="ns-popular__ghost" aria-hidden="true">
                      <span className="ns-skel ns-skel--icon" />
                      <span className="ns-popular__text">
                        <span className="ns-skel" style={{ width: `${55 - i * 4}%` }} />
                        <span className="ns-skel" style={{ width: `${35 + i * 3}%`, marginTop: 8 }} />
                      </span>
                    </li>
                  ))}
              </ul>
            </section>

            <aside className="ns-help" aria-labelledby="ns-help-title">
              <span className="ns-help__icon">
                <LifebuoyIcon size={20} />
              </span>
              <h2 id="ns-help-title" className="ns-help__title">
                Can’t find what you need?
              </h2>
              <p className="ns-help__text">
                Search covers every guide, collection and community thread. Press{" "}
                <kbd className="ns-kbd-inline">/</kbd> anywhere to start typing.
              </p>
              <button type="button" className="ns-btn" onClick={() => palette.open()}>
                Search the docs
              </button>
            </aside>
          </div>
        </div>
      </main>

      <footer className="ns-footer">
        <div className="ns-footer__inner">
          <span>© {new Date().getFullYear()} Northstar</span>
          <span>Content served by the LearnHouse headless API</span>
        </div>
      </footer>
    </div>
  );
}
