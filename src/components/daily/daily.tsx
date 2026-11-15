"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowCounterClockwise,
  ArrowRight,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Fire,
  Lightning,
  X,
  XCircle,
} from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { LessonNodes } from "@/components/lesson/lesson-content";
import { isDoc, readingMinutes } from "@/lib/api";
import { useProgress } from "@/lib/progress";
import { type Check, type LessonRef, NS, checkFor, dayKey, slidesOf, useTodayKey, useTodaysCard } from "./model";

type Step = "intro" | "story" | "check" | "streak";

const longDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "narrow" });

export default function Daily() {
  const today = useTodayKey();
  const card = useTodaysCard(today);
  const progress = useProgress(NS);
  const log = (progress.state.extra.log as Record<string, string> | undefined) ?? {};
  const doneToday = !!(today && log[today]);

  const [step, setStep] = useState<Step | null>(null);
  const [slide, setSlide] = useState(0);
  const current: Step = step ?? (doneToday ? "streak" : "intro");

  const lesson = card.lesson;
  const slides = lesson ? slidesOf(card.content?.[lesson.activity.activity_uuid]) : [];
  const check = lesson && card.content ? checkFor(lesson, card.content, card.seed) : null;
  const detail = lesson ? card.content?.[lesson.activity.activity_uuid] : undefined;
  const lessonMinutes = detail && isDoc(detail.content) ? readingMinutes(detail.content) : 1;

  const finish = () => {
    if (!lesson || !today) return;
    progress.markDone(lesson.activity.activity_uuid);
    progress.setExtra("log", { ...log, [today]: lesson.activity.activity_uuid });
    setStep("streak");
  };

  return (
    <div className="dy-root">
      <a href="#main" className="dy-skip">
        Skip to content
      </a>
      <main id="main" className="dy-stage">
        <div className="dy-phone">
          {card.error ? (
            <div className="dy-screen dy-screen--center" role="alert">
              <Lightning size={40} weight="fill" className="dy-mark" aria-hidden="true" />
              <h1 className="dy-h1">Today&rsquo;s card didn&rsquo;t load</h1>
              <p className="dy-p">{card.error}. LearnHouse may be busy; pull to refresh or try again in a moment.</p>
            </div>
          ) : card.loading || !lesson || !today ? (
            <div className="dy-screen dy-screen--center" aria-busy="true">
              <Lightning size={40} weight="fill" className="dy-mark dy-pulse" aria-hidden="true" />
              <p className="dy-p">Picking today&rsquo;s card…</p>
            </div>
          ) : current === "intro" ? (
            <Intro
              today={today}
              lesson={lesson}
              slides={slides.length}
              minutes={lessonMinutes}
              hasCheck={!!check}
              streak={progress.streak}
              onStart={() => {
                setSlide(0);
                setStep("story");
              }}
            />
          ) : current === "story" ? (
            <Story
              lesson={lesson}
              slides={slides}
              index={slide}
              ctx={{
                orgUuid: lesson.course.org_uuid ?? "",
                courseUuid: lesson.course.course_uuid,
                activityUuid: lesson.activity.activity_uuid,
              }}
              onIndex={setSlide}
              onEnd={() => (check ? setStep("check") : finish())}
              onClose={() => setStep("intro")}
            />
          ) : current === "check" && check ? (
            <CheckScreen
              check={check}
              onResult={(ok) => progress.recordQuiz(`daily:${today}`, ok ? 1 : 0, 1)}
              onDone={finish}
              onBack={() => {
                setSlide(slides.length - 1);
                setStep("story");
              }}
            />
          ) : (
            <Streak
              today={today}
              lesson={lesson}
              days={progress.state.days}
              streak={progress.streak}
              result={progress.state.quizzes[`daily:${today}`]}
              onReplay={() => {
                setSlide(0);
                setStep("story");
              }}
            />
          )}
        </div>
      </main>
      {/* On phones the pill steps aside while a card is open. */}
      <BackToDemos className={`dy-demo-back${current === "story" || current === "check" ? " is-tucked" : ""}`} />
    </div>
  );
}

/* ───────── Intro ───────── */

