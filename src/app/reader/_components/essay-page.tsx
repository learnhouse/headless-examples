"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import ActivityBody from "@/components/lesson/activity-body";
import BackToDemos from "@/components/back-to-demos";
import { type EmbedColors, authorName, flattenCourse, formatDate } from "@/lib/api";
import { useActivity, useCourse } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Skel } from "./bits";
import { ArrowLeft, ArrowRight, Asterism, Check, Close, Focus } from "./icons";
import { ReaderSettings } from "./reader-settings";
import { NS, type Palette, TEXT_SIZES, essayMinutes, kindLabel, roman, useReadAt, usePrefs } from "./store";

const EMBED_COLORS: Record<Palette, EmbedColors> = {
  paper: { bgcolor: "FBFAF7", textcolor: "1C1917", accentcolor: "B45309", bordercolor: "E7E2DA" },
  sepia: { bgcolor: "F4ECD8", textcolor: "3B2F22", accentcolor: "A1520A", bordercolor: "DCCDAE" },
  night: { bgcolor: "15130F", textcolor: "E8E2D6", accentcolor: "E0A44C", bordercolor: "2E2A23" },
};

export default function EssayPage({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const router = useRouter();
  const { data: course } = useCourse(courseUuid);
  const { data: activity, error, loading } = useActivity(activityUuid);
  const { prefs } = usePrefs();
  const { isDone, markDone, toggleDone, setLastActivity, recordQuiz } = useProgress(NS);
  const { touch } = useReadAt();

  const [focus, setFocus] = useState(false);
  const [panel, setPanel] = useState(false);
  const chromeHidden = useHideOnScroll(panel);
  const bodyRef = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const flat = course ? flattenCourse(course) : [];
  const here = flat.findIndex((f) => f.activity.activity_uuid === activityUuid);
  const entry = here >= 0 ? flat[here] : null;
  const prev = here > 0 ? flat[here - 1] : null;
  const next = here >= 0 && here < flat.length - 1 ? flat[here + 1] : null;
  // Fetch the next essay early: its card shows a reading time, and the
  // click lands on a page that's already in memory.
  const { data: nextActivity } = useActivity(next?.activity.activity_uuid ?? null);

  const prevHref = prev ? `/reader/${courseUuid}/${prev.activity.activity_uuid}` : null;
  const nextHref = next ? `/reader/${courseUuid}/${next.activity.activity_uuid}` : null;
  const done = isDone(activityUuid);
  const minutes = essayMinutes(activity);
  const kind = activity ? kindLabel(activity.activity_type) : null;
  const byline = course?.authors.map(authorName).join(" & ");

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
    touch(courseUuid);
  }, [courseUuid, activityUuid, setLastActivity, touch]);

  // Reaching the end of the text marks the essay as read.
  useEffect(() => {
    const el = endRef.current;
    if (!el || !activity || done) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      // Ignore the moment before images load, when a long essay can
      // briefly fit the screen; a short one counts as read on sight.
      const fits = document.documentElement.scrollHeight <= window.innerHeight + 8;
      if (window.scrollY > 0 || fits) markDone(activityUuid);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [activity, done, activityUuid, markDone]);

  const toggleFocus = useCallback(() => setFocus((f) => !f), []);

  // Keyboard: J/→ next, K/← previous, F focus, Esc leaves focus mode.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO|IFRAME)$/.test(t.tagName))) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if ((key === "j" || key === "ArrowRight") && nextHref) {
        e.preventDefault();
        router.push(nextHref);
      } else if ((key === "k" || key === "ArrowLeft") && prevHref) {
        e.preventDefault();
        router.push(prevHref);
      } else if (key === "f") {
        e.preventDefault();
        setPanel(false);
        toggleFocus();
      } else if (key === "Escape" && focus) {
        setFocus(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, nextHref, prevHref, focus, toggleFocus]);

  useReadingLine(bodyRef, focus && !!activity);

  const style = {
    "--rd-size": `${TEXT_SIZES[prefs.size]}rem`,
    "--rd-measure": prefs.measure === "wide" ? "80ch" : "66ch",
  } as CSSProperties;

  return (
    <div className={`rd-essay${focus ? " is-focus" : ""}`} style={style}>
      <ReadingProgress target={bodyRef} />

      <header className={`rd-toolbar${chromeHidden ? " is-hidden" : ""}`} inert={focus}>
        <div className="rd-toolbar__left">
          <BackToDemos className="rd-back" />
          <Link href="/reader" className="rd-toolbar__brand">
            The Long Read
          </Link>
          {course && (
            <>
              <span className="rd-toolbar__sep" aria-hidden="true">
                /
              </span>
              <Link href={`/reader/${courseUuid}`} className="rd-toolbar__series">
                {course.name}
              </Link>
            </>
          )}
        </div>
        <div className="rd-toolbar__right">
          <ReaderSettings open={panel} onOpenChange={setPanel} onFocusMode={() => setFocus(true)} />
          <button
            type="button"
            className="rd-iconbtn"
            onClick={toggleFocus}
            aria-pressed={focus}
            aria-label="Focus mode"
            title="Focus mode (F)"
          >
            <Focus size={19} />
          </button>
        </div>
      </header>

      {focus && (
        <button type="button" className="rd-unfocus" onClick={() => setFocus(false)}>
          <Close size={14} />
          Exit focus <kbd>Esc</kbd>
        </button>
      )}

      <main id="main" className="rd-essay__main">
        <article ref={bodyRef} className="rd-essay__article" aria-busy={loading}>
          <header className="rd-essay__head">
            <p className="rd-kicker rd-kicker--accent">
              {entry ? (
                <>
                  Part {roman(entry.chapterIndex + 1)}
                  <span aria-hidden="true"> · </span>
                  {entry.chapter.name}
                </>
              ) : course ? (
                course.name
              ) : (
                <Skel w="10em" />
              )}
            </p>
            <h1 className="rd-essay__title">{activity ? activity.name : entry ? entry.activity.name : <Skel w="80%" />}</h1>
            <p className="rd-byline rd-essay__byline">
              {byline && (
                <>
                  By <span className="rd-byline__name">{byline}</span>
                </>
              )}
              {activity && (
                <>
                  {byline && <span aria-hidden="true"> · </span>}
                  <time dateTime={activity.update_date}>{formatDate(activity.update_date)}</time>
                  <span aria-hidden="true"> · </span>
                  {minutes !== null ? `${minutes} min read` : kind}
                </>
              )}
            </p>
            {entry && course && (
              <p className="rd-essay__series">
                Essay {here + 1} of {flat.length} in{" "}
                <Link href={`/reader/${courseUuid}`}>{course.name}</Link>
                {done && (
                  <span className="rd-essay__read">
                    <Check size={14} /> Read
                  </span>
                )}
              </p>
            )}
          </header>

          {error ? (
            <div className="rd-empty" role="alert">
              <h2>This essay didn&rsquo;t load</h2>
              <p>LearnHouse returned an error ({error}). Reload the page, or go back to the series.</p>
              <Link href={`/reader/${courseUuid}`} className="rd-button">
                Back to the series
              </Link>
            </div>
          ) : !activity ? (
            <EssaySkeleton />
          ) : (
            <ActivityBody
              activity={activity}
              orgUuid={course?.org_uuid ?? ""}
              courseUuid={courseUuid}
              embedColors={EMBED_COLORS[prefs.palette]}
              onQuiz={(q) => recordQuiz(`${activityUuid}:${q.quizId}`, q.correct, q.total)}
              className={`rd-prose${activity.activity_type === "TYPE_DYNAMIC" ? " rd-prose--text" : ""}`}
            />
          )}
          <div ref={endRef} className="rd-essay__end" aria-hidden="true" />
        </article>

        {activity && (
          <footer className="rd-essay__foot">
            <Asterism className="rd-asterism" />
            <div className="rd-readstate">
              {done ? (
                <>
                  <span className="rd-readstate__done">
                    <Check size={16} /> You&rsquo;ve read this essay
                  </span>
                  <button type="button" className="rd-textbtn" onClick={() => toggleDone(activityUuid)}>
                    Mark as unread
                  </button>
                </>
              ) : (
                <button type="button" className="rd-textbtn" onClick={() => markDone(activityUuid)}>
                  Mark as read
                </button>
              )}
            </div>

            {course &&
              (next && nextHref ? (
                <Link href={nextHref} className="rd-next">
                  <span className="rd-kicker">Next in this series</span>
                  <span className="rd-next__title">{next.activity.name}</span>
                  <span className="rd-next__meta">
                    Part {roman(next.chapterIndex + 1)} · {next.chapter.name}
                    <span aria-hidden="true"> · </span>
                    {kindLabel(next.activity.activity_type) ??
                      (nextActivity ? `${essayMinutes(nextActivity)} min read` : "…")}
                  </span>
                  <span className="rd-next__go" aria-hidden="true">
                    <ArrowRight size={20} />
                  </span>
                </Link>
              ) : (
                <div className="rd-next rd-next--last">
                  <span className="rd-kicker">End of the series</span>
                  <span className="rd-next__title">You&rsquo;ve reached the last essay of {course.name}.</span>
                  <span className="rd-next__links">
                    <Link href={`/reader/${courseUuid}`} className="rd-button rd-button--ghost">
                      Back to contents
                    </Link>
                    <Link href="/reader" className="rd-button">
                      Browse all series
                    </Link>
                  </span>
                </div>
              ))}

            {prev && prevHref && (
              <Link href={prevHref} className="rd-prev">
                <ArrowLeft size={15} />
                <span>
                  Previous: <span className="rd-prev__name">{prev.activity.name}</span>
                </span>
              </Link>
            )}

            <p className="rd-keys">
              <kbd>J</kbd> next · <kbd>K</kbd> previous · <kbd>F</kbd> focus mode
            </p>
          </footer>
        )}
      </main>
    </div>
  );
}

