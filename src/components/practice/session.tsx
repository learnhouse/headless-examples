"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ActivityDetail } from "@/lib/api";
import ActivityBody from "@/components/lesson/activity-body";
import {
  type CardItem,
  type PracticeItem,
  type QuizItem,
  isCorrectPick,
  plural,
} from "./items";
import {
  type Grade,
  INTERVAL_DAYS,
  schedule,
  usePractice,
} from "./leitner";
import { Icon, Kbd, KindTag, Ring, TopBar } from "./ui";

export interface SourceRef {
  activity: ActivityDetail;
  orgUuid: string;
  courseUuid: string;
  chapterName: string;
}

interface Result {
  item: PracticeItem;
  correct: boolean;
  before: number;
  after: number;
}

type Phase = "ask" | "reveal";

export default function SessionRunner({
  items,
  title,
  modeLabel,
  exitHref,
  exitLabel,
  courseUuid,
  sourceFor,
  onAnotherRound,
}: {
  /** Frozen at mount: later changes to the prop are ignored. */
  items: PracticeItem[];
  title: string;
  modeLabel: string;
  exitHref: string;
  exitLabel: string;
  /** Set for single-deck sessions, to remember the last session. */
  courseUuid?: string;
  sourceFor: (activityUuid: string) => SourceRef | null;
  onAnotherRound: () => void;
}) {
  const { boxes, grade, recordQuiz, saveLastSession } = usePractice();
  const [queue, setQueue] = useState(items);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("ask");
  const [picked, setPicked] = useState<string[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [panel, setPanel] = useState<{ activityUuid: string; anchor?: string } | null>(null);
  const [announce, setAnnounce] = useState("");

  const startedAt = useRef(0);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const gradeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    startedAt.current = Date.now();
  }, [queue]);

  const item = queue[index] as PracticeItem | undefined;
  const done = elapsed !== null;

  // Move focus with the session so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (done) return;
    if (phase === "ask") promptRef.current?.focus({ preventScroll: true });
    else if (item?.kind === "quiz") continueRef.current?.focus({ preventScroll: true });
    else gradeRef.current?.focus({ preventScroll: true });
  }, [index, phase, done, item?.kind]);

  const record = useCallback(
    (it: PracticeItem, g: Grade) => {
      const { before, after } = grade(it, g);
      const r: Result = { item: it, correct: g !== "again", before, after };
      const next = [...results, r];
      setResults(next);
      const same = next.filter((x) => x.item.activityUuid === it.activityUuid);
      recordQuiz(it.activityUuid, same.filter((x) => x.correct).length, same.length);
      return next;
    },
    [grade, results, recordQuiz]
  );

  const advance = useCallback(
    (all: Result[]) => {
      if (index + 1 >= queue.length) {
        setElapsed(Date.now() - startedAt.current);
        if (courseUuid) {
          saveLastSession(courseUuid, {
            at: Date.now(),
            correct: all.filter((r) => r.correct).length,
            total: all.length,
          });
        }
        return;
      }
      setIndex(index + 1);
      setPhase("ask");
      setPicked([]);
    },
    [index, queue.length, courseUuid, saveLastSession]
  );

  const check = useCallback(
    (ids: string[]) => {
      if (!item || item.kind !== "quiz" || phase !== "ask" || ids.length === 0) return;
      const ok = isCorrectPick(item, ids);
      record(item, ok ? "good" : "again");
      setPhase("reveal");
      const right = item.answers.filter((a) => a.correct).map((a) => a.answer);
      setAnnounce(ok ? "Correct." : `Not quite. Correct answer: ${right.join(", ")}.`);
    },
    [item, phase, record]
  );

  const pick = useCallback(
    (answerId: string) => {
      if (!item || item.kind !== "quiz" || phase !== "ask") return;
      if (!item.multi) {
        setPicked([answerId]);
        check([answerId]);
        return;
      }
      setPicked((p) => (p.includes(answerId) ? p.filter((x) => x !== answerId) : [...p, answerId]));
    },
    [item, phase, check]
  );

  const flip = useCallback(() => {
    if (!item || item.kind === "quiz" || phase !== "ask") return;
    setPhase("reveal");
    setAnnounce(`Answer: ${item.back}`);
  }, [item, phase]);

  const gradeCard = useCallback(
    (g: Grade) => {
      if (!item || item.kind === "quiz" || phase !== "reveal") return;
      advance(record(item, g));
    },
    [item, phase, record, advance]
  );

  const openSource = useCallback((activityUuid: string, anchor?: string) => {
    opener.current = document.activeElement as HTMLElement | null;
    setPanel({ activityUuid, anchor });
  }, []);

  const closeSource = useCallback(() => {
    setPanel(null);
    opener.current?.focus({ preventScroll: true });
  }, []);

  const restart = useCallback((next: PracticeItem[]) => {
    setQueue(next);
    setIndex(0);
    setPhase("ask");
    setPicked([]);
    setResults([]);
    setElapsed(null);
  }, []);

  /* Keyboard: 1–9 pick answers / grade cards, Space flips, Enter checks or continues. */
  useEffect(() => {
    if (done || panel || !item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable='true']")) return;
      const onControl = !!t.closest("button, a, summary");
      const isEnter = e.key === "Enter";
      const isSpace = e.key === " ";

      if (item.kind === "quiz") {
        if (phase === "ask") {
          const n = Number(e.key);
          if (n >= 1 && n <= item.answers.length) {
            e.preventDefault();
            pick(item.answers[n - 1].answer_id);
          } else if (isEnter && !onControl && item.multi) {
            e.preventDefault();
            check(picked);
          }
        } else if ((isEnter || isSpace || e.key === "ArrowRight") && !onControl) {
          e.preventDefault();
          advance(results);
        }
        return;
      }

      if (phase === "ask") {
        if ((isSpace || isEnter) && !onControl) {
          e.preventDefault();
          flip();
        }
      } else {
        const g = ({ "1": "again", "2": "good", "3": "easy" } as Record<string, Grade>)[e.key];
        if (g) {
          e.preventDefault();
          gradeCard(g);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, panel, item, phase, picked, results, pick, check, flip, gradeCard, advance]);

  const source = panel ? sourceFor(panel.activityUuid) : null;
  const progress = queue.length ? (index + (phase === "reveal" ? 1 : 0)) / queue.length : 0;

  return (
    <div className="pr-page pr-page--session">
      <TopBar>
        <Link href={exitHref} className="pr-back">
          <Icon.X size={15} /> {exitLabel}
        </Link>
      </TopBar>

      {!done && item && (
        <main className="pr-session" id="main">
          <div className="pr-session__bar">
            <div
              className="pr-progress"
              role="progressbar"
              aria-label="Session progress"
              aria-valuemin={0}
              aria-valuemax={queue.length}
              aria-valuenow={index + (phase === "reveal" ? 1 : 0)}
            >
              <div className="pr-progress__fill" style={{ transform: `scaleX(${progress})` }} />
            </div>
            <p className="pr-session__count">
              <span className="pr-session__title">{title}</span>
              <span>
                {modeLabel} · <b>{index + 1}</b> / {queue.length}
              </span>
            </p>
          </div>

          {item.kind === "quiz" ? (
            <QuizCard
              key={`${item.id}#${index}`}
              item={item}
              phase={phase}
              picked={picked}
              promptRef={promptRef}
              continueRef={continueRef}
              onPick={pick}
              onCheck={() => check(picked)}
              onContinue={() => advance(results)}
              onSource={() => openSource(item.activityUuid)}
              lastResult={phase === "reveal" ? results[results.length - 1] : undefined}
            />
          ) : (
            <FlashCard
              key={`${item.id}#${index}`}
              item={item}
              phase={phase}
              box={boxes[item.id]?.b ?? 0}
              promptRef={promptRef}
              gradeRef={gradeRef}
              onFlip={flip}
              onGrade={gradeCard}
              onSource={() => openSource(item.activityUuid, item.anchor)}
            />
          )}

          <p className="pr-shortcuts" aria-hidden="true">
            {item.kind === "quiz" ? (
              phase === "ask" ? (
                <>
                  <Kbd>1</Kbd>–<Kbd>{Math.min(9, item.answers.length)}</Kbd> pick
                  {item.multi && (
                    <>
                      {" "}
                      · <Kbd>Enter</Kbd> check
                    </>
                  )}
                </>
              ) : (
                <>
                  <Kbd>Enter</Kbd> continue
                </>
              )
            ) : phase === "ask" ? (
              <>
                <Kbd>Space</Kbd> reveal
              </>
            ) : (
              <>
                <Kbd>1</Kbd> again · <Kbd>2</Kbd> good · <Kbd>3</Kbd> easy
              </>
            )}
          </p>
        </main>
      )}

      {done && (
        <Summary
          results={results}
          elapsed={elapsed}
          title={title}
          exitHref={exitHref}
          exitLabel={exitLabel}
          onReview={(uuid) => openSource(uuid)}
          onMistakes={() => restart(results.filter((r) => !r.correct).map((r) => r.item))}
          onAnotherRound={onAnotherRound}
        />
      )}

      <div className="pr-sr" aria-live="polite" role="status">
        {announce}
      </div>

      {panel && source && (
        <SourcePanel source={source} anchor={panel.anchor} onClose={closeSource} />
      )}
    </div>
  );
}

function inDays(d: number): string {
  return d <= 1 ? "tomorrow" : `in ${d} days`;
}

/* ───────────────────────── Quiz card ───────────────────────── */

function QuizCard({
  item,
  phase,
  picked,
  promptRef,
  continueRef,
  onPick,
  onCheck,
  onContinue,
  onSource,
  lastResult,
}: {
  item: QuizItem;
  phase: Phase;
  picked: string[];
  promptRef: React.RefObject<HTMLHeadingElement | null>;
  continueRef: React.RefObject<HTMLButtonElement | null>;
  onPick: (id: string) => void;
  onCheck: () => void;
  onContinue: () => void;
  onSource: () => void;
  lastResult?: Result;
}) {
  const revealed = phase === "reveal";
  return (
    <article className={`pr-card pr-card--quiz${revealed ? " is-revealed" : ""}`}>
      <header className="pr-card__head">
        <KindTag kind="quiz" />
        {item.multi && <span className="pr-card__hint">Select all that apply</span>}
      </header>
      <h1 className="pr-card__prompt" ref={promptRef} tabIndex={-1}>
        {item.prompt}
      </h1>
      <div className="pr-answers" role="group" aria-label="Answers">
        {item.answers.map((a, i) => {
          const on = picked.includes(a.answer_id);
          const state = revealed ? (a.correct ? "is-correct" : on ? "is-wrong" : "is-dim") : on ? "is-on" : "";
          return (
            <button
              key={a.answer_id}
              type="button"
              className={`pr-answer ${state}`}
              aria-pressed={on}
              disabled={revealed}
              onClick={() => onPick(a.answer_id)}
            >
              <span className="pr-answer__key" aria-hidden="true">
                {revealed && a.correct ? <Icon.Check size={14} /> : revealed && on ? <Icon.X size={14} /> : i + 1}
              </span>
              <span className="pr-answer__text">{a.answer}</span>
              {revealed && a.correct && <span className="pr-sr">(correct answer)</span>}
              {revealed && on && !a.correct && <span className="pr-sr">(your answer)</span>}
            </button>
          );
        })}
      </div>

      {!revealed && item.multi && (
        <div className="pr-card__actions">
          <button type="button" className="pr-btn pr-btn--primary" disabled={picked.length === 0} onClick={onCheck}>
            Check answer
          </button>
        </div>
      )}

      {revealed && lastResult && (
        <footer className={`pr-feedback ${lastResult.correct ? "is-right" : "is-wrong"}`}>
          <div className="pr-feedback__verdict">
            <span className="pr-feedback__icon" aria-hidden="true">
              {lastResult.correct ? <Icon.Check size={16} /> : <Icon.X size={16} />}
            </span>
            <div>
              <p className="pr-feedback__title">{lastResult.correct ? "Correct" : "Not quite"}</p>
              <p className="pr-feedback__box">
                {lastResult.correct
                  ? `Box ${lastResult.after} · next review ${inDays(INTERVAL_DAYS[lastResult.after])}.`
                  : "Back to box 1 · it comes back today."}
              </p>
            </div>
          </div>
          <div className="pr-feedback__actions">
            <button type="button" className="pr-source" onClick={onSource}>
              <Icon.Book size={14} />
              <span>
                From: <b>{item.lessonName}</b>
              </span>
            </button>
            <button type="button" ref={continueRef} className="pr-btn pr-btn--primary" onClick={onContinue}>
              Continue <Icon.Arrow size={15} />
            </button>
          </div>
        </footer>
      )}
    </article>
  );
}

/* ───────────────────────── Flashcard ───────────────────────── */

function FlashCard({
  item,
  phase,
  box,
  promptRef,
  gradeRef,
  onFlip,
  onGrade,
  onSource,
}: {
  item: CardItem;
  phase: Phase;
  box: number;
  promptRef: React.RefObject<HTMLHeadingElement | null>;
  gradeRef: React.RefObject<HTMLButtonElement | null>;
  onFlip: () => void;
  onGrade: (g: Grade) => void;
  onSource: () => void;
}) {
  const revealed = phase === "reveal";
  const preview = (g: Grade) => {
    if (g === "again") return "Today";
    const b = schedule(box ? { b: box, d: 0, c: "", n: 0, l: 0 } : undefined, g, "", 0).b;
    const d = INTERVAL_DAYS[b];
    return `${d} ${d === 1 ? "day" : "days"}`;
  };

  return (
    <article className={`pr-card pr-card--flash${revealed ? " is-revealed" : ""}`}>
      <header className="pr-card__head">
        <KindTag kind={item.kind} />
        <span className="pr-card__hint">{item.kind === "recall" ? "From a lesson section" : "From a lesson flashcard"}</span>
      </header>

      <div className="pr-flip">
        <div className="pr-flip__inner">
          <div className="pr-flip__face pr-flip__front" aria-hidden={revealed}>
            <h1 className="pr-card__prompt" ref={promptRef} tabIndex={-1}>
              {item.front}
            </h1>
            {item.kind === "recall" && (
              <p className="pr-card__sub">What does the lesson say about this?</p>
            )}
            <button type="button" className="pr-btn pr-btn--ghost pr-flip__btn" onClick={onFlip} tabIndex={revealed ? -1 : 0}>
              <Icon.Flip size={15} /> Show answer
            </button>
          </div>
          <div className="pr-flip__face pr-flip__back" aria-hidden={!revealed}>
            <p className="pr-flip__front-echo">{item.front}</p>
            <p className="pr-flip__answer">{item.back}</p>
          </div>
        </div>
      </div>

      {revealed && (
        <footer className="pr-grade">
          <p className="pr-grade__q" id="pr-grade-q">
            How well did you know it?
          </p>
          <div className="pr-grade__btns" role="group" aria-labelledby="pr-grade-q">
            <button type="button" className="pr-gradebtn pr-gradebtn--again" onClick={() => onGrade("again")}>
              <span className="pr-gradebtn__label">
                <Kbd>1</Kbd> Again
              </span>
              <span className="pr-gradebtn__when">{preview("again")}</span>
            </button>
            <button type="button" ref={gradeRef} className="pr-gradebtn pr-gradebtn--good" onClick={() => onGrade("good")}>
              <span className="pr-gradebtn__label">
                <Kbd>2</Kbd> Good
              </span>
              <span className="pr-gradebtn__when">{preview("good")}</span>
            </button>
            <button type="button" className="pr-gradebtn pr-gradebtn--easy" onClick={() => onGrade("easy")}>
              <span className="pr-gradebtn__label">
                <Kbd>3</Kbd> Easy
              </span>
              <span className="pr-gradebtn__when">{preview("easy")}</span>
            </button>
          </div>
          <button type="button" className="pr-source" onClick={onSource}>
            <Icon.Book size={14} />
            <span>
              From: <b>{item.lessonName}</b>
            </span>
          </button>
        </footer>
      )}
    </article>
  );
}

/* ───────────────────────── Summary ───────────────────────── */

function formatTime(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  return m ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}

function Summary({
  results,
  elapsed,
  title,
  exitHref,
  exitLabel,
  onReview,
  onMistakes,
  onAnotherRound,
}: {
  results: Result[];
  elapsed: number | null;
  title: string;
  exitHref: string;
  exitLabel: string;
  onReview: (activityUuid: string) => void;
  onMistakes: () => void;
  onAnotherRound: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  const correct = results.filter((r) => r.correct).length;
  const missed = results.filter((r) => !r.correct);
  // A miss on a new item lands it in box 1, which is not "moving up".
  const up = results.filter((r) => r.correct && r.after > r.before).length;
  const down = results.filter((r) => !r.correct && r.after < r.before).length;
  const accuracy = results.length ? correct / results.length : 0;

  const weakest = useMemo(() => {
    const by = new Map<string, { uuid: string; name: string; chapter: string; right: number; total: number }>();
    for (const r of results) {
      const k = r.item.activityUuid;
      const e = by.get(k) ?? { uuid: k, name: r.item.lessonName, chapter: r.item.chapterName, right: 0, total: 0 };
      e.total++;
      if (r.correct) e.right++;
      by.set(k, e);
    }
    return [...by.values()]
      .filter((l) => l.right < l.total)
      .sort((a, b) => a.right / a.total - b.right / b.total || b.total - a.total)
      .slice(0, 3);
  }, [results]);

  const verdict =
    accuracy >= 0.9 ? "Sharp session." : accuracy >= 0.7 ? "Solid work." : accuracy >= 0.4 ? "Good practice." : "Worth another pass.";

  return (
    <main className="pr-summary" id="main">
      <header className="pr-summary__head">
        <p className="pr-eyebrow">Session complete · {title}</p>
        <h1 className="pr-summary__title" ref={headingRef} tabIndex={-1}>
          {verdict}
        </h1>
      </header>

      <section className="pr-summary__top" aria-label="Results">
        <div className="pr-summary__ring">
          <Ring value={accuracy} />
          <p className="pr-muted">
            {correct} of {plural(results.length, "item")} correct
          </p>
        </div>
        <dl className="pr-summary__stats">
          <div>
            <dt>
              <Icon.Up size={15} /> Moved up
            </dt>
            <dd>{up}</dd>
          </div>
          <div>
            <dt>
              <Icon.Down size={15} /> Moved down
            </dt>
            <dd>{down}</dd>
          </div>
          <div>
            <dt>
              <Icon.X size={15} /> Missed
            </dt>
            <dd>{missed.length}</dd>
          </div>
          <div>
            <dt>
              <Icon.Clock size={15} /> Time
            </dt>
            <dd>{elapsed !== null ? formatTime(elapsed) : "–"}</dd>
          </div>
        </dl>
      </section>

      <div className="pr-summary__actions">
        {missed.length > 0 && (
          <button type="button" className="pr-btn pr-btn--primary pr-btn--lg" onClick={onMistakes}>
            Practice mistakes again · {missed.length}
          </button>
        )}
        <button
          type="button"
          className={`pr-btn pr-btn--lg${missed.length ? "" : " pr-btn--primary"}`}
          onClick={onAnotherRound}
        >
          Another round
        </button>
        <Link href={exitHref} className="pr-btn pr-btn--ghost pr-btn--lg">
          {exitLabel}
        </Link>
      </div>

      {weakest.length > 0 && (
        <section className="pr-weak" aria-labelledby="pr-weak-title">
          <h2 id="pr-weak-title" className="pr-h3">
            Review these lessons
          </h2>
          <ul className="pr-weak__list">
            {weakest.map((l) => (
              <li key={l.uuid} className="pr-weak__row">
                <div className="pr-weak__info">
                  <span className="pr-weak__name">{l.name}</span>
                  <span className="pr-small pr-muted">
                    {l.chapter} · {l.right} of {l.total} right
                  </span>
                </div>
                <div className="pr-weak__bar" aria-hidden="true">
                  <span style={{ width: `${(l.right / l.total) * 100}%` }} />
                </div>
                <button type="button" className="pr-btn pr-btn--sm" onClick={() => onReview(l.uuid)}>
                  <Icon.Book size={14} /> Review
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {missed.length > 0 && (
        <section className="pr-missed" aria-labelledby="pr-missed-title">
          <h2 id="pr-missed-title" className="pr-h3">
            What you missed
          </h2>
          <ul className="pr-missed__list">
            {missed.map((r, i) => (
              <li key={`${r.item.id}-${i}`}>
                <span className="pr-missed__q">{r.item.kind === "quiz" ? r.item.prompt : r.item.front}</span>
                <span className="pr-missed__a">
                  {r.item.kind === "quiz"
                    ? r.item.answers.filter((a) => a.correct).map((a) => a.answer).join(" · ")
                    : r.item.back}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

/* ───────────────────────── Source panel ───────────────────────── */

function SourcePanel({
  source,
  anchor,
  onClose,
}: {
  source: SourceRef;
  anchor?: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      // Keep Tab inside the dialog.
      const focusables = sheetRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), iframe, video, audio, input, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!anchor || !bodyRef.current) return;
    const el = bodyRef.current.querySelector<HTMLElement>(`#${CSS.escape(anchor)}`);
    if (!el) return;
    el.classList.add("pr-anchor-hit");
    el.scrollIntoView({ block: "start" });
  }, [anchor, source.activity.activity_uuid]);

  return (
    <div className="pr-panel" role="presentation">
      <button type="button" className="pr-panel__backdrop" aria-label="Close lesson" tabIndex={-1} onClick={onClose} />
      <aside ref={sheetRef} className="pr-panel__sheet" role="dialog" aria-modal="true" aria-labelledby="pr-panel-title">
        <header className="pr-panel__head">
          <div>
            <p className="pr-eyebrow">{source.chapterName}</p>
            <h2 id="pr-panel-title" className="pr-panel__title">
              {source.activity.name}
            </h2>
          </div>
          <button type="button" ref={closeRef} className="pr-iconbtn" onClick={onClose} aria-label="Close lesson">
            <Icon.X size={18} />
          </button>
        </header>
        <div className="pr-panel__body" ref={bodyRef}>
          <ActivityBody
            activity={source.activity}
            orgUuid={source.orgUuid}
            courseUuid={source.courseUuid}
            embedColors={{ bgcolor: "FFFFFF", textcolor: "111827", accentcolor: "16A34A", bordercolor: "E5E7EB" }}
            className="pr-lesson-body"
          />
        </div>
      </aside>
    </div>
  );
}