function Intro({
  today,
  lesson,
  slides,
  minutes,
  hasCheck,
  streak,
  onStart,
}: {
  today: string;
  lesson: LessonRef;
  slides: number;
  minutes: number;
  hasCheck: boolean;
  streak: number;
  onStart: () => void;
}) {
  const [y, m, d] = today.split("-").map(Number);
  return (
    <div className="dy-screen dy-intro">
      <header className="dy-intro__top">
        <span className="dy-brand">
          <Lightning size={18} weight="fill" aria-hidden="true" /> Daily
        </span>
        <span className="dy-streakchip" aria-label={`${streak} day streak`}>
          <Fire size={16} weight="fill" aria-hidden="true" /> {streak}
        </span>
      </header>
      <div className="dy-intro__body">
        <p className="dy-date">{longDate.format(new Date(y, m - 1, d))}</p>
        <h1 className="dy-intro__title">{lesson.activity.name}</h1>
        <p className="dy-intro__from">
          {lesson.course.name} · {lesson.chapter.name}
        </p>
        <ul className="dy-intro__facts">
          <li>{slides} quick slides</li>
          {hasCheck && <li>1 question at the end</li>}
          <li>About {minutes} min</li>
        </ul>
      </div>
      <button type="button" className="dy-btn dy-btn--big" onClick={onStart} autoFocus>
        Start today&rsquo;s card <ArrowRight size={18} weight="bold" aria-hidden="true" />
      </button>
      <p className="dy-hint">Tap the right side to go forward, the left to go back. Arrow keys work too.</p>
    </div>
  );
}

/* ───────── Story ───────── */

function Story({
  lesson,
  slides,
  index,
  ctx,
  onIndex,
  onEnd,
  onClose,
}: {
  lesson: LessonRef;
  slides: ReturnType<typeof slidesOf>;
  index: number;
  ctx: { orgUuid: string; courseUuid: string; activityUuid: string };
  onIndex: (i: number) => void;
  onEnd: () => void;
  onClose: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const down = useRef<{ x: number; y: number } | null>(null);

  const next = () => (index >= slides.length - 1 ? onEnd() : onIndex(index + 1));
  const prev = () => index > 0 && onIndex(index - 1);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    bodyRef.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, video, audio")) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Tap left third to go back, the rest to go forward; horizontal swipes too.
  const onPointerDown = (e: PointerEvent) => {
    down.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = down.current;
    down.current = null;
    if (!start) return;
    if ((e.target as HTMLElement).closest("a, button, video, audio, iframe, input, img, .lh-flip")) return;
    if (window.getSelection()?.toString()) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) next();
      else prev();
      return;
    }
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return; // a scroll, not a tap
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width / 3) prev();
    else next();
  };

  return (
    <div className="dy-screen dy-story">
      <div className="dy-segs" role="progressbar" aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={index + 1} aria-label="Slides">
        {slides.map((_, i) => (
          <span key={i} className={`dy-seg${i < index ? " is-past" : i === index ? " is-now" : ""}`} />
        ))}
      </div>
      <header className="dy-story__head">
        <div className="dy-story__who">
          <span className="dy-avatar" aria-hidden="true">
            <Lightning size={14} weight="fill" />
          </span>
          <span>
            <strong>{lesson.activity.name}</strong>
            <span className="dy-story__sub">
              {index + 1} of {slides.length} · {lesson.course.name}
            </span>
          </span>
        </div>
        <button type="button" className="dy-iconbtn" onClick={onClose} aria-label="Close card">
          <X size={20} weight="bold" />
        </button>
      </header>
      <div
        className="dy-story__body"
        ref={bodyRef}
        tabIndex={-1}
        aria-live="polite"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div className="lh-content dy-slide" key={index}>
          <LessonNodes nodes={slides[index]} ctx={ctx} />
        </div>
      </div>
      <footer className="dy-story__foot">
        <button type="button" className="dy-iconbtn" onClick={prev} disabled={index === 0} aria-label="Previous slide">
          <CaretLeft size={20} weight="bold" />
        </button>
        <button type="button" className="dy-btn" onClick={next}>
          {index >= slides.length - 1 ? "Finish" : "Next"}
          <CaretRight size={18} weight="bold" aria-hidden="true" />
        </button>
      </footer>
    </div>
  );
}

/* ───────── Check ───────── */

