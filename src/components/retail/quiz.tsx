"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, XCircle } from "@phosphor-icons/react";
import { docQuizzes, isDoc, type QuizQuestion } from "@/lib/api";
import { useCourse, useCourseContent } from "@/lib/client";
import { Avatar, POINTS_PER_ANSWER, StateBox, TopBar, quizKey, useShift } from "./store";

const LENGTH = 5;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export default function QuickQuiz({ courseUuid }: { courseUuid: string }) {
  const shift = useShift();
  const { active, staff } = shift;
  const { data: course } = useCourse(courseUuid);
  const { data: content, error, loading } = useCourseContent(courseUuid);
  const [round, setRound] = useState(0);

  const pool = useMemo(() => {
    if (!content) return [];
    return Object.values(content).flatMap((a) => (isDoc(a.content) ? docQuizzes(a.content) : []));
  }, [content]);

  const questions = useMemo(() => {
    const seed = `${active?.id}:${round}`;
    return [...pool]
      .sort((a, b) => hash(seed + a.question_id) - hash(seed + b.question_id))
      .slice(0, LENGTH);
  }, [pool, active?.id, round]);

  if (!active) {
    return (
      <div className="sh-page sh-page--picker">
        <TopBar />
        <main id="main" className="sh-picker">
          <h1 className="sh-picker__title">Who&apos;s playing?</h1>
          <ul className="sh-people">
            {staff.map((s) => (
              <li key={s.id}>
                <button type="button" className="sh-person" onClick={() => shift.setActive(s.id)}>
                  <Avatar staff={s} size={72} />
                  <span className="sh-person__name">{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </main>
      </div>
    );
  }

  const best = shift.state.quizzes[quizKey(active.id, courseUuid)];

  return (
    <div className="sh-page sh-page--quiz">
      <TopBar>
        <span className="sh-who sh-who--static">
          <Avatar staff={active} size={36} />
          <span className="sh-who__text">
            <small>Playing</small>
            {active.name}
          </span>
        </span>
      </TopBar>
      <div className="sh-lessonhead">
        <Link href="/retail" className="sh-back">
          <ArrowLeft size={20} weight="bold" aria-hidden="true" /> All lessons
        </Link>
        <span className="sh-crumb">Quick quiz · {course?.name ?? "…"}</span>
        {best && (
          <span className="sh-clock">
            Best {best.correct}/{best.total}
          </span>
        )}
      </div>
      <main id="main" className="sh-quiz">
        {error && <StateBox kind="error">Couldn&apos;t load the quiz: {error}</StateBox>}
        {loading && <StateBox>Shuffling questions…</StateBox>}
        {content && !questions.length && <StateBox kind="error">This topic has no quiz questions yet.</StateBox>}
        {questions.length > 0 && (
          <Round
            key={`${active.id}-${round}`}
            questions={questions}
            onFinish={(correct) => {
              const prev = shift.state.quizzes[quizKey(active.id, courseUuid)];
              if (!prev || correct > prev.correct) shift.recordQuiz(quizKey(active.id, courseUuid), correct, questions.length);
            }}
            onAgain={() => setRound((r) => r + 1)}
          />
        )}
      </main>
    </div>
  );
}

function Round({
  questions,
  onFinish,
  onAgain,
}: {
  questions: QuizQuestion[];
  onFinish: (correct: number) => void;
  onAgain: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  if (finished) {
    return (
      <section className="sh-result" aria-live="polite">
        <p className="sh-result__score">
          {score}/{questions.length}
        </p>
        <h1 className="sh-result__title">
          {score === questions.length ? "Perfect round!" : score >= questions.length / 2 ? "Nice work." : "Good try."}
        </h1>
        <p className="sh-result__sub">
          {score * POINTS_PER_ANSWER} points this round. Your best round counts on the break-room board.
        </p>
        <div className="sh-result__actions">
          <button type="button" className="sh-btn sh-btn--xl" onClick={onAgain}>
            Play another round
          </button>
          <Link href="/retail" className="sh-btn sh-btn--xl sh-btn--dark">
            Back to lessons
          </Link>
        </div>
      </section>
    );
  }

  const q = questions[index];
  const want = q.answers.filter((a) => a.correct).map((a) => a.answer_id);
  const multi = want.length > 1;
  const right = want.length === picked.length && want.every((w) => picked.includes(w));

  const check = (ids: string[]) => {
    setPicked(ids);
    setChecked(true);
    const ok = want.length === ids.length && want.every((w) => ids.includes(w));
    if (ok) setScore((s) => s + 1);
  };

  const advance = () => {
    if (index + 1 >= questions.length) {
      onFinish(score);
      setFinished(true);
    } else {
      setIndex(index + 1);
      setPicked([]);
      setChecked(false);
    }
  };

  return (
    <section className="sh-q" aria-labelledby="sh-q-title">
      <div className="sh-q__dots" aria-label={`Question ${index + 1} of ${questions.length}`}>
        {questions.map((x, i) => (
          <span key={x.question_id} className={i < index ? "is-past" : i === index ? "is-now" : ""} />
        ))}
      </div>
      <h1 id="sh-q-title" className="sh-q__title">
        {q.question}
      </h1>
      {multi && <p className="sh-q__hint">Pick all that apply, then check.</p>}
      <div className="sh-q__answers">
        {q.answers.map((a) => {
          const on = picked.includes(a.answer_id);
          const state = checked ? (a.correct ? " is-right" : on ? " is-wrong" : " is-dim") : on ? " is-on" : "";
          return (
            <button
              key={a.answer_id}
              type="button"
              className={`sh-answer${state}`}
              aria-pressed={on}
              disabled={checked}
              onClick={() =>
                multi
                  ? setPicked((p) => (p.includes(a.answer_id) ? p.filter((x) => x !== a.answer_id) : [...p, a.answer_id]))
                  : check([a.answer_id])
              }
            >
              {checked && a.correct && <CheckCircle size={26} weight="fill" aria-hidden="true" />}
              {checked && on && !a.correct && <XCircle size={26} weight="fill" aria-hidden="true" />}
              <span>{a.answer}</span>
            </button>
          );
        })}
      </div>
      <div className="sh-q__foot" aria-live="polite">
        {checked ? (
          <>
            <p className={`sh-q__verdict${right ? " is-right" : " is-wrong"}`}>
              {right ? `Right! +${POINTS_PER_ANSWER} pts` : "Not quite. The right answer is highlighted."}
            </p>
            <button type="button" className="sh-btn sh-btn--xl" onClick={advance}>
              {index + 1 >= questions.length ? "See score" : "Next question"}
              <ArrowRight size={22} weight="bold" aria-hidden="true" />
            </button>
          </>
        ) : (
          multi && (
            <button type="button" className="sh-btn sh-btn--xl" disabled={!picked.length} onClick={() => check(picked)}>
              Check
            </button>
          )
        )}
      </div>
    </section>
  );
}