/* ───────────────────────── Scroll behaviour ───────────────────────── */

/** Toolbar hides while scrolling down and returns on any scroll up. */
function useHideOnScroll(pinned: boolean) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const check = () => {
      raf = 0;
      const y = window.scrollY;
      const delta = y - last;
      if (y < 96) {
        setHidden(false);
        last = y;
      } else if (Math.abs(delta) > 10) {
        setHidden(delta > 0);
        last = y;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return hidden && !pinned;
}

/** Thin bar at the top of the viewport. Writes to the DOM, no re-renders. */
function ReadingProgress({ target }: { target: RefObject<HTMLElement | null> }) {
  const track = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = target.current;
      if (!el || !fill.current || !track.current) return;
      const rect = el.getBoundingClientRect();
      const span = rect.height - window.innerHeight * 0.6;
      const p = span <= 0 ? 1 : Math.min(1, Math.max(0, -rect.top / span));
      fill.current.style.transform = `scaleX(${p})`;
      track.current.setAttribute("aria-valuenow", String(Math.round(p * 100)));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Images and embeds change the article's height as they load.
    const ro = new ResizeObserver(schedule);
    if (target.current) ro.observe(target.current);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target]);

  return (
    <div
      ref={track}
      className="rd-progress"
      role="progressbar"
      aria-label="Reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
    >
      <div ref={fill} className="rd-progress__fill" />
    </div>
  );
}

