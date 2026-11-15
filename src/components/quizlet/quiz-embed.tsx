"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowClockwise, ArrowRight, ArrowSquareOut, Check, CheckCircle, X, XCircle } from "@phosphor-icons/react";
import { type DocNode, type QuizQuestion, isDoc } from "@/lib/api";
import { useActivity, useCourse } from "@/lib/client";
import { useProgress } from "@/lib/progress";

export const NS = "quizlet";

export interface QuizBlock {
  quizId: string;
  questions: QuizQuestion[];
}

/** Every quiz block in a lesson, in order (one lesson can hold several). */
export function lessonQuizzes(doc: DocNode | null | undefined): QuizBlock[] {
  const out: QuizBlock[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "blockQuiz") {
      const questions = ((n.attrs?.questions as QuizQuestion[]) || []).filter((q) => q.answers?.length);
      if (questions.length) out.push({ quizId: String(n.attrs?.quizId ?? `quiz-${out.length}`), questions });
    }
    n.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return out;
}

const correctIds = (q: QuizQuestion) => q.answers.filter((a) => a.correct).map((a) => a.answer_id);
const isMulti = (q: QuizQuestion) => correctIds(q).length > 1;

/**
 * Authors often put the right answer first, so answers are shuffled with
 * a seed (question + attempt): stable while answering, new on retry.
 */
function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function isRight(q: QuizQuestion, picked: string[]) {
  const want = correctIds(q).sort();
  const got = [...picked].sort();
  return want.length === got.length && want.every((w, i) => w === got[i]);
}