function CheckScreen({
  check,
  onResult,
  onDone,
  onBack,
}: {
  check: Check;
  onResult: (ok: boolean) => void;
  onDone: () => void;
  onBack: () => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [flipped, setFlipped] = useState(false);

  if (check.kind === "flip") {
    return (
      <div className="dy-screen dy-check">
        <p className="dy-check__label">Quick recall</p>
        <h1 className="dy-check__q">{check.question}</h1>
        <p className="dy-check__from">From &ldquo;{check.from}&rdquo;. Say the answer in your head, then flip.</p>
        <button
          type="button"
          className={`dy-flip${flipped ? " is-flipped" : ""}`}
          onClick={() => setFlipped(true)}
          aria-live="polite"
        >
          {flipped ? check.answer : "Tap to flip"}
        </button>
        <div className="dy-check__actions">
          <button type="button" className="dy-btn dy-btn--ghost" onClick={onBack}>
            Back to slides
          </button>
          <button type="button" className="dy-btn" onClick={onDone} disabled={!flipped}>
            Done for today
          </button>
        </div>
      </div>
    );
  }

  const q = check.question;
  const multi = q.answers.filter((a) => a.correct).length > 1;
  const want = q.answers.filter((a) => a.correct).map((a) => a.answer_id).sort();
  const right = checked && want.length === picked.length && [...picked].sort().every((x, i) => x === want[i]);

  return (
    <div className="dy-screen dy-check">
      <p className="dy-check__label">One question</p>
      <h1 className="dy-check__q" id="dy-q">
        {q.question}
      </h1>
      <p className="dy-check__from">
        {multi ? "Select all that apply. " : ""}From &ldquo;{check.from}&rdquo;.
      </p>
      <div className="dy-answers" role={multi ? "group" : "radiogroup"} aria-labelledby="dy-q">
        {q.answers.map((a) => {
          const on = picked.includes(a.answer_id);
          const state = checked ? (a.correct ? " is-right" : on ? " is-wrong" : " is-dim") : on ? " is-on" : "";
          return (
            <button
              key={a.answer_id}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={on}
              disabled={checked}
              className={`dy-answer${state}`}
              onClick={() =>
                setPicked((p) =>
                  multi ? (p.includes(a.answer_id) ? p.filter((x) => x !== a.answer_id) : [...p, a.answer_id]) : [a.answer_id]
                )
              }
            >
              {checked && a.correct && <CheckCircle size={18} weight="fill" aria-hidden="true" />}
              {checked && on && !a.correct && <XCircle size={18} weight="fill" aria-hidden="true" />}
              <span>{a.answer}</span>
            </button>
          );
        })}
      </div>
      {checked && (
        <p className={`dy-verdict${right ? " is-right" : " is-wrong"}`} role="status">
          {right ? "Spot on." : "Not quite. The right answer is highlighted."}
        </p>
      )}
      <div className="dy-check__actions">
        {checked ? (
          <button type="button" className="dy-btn dy-btn--block" onClick={onDone} autoFocus>
            Done for today <ArrowRight size={18} weight="bold" aria-hidden="true" />
          </button>
        ) : (
          <>
            <button type="button" className="dy-btn dy-btn--ghost" onClick={onBack}>
              Back
            </button>
            <button
              type="button"
              className="dy-btn"
              disabled={!picked.length}
              onClick={() => {
                const ok = want.length === picked.length && [...picked].sort().every((x, i) => x === want[i]);
                setChecked(true);
                onResult(ok);
              }}
            >
              Check
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ───────── Streak ───────── */

function Streak({
  today,
  lesson,
  days,
  streak,
  result,
  onReplay,
}: {
  today: string;
  lesson: LessonRef;
  days: string[];
  streak: number;
  result?: { correct: number; total: number };
  onReplay: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const [y, m, d] = today.split("-").map(Number);
  const midnight = new Date(y, m - 1, d + 1).getTime();
  const left = Math.max(0, midnight - now);
  const hours = Math.floor(left / 3600000);
  const mins = Math.floor((left % 3600000) / 60000);

  // Daily's own log uses local days; the shared store keys days in UTC.
  // Showing both keeps a learner near midnight from losing a dot.
  const set = new Set(days);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(y, m - 1, d - 6 + i);
    const local = dayKey(date);
    const utc = date.toISOString().slice(0, 10);
    return { date, on: set.has(local) || set.has(utc) || local === today };
  });

  return (
    <div className="dy-screen dy-streak">
      <div className="dy-flame" aria-hidden="true">
        <Fire size={88} weight="fill" />
      </div>
      <p className="dy-streak__n">
        <strong>{Math.max(streak, 1)}</strong> day streak
      </p>
      <p className="dy-p">
        {streak > 1 ? "Keep it going tomorrow." : "Day one. Come back tomorrow to make it two."}
      </p>
      <ol className="dy-week" aria-label="Last seven days">
        {week.map((w) => (
          <li key={w.date.toISOString()} className={w.on ? "is-on" : ""}>
            <span className="dy-week__dot">{w.on && <CheckCircle size={18} weight="fill" aria-hidden="true" />}</span>
            <span className="dy-week__d" aria-hidden="true">
              {weekday.format(w.date)}
            </span>
            <span className="dy-sr">
              {longDate.format(w.date)}: {w.on ? "done" : "missed"}
            </span>
          </li>
        ))}
      </ol>
      <div className="dy-summary">
        <p className="dy-summary__k">Today&rsquo;s card</p>
        <p className="dy-summary__v">{lesson.activity.name}</p>
        <p className="dy-summary__s">
          {lesson.course.name}
          {result && ` · question ${result.correct === result.total ? "right" : "missed"}`}
        </p>
      </div>
      <p className="dy-next">
        Next card in {hours} h {mins} min
      </p>
      <button type="button" className="dy-btn dy-btn--ghost" onClick={onReplay}>
        <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" /> Read it again
      </button>
    </div>
  );
}
