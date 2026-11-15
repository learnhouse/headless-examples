"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowsClockwise,
  CheckCircle,
  Clock,
  Flag,
  Printer,
  SealCheck,
  Timer,
  XCircle,
} from "@phosphor-icons/react";
import type { CourseStructure } from "@/lib/api";
import BackToDemos from "@/components/back-to-demos";
import { useCourse, useCourseContent } from "@/lib/client";
import { CertifyShell } from "./shell";
import {
  type Attempt,
  type ExamQuestion,
  PASS_MARK,
  SECONDS_PER_QUESTION,
  bestPass,
  buildQuestions,
  credentialId,
  formatClock,
  isRight,
  plural,
  shuffleAnswers,
  useCertifyStore,
} from "./model";

type Phase =
  | { kind: "rules" }
  | { kind: "exam"; seed: number; deadline: number }
  | { kind: "results"; attempt: Attempt; fresh: boolean };

const LETTERS = "ABCDEFGHIJ";
const dateFmt = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

export default function ExamRoom({ courseUuid }: { courseUuid: string }) {
  const { data: course, error, loading } = useCourse(courseUuid);
  const { data: content, error: contentError } = useCourseContent(courseUuid);
  const store = useCertifyStore();
  const [phase, setPhase] = useState<Phase>({ kind: "rules" });

  const questions = useMemo(
    () => (course && content ? buildQuestions(course, content) : []),
    [course, content]
  );

  const failed = error || contentError;
  if (failed) {
    return (
      <CertifyShell>
        <main id="main" className="ct-page">
          <div className="ct-empty" role="alert">
            <h1>This exam couldn&rsquo;t load</h1>
            <p>{failed}. LearnHouse may be busy; try again in a moment.</p>
            <Link href="/certify" className="ct-btn">
              Back to exams
            </Link>
          </div>
        </main>
      </CertifyShell>
    );
  }

  if (loading || !course || !content) {
    return (
      <CertifyShell>
        <main id="main" className="ct-page" aria-busy="true">
          <div className="ct-skel ct-skel--title" />
          <div className="ct-skel ct-skel--block" />
          <p className="ct-sr">Loading the exam…</p>
        </main>
      </CertifyShell>
    );
  }

  if (phase.kind === "exam") {
    return (
      <ExamRunner
        course={course}
        questions={shuffleAnswers(questions, phase.seed)}
        deadline={phase.deadline}
        onFinish={(attempt) => {
          store.addAttempt(courseUuid, attempt);
          setPhase({ kind: "results", attempt, fresh: true });
        }}
        onQuit={() => setPhase({ kind: "rules" })}
      />
    );
  }

  if (phase.kind === "results") {
    return (
      <Results
        course={course}
        courseUuid={courseUuid}
        questions={questions}
        attempt={phase.attempt}
        name={store.name}
        onName={store.setName}
        onRetake={() => setPhase({ kind: "rules" })}
      />
    );
  }

  return (
    <Rules
      course={course}
      courseUuid={courseUuid}
      questions={questions}
      attempts={store.attempts[courseUuid] ?? []}
      onStart={() => {
        const now = Date.now();
        setPhase({ kind: "exam", seed: now, deadline: now + questions.length * SECONDS_PER_QUESTION * 1000 });
      }}
      onView={(attempt) => setPhase({ kind: "results", attempt, fresh: false })}
    />
  );
}

/* ───────────────────────── Rules ───────────────────────── */

