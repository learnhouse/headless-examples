"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { type ActivityDetail, type CourseStructure, getThumbnailUrl } from "@/lib/api";
import { fetchJson, useCourse, useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import BackToDemos from "@/components/back-to-demos";
import { PROGRESS_NS, buildDeck, deckKey, type Slide } from "./deck";
import { createClock } from "./clock";
import { ScaledStage, SlideView, type SlideEnv } from "./stage";
import { Overview, Shortcuts, SpeakerView } from "./overlays";
import {
  IconExpand,
  IconGrid,
  IconKeyboard,
  IconNext,
  IconPrev,
  IconShrink,
  IconSpeaker,
} from "./icons";

/* ───────────────────────── Loader ───────────────────────── */

export default function Presenter({ courseUuid }: { courseUuid: string }) {
  const [attempt, setAttempt] = useState(0);
  return <DeckLoader key={attempt} courseUuid={courseUuid} onRetry={() => setAttempt((a) => a + 1)} />;
}

function DeckLoader({ courseUuid, onRetry }: { courseUuid: string; onRetry: () => void }) {
  const course = useCourse(courseUuid);
  const content = useCourseContent(courseUuid);
  const complete = useCompleteContent(course.data, content.data);

  const error = course.error || content.error;
  if (error) {
    return (
      <div className="sl-deck sl-deck--state">
        <BackToDemos className="sl-back" />
        <div className="sl-state" role="alert">
          <p className="sl-kicker">
            <span className="sl-kicker__text">Deck unavailable</span>
          </p>
          <h1 className="sl-state__title">This course didn&apos;t load.</h1>
          <p className="sl-state__text">
            LearnHouse took too long to answer or refused the request. Try again, or pick another
            deck.
          </p>
          <p className="sl-state__detail sl-mono">{error}</p>
          <div className="sl-state__actions">
            <button type="button" className="sl-btn sl-btn--primary" onClick={onRetry}>
              Try again
            </button>
            <Link href="/slides" className="sl-btn">
              All decks
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!course.data || !content.data || !complete) {
    const missing = course.data && content.data ? missingActivities(course.data, content.data).length : 0;
    return <DeckSkeleton course={course.data} filling={missing} />;
  }

  return <Deck course={course.data} content={complete} />;
}

function missingActivities(course: CourseStructure, content: Record<string, ActivityDetail>) {
  return course.chapters
    .flatMap((c) => c.activities.map((a) => a.activity_uuid))
    .filter((uuid) => !content[uuid]);
}

/**
 * The bulk /content call skips lessons the API was too slow to return.
 * Fetch those one by one before the deck is built, so slide numbers stay
 * stable once you start presenting. Gives up after 25s; anything still
 * missing becomes a slide that loads itself when shown.
 */
function useCompleteContent(
  course: CourseStructure | null,
  content: Record<string, ActivityDetail> | null
) {
  const [filled, setFilled] = useState<{
    from: Record<string, ActivityDetail>;
    map: Record<string, ActivityDetail>;
  } | null>(null);

  useEffect(() => {
    if (!course || !content) return;
    let alive = true;
    const queue = missingActivities(course, content);
    const extra: Record<string, ActivityDetail> = {};
    const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length && alive) {
        const uuid = queue.shift()!;
        try {
          extra[uuid] = await fetchJson<ActivityDetail>(`/api/activities/${uuid}`);
        } catch {
          // Left out: the slide fetches it again when shown.
        }
      }
    });
    let timer = 0;
    const timeout = new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, 25_000);
    });
    Promise.race([Promise.all(workers), timeout]).then(() => {
      if (alive) setFilled({ from: content, map: { ...content, ...extra } });
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [course, content]);

  return filled && filled.from === content ? filled.map : null;
}

