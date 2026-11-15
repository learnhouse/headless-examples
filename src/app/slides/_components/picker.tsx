"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { type Course, getThumbnailUrl } from "@/lib/api";
import { useCourse, useCourseContent, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import BackToDemos from "@/components/back-to-demos";
import { PROGRESS_NS, buildDeck, deckKey } from "./deck";
import { IconArrowRight } from "./icons";

/* ───────────────────────── Lazy slide counts ───────────────────────── */

// Counting slides means reading every lesson of a course. Cards only ask
// once they scroll into view, two courses at a time, so the picker never
// floods the API (and warms the cache for the deck you open next).
const MAX_CONCURRENT = 2;
let active = 0;
const waiting: (() => void)[] = [];

function acquire(): Promise<() => void> {
  return new Promise((resolve) => {
    const grant = () => {
      active++;
      let released = false;
      resolve(() => {
        if (released) return;
        released = true;
        active--;
        waiting.shift()?.();
      });
    };
    if (active < MAX_CONCURRENT) grant();
    else waiting.push(grant);
  });
}

function useDeckStats(courseUuid: string, visible: boolean) {
  const [granted, setGranted] = useState(false);
  const release = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!visible || granted) return;
    let alive = true;
    acquire().then((done) => {
      if (alive) {
        release.current = done;
        setGranted(true);
      } else done();
    });
    return () => {
      alive = false;
    };
  }, [visible, granted]);

  const course = useCourse(granted ? courseUuid : null);
  const content = useCourseContent(granted ? courseUuid : null);
  const settled = granted && !course.loading && !content.loading;

  useEffect(() => {
    if (settled) release.current?.();
  }, [settled]);
  useEffect(() => () => release.current?.(), []);

  const slides = course.data && content.data ? buildDeck(course.data, content.data).length : null;
  return {
    chapters: course.data?.chapters.length ?? null,
    slides,
    failed: settled && slides === null,
  };
}

/* ───────────────────────── Cards ───────────────────────── */

const pad = (n: number) => String(n).padStart(2, "0");

function DeckCard({ course, orgUuid, n }: { course: Course; orgUuid: string; n: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState(false);
  const stats = useDeckStats(course.course_uuid, visible);
  const { state } = useProgress(PROGRESS_NS);
  const last = state.extra[deckKey(course.course_uuid)] as { slide: number; total: number } | undefined;
  const cover = getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    // Fallback for contexts that never paint (background tabs, previews).
    const t = window.setTimeout(() => {
      if (el.getBoundingClientRect().top < window.innerHeight + 200) {
        setVisible(true);
        io.disconnect();
      }
    }, 600);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
    };
  }, []);

  const href = `/slides/${course.course_uuid}`;
  const resume = last && last.slide > 1 ? `${href}#${last.slide}` : null;

  return (
    <li ref={ref} className="sl-card">
      <Link href={href} className="sl-card__link">
        <div className={`sl-card__cover${cover ? "" : " sl-card__cover--blank"}`}>
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" loading="lazy" />
          ) : (
            <span className="sl-card__monogram" aria-hidden="true">
              {course.name.trim().charAt(0)}
            </span>
          )}
          <span className="sl-card__shade" aria-hidden="true" />
          <span className="sl-card__index sl-mono" aria-hidden="true">
            {pad(n)}
          </span>
          <span className="sl-card__present" aria-hidden="true">
            Present
            <IconArrowRight width={14} height={14} />
          </span>
          <span className="sl-card__name">{course.name}</span>
        </div>
      </Link>
      <div className="sl-card__meta">
        <span className="sl-mono">
          {stats.slides !== null ? (
            `${stats.slides} slides`
          ) : stats.failed ? (
            "Count unavailable"
          ) : (
            <span className="sl-skel sl-skel--inline" aria-label="Counting slides" />
          )}
        </span>
        <span className="sl-card__dot" aria-hidden="true" />
        <span className="sl-mono">
          {stats.chapters !== null ? (
            `${stats.chapters} ${stats.chapters === 1 ? "part" : "parts"}`
          ) : (
            <span className="sl-skel sl-skel--inline sl-skel--short" aria-label="Counting parts" />
          )}
        </span>
        {resume && (
          <Link href={resume} className="sl-card__resume">
            Resume at {last!.slide}
          </Link>
        )}
      </div>
    </li>
  );
}

/* ───────────────────────── Page ───────────────────────── */

export default function DeckPicker() {
  const { data, error, loading } = useCourses();
  const courses = data?.courses ?? [];

  return (
    <div className="sl-picker">
      <BackToDemos className="sl-back" />
      <header className="sl-hero">
        <p className="sl-brand">
          <span className="sl-brand__mark" aria-hidden="true" />
          Stage
        </p>
        <div className="sl-hero__row">
          <h1 className="sl-hero__title">
            Pick a course.
            <br />
            <span className="sl-hero__soft">Teach it live.</span>
          </h1>
          <div className="sl-hero__aside">
            <p>
              Every course in your LearnHouse becomes a slide deck: chapters turn into section
              dividers, lesson headings into slides, quizzes into live checks for the room.
            </p>
            <p className="sl-hero__keys">
              <kbd>→</kbd> next <kbd>O</kbd> overview <kbd>S</kbd> speaker view <kbd>F</kbd> fullscreen
            </p>
          </div>
        </div>
      </header>

      <main className="sl-shelf">
        <div className="sl-shelf__head">
          <h2 className="sl-shelf__title">Decks</h2>
          {data && <span className="sl-mono sl-shelf__count">{pad(courses.length)} courses</span>}
        </div>

        {error ? (
          <div className="sl-empty" role="alert">
            <p>Courses didn&apos;t load from LearnHouse.</p>
            <p className="sl-mono sl-empty__detail">{error}</p>
            <button type="button" className="sl-btn" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        ) : loading ? (
          <ul className="sl-grid" aria-busy="true" aria-label="Loading decks">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="sl-card sl-card--skeleton" aria-hidden="true">
                <div className="sl-card__cover sl-skel" />
                <div className="sl-card__meta">
                  <span className="sl-skel sl-skel--inline" />
                </div>
              </li>
            ))}
          </ul>
        ) : courses.length === 0 ? (
          <div className="sl-empty">
            <p>No courses yet. Publish a course in LearnHouse and it shows up here as a deck.</p>
          </div>
        ) : (
          <ul className="sl-grid">
            {courses.map((course, i) => (
              <DeckCard key={course.course_uuid} course={course} orgUuid={data!.orgUuid} n={i + 1} />
            ))}
          </ul>
        )}
      </main>

      <footer className="sl-picker__foot">
        <span>Stage is a headless demo built on the LearnHouse API.</span>
        <span className="sl-mono">Slides are generated from course content, never stored.</span>
      </footer>
    </div>
  );
}