/** One quiz, one question at a time, with its own score and retry. */
function QuizRunner({
  quiz,
  lessonHref,
  lessonName,
  courseName,
}: {
  quiz: QuizBlock;
  lessonHref: string;
  lessonName: string;
  courseName: string;
}) {
  const { recordQuiz, state } = useProgress(NS);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [attempt, setAttempt] = useState(0);
  const finished = results.length === quiz.questions.length;
  const q = quiz.questions[Math.min(index, quiz.questions.length - 1)];
  const multi = isMulti(q);
  const score = results.filter(Boolean).length;
  const last = state.quizzes[quiz.quizId];

  const check = (answerIds: string[]) => {
    const ok = isRight(q, answerIds);
    setChecked(true);
    const next = [...results, ok];
    setResults(next);
    if (next.length === quiz.questions.length) recordQuiz(quiz.quizId, next.filter(Boolean).length, next.length);
  };

  const choose = (id: string) => {
    if (checked) return;
    if (multi) {
      setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    } else {
      setPicked([id]);
      check([id]);
    }
  };

  const next = () => {
    setIndex((i) => i + 1);
    setPicked([]);
    setChecked(false);
  };

  const retry = () => {
    setIndex(0);
    setPicked([]);
    setChecked(false);
    setResults([]);
    setAttempt((a) => a + 1);
  };

  const showSummary = finished && index >= quiz.questions.length;

  if (showSummary) {
    const perfect = score === quiz.questions.length;
    return (
      <div className="qz-summary" aria-live="polite">
        <div className="qz-score" role="img" aria-label={`Score: ${score} of ${quiz.questions.length}`}>
          <span className="qz-score__num">{score}</span>
          <span className="qz-score__of">/ {quiz.questions.length}</span>
        </div>
        <p className="qz-summary__title">{perfect ? "Full marks." : score === 0 ? "Not this time." : "Good start."}</p>
        <p className="qz-summary__body">
          {perfect
            ? `You know your way around “${lessonName}”.`
            : `The lesson “${lessonName}” in ${courseName} covers every answer.`}
        </p>
        <ol className="qz-dots" aria-label="Your answers">
          {results.map((r, i) => (
            <li key={i} className={r ? "is-right" : "is-wrong"}>
              <span className="qz-sr">
                Question {i + 1}: {r ? "right" : "wrong"}
              </span>
            </li>
          ))}
        </ol>
        <div className="qz-actions">
          <button type="button" className="qz-btn qz-btn--ghost" onClick={retry}>
            <ArrowClockwise weight="bold" aria-hidden="true" /> Try again
          </button>
          <Link href={lessonHref} className="qz-btn">
            Learn more <ArrowRight weight="bold" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const ok = checked && isRight(q, picked);
  return (
    <div className="qz-run">
      <div className="qz-progress" aria-hidden="true">
        {quiz.questions.map((_, i) => (
          <span
            key={i}
            className={i < results.length ? (results[i] ? "is-right" : "is-wrong") : i === index ? "is-current" : ""}
          />
        ))}
      </div>
      <fieldset className="qz-q">
        <legend className="qz-q__text">
          <span className="qz-q__num">
            Question {index + 1} of {quiz.questions.length}
          </span>
          {q.question}
          {multi && <span className="qz-q__hint">Select all that apply, then check.</span>}
        </legend>
        <div className="qz-answers">
          {shuffled(q.answers, `${q.question_id}:${attempt}`).map((a, i) => {
            const on = picked.includes(a.answer_id);
            const state = checked ? (a.correct ? "is-right" : on ? "is-wrong" : "is-dim") : on ? "is-on" : "";
            return (
              <button
                key={a.answer_id}
                type="button"
                className={`qz-answer ${state}`}
                aria-pressed={on}
                aria-disabled={checked}
                onClick={() => choose(a.answer_id)}
              >
                <span className="qz-answer__key" aria-hidden="true">
                  {checked && a.correct ? <Check weight="bold" /> : checked && on ? <X weight="bold" /> : String.fromCharCode(65 + i)}
                </span>
                <span>{a.answer}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="qz-foot" aria-live="polite">
        {checked ? (
          <>
            <p className={`qz-verdict ${ok ? "is-right" : "is-wrong"}`}>
              {ok ? <CheckCircle weight="fill" aria-hidden="true" /> : <XCircle weight="fill" aria-hidden="true" />}
              {ok ? "Correct." : multi ? "Not quite. The right answers are marked." : "Not quite. The right answer is marked."}
            </p>
            <button
              type="button"
              className="qz-btn"
              onClick={next}
              // Move focus forward so keyboard users land on the next step.
              autoFocus
            >
              {index + 1 < quiz.questions.length ? "Next question" : "See your score"}
              <ArrowRight weight="bold" aria-hidden="true" />
            </button>
          </>
        ) : multi ? (
          <>
            <p className="qz-verdict">{picked.length ? `${picked.length} selected` : "Pick one or more answers."}</p>
            <button type="button" className="qz-btn" disabled={!picked.length} onClick={() => check(picked)}>
              Check answer
            </button>
          </>
        ) : (
          <p className="qz-verdict qz-verdict--muted">
            {last ? `Last time you scored ${last.correct} of ${last.total}.` : "Pick an answer to check it."}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * The embeddable block: loads one lesson, picks its nth quiz, and wraps
 * it in a small branded card with a link back to the lesson.
 */
export default function QuizEmbed({
  courseUuid,
  activityUuid,
  quizIndex = 0,
}: {
  courseUuid: string;
  activityUuid: string;
  quizIndex?: number;
}) {
  const { data: activity, loading, error } = useActivity(activityUuid);
  const { data: course } = useCourse(courseUuid);
  const quizzes = useMemo(() => lessonQuizzes(isDoc(activity?.content) ? activity.content : null), [activity]);
  const quiz = quizzes[quizIndex] ?? quizzes[0];

  const chapter = course?.chapters.find((c) => c.activities.some((a) => a.activity_uuid === activityUuid));
  const lessonHref = `/docs/${courseUuid}/${activityUuid}`;
  // The quiz usually closes a chapter; "learn more" opens the chapter's
  // teaching lesson, which is its first one.
  const firstInChapter = chapter?.activities[0];
  const learnHref = firstInChapter ? `/docs/${courseUuid}/${firstInChapter.activity_uuid}` : lessonHref;

  return (
    <aside className="qz-card" aria-label="Quiz">
      <header className="qz-card__head">
        <span className="qz-badge">Quick check</span>
        <span className="qz-card__source">
          {chapter ? chapter.name : course?.name ?? "LearnHouse"}
        </span>
      </header>

      {loading && (
        <div className="qz-loading" aria-label="Loading quiz">
          <span />
          <span />
          <span />
        </div>
      )}
      {error && <p className="qz-msg qz-msg--error">This quiz couldn&rsquo;t load. {error}</p>}
      {!loading && !error && activity && !quiz && <p className="qz-msg">This lesson has no quiz.</p>}

      {quiz && activity && (
        <QuizRunner
          key={`${activityUuid}-${quiz.quizId}`}
          quiz={quiz}
          lessonHref={learnHref}
          lessonName={firstInChapter?.name ?? activity.name}
          courseName={course?.name ?? "the course"}
        />
      )}

      <footer className="qz-card__foot">
        <Link href={lessonHref}>
          Open in the academy <ArrowSquareOut aria-hidden="true" />
        </Link>
        <span>LearnHouse</span>
      </footer>
    </aside>
  );
}