function DeckSkeleton({ course, filling }: { course: CourseStructure | null; filling: number }) {
  const lessons = course?.chapters.reduce((n, c) => n + c.activities.length, 0) ?? 0;
  return (
    <div className="sl-deck sl-deck--state" aria-busy="true">
      <BackToDemos className="sl-back" />
      <div className="sl-state sl-state--loading" role="status">
        <p className="sl-kicker">
          <span className="sl-kicker__dot sl-kicker__dot--pulse" aria-hidden="true" />
          <span className="sl-kicker__text">Building the deck</span>
        </p>
        {course ? (
          <h1 className="sl-state__title">{course.name}</h1>
        ) : (
          <span className="sl-skel sl-skel--title" aria-hidden="true" />
        )}
        <p className="sl-state__text">
          {filling
            ? `Almost there: fetching ${filling} ${filling === 1 ? "lesson" : "lessons"} LearnHouse was slow to return.`
            : course
            ? `Reading ${lessons} ${lessons === 1 ? "lesson" : "lessons"} from LearnHouse and laying them out as slides. The first load of a big course takes a few seconds.`
            : "Fetching the course outline from LearnHouse."}
        </p>
        <div className="sl-loadbar" aria-hidden="true">
          <span />
        </div>
        {course && course.chapters.length > 0 && (
          <ol className="sl-state__parts">
            {course.chapters.map((c, i) => (
              <li key={c.chapter_uuid} style={{ animationDelay: `${i * 120}ms` }}>
                <span className="sl-mono sl-accent">{String(i + 1).padStart(2, "0")}</span>
                {c.name}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Deck ───────────────────────── */

type Overlay = "overview" | "help" | null;

function slideFromHash(total: number): number {
  if (typeof window === "undefined") return 0;
  const n = parseInt(window.location.hash.replace("#", ""), 10);
  return Number.isFinite(n) ? Math.min(Math.max(n - 1, 0), total - 1) : 0;
}

function Deck({
  course,
  content,
}: {
  course: CourseStructure;
  content: Record<string, ActivityDetail>;
}) {
  const slides = useMemo<Slide[]>(() => buildDeck(course, content), [course, content]);
  const total = slides.length;
  const orgUuid = course.org_uuid || "";
  const env = useMemo<SlideEnv>(
    () => ({
      orgUuid,
      courseUuid: course.course_uuid,
      cover: getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image),
      totalParts: course.chapters.length,
    }),
    [orgUuid, course]
  );

  const [index, setIndex] = useState(() => slideFromHash(total));
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [speaker, setSpeaker] = useState(false);
  const [idle, setIdle] = useState(false);
  const [jump, setJump] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [clock] = useState(createClock);
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { setExtra } = useProgress(PROGRESS_NS);

  const slide = slides[index];
  const go = useCallback((i: number) => setIndex(Math.min(Math.max(i, 0), total - 1)), [total]);
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, total - 1)), [total]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else root.current?.requestFullscreen?.().catch(() => {});
  }, []);

  // Timer runs from the moment the deck opens.
  useEffect(() => {
    clock.start();
    return () => clock.dispose();
  }, [clock]);

  // URL hash ⇄ slide, plus "resume where you left off" in the picker.
  useEffect(() => {
    const hash = `#${index + 1}`;
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
    setExtra(deckKey(course.course_uuid), { slide: index + 1, total, at: Date.now() });
  }, [index, total, course.course_uuid, setExtra]);

  useEffect(() => {
    const onHash = () => setIndex(slideFromHash(total));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [total]);

  // Fullscreen state follows the browser (Esc exits natively).
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement);
    const supported = () => setCanFullscreen(!!document.fullscreenEnabled);
    document.addEventListener("fullscreenchange", sync);
    const t = window.setTimeout(supported, 0);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.clearTimeout(t);
    };
  }, []);

  // Chrome fades after 2s without the mouse.
  useEffect(() => {
    let t = window.setTimeout(() => setIdle(true), 2000);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), 2000);
    };
    window.addEventListener("mousemove", wake);
    window.addEventListener("pointerdown", wake);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("mousemove", wake);
      window.removeEventListener("pointerdown", wake);
    };
  }, []);

  // Typed slide number expires if Enter never comes.
  useEffect(() => {
    if (!jump) return;
    const t = window.setTimeout(() => setJump(""), 2500);
    return () => window.clearTimeout(t);
  }, [jump]);

  // Keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      const onControl = !!target?.closest("button, a, summary");
      // Some layouts report Shift+/ as "/" rather than "?".
      const key = e.key === "/" && e.shiftKey ? "?" : e.key;

      if (overlay) {
        if (key === "Escape" || (key.toLowerCase() === "o" && overlay === "overview") || (key === "?" && overlay === "help")) {
          e.preventDefault();
          setOverlay(null);
        }
        return;
      }

      if (/^[0-9]$/.test(key)) {
        e.preventDefault();
        setJump((j) => (j + key).replace(/^0+/, "").slice(0, 4));
        return;
      }

      switch (key) {
        case "Enter":
          if (jump) {
            e.preventDefault();
            go(parseInt(jump, 10) - 1);
            setJump("");
          }
          return;
        case "Backspace":
          if (jump) {
            e.preventDefault();
            setJump((j) => j.slice(0, -1));
          }
          return;
        case "ArrowRight":
        case "PageDown":
          e.preventDefault();
          next();
          return;
        case "ArrowLeft":
        case "PageUp":
          e.preventDefault();
          prev();
          return;
        case " ":
          if (onControl) return; // let Space press the focused button
          e.preventDefault();
          if (e.shiftKey) prev();
          else next();
          return;
        case "Home":
          e.preventDefault();
          go(0);
          return;
        case "End":
          e.preventDefault();
          go(total - 1);
          return;
        case "Escape":
          if (jump) setJump("");
          else if (speaker) setSpeaker(false);
          return;
        case "?":
          e.preventDefault();
          setOverlay("help");
          return;
      }

      switch (key.toLowerCase()) {
        case "f":
          e.preventDefault();
          toggleFullscreen();
          return;
        case "o":
          e.preventDefault();
          setOverlay("overview");
          return;
        case "s":
          e.preventDefault();
          setSpeaker((s) => !s);
          return;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay, jump, speaker, total, go, next, prev, toggleFullscreen]);

  const onTouchStart = (e: TouchEvent) => {
    touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) next();
      else prev();
    }
  };

  const percent = total > 1 ? (index / (total - 1)) * 100 : 100;
  const label = `Slide ${index + 1} of ${total}: ${slide.title}`;

  return (
    <div
      ref={root}
      className={`sl-deck${idle && !overlay ? " is-idle" : ""}${speaker ? " is-speaker" : ""}`}
    >
      <BackToDemos className="sl-back sl-chrome" />
      <div className="sl-topbar sl-chrome">
        <span className="sl-topbar__course">{course.name}</span>
        <Link href="/slides" className="sl-topbar__exit">
          All decks
        </Link>
      </div>

      <main className="sl-viewport" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <h1 className="sl-visually-hidden">{course.name}</h1>
        {speaker ? (
          <SpeakerView slides={slides} index={index} env={env} clock={clock} />
        ) : (
          <ScaledStage className="sl-main-stage" label={label}>
            <div key={slide.key} className="sl-anim" role="group" aria-roledescription="slide" aria-label={label}>
              <SlideView slide={slide} env={env} />
            </div>
          </ScaledStage>
        )}
        {!speaker && (
          <div className="sl-caption" aria-hidden="true">
            <p className="sl-caption__where">
              {slide.chapterIndex >= 0 && (
                <span className="sl-accent">{String(slide.chapterIndex + 1).padStart(2, "0")}</span>
              )}
              {slide.chapterName}
            </p>
            <p className="sl-caption__title">{slide.title}</p>
            <p className="sl-caption__hint">Swipe to change slides. Turn your phone sideways for a bigger stage.</p>
          </div>
        )}
      </main>

      <footer className="sl-footer sl-chrome">
        <div className="sl-footer__where">
          {slide.chapterIndex >= 0 && (
            <span className="sl-mono sl-accent">{String(slide.chapterIndex + 1).padStart(2, "0")}</span>
          )}
          <span className="sl-footer__chapter">{slide.chapterName}</span>
        </div>
        <nav className="sl-controls" aria-label="Deck controls">
          <button type="button" className="sl-icon-btn" onClick={prev} disabled={index === 0} aria-label="Previous slide">
            <IconPrev />
          </button>
          <span className="sl-counter sl-mono" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
            <span className="sl-counter__of"> / {String(total).padStart(2, "0")}</span>
          </span>
          <button
            type="button"
            className="sl-icon-btn"
            onClick={next}
            disabled={index === total - 1}
            aria-label="Next slide"
          >
            <IconNext />
          </button>
          <span className="sl-controls__rule" aria-hidden="true" />
          <button
            type="button"
            className="sl-icon-btn"
            onClick={() => setOverlay("overview")}
            aria-label="Overview (O)"
            title="Overview (O)"
          >
            <IconGrid />
          </button>
          <button
            type="button"
            className={`sl-icon-btn${speaker ? " is-on" : ""}`}
            onClick={() => setSpeaker((s) => !s)}
            aria-pressed={speaker}
            aria-label="Speaker view (S)"
            title="Speaker view (S)"
          >
            <IconSpeaker />
          </button>
          {canFullscreen && (
            <button
              type="button"
              className="sl-icon-btn"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
              title={fullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"}
            >
              {fullscreen ? <IconShrink /> : <IconExpand />}
            </button>
          )}
          <button
            type="button"
            className="sl-icon-btn sl-hide-mobile"
            onClick={() => setOverlay("help")}
            aria-label="Keyboard shortcuts (?)"
            title="Keyboard shortcuts (?)"
          >
            <IconKeyboard />
          </button>
        </nav>
      </footer>

      <div
        className="sl-progress"
        role="progressbar"
        aria-label="Deck progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index + 1}
      >
        <span style={{ transform: `scaleX(${percent / 100})` }} />
      </div>

      {jump && (
        <div className="sl-jump" role="status">
          <span className="sl-jump__label">Go to slide</span>
          <span className="sl-jump__num sl-mono">{jump}</span>
          <kbd>Enter</kbd>
        </div>
      )}

      {overlay === "overview" && (
        <Overview
          slides={slides}
          current={index}
          env={env}
          onJump={(i) => {
            go(i);
            setOverlay(null);
          }}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === "help" && <Shortcuts onClose={() => setOverlay(null)} />}

      <p className="sl-visually-hidden" aria-live="polite">
        {label}
      </p>
    </div>
  );
}
