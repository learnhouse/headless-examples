"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import ActivityBody from "@/components/lesson/activity-body";
import {
  type Course,
  type CourseStructure,
  type DocHeading,
  type EmbedColors,
  docHeadings,
  flattenCourse,
  isDoc,
  readingMinutes,
} from "@/lib/api";
import { useActivity, useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import DocsHeader from "./header";
import { CourseMark } from "./home";
import {
  ArrowLeft,
  ArrowRight,
  CheckIcon,
  ChevronDown,
  CloseIcon,
  ClockIcon,
  ThumbDown,
  ThumbUp,
} from "./icons";
import { NS, RECENT_PAGES, type RecentPage, articleHref, formatUpdated, typeLabel } from "./util";

const EMBED_COLORS: EmbedColors = {
  bgcolor: "FFFFFF",
  textcolor: "18181B",
  accentcolor: "4F46E5",
  bordercolor: "E4E4E7",
};

/* ───────────────────────── Course switcher ───────────────────────── */

function CourseSwitcher({
  current,
  courses,
  orgUuid,
}: {
  current: Course | null;
  courses: Course[];
  orgUuid: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>("[aria-current='true'], a")?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onListKey = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const links = [...(listRef.current?.querySelectorAll<HTMLElement>("a") || [])];
    const i = links.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? (i + 1) % links.length : (i - 1 + links.length) % links.length;
    links[next]?.focus();
  };

  return (
    <div className="ns-switch" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="ns-switch__btn"
        aria-expanded={open}
        aria-controls="ns-switch-list"
        onClick={() => setOpen((o) => !o)}
        disabled={!current}
      >
        {current ? (
          <>
            <CourseMark course={current} orgUuid={orgUuid} size={26} />
            <span className="ns-switch__text">
              <span className="ns-switch__label">Collection</span>
              <span className="ns-switch__name">{current.name}</span>
            </span>
          </>
        ) : (
          <span className="ns-switch__text">
            <span className="ns-skel" style={{ width: "70%" }} />
          </span>
        )}
        <ChevronDown size={15} className="ns-switch__chev" />
      </button>
      {open && (
        <ul id="ns-switch-list" ref={listRef} className="ns-switch__list" onKeyDown={onListKey}>
          {(courses.length ? courses : current ? [current] : []).map((c) => {
            const isCurrent = c.course_uuid === current?.course_uuid;
            return (
              <li key={c.course_uuid}>
                <Link
                  href={`/docs/${c.course_uuid}`}
                  className={`ns-switch__opt${isCurrent ? " is-current" : ""}`}
                  aria-current={isCurrent ? "true" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <CourseMark course={c} orgUuid={orgUuid} size={22} />
                  <span className="ns-switch__opt-name">{c.name}</span>
                  {isCurrent && <CheckIcon size={14} className="ns-switch__check" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ───────────────────────── Sidebar nav ───────────────────────── */

function SidebarNav({ course, activeUuid }: { course: CourseStructure | null; activeUuid?: string }) {
  if (!course) {
    return (
      <div className="ns-nav" aria-hidden="true">
        {[4, 3, 5].map((n, g) => (
          <div key={g} className="ns-nav__group">
            <span className="ns-skel" style={{ width: "45%", height: 10, marginBottom: 14 }} />
            {Array.from({ length: n }, (_, i) => (
              <span key={i} className="ns-skel" style={{ width: `${80 - ((i * 13) % 35)}%`, margin: "0 0 14px 10px" }} />
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <nav className="ns-nav" aria-label={`${course.name} articles`}>
      {course.chapters.map((ch) => (
        <div key={ch.chapter_uuid} className="ns-nav__group">
          <h2 className="ns-nav__title">{ch.name}</h2>
          {ch.activities.length === 0 ? (
            <p className="ns-nav__empty">No articles in this section yet</p>
          ) : (
            <ul className="ns-nav__list">
              {ch.activities.map((a) => {
                const active = a.activity_uuid === activeUuid;
                return (
                  <li key={a.activity_uuid}>
                    <Link
                      href={articleHref(course.course_uuid, a.activity_uuid)}
                      className={`ns-nav__link${active ? " is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                    >
                      <span>{a.name}</span>
                      {a.activity_type !== "TYPE_DYNAMIC" && (
                        <span className="ns-nav__kind">{typeLabel(a.activity_type)}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </nav>
  );
}

/* ───────────────────────── Table of contents ───────────────────────── */

function useScrollSpy(ids: string[]): string | null {
  const key = ids.join("|");
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const list = key ? key.split("|") : [];
    if (!list.length) return;
    let raf = 0;
    const compute = () => {
      raf = 0;
      let current = list[0];
      for (const id of list) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 120) current = id;
        else break;
      }
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2) current = list[list.length - 1];
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [key]);
  return active && ids.includes(active) ? active : ids[0] ?? null;
}

function Toc({ headings }: { headings: DocHeading[] }) {
  const ids = useMemo(() => headings.map((h) => h.id), [headings]);
  const active = useScrollSpy(ids);
  if (!headings.length) return null;
  const minLevel = Math.min(...headings.map((h) => h.level));
  return (
    <nav className="ns-toc__nav" aria-labelledby="ns-toc-title">
      <h2 id="ns-toc-title" className="ns-toc__title">
        On this page
      </h2>
      <ul className="ns-toc__list">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={`ns-toc__link${h.id === active ? " is-active" : ""}`}
              style={{ paddingLeft: 12 + (h.level - minLevel) * 12 }}
              aria-current={h.id === active ? "location" : undefined}
              onClick={(e) => {
                const el = document.getElementById(h.id);
                if (!el) return;
                e.preventDefault();
                const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
                history.replaceState(null, "", `#${h.id}`);
              }}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="ns-toc__top"
        onClick={() => {
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
          document.getElementById("main")?.focus({ preventScroll: true });
        }}
      >
        Back to top
      </button>
    </nav>
  );
}

/* ───────────────────────── Feedback ───────────────────────── */

const REASONS = ["Hard to follow", "Missing information", "Out of date", "Something else"];

interface FeedbackValue {
  helpful: boolean;
  reason?: string;
  at: number;
}

function Feedback({ activityUuid }: { activityUuid: string }) {
  const { state, setExtra } = useProgress(NS);
  const key = `feedback:${activityUuid}`;
  const value = state.extra[key] as FeedbackValue | undefined;
  const set = (v: FeedbackValue | undefined) => setExtra(key, v);

  return (
    <section className="ns-feedback" aria-labelledby="ns-feedback-q">
      <div className="ns-feedback__row">
        <h2 id="ns-feedback-q" className="ns-feedback__q">
          Was this page helpful?
        </h2>
        <div className="ns-feedback__btns">
          <button
            type="button"
            className="ns-feedback__btn"
            aria-pressed={value?.helpful === true}
            onClick={() => set({ helpful: true, at: Date.now() })}
          >
            <ThumbUp size={15} /> Yes
          </button>
          <button
            type="button"
            className="ns-feedback__btn"
            aria-pressed={value?.helpful === false}
            onClick={() => set({ helpful: false, at: Date.now() })}
          >
            <ThumbDown size={15} /> No
          </button>
        </div>
      </div>
      <div aria-live="polite">
        {value?.helpful === true && (
          <p className="ns-feedback__thanks">
            <CheckIcon size={15} /> Thanks for letting us know. Your answer is saved on this device.
          </p>
        )}
        {value?.helpful === false && !value.reason && (
          <div className="ns-feedback__more">
            <p className="ns-feedback__ask">Sorry about that. What went wrong?</p>
            <div className="ns-feedback__reasons">
              {REASONS.map((r) => (
                <button key={r} type="button" className="ns-chip" onClick={() => set({ ...value, reason: r })}>
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}
        {value?.helpful === false && value.reason && (
          <p className="ns-feedback__thanks">
            <CheckIcon size={15} /> Thanks. We’ll use “{value.reason.toLowerCase()}” to improve this page.{" "}
            <button type="button" className="ns-linkbtn" onClick={() => set(undefined)}>
              Change answer
            </button>
          </p>
        )}
      </div>
    </section>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export default function DocsArticle({ courseUuid, activityUuid }: { courseUuid: string; activityUuid?: string }) {
  const router = useRouter();
  const coursesRes = useCourses();
  const courseRes = useCourse(courseUuid);
  const activityRes = useActivity(activityUuid ?? null);
  const { state, setExtra, setLastActivity } = useProgress(NS);

  const course = courseRes.data;
  const orgUuid = course?.org_uuid || coursesRes.data?.orgUuid || "";
  const flat = useMemo(() => (course ? flattenCourse(course) : []), [course]);
  const index = flat.findIndex((e) => e.activity.activity_uuid === activityUuid);
  const entry = index >= 0 ? flat[index] : null;
  const prev = index > 0 ? flat[index - 1] : null;
  const next = index >= 0 && index < flat.length - 1 ? flat[index + 1] : null;
  const activity = activityRes.data;

  // /docs/[course] opens the collection's first article.
  useEffect(() => {
    if (!activityUuid && flat.length) {
      router.replace(articleHref(courseUuid, flat[0].activity.activity_uuid));
    }
  }, [activityUuid, flat, courseUuid, router]);

  // Mobile drawer closes whenever the article changes.
  const [drawer, setDrawer] = useState(false);
  const [drawerFor, setDrawerFor] = useState(activityUuid);
  if (drawerFor !== activityUuid) {
    setDrawerFor(activityUuid);
    setDrawer(false);
  }
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!drawer) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  // Remember recently read pages for the home page.
  const recentRaw = state.extra[RECENT_PAGES];
  useEffect(() => {
    if (!activity || !course || !activityUuid) return;
    setLastActivity(courseUuid, activityUuid);
    const recent = Array.isArray(recentRaw) ? (recentRaw as RecentPage[]) : [];
    if (recent[0]?.activityUuid === activityUuid) return;
    const item: RecentPage = { courseUuid, activityUuid, name: activity.name, courseName: course.name };
    setExtra(RECENT_PAGES, [item, ...recent.filter((r) => r.activityUuid !== activityUuid)].slice(0, 6));
  }, [activity, course, activityUuid, courseUuid, recentRaw, setExtra, setLastActivity]);

  const title = activity?.name || entry?.activity.name || "";
  const doc = activity && activity.activity_type === "TYPE_DYNAMIC" && isDoc(activity.content) ? activity.content : null;
  const headings = useMemo(() => docHeadings(doc), [doc]);

  useDocumentTitle(title && course ? `${title} · ${course.name} · Northstar Docs` : "Northstar Docs");

  const courseMissing = !!courseRes.error;
  const emptyCourse = !!course && flat.length === 0;
  const notInCourse = !!course && !!activityUuid && index < 0;

  return (
    <div className="ns-app">
      <DocsHeader onMenu={() => setDrawer(true)} menuOpen={drawer} />

      <div className="ns-docs">
        <aside id="ns-sidebar" className={`ns-sidebar${drawer ? " is-open" : ""}`} aria-label="Documentation navigation">
          <div className="ns-sidebar__top">
            <CourseSwitcher
              current={course || coursesRes.data?.courses.find((c) => c.course_uuid === courseUuid) || null}
              courses={coursesRes.data?.courses || []}
              orgUuid={orgUuid}
            />
            <button
              ref={closeRef}
              type="button"
              className="ns-sidebar__close"
              aria-label="Close navigation"
              onClick={() => setDrawer(false)}
            >
              <CloseIcon size={16} />
            </button>
          </div>
          <SidebarNav course={course} activeUuid={activityUuid} />
        </aside>
        <div className={`ns-scrim${drawer ? " is-open" : ""}`} onClick={() => setDrawer(false)} aria-hidden="true" />

        <main id="main" className="ns-main" tabIndex={-1}>
          {courseMissing ? (
            <Problem title="This collection isn’t available" text="It may have been unpublished or moved." />
          ) : emptyCourse ? (
            <Problem
              title="Nothing here yet"
              text={`${course!.name} doesn’t have any published articles. Try another collection.`}
            />
          ) : notInCourse ? (
            <Problem title="Article not found" text="This page isn’t part of this collection anymore." />
          ) : (
            <article className="ns-article">
              <nav className="ns-crumbs" aria-label="Breadcrumb">
                <ol>
                  <li>
                    <Link href="/docs">Docs</Link>
                  </li>
                  <li>
                    {course ? (
                      <Link href={`/docs/${course.course_uuid}`}>{course.name}</Link>
                    ) : (
                      <span className="ns-skel" style={{ width: 120 }} />
                    )}
                  </li>
                  {entry && (
                    <li>
                      <span aria-current="page">{entry.chapter.name}</span>
                    </li>
                  )}
                </ol>
              </nav>

              {title ? (
                <h1 className="ns-article__title">{title}</h1>
              ) : (
                <div className="ns-skel ns-skel--title" aria-hidden="true" />
              )}

              <p className="ns-article__meta">
                {activity ? (
                  <>
                    {activity.activity_type !== "TYPE_DYNAMIC" && (
                      <span className="ns-tag">{typeLabel(activity.activity_type)}</span>
                    )}
                    <span>Updated {formatUpdated(activity.update_date)}</span>
                    {doc && (
                      <>
                        <span className="ns-dot" aria-hidden="true" />
                        <span className="ns-article__read">
                          <ClockIcon size={14} /> {readingMinutes(doc)} min read
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span className="ns-skel" style={{ width: 180 }} />
                )}
              </p>

              <div className="ns-article__body">
                {activityRes.error ? (
                  <Problem
                    title="This article didn’t load"
                    text="The content service is slow to respond. Give it a moment and reload."
                    action={
                      <button type="button" className="ns-btn" onClick={() => window.location.reload()}>
                        Reload page
                      </button>
                    }
                  />
                ) : activity && activity.activity_type === "TYPE_DYNAMIC" && !doc ? (
                  <div className="ns-empty-article">
                    <p className="ns-empty-article__title">This article is still being written</p>
                    <p className="ns-empty-article__text">
                      {next
                        ? `Check back soon, or continue with “${next.activity.name}”.`
                        : "Check back soon, or search the docs for a related guide."}
                    </p>
                  </div>
                ) : activity && orgUuid ? (
                  <ActivityBody
                    activity={activity}
                    orgUuid={orgUuid}
                    courseUuid={courseUuid}
                    embedColors={EMBED_COLORS}
                  />
                ) : (
                  <div className="ns-article__ghost" aria-hidden="true">
                    {[96, 88, 92, 60, 0, 40, 94, 82, 90, 70].map((w, i) =>
                      w === 0 ? (
                        <span key={i} className="ns-ghost-gap" />
                      ) : (
                        <span key={i} className="ns-skel" style={{ width: `${w}%`, height: i === 5 ? 18 : 12 }} />
                      )
                    )}
                  </div>
                )}
              </div>

              {activity && activityUuid && <Feedback key={activityUuid} activityUuid={activityUuid} />}

              {entry && (
                <nav className="ns-pager" aria-label="Previous and next articles">
                  {prev ? (
                    <Link href={articleHref(courseUuid, prev.activity.activity_uuid)} className="ns-pager__card">
                      <span className="ns-pager__dir">
                        <ArrowLeft size={14} /> Previous
                      </span>
                      <span className="ns-pager__title">{prev.activity.name}</span>
                      <span className="ns-pager__ctx">{prev.chapter.name}</span>
                    </Link>
                  ) : (
                    <span />
                  )}
                  {next ? (
                    <Link
                      href={articleHref(courseUuid, next.activity.activity_uuid)}
                      className="ns-pager__card ns-pager__card--next"
                    >
                      <span className="ns-pager__dir">
                        Next <ArrowRight size={14} />
                      </span>
                      <span className="ns-pager__title">{next.activity.name}</span>
                      <span className="ns-pager__ctx">{next.chapter.name}</span>
                    </Link>
                  ) : (
                    <Link href="/docs" className="ns-pager__card ns-pager__card--next">
                      <span className="ns-pager__dir">
                        Done <ArrowRight size={14} />
                      </span>
                      <span className="ns-pager__title">Back to all collections</span>
                      <span className="ns-pager__ctx">You’ve reached the end of {course?.name}</span>
                    </Link>
                  )}
                </nav>
              )}
            </article>
          )}
        </main>

        <aside className="ns-toc" aria-label="Table of contents">
          <div className="ns-toc__inner">
            <Toc key={activityUuid} headings={headings} />
          </div>
        </aside>
      </div>
    </div>
  );
}

/**
 * Keep the tab title on the current article. Next's route metadata can
 * land after our effect on client navigations, so re-apply when it does.
 */
function useDocumentTitle(value: string) {
  useEffect(() => {
    if (!value) return;
    document.title = value;
    const observer = new MutationObserver(() => {
      if (document.title !== value) document.title = value;
    });
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, [value]);
}

function Problem({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="ns-problem">
      <p className="ns-problem__title">{title}</p>
      <p className="ns-problem__text">{text}</p>
      {action ?? (
        <Link href="/docs" className="ns-btn">
          Browse all collections
        </Link>
      )}
    </div>
  );
}
