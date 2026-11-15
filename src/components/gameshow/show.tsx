"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Cards,
  Check,
  Fire,
  Heart,
  HeartBreak,
  Play,
  Timer,
  Trophy,
  X,
} from "@phosphor-icons/react";
import { getThumbnailUrl, type Course } from "@/lib/api";
import { useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { useCorpora } from "@/components/cloze/kit/corpus";
import LessonSheet, { type SheetTarget } from "@/components/cloze/kit/lesson-sheet";
import { useQueryParam } from "@/components/cloze/kit/url";
import {
  LIVES,
  ROUND_LENGTH,
  SECONDS,
  buildPool,
  dealRound,
  multiplierFor,
  pointsFor,
  findTeaching,
  type ShowQuestion,
} from "./questions";

type Phase = "ready" | "question" | "reveal" | "over";

interface Result {
  q: ShowQuestion;
  chosen: string[];
  correct: boolean;
  timedOut: boolean;
  points: number;
  seconds: number;
}

interface Best {
  score: number;
  at: number;
}

const LETTERS = ["A", "B", "C", "D", "E"];

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

export default function QuizShow() {
  const [scope, setScope] = useQueryParam("course");
  const { data: list, error: listError, loading: listLoading } = useCourses();
  const courses = useMemo(() => list?.courses ?? [], [list]);

  if (!scope) {
    return <Lobby courses={courses} orgUuid={list?.orgUuid ?? ""} loading={listLoading} error={listError} onPick={setScope} />;
  }
  const ids = scope === "all" ? courses.map((c) => c.course_uuid) : [scope];
  const title = scope === "all" ? "All courses" : courses.find((c) => c.course_uuid === scope)?.name ?? "";
  return <Game key={scope} scope={scope} ids={ids.length ? ids : null} title={title} onExit={() => setScope(null)} />;
}

/* ───────────────────────── Lobby ───────────────────────── */

function Lobby({
  courses,
  orgUuid,
  loading,
  error,
  onPick,
}: {
  courses: Course[];
  orgUuid: string;
  loading: boolean;
  error: string | null;
  onPick: (scope: string) => void;
}) {
  const { state } = useProgress("gameshow");
  const best = (key: string) => (state.extra[`best:${key}`] as Best | undefined)?.score;

  return (
    <main id="main" className="gs-lobby">
      <header className="gs-marquee">
        <span className="gs-marquee__kicker">Tonight&apos;s round</span>
        <h1 className="gs-marquee__title">Quiz show</h1>
        <p className="gs-marquee__sub">
          Fifteen questions from real course quizzes and flashcards. Fifteen seconds each, three lives, and a
          multiplier for every streak.
        </p>
      </header>

      <section aria-labelledby="gs-pick" className="gs-pick">
        <h2 id="gs-pick" className="gs-pick__title">
          Pick your category
        </h2>
        {error && <p className="gs-note gs-note--error">Couldn&apos;t load the courses: {error}</p>}
        <ul className="gs-tiles">
          <li>
            <button type="button" className="gs-tile gs-tile--all" onClick={() => onPick("all")}>
              <span className="gs-tile__art gs-tile__art--all" aria-hidden>
                <Trophy size={40} weight="duotone" />
              </span>
              <span className="gs-tile__name">All courses</span>
              <span className="gs-tile__meta">{best("all") != null ? `Best ${best("all")!.toLocaleString()}` : "Mixed bag"}</span>
            </button>
          </li>
          {loading &&
            Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <div className="gs-tile gs-tile--skeleton" aria-hidden />
              </li>
            ))}
          {courses.map((c) => {
            const thumb = getThumbnailUrl(orgUuid, c.course_uuid, c.thumbnail_image);
            const b = best(c.course_uuid);
            return (
              <li key={c.course_uuid}>
                <button type="button" className="gs-tile" onClick={() => onPick(c.course_uuid)}>
                  <span className="gs-tile__art">
                    {thumb && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" loading="lazy" />
                    )}
                  </span>
                  <span className="gs-tile__name">{c.name}</span>
                  <span className="gs-tile__meta">{b != null ? `Best ${b.toLocaleString()}` : "Not played yet"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {loading && <p className="gs-note" role="status">Loading courses…</p>}
      </section>
    </main>
  );
}

/* ───────────────────────── Game ───────────────────────── */

function Game({
  scope,
  ids,
  title,
  onExit,
}: {
  scope: string;
  ids: string[] | null;
  title: string;
  onExit: () => void;
}) {
  const { data: corpora, error, loading, retry } = useCorpora(ids);
  const pool = useMemo(() => (corpora ? buildPool(corpora) : null), [corpora]);
  const progress = useProgress("gameshow");
  const bestKey = `best:${scope}`;
  const best = progress.state.extra[bestKey] as Best | undefined;
  const reduce = useReducedMotion();

  const [phase, setPhase] = useState<Phase>("ready");
  const [round, setRound] = useState<ShowQuestion[]>([]);
  const [i, setI] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [deadline, setDeadline] = useState(0);
  const [left, setLeft] = useState(SECONDS * 1000);
  const [final, setFinal] = useState<{ score: number; newBest: boolean; prevBest?: number } | null>(null);
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  const q = round[i];
  const last = results[results.length - 1];

  const start = useCallback(() => {
    if (!pool) return;
    setRound(dealRound(pool));
    setI(0);
    setLives(LIVES);
    setScore(0);
    setStreak(0);
    setResults([]);
    setPicked([]);
    setFinal(null);
    setLeft(SECONDS * 1000);
    setDeadline(Date.now() + SECONDS * 1000);
    setPhase("question");
  }, [pool]);

  const resolve = useCallback(
    (chosen: string[], timedOut: boolean) => {
      if (!q) return;
      const msLeft = Math.max(0, deadline - Date.now());
      const right = new Set(q.options.filter((o) => o.correct).map((o) => o.id));
      const correct = !timedOut && chosen.length === right.size && chosen.every((id) => right.has(id));
      const streakAfter = correct ? streak + 1 : 0;
      const points = correct ? pointsFor(Math.floor(msLeft / 1000), streakAfter) : 0;
      setStreak(streakAfter);
      setScore((s) => s + points);
      if (!correct) setLives((l) => l - 1);
      setLeft(msLeft);
      setResults((r) => [...r, { q, chosen, correct, timedOut, points, seconds: (SECONDS * 1000 - msLeft) / 1000 }]);
      setPhase("reveal");
    },
    [q, deadline, streak]
  );

  // Countdown. Pauses while the tab is hidden so a switched tab
  // doesn't cost a life.
  useEffect(() => {
    if (phase !== "question") return;
    let paused: number | null = null;
    const tick = window.setInterval(() => {
      if (paused != null) return;
      const ms = deadline - Date.now();
      if (ms <= 0) {
        window.clearInterval(tick);
        resolve([], true);
      } else setLeft(ms);
    }, 100);
    const onVis = () => {
      if (document.hidden) paused = Math.max(0, deadline - Date.now());
      else if (paused != null) {
        setDeadline(Date.now() + paused);
        paused = null;
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [phase, deadline, resolve]);

  const finish = useCallback(() => {
    const prev = best?.score;
    const newBest = score > 0 && (prev == null || score > prev);
    if (newBest) progress.setExtra(bestKey, { score, at: Date.now() } satisfies Best);
    const answered = results.length;
    progress.recordQuiz(`round:${scope}`, results.filter((r) => r.correct).length, answered);
    setFinal({ score, newBest, prevBest: prev });
    setPhase("over");
  }, [best, score, progress, bestKey, scope, results]);

  const next = useCallback(() => {
    if (lives <= 0 || i + 1 >= round.length) return finish();
    setI(i + 1);
    setPicked([]);
    setLeft(SECONDS * 1000);
    setDeadline(Date.now() + SECONDS * 1000);
    setPhase("question");
  }, [lives, i, round.length, finish]);

  const choose = useCallback(
    (id: string) => {
      if (phase !== "question" || !q) return;
      if (!q.multi) return resolve([id], false);
      setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    },
    [phase, q, resolve]
  );

  // Keyboard: 1–4 or A–D to answer, Enter to lock in a multi-answer.
  useEffect(() => {
    if (phase !== "question" || !q) return;
    const onKey = (e: KeyboardEvent) => {
      if (sheet || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      let n = -1;
      if (/^[1-5]$/.test(k)) n = Number(k) - 1;
      else if (/^[a-e]$/.test(k)) n = k.charCodeAt(0) - 97;
      if (n >= 0 && n < q.options.length) {
        e.preventDefault();
        choose(q.options[n].id);
      } else if (k === "enter" && q.multi && picked.length && (e.target as HTMLElement)?.tagName !== "BUTTON") {
        e.preventDefault();
        resolve(picked, false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, q, picked, choose, resolve, sheet]);

  const nextRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (phase === "reveal") nextRef.current?.focus();
    if (phase === "ready") startRef.current?.focus();
    if (phase === "question") questionRef.current?.focus();
  }, [phase, i, pool]);

  /* ── Loading / error ── */
  if (loading || !ids) {
    return (
      <main id="main" className="gs-stage gs-stage--center">
        <div className="gs-loader" role="status">
          <span className="gs-loader__bulbs" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          Setting up the studio: loading {ids && ids.length > 1 ? `${ids.length} courses` : "the course"}…
        </div>
      </main>
    );
  }
  if (error || !pool) {
    return (
      <main id="main" className="gs-stage gs-stage--center">
        <div className="gs-card gs-card--narrow">
          <h1 className="gs-h1">The studio is dark</h1>
          <p className="gs-note">Couldn&apos;t load the questions: {error}</p>
          <div className="gs-row">
            <button type="button" className="gs-btn gs-btn--primary" onClick={retry}>
              Try again
            </button>
            <button type="button" className="gs-btn" onClick={onExit}>
              Pick another course
            </button>
          </div>
        </div>
      </main>
    );
  }

  const courseTitle = title || corpora?.[0]?.course.name || "";

  /* ── Ready ── */
  if (phase === "ready") {
    const size = Math.min(ROUND_LENGTH, pool.questions.length);
    return (
      <main id="main" className="gs-stage gs-stage--center">
        <div className="gs-card gs-ready">
          <button type="button" className="gs-link" onClick={onExit}>
            <ArrowLeft size={14} weight="bold" aria-hidden /> Categories
          </button>
          <span className="gs-kicker">Category</span>
          <h1 className="gs-h1">{courseTitle}</h1>
          {pool.questions.length === 0 ? (
            <p className="gs-note">This course has no quizzes or flashcards to play with yet.</p>
          ) : (
            <>
              <p className="gs-ready__pool">
                {size} questions drawn from {pool.quizzes} quiz questions and {pool.cards} flashcards.
              </p>
              <ul className="gs-rules">
                <li>
                  <Timer size={22} weight="duotone" aria-hidden />
                  <span>
                    <strong>{SECONDS} seconds</strong> per question. Faster answers earn up to {SECONDS * 10} bonus points.
                  </span>
                </li>
                <li>
                  <Heart size={22} weight="fill" aria-hidden />
                  <span>
                    <strong>{LIVES} lives.</strong> A wrong answer or a timeout costs one.
                  </span>
                </li>
                <li>
                  <Fire size={22} weight="fill" aria-hidden />
                  <span>
                    <strong>Streaks multiply.</strong> 3 in a row ×2, 6 ×3, 10 ×4.
                  </span>
                </li>
                <li>
                  <Trophy size={22} weight="fill" aria-hidden />
                  <span>
                    <strong>Best score:</strong> {best ? best.score.toLocaleString() : "none yet"}
                  </span>
                </li>
              </ul>
              <button ref={startRef} type="button" className="gs-btn gs-btn--primary gs-btn--big" onClick={start}>
                <Play size={20} weight="fill" aria-hidden /> Start the round
              </button>
              <p className="gs-fine">
                Quiz questions are used exactly as the lesson wrote them. Flashcards become multiple choice, with other
                cards from the same course as the wrong answers. Keys 1–4 answer.
              </p>
            </>
          )}
        </div>
      </main>
    );
  }

  /* ── Game over ── */
  if (phase === "over" && final) {
    const right = results.filter((r) => r.correct).length;
    const longest = results.reduce(
      (acc, r) => {
        const run = r.correct ? acc.run + 1 : 0;
        return { run, max: Math.max(acc.max, run) };
      },
      { run: 0, max: 0 }
    ).max;
    const misses = results.filter((r) => !r.correct);
    const avg = results.length ? results.reduce((s, r) => s + r.seconds, 0) / results.length : 0;
    return (
      <main id="main" className="gs-stage">
        <section className="gs-final" aria-labelledby="gs-final-title">
          <span className="gs-kicker">{lives <= 0 ? "Out of lives" : "Round complete"}</span>
          <h1 id="gs-final-title" className="gs-final__label">
            Final score
          </h1>
          <p className="gs-final__score" aria-live="polite">
            <CountUp to={final.score} instant={reduce} />
          </p>
          {final.newBest ? (
            <p className="gs-final__best gs-final__best--new">
              <Trophy size={18} weight="fill" aria-hidden /> New best for {courseTitle}
              {final.prevBest != null && ` (was ${final.prevBest.toLocaleString()})`}
            </p>
          ) : (
            <p className="gs-final__best">
              Best for {courseTitle}: {(best?.score ?? 0).toLocaleString()}
            </p>
          )}
          <dl className="gs-stats">
            <div>
              <dt>Right</dt>
              <dd>
                {right}/{results.length}
              </dd>
            </div>
            <div>
              <dt>Longest streak</dt>
              <dd>{longest}</dd>
            </div>
            <div>
              <dt>Avg. answer</dt>
              <dd>{avg.toFixed(1)}s</dd>
            </div>
            <div>
              <dt>Lives left</dt>
              <dd>{Math.max(0, lives)}</dd>
            </div>
          </dl>
          <div className="gs-row gs-row--center">
            <button type="button" className="gs-btn gs-btn--primary" onClick={start}>
              <ArrowCounterClockwise size={18} weight="bold" aria-hidden /> Play again
            </button>
            <button type="button" className="gs-btn" onClick={onExit}>
              Change category
            </button>
          </div>
        </section>

        <section className="gs-review" aria-labelledby="gs-review-title">
          <h2 id="gs-review-title" className="gs-review__title">
            {misses.length ? `Review mistakes (${misses.length})` : "No mistakes this round"}
          </h2>
          {misses.length > 0 && (
            <ol className="gs-misses">
              {misses.map((r) => {
                const correct = r.q.options.filter((o) => o.correct).map((o) => o.text);
                const yours = r.q.options.filter((o) => r.chosen.includes(o.id)).map((o) => o.text);
                return (
                  <li key={r.q.id} className="gs-miss">
                    <p className="gs-miss__q">{r.q.prompt}</p>
                    <p className="gs-miss__line gs-miss__line--bad">
                      <X size={14} weight="bold" aria-hidden />
                      <span>
                        <span className="gs-sr">Your answer: </span>
                        {r.timedOut ? "Time ran out" : yours.join(", ") || "No answer"}
                      </span>
                    </p>
                    <p className="gs-miss__line gs-miss__line--good">
                      <Check size={14} weight="bold" aria-hidden />
                      <span>
                        <span className="gs-sr">Correct answer: </span>
                        {correct.join(", ")}
                      </span>
                    </p>
                    <MissSources q={r.q} onOpen={setSheet} />
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        <LessonSheet target={sheet} onClose={() => setSheet(null)} label="Review" />
      </main>
    );
  }

  if (!q) return null;

  /* ── Question / reveal ── */
  const revealed = phase === "reveal";
  const secs = Math.ceil(left / 1000);
  const frac = left / (SECONDS * 1000);
  const mult = multiplierFor(streak);
  const R = 34;
  const C = 2 * Math.PI * R;

  return (
    <main id="main" className="gs-stage">
      <header className="gs-hud">
        <div className="gs-hud__left">
          <button type="button" className="gs-link" onClick={onExit}>
            <ArrowLeft size={14} weight="bold" aria-hidden /> Leave
          </button>
          <span className="gs-hud__course">{courseTitle}</span>
        </div>
        <div className="gs-hud__lives" aria-label={`${lives} of ${LIVES} lives left`}>
          {Array.from({ length: LIVES }, (_, n) =>
            n < lives ? (
              <Heart key={n} size={22} weight="fill" className="gs-life" aria-hidden />
            ) : (
              <HeartBreak key={n} size={22} weight="duotone" className="gs-life gs-life--lost" aria-hidden />
            )
          )}
        </div>
        <div className="gs-hud__score">
          <span className="gs-hud__label">Score</span>
          <span key={score} className="gs-hud__num">
            {score.toLocaleString()}
          </span>
        </div>
      </header>

      <div className="gs-progress" aria-hidden>
        {round.map((r, n) => {
          const res = results[n];
          return (
            <span
              key={r.id}
              className={`gs-progress__pip${n === i ? " is-now" : ""}${res ? (res.correct ? " is-right" : " is-wrong") : ""}`}
            />
          );
        })}
      </div>

      <section className="gs-board" aria-labelledby="gs-q">
        <div className="gs-board__top">
          <span className="gs-qnum">
            Question {i + 1} <span>of {round.length}</span>
          </span>
          <div
            className={`gs-timer${secs <= 5 && !revealed ? " is-low" : ""}`}
            role="timer"
            aria-label={`${secs} seconds left`}
          >
            <svg viewBox="0 0 80 80" aria-hidden>
              <circle className="gs-timer__track" cx="40" cy="40" r={R} />
              <circle
                className="gs-timer__fill"
                cx="40"
                cy="40"
                r={R}
                strokeDasharray={C}
                strokeDashoffset={C * (1 - frac)}
              />
            </svg>
            <span className="gs-timer__num">{revealed ? Math.round(last?.seconds ?? 0) + "s" : secs}</span>
          </div>
          <span className={`gs-streak${streak >= 3 ? " is-hot" : ""}`}>
            <Fire size={18} weight="fill" aria-hidden /> {streak} in a row
            <b>×{mult}</b>
          </span>
        </div>

        <span className="gs-lead">
          {q.kind === "card" ? "Flashcard" : "Lesson quiz"} · {q.lead}
        </span>
        <h1 id="gs-q" className="gs-question" tabIndex={-1} ref={questionRef}>
          {q.prompt}
        </h1>

        <ul className={`gs-options gs-options--${q.options.length}`}>
          {q.options.map((o, n) => {
            const chosen = revealed ? last?.chosen.includes(o.id) : picked.includes(o.id);
            let state = "";
            if (revealed) state = o.correct ? " is-correct" : chosen ? " is-wrong" : " is-dim";
            else if (chosen) state = " is-picked";
            return (
              <li key={o.id}>
                <button
                  type="button"
                  className={`gs-option gs-option--${n}${state}`}
                  onClick={() => choose(o.id)}
                  disabled={revealed}
                  aria-pressed={q.multi ? !!chosen : undefined}
                >
                  <span className="gs-option__key" aria-hidden>
                    {LETTERS[n]}
                  </span>
                  <span className="gs-option__text">{o.text}</span>
                  {revealed && o.correct && <Check className="gs-option__mark" size={22} weight="bold" aria-label="Correct answer" />}
                  {revealed && !o.correct && chosen && <X className="gs-option__mark" size={22} weight="bold" aria-label="Your answer" />}
                </button>
              </li>
            );
          })}
        </ul>

        {q.multi && !revealed && (
          <div className="gs-lockin">
            <button
              type="button"
              className="gs-btn gs-btn--primary"
              disabled={!picked.length}
              onClick={() => resolve(picked, false)}
            >
              Lock in {picked.length ? `${picked.length} answer${picked.length > 1 ? "s" : ""}` : "answers"}
            </button>
          </div>
        )}

        {revealed && last && (
          <div
            className={`gs-reveal${last.correct ? " is-right" : " is-wrong"}`}
            role="status"
            aria-live="assertive"
          >
            <div className="gs-reveal__banner">
              {last.correct ? (
                <>
                  <span className="gs-reveal__word">Correct!</span>
                  <span className="gs-reveal__pts">+{last.points.toLocaleString()}</span>
                  {multiplierFor(streak) > 1 && <span className="gs-reveal__mult">×{multiplierFor(streak)} streak</span>}
                </>
              ) : (
                <>
                  <span className="gs-reveal__word">{last.timedOut ? "Time's up!" : "Not quite"}</span>
                  <span className="gs-reveal__pts">{lives > 0 ? `${lives} ${lives === 1 ? "life" : "lives"} left` : "No lives left"}</span>
                </>
              )}
            </div>
            <p className="gs-reveal__src">
              From <strong>{q.lesson.name}</strong> · {q.corpus.course.name}
            </p>
            <button ref={nextRef} type="button" className="gs-btn gs-btn--primary gs-btn--big" onClick={next}>
              {lives <= 0 || i + 1 >= round.length ? "See final score" : "Next question"}
              <ArrowRight size={18} weight="bold" aria-hidden />
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

function MissSources({ q, onOpen }: { q: ShowQuestion; onOpen: (t: SheetTarget) => void }) {
  const taught = useMemo(() => findTeaching(q), [q]);
  return (
    <div className="gs-miss__srcs">
      {taught && (
        <button
          type="button"
          className="gs-miss__src"
          onClick={() =>
            onOpen({
              corpus: q.corpus,
              lessonUuid: taught.lesson.uuid,
              highlight: taught.sentence,
              note: "Highlighted: the sentence sharing the most key words with the question and its answer.",
            })
          }
        >
          <BookOpenText size={16} aria-hidden />
          <span>
            Where it&apos;s taught: <strong>{taught.lesson.name}</strong>
            <span className="gs-miss__quote">&ldquo;{taught.sentence}&rdquo;</span>
          </span>
        </button>
      )}
      <button type="button" className="gs-miss__src gs-miss__src--quiet" onClick={() => onOpen({ corpus: q.corpus, lessonUuid: q.lesson.uuid })}>
        <Cards size={16} aria-hidden />
        <span>
          {q.kind === "card" ? "Flashcard from" : "Quiz from"}: <strong>{q.lesson.name}</strong>
          <span className="gs-miss__chap">
            {q.corpus.course.name} · {q.lesson.chapter}
          </span>
        </span>
      </button>
    </div>
  );
}

function CountUp({ to, instant }: { to: number; instant: boolean }) {
  const [n, setN] = useState(instant ? to : 0);
  useEffect(() => {
    if (instant) return;
    let raf = 0;
    const t0 = performance.now();
    const dur = Math.min(1600, 400 + to / 4);
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, instant]);
  return <>{(instant ? to : n).toLocaleString()}</>;
}