/**
 * In focus mode, the block under the reading line (40% down the viewport)
 * stays at full strength and the rest of the essay recedes.
 */
function useReadingLine(article: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const root = article.current?.querySelector(".lh-content");
    if (!enabled || !root) return;
    let current: Element | null = null;
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.4;
      let best: Element | null = null;
      let bestDist = Infinity;
      for (const child of Array.from(root.children)) {
        const r = child.getBoundingClientRect();
        const dist = r.top <= line && r.bottom >= line ? 0 : Math.min(Math.abs(r.top - line), Math.abs(r.bottom - line));
        if (dist < bestDist) {
          best = child;
          bestDist = dist;
        }
      }
      if (best !== current) {
        current?.classList.remove("is-current");
        best?.classList.add("is-current");
        current = best;
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    root.classList.add("is-dimmed");
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
      root.classList.remove("is-dimmed");
      current?.classList.remove("is-current");
    };
  }, [article, enabled]);
}

function EssaySkeleton() {
  return (
    <div className="rd-prose-skel" aria-label="Loading essay">
      {[100, 96, 88, 100, 72].map((w, i) => (
        <Skel key={i} w={`${w}%`} h="1.05em" />
      ))}
      <span className="rd-prose-skel__gap" />
      {[100, 92, 97, 60].map((w, i) => (
        <Skel key={i} w={`${w}%`} h="1.05em" />
      ))}
    </div>
  );
}
