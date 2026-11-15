"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle, ShieldCheck, XCircle } from "@phosphor-icons/react";
import { docQuizzes, flattenCourse, isDoc, type QuizQuestion } from "@/lib/api";
import { useCourse, useCourseContent, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { CHECK_LENGTH, KioskBar, NS, Notice, PASS_MARK, checkKey, useToday } from "./shell";

/** The safety check draws its questions from this course's quizzes. */
export const SAFETY_COURSE = "Run and Grow Your Academy";

interface Item {
  q: QuizQuestion;
  courseUuid: string;
  activityUuid: string;
  lesson: string;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const LETTERS = "ABCDEFGH";

export default function SafetyCheck() {
  const today = useToday();
  const { data: list, error: listError } = useCourses();
  const picked = list?.courses.find((c) => c.name === SAFETY_COURSE) ?? list?.courses[0];
  const { data: course } = useCourse(picked?.course_uuid ?? null);
  const { data: content, error, loading } = useCourseContent(picked?.course_uuid ?? null);
  const [round, setRound] = useState(0);
  const [started, setStarted] = useState(false);

  // Same five questions all day; a retry draws a fresh set.
  const items = useMemo<Item[]>(() => {
    if (!course || !content) return [];
    const pool = flattenCourse(course).flatMap(({ activity }) => {
      const a = content[activity.activity_uuid];
      return a && isDoc(a.content)
        ? docQuizzes(a.content).map((q) => ({
            q,
            courseUuid: course.course_uuid,
            activityUuid: activity.activity_uuid,
            lesson: activity.name,
          }))
        : [];
    });
    const seed = `${today}:${round}`;
    return pool.sort((x, y) => hash(seed + x.q.question_id) - hash(seed + y.q.question_id)).slice(0, CHECK_LENGTH);
  }, [course, content, today, round]);

  return (
    <div className="fl-page">
      <KioskBar title="Pre-shift safety check" back={{ href: "/factory", label: "Menu" }} />
      <main id="main" className="fl-check">
        {(listError || error) && <Notice kind="error">Can&apos;t load the check: {listError || error}. Call your lead.</Notice>}
        {loading && <Notice>Loading questions…</Notice>}
        {content && !items.length && <Notice kind="error">No questions found. Call your lead.</Notice>}

        {items.length > 0 && !started && (
          <section className="fl-intro" aria-labelledby="fl-intro-title">
            <ShieldCheck size={96} weight="fill" aria-hidden="true" />
            <h1 id="fl-intro-title" className="fl-h1">
              Safety check
            </h1>
            <ul className="fl-rules">
              <li>{items.length} questions, one at a time.</li>
              <li>{PASS_MARK} right answers to pass.</li>
              <li>Wrong answers show the lesson to review.</li>
            </ul>
            <button type="button" className="fl-btn fl-btn--yellow fl-btn--xxl" onClick={() => setStarted(true)}>
              Start check
            </button>
          </section>
        )}

        {items.length > 0 && started && (
          <Run
            key={`${today}-${round}`}
            items={items}
            day={today}
            onRetry={() => {
              setRound((r) => r + 1);
            }}
          />
        )}
      </main>
    </div>
  );
}

function Run({ items, day, onRetry }: { items: Item[]; day: string; onRetry: () => void }) {
  const { recordQuiz } = useProgress(NS);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [missed, setMissed] = useState<Item[]>([]);
  const [finished, setFinished] = useState(false);

  if (finished) {
    const correct = items.length - missed.length;
    const pass = correct >= PASS_MARK;
    return (
      <section className={`fl-result${pass ? " is-pass" : " is-fail"}`} aria-labelledby="fl-result-title">
        <div className="fl-result__banner">
          {pass ? <CheckCircle size={110} weight="fill" aria-hidden="true" /> : <XCircle size={110} weight="fill" aria-hidden="true" />}
          <h1 id="fl-result-title" className="fl-result__title">
            {pass ? "PASSED" : "NOT PASSED"}
          </h1>
          <p className="fl-result__score">
            {correct} of {items.length} right
          </p>
        </div>
        {missed.length > 0 && (
          <div className="fl-review">
            <h2 className="fl-h2">Review before your shift</h2>
            <ul>
              {missed.map((m) => (
                <li key={m.q.question_id}>
                  <Link className="fl-review__link" href={`/factory/train/${m.courseUuid}/${m.activityUuid}`}>
                    <span>{m.q.question}</span>
                    <small>Lesson: {m.lesson}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="fl-actions">
          {!pass && (
            <button type="button" className="fl-btn fl-btn--yellow fl-btn--xxl" onClick={onRetry}>
              Try again
            </button>
          )}
          <Link href="/factory" className={`fl-btn fl-btn--xxl${pass ? " fl-btn--yellow" : " fl-btn--dark"}`}>
            {pass ? "Done, go to work" : "Back to menu"}
          </Link>
        </div>
      </section>
    );
  }

  const item = items[index];
  const q = item.q;
  const want = q.answers.filter((a) => a.correct).map((a) => a.answer_id);
  const multi = want.length > 1;
  const isRight = (ids: string[]) => want.length === ids.length && want.every((w) => ids.includes(w));

  const submit = (ids: string[]) => {
    setPicked(ids);
    setChecked(true);
    if (!isRight(ids)) setMissed((m) => [...m, item]);
  };

  const next = () => {
    if (index + 1 >= items.length) {
      const correct = items.length - missed.length;
      recordQuiz(checkKey(day), correct, items.length);
      setFinished(true);
    } else {
      setIndex(index + 1);
      setPicked([]);
      setChecked(false);
    }
  };

  const right = checked && isRight(picked);

  return (
    <section className="fl-q" aria-labelledby="fl-q-title">
      <p className="fl-q__count">
        Question {index + 1} of {items.length}
      </p>
      <div className="fl-q__bar" aria-hidden="true">
        {items.map((it, i) => (
          <span key={it.q.question_id} className={i < index ? "is-past" : i === index ? "is-now" : ""} />
        ))}
      </div>
      <h1 id="fl-q-title" className="fl-q__title">
        {q.question}
      </h1>
      {multi && <p className="fl-q__hint">Pick ALL that apply, then press Check.</p>}
      <div className="fl-q__answers">
        {q.answers.map((a, i) => {
          const on = picked.includes(a.answer_id);
          const state = checked ? (a.correct ? " is-right" : on ? " is-wrong" : " is-dim") : on ? " is-on" : "";
          return (
            <button
              key={a.answer_id}
              type="button"
              className={`fl-answer${state}`}
              aria-pressed={on}
              disabled={checked}
              onClick={() =>
                multi
                  ? setPicked((p) => (p.includes(a.answer_id) ? p.filter((x) => x !== a.answer_id) : [...p, a.answer_id]))
                  : submit([a.answer_id])
              }
            >
              <span className="fl-answer__letter" aria-hidden="true">
                {LETTERS[i]}
              </span>
              <span className="fl-answer__text">{a.answer}</span>
              {checked && a.correct && <span className="fl-answer__tag">CORRECT</span>}
              {checked && on && !a.correct && <span className="fl-answer__tag">WRONG</span>}
            </button>
          );
        })}
      </div>
      <div className="fl-q__foot" aria-live="polite">
        {checked ? (
          <>
            <p className={`fl-verdict${right ? " is-right" : " is-wrong"}`}>
              {right ? "Correct." : `Wrong. Review: ${item.lesson}.`}
            </p>
            <button type="button" className="fl-btn fl-btn--yellow fl-btn--xxl" onClick={next} autoFocus>
              {index + 1 >= items.length ? "See result" : "Next"}
            </button>
          </>
        ) : (
          multi && (
            <button
              type="button"
              className="fl-btn fl-btn--yellow fl-btn--xxl"
              disabled={!picked.length}
              onClick={() => submit(picked)}
            >
              Check
            </button>
          )
        )}
      </div>
    </section>
  );
}