function Rules({
  course,
  questions,
  attempts,
  onStart,
  onView,
}: {
  course: CourseStructure;
  courseUuid: string;
  questions: ExamQuestion[];
  attempts: Attempt[];
  onStart: () => void;
  onView: (a: Attempt) => void;
}) {
  const minutes = Math.ceil((questions.length * SECONDS_PER_QUESTION) / 60);
  const needed = Math.ceil(questions.length * PASS_MARK);
  const best = bestPass(attempts);
  const byChapter = course.chapters
    .map((ch, i) => ({ name: ch.name, n: questions.filter((q) => q.chapterIndex === i).length }))
    .filter((c) => c.n > 0);

  return (
    <CertifyShell>
      <main id="main" className="ct-page">
        <Link href="/certify" className="ct-back">
          <ArrowLeft size={14} aria-hidden="true" /> All exams
        </Link>
        <section className="ct-rules">
          <div className="ct-rules__main">
            <p className="ct-eyebrow">Certification exam</p>
            <h1 className="ct-title">{course.name}</h1>
            {questions.length === 0 ? (
              <p className="ct-lede">
                This course has no quiz questions yet, so there&rsquo;s no exam to take. Add quiz
                blocks to its lessons in LearnHouse and they show up here.
              </p>
            ) : (
              <>
                <ul className="ct-facts">
                  <li>
                    <strong>{questions.length}</strong>
                    <span>questions</span>
                  </li>
                  <li>
                    <strong>{minutes} min</strong>
                    <span>time limit</span>
                  </li>
                  <li>
                    <strong>{Math.round(PASS_MARK * 100)}%</strong>
                    <span>to pass ({needed} right)</span>
                  </li>
                </ul>
                <h2 className="ct-h2">Rules</h2>
                <ol className="ct-rulelist">
                  <li>Questions come from the quizzes in every lesson of the course, one per screen.</li>
                  <li>The timer starts when you press Start and doesn&rsquo;t pause. At zero, the exam submits itself.</li>
                  <li>Move freely between questions with the navigator. Flag any you want to come back to.</li>
                  <li>
                    &ldquo;Select all that apply&rdquo; questions only count when you pick exactly the
                    right set.
                  </li>
                  <li>Answer order is shuffled for each attempt. You can retake the exam as often as you like.</li>
                </ol>
                <button type="button" className="ct-btn ct-btn--lg" onClick={onStart}>
                  <Timer size={18} weight="bold" aria-hidden="true" /> Start the exam
                </button>
                <p className="ct-hint">Keyboard: arrow keys move between questions, 1 to 9 pick an answer, F flags.</p>
              </>
            )}
          </div>

          <aside className="ct-rules__side">
            {best && (
              <div className="ct-side-card ct-side-card--gold">
                <p className="ct-side-card__h">
                  <SealCheck size={20} weight="fill" aria-hidden="true" /> You&rsquo;re certified
                </p>
                <p className="ct-muted">
                  Passed with {Math.round((best.correct / best.total) * 100)}% on {dateFmt.format(best.at)}.
                </p>
                <button type="button" className="ct-btn ct-btn--ghost" onClick={() => onView(best)}>
                  View certificate
                </button>
              </div>
            )}
            {byChapter.length > 0 && (
              <div className="ct-side-card">
                <h2 className="ct-side-card__h">Questions by chapter</h2>
                <ul className="ct-bychapter">
                  {byChapter.map((c) => (
                    <li key={c.name}>
                      <span>{c.name}</span>
                      <strong>{c.n}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {attempts.length > 0 && (
              <div className="ct-side-card">
                <h2 className="ct-side-card__h">Your attempts</h2>
                <ul className="ct-attempts">
                  {[...attempts].reverse().map((a) => (
                    <li key={a.at}>
                      <button type="button" onClick={() => onView(a)}>
                        <span>{dateFmt.format(a.at)}</span>
                        <span className={a.passed ? "ct-ok" : "ct-bad"}>
                          {Math.round((a.correct / a.total) * 100)}% · {a.passed ? "Passed" : "Not passed"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </section>
      </main>
    </CertifyShell>
  );
}

/* ───────────────────────── Exam ───────────────────────── */

function ExamRunner({
  course,
  questions,
  deadline,
  onFinish,
  onQuit,
}: {
  course: CourseStructure;
  questions: ExamQuestion[];
  deadline: number;
  onFinish: (a: Attempt) => void;
  onQuit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const finishRef = useRef<(timedOut: boolean) => void>(() => {});

  const q = questions[index];
  const remaining = (deadline - now) / 1000;
  const answered = questions.filter((x) => (picked[x.id] ?? []).length > 0).length;
  const unanswered = questions.length - answered;
  const flaggedCount = Object.values(flagged).filter(Boolean).length;

  const finish = (timedOut: boolean) => {
    const chapters: [number, number][] = course.chapters.map(() => [0, 0]);
    let correct = 0;
    for (const x of questions) {
      const ok = isRight(x, picked[x.id]);
      if (ok) correct++;
      chapters[x.chapterIndex][1]++;
      if (ok) chapters[x.chapterIndex][0]++;
    }
    onFinish({
      at: Date.now(),
      correct,
      total: questions.length,
      passed: correct / questions.length >= PASS_MARK,
      chapters,
      picked,
      timedOut,
    });
  };

  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= deadline) {
        clearInterval(t);
        finishRef.current(true);
      }
    }, 500);
    return () => clearInterval(t);
  }, [deadline]);

  // Leaving mid-exam loses the attempt, so ask first.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(questions.length - 1, i)));
    setConfirming(false);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const choose = (answerId: string) => {
    setPicked((p) => {
      const cur = p[q.id] ?? [];
      const next = q.multi
        ? cur.includes(answerId)
          ? cur.filter((x) => x !== answerId)
          : [...cur, answerId]
        : [answerId];
      return { ...p, [q.id]: next };
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key.toLowerCase() === "f") setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }));
      else if (/^[1-9]$/.test(e.key)) {
        const a = q.answers[Number(e.key) - 1];
        if (a) choose(a.answer_id);
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const low = remaining < 60;
  const mine = picked[q.id] ?? [];
  const isLast = index === questions.length - 1;

  return (
    <div className="ct-root ct-root--exam">
      <header className="ct-bar">
        <div className="ct-bar__inner">
          <div className="ct-bar__course">
            <span className="ct-bar__label">Exam</span>
            <span className="ct-bar__name">{course.name}</span>
          </div>
          <div
            className={`ct-timer${low ? " is-low" : ""}`}
            role="timer"
            aria-label={`Time left ${formatClock(remaining)}`}
          >
            <Clock size={18} weight="bold" aria-hidden="true" />
            <span aria-hidden="true">{formatClock(remaining)}</span>
          </div>
          <button type="button" className="ct-btn ct-btn--ghost ct-bar__submit" onClick={() => setConfirming(true)}>
            Submit
          </button>
        </div>
        <div className="ct-bar__progress" aria-hidden="true">
          <span style={{ width: `${(answered / questions.length) * 100}%` }} />
        </div>
      </header>
      {low && remaining > 0 && (
        <p className="ct-sr" aria-live="assertive">
          Less than a minute left.
        </p>
      )}

      <main id="main" className="ct-exam-layout">
        <section className="ct-qcard" aria-labelledby="ct-q">
          <div className="ct-qcard__top">
            <p className="ct-qcard__count">
              Question {index + 1} <span>of {questions.length}</span>
            </p>
            <button
              type="button"
              className={`ct-flag${flagged[q.id] ? " is-on" : ""}`}
              aria-pressed={!!flagged[q.id]}
              onClick={() => setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }))}
            >
              <Flag size={16} weight={flagged[q.id] ? "fill" : "regular"} aria-hidden="true" />
              {flagged[q.id] ? "Flagged" : "Flag for review"}
            </button>
          </div>
          <p className="ct-qcard__chapter">{q.chapterName}</p>
          <h1 id="ct-q" className="ct-qcard__text" tabIndex={-1} ref={headingRef}>
            {q.text}
          </h1>
          <p className="ct-qcard__mode">{q.multi ? "Select all that apply" : "Select one answer"}</p>
          <div className="ct-answers" role={q.multi ? "group" : "radiogroup"} aria-labelledby="ct-q">
            {q.answers.map((a, i) => {
              const on = mine.includes(a.answer_id);
              return (
                <button
                  key={a.answer_id}
                  type="button"
                  role={q.multi ? "checkbox" : "radio"}
                  aria-checked={on}
                  className={`ct-answer${on ? " is-on" : ""}${q.multi ? " is-multi" : ""}`}
                  onClick={() => choose(a.answer_id)}
                >
                  <span className="ct-answer__key" aria-hidden="true">
                    {LETTERS[i]}
                  </span>
                  <span>{a.answer}</span>
                </button>
              );
            })}
          </div>
          <div className="ct-qcard__nav">
            <button type="button" className="ct-btn ct-btn--ghost" onClick={() => go(index - 1)} disabled={index === 0}>
              <ArrowLeft size={16} weight="bold" aria-hidden="true" /> Previous
            </button>
            {isLast ? (
              <button type="button" className="ct-btn" onClick={() => setConfirming(true)}>
                Review and submit
              </button>
            ) : (
              <button type="button" className="ct-btn" onClick={() => go(index + 1)}>
                Next <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </button>
            )}
          </div>

          {confirming && (
            <div className="ct-confirm" role="alertdialog" aria-labelledby="ct-confirm-h" aria-describedby="ct-confirm-p">
              <h2 id="ct-confirm-h">Submit your exam?</h2>
              <p id="ct-confirm-p">
                {unanswered
                  ? `${plural(unanswered, "question")} unanswered will count as wrong.`
                  : "Every question has an answer."}
                {flaggedCount > 0 && ` ${plural(flaggedCount, "question")} still flagged.`} You have{" "}
                {formatClock(remaining)} left.
              </p>
              <div className="ct-confirm__actions">
                <button type="button" className="ct-btn" onClick={() => finish(false)} autoFocus>
                  Submit now
                </button>
                <button type="button" className="ct-btn ct-btn--ghost" onClick={() => setConfirming(false)}>
                  Keep working
                </button>
              </div>
            </div>
          )}
        </section>

        <aside className="ct-nav" aria-label="Question navigator">
          <div className="ct-nav__head">
            <h2>Navigator</h2>
            <p>
              {answered}/{questions.length} answered
              {flaggedCount > 0 && ` · ${flaggedCount} flagged`}
            </p>
          </div>
          <ol className="ct-grid">
            {questions.map((x, i) => {
              const done = (picked[x.id] ?? []).length > 0;
              const flag = !!flagged[x.id];
              return (
                <li key={x.id}>
                  <button
                    type="button"
                    className={`ct-cell${done ? " is-done" : ""}${flag ? " is-flag" : ""}${i === index ? " is-current" : ""}`}
                    aria-current={i === index ? "step" : undefined}
                    aria-label={`Question ${i + 1}, ${done ? "answered" : "not answered"}${flag ? ", flagged" : ""}`}
                    onClick={() => go(i)}
                  >
                    {i + 1}
                  </button>
                </li>
              );
            })}
          </ol>
          <ul className="ct-legend" aria-hidden="true">
            <li>
              <span className="ct-cell is-done" /> Answered
            </li>
            <li>
              <span className="ct-cell is-flag" /> Flagged
            </li>
            <li>
              <span className="ct-cell" /> Open
            </li>
          </ul>
          <button type="button" className="ct-textbtn" onClick={onQuit}>
            Abandon this attempt
          </button>
        </aside>
      </main>
      <BackToDemos className="ct-demo-back" />
    </div>
  );
}

/* ───────────────────────── Results ───────────────────────── */

function Results({
  course,
  courseUuid,
  questions,
  attempt,
  name,
  onName,
  onRetake,
}: {
  course: CourseStructure;
  courseUuid: string;
  questions: ExamQuestion[];
  attempt: Attempt;
  name: string;
  onName: (n: string) => void;
  onRetake: () => void;
}) {
  const pct = Math.round((attempt.correct / attempt.total) * 100);
  const missed = questions.filter((q) => !isRight(q, attempt.picked[q.id]));

  return (
    <CertifyShell
      right={
        attempt.passed ? (
          <button type="button" className="ct-btn ct-btn--ghost" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print certificate
          </button>
        ) : undefined
      }
    >
      <main id="main" className="ct-page">
        <Link href="/certify" className="ct-back">
          <ArrowLeft size={14} aria-hidden="true" /> All exams
        </Link>

        <section className={`ct-score${attempt.passed ? " is-pass" : " is-fail"}`} aria-labelledby="ct-score-h">
          <div className="ct-dial" style={{ ["--p" as string]: pct }}>
            <strong>{pct}%</strong>
            <span>
              {attempt.correct}/{attempt.total}
            </span>
          </div>
          <div>
            <p className="ct-eyebrow">{course.name}</p>
            <h1 id="ct-score-h" className="ct-title">
              {attempt.passed ? "You passed" : "Not this time"}
            </h1>
            <p className="ct-lede">
              {attempt.passed
                ? `You scored ${pct}%, above the ${Math.round(PASS_MARK * 100)}% pass mark. Your certificate is below.`
                : `You scored ${pct}%. The pass mark is ${Math.round(PASS_MARK * 100)}%, so ${plural(
                    Math.ceil(attempt.total * PASS_MARK) - attempt.correct,
                    "more right answer"
                  )} would have done it.`}
              {attempt.timedOut && " Time ran out, so the exam was submitted for you."}
            </p>
            <div className="ct-score__actions">
              <button type="button" className="ct-btn" onClick={onRetake}>
                <ArrowsClockwise size={16} weight="bold" aria-hidden="true" /> Retake the exam
              </button>
            </div>
          </div>
        </section>

        {attempt.passed && (
          <CertificateCard
            courseName={course.name}
            pct={pct}
            date={attempt.at}
            id={credentialId(courseUuid, attempt.at)}
            name={name}
            onName={onName}
          />
        )}

        <div className="ct-results-grid">
          <section className="ct-panel" aria-labelledby="ct-bych">
            <h2 id="ct-bych" className="ct-h2">
              Score by chapter
            </h2>
            <ul className="ct-bars">
              {course.chapters.map((ch, i) => {
                const [c, t] = attempt.chapters[i] ?? [0, 0];
                if (!t) return null;
                const p = Math.round((c / t) * 100);
                return (
                  <li key={ch.chapter_uuid}>
                    <div className="ct-bars__label">
                      <span>{ch.name}</span>
                      <strong>
                        {c}/{t}
                      </strong>
                    </div>
                    <div className={`ct-bars__track${p >= PASS_MARK * 100 ? " is-ok" : ""}`}>
                      <span style={{ width: `${p}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="ct-panel" aria-labelledby="ct-missed">
            <h2 id="ct-missed" className="ct-h2">
              {missed.length ? `Review ${plural(missed.length, "missed question")}` : "Nothing to review"}
            </h2>
            {missed.length === 0 ? (
              <p className="ct-muted">Every answer was right.</p>
            ) : (
              <ul className="ct-review">
                {missed.map((q) => {
                  const mine = attempt.picked[q.id] ?? [];
                  return (
                    <li key={q.id}>
                      <details>
                        <summary>{q.text}</summary>
                        <p className="ct-review__src">From &ldquo;{q.lessonName}&rdquo;</p>
                        <ul className="ct-review__answers">
                          {q.answers
                            .filter((a) => a.correct || mine.includes(a.answer_id))
                            .map((a) => (
                              <li key={a.answer_id} className={a.correct ? "is-right" : "is-wrong"}>
                                {a.correct ? (
                                  <CheckCircle size={16} weight="fill" aria-hidden="true" />
                                ) : (
                                  <XCircle size={16} weight="fill" aria-hidden="true" />
                                )}
                                <span>
                                  <span className="ct-sr">{a.correct ? "Correct answer: " : "Your answer: "}</span>
                                  {a.answer}
                                </span>
                              </li>
                            ))}
                          {mine.length === 0 && <li className="ct-review__none">You left this one blank.</li>}
                        </ul>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>
    </CertifyShell>
  );
}

function CertificateCard({
  courseName,
  pct,
  date,
  id,
  name,
  onName,
}: {
  courseName: string;
  pct: number;
  date: number;
  id: string;
  name: string;
  onName: (n: string) => void;
}) {
  return (
    <section className="ct-cert-wrap" aria-labelledby="ct-cert-h">
      <div className="ct-cert">
        <div className="ct-cert__frame">
          <p className="ct-cert__org">LearnHouse University</p>
          <h2 id="ct-cert-h" className="ct-cert__title">
            Certificate of achievement
          </h2>
          <p className="ct-cert__small">Awarded to</p>
          <label className="ct-cert__name">
            <span className="ct-sr">Name on the certificate</span>
            <input
              type="text"
              value={name}
              onChange={(e) => onName(e.target.value)}
              placeholder="Type your name"
              maxLength={60}
              autoComplete="name"
            />
          </label>
          <p className="ct-cert__for">
            for passing the certification exam for <strong>{courseName}</strong> with a score of {pct}%.
          </p>
          <div className="ct-cert__foot">
            <div>
              <span className="ct-cert__k">Date</span>
              <span>{dateFmt.format(date)}</span>
            </div>
            <SealCheck size={56} weight="fill" className="ct-cert__seal" aria-hidden="true" />
            <div>
              <span className="ct-cert__k">Credential</span>
              <span>{id}</span>
            </div>
          </div>
        </div>
      </div>
      <p className="ct-cert__note">
        Click the name to edit it. It&rsquo;s saved in this browser and used on every certificate you earn.
      </p>
    </section>
  );
}
