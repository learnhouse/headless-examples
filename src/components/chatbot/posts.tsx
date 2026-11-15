"use client";

import {
  ArrowSquareOut,
  BookOpenText,
  CheckCircle,
  GraduationCap,
  MagnifyingGlass,
  Question,
  SunHorizon,
  XCircle,
} from "@phosphor-icons/react";
import type { SearchResults } from "@/lib/api";
import { type LessonPick, type QuizPick, lessonHref } from "./data";

export type AuthorId = "huddle" | "you" | "priya" | "tomas" | "jo";

export const AUTHORS: Record<AuthorId, { name: string; initials: string; tone: string; bot?: boolean }> = {
  huddle: { name: "Huddle", initials: "", tone: "bot", bot: true },
  you: { name: "You", initials: "YO", tone: "you" },
  priya: { name: "Priya Raman", initials: "PR", tone: "a" },
  tomas: { name: "Tomás Ferreira", initials: "TF", tone: "b" },
  jo: { name: "Jo Okafor", initials: "JO", tone: "c" },
};

export type Payload =
  | { kind: "text"; text: string }
  | { kind: "lesson"; label: string; lesson: LessonPick }
  | { kind: "quiz"; quiz: QuizPick }
  | { kind: "search"; query: string; results: SearchResults | null; error?: string }
  | { kind: "verdict"; correct: boolean; right: string; quiz: QuizPick }
  | { kind: "help" };

export interface Msg {
  id: string;
  author: AuthorId;
  time: string;
  payload: Payload;
}

export function Avatar({ author }: { author: AuthorId }) {
  const a = AUTHORS[author];
  return (
    <span className={`hb-avatar hb-avatar--${a.tone}`} aria-hidden="true">
      {a.bot ? <GraduationCap size={18} weight="fill" /> : a.initials}
    </span>
  );
}

export function LessonCard({ label, lesson }: { label: string; lesson: LessonPick }) {
  const href = lessonHref(lesson.courseUuid, lesson.activityUuid);
  return (
    <div className="hb-card">
      <div className="hb-card__main">
        <p className="hb-card__label">
          <SunHorizon size={15} weight="bold" aria-hidden="true" />
          {label}
        </p>
        <a className="hb-card__title" href={href}>
          {lesson.name}
        </a>
        <p className="hb-card__excerpt">{lesson.excerpt}</p>
        <p className="hb-card__meta">
          {lesson.courseName} · {lesson.chapterName}
        </p>
        <div className="hb-card__actions">
          <a className="hb-btn hb-btn--primary" href={href}>
            Open lesson
          </a>
          <a className="hb-btn" href={`/reader/${lesson.courseUuid}`}>
            View course
          </a>
        </div>
      </div>
      {lesson.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hb-card__thumb" src={lesson.image} alt="" loading="lazy" />
      )}
    </div>
  );
}

export function QuizCard({
  quiz,
  picked,
  onAnswer,
}: {
  quiz: QuizPick;
  picked?: string;
  onAnswer?: (answerId: string) => void;
}) {
  const answered = !!picked;
  const right = quiz.question.answers.find((a) => a.correct);
  const gotIt = answered && right?.answer_id === picked;
  return (
    <div className="hb-card hb-card--quiz">
      <div className="hb-card__main">
        <p className="hb-card__label">
          <Question size={15} weight="bold" aria-hidden="true" />
          Quick quiz · from “{quiz.lessonName}”
        </p>
        <p className="hb-quiz__q" id={`hb-q-${quiz.key}`}>
          {quiz.question.question}
        </p>
        <div className="hb-quiz__answers" role="group" aria-labelledby={`hb-q-${quiz.key}`}>
          {quiz.question.answers.map((a) => {
            const state = !answered
              ? ""
              : a.correct
                ? " is-right"
                : a.answer_id === picked
                  ? " is-wrong"
                  : " is-dim";
            return (
              <button
                key={a.answer_id}
                type="button"
                className={`hb-quiz__answer${state}`}
                aria-pressed={a.answer_id === picked}
                disabled={answered || !onAnswer}
                onClick={() => onAnswer?.(a.answer_id)}
              >
                {answered && a.correct && <CheckCircle size={16} weight="fill" aria-hidden="true" />}
                {answered && !a.correct && a.answer_id === picked && (
                  <XCircle size={16} weight="fill" aria-hidden="true" />
                )}
                <span>{a.answer}</span>
              </button>
            );
          })}
        </div>
        {answered && (
          <p className={`hb-quiz__result${gotIt ? " is-right" : " is-wrong"}`}>
            {gotIt ? "You got it." : "Not this time."} Huddle replied in the thread.
          </p>
        )}
      </div>
    </div>
  );
}

export function SearchReply({ query, results, error }: { query: string; results: SearchResults | null; error?: string }) {
  if (error) {
    return <p className="hb-text">Search is unavailable right now ({error}). Try again in a moment.</p>;
  }
  if (!results) return null;
  const lessons = results.activities.slice(0, 5);
  const courses = results.courses.slice(0, 3);
  if (!lessons.length && !courses.length) {
    return (
      <p className="hb-text">
        Nothing matched “{query}”. Try a broader word, like <code>/learn grading</code>.
      </p>
    );
  }
  return (
    <div className="hb-card hb-card--search">
      <div className="hb-card__main">
        <p className="hb-card__label">
          <MagnifyingGlass size={15} weight="bold" aria-hidden="true" />
          Results for “{query}”
        </p>
        {lessons.length > 0 && (
          <ul className="hb-results">
            {lessons.map((a) => (
              <li key={a.activity_uuid}>
                <BookOpenText size={16} aria-hidden="true" />
                <span>
                  <a href={lessonHref(a.course_uuid, a.activity_uuid)}>{a.name}</a>
                  <small>
                    {a.course_name} · {a.chapter_name}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
        {courses.length > 0 && (
          <div className="hb-chips" aria-label="Matching courses">
            {courses.map((c) => (
              <a key={c.course_uuid} className="hb-chip" href={`/reader/${c.course_uuid}`}>
                {c.name}
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Verdict({ correct, right, quiz }: { correct: boolean; right: string; quiz: QuizPick }) {
  return (
    <div className="hb-text">
      <p>
        {correct ? (
          <>
            <strong>Correct.</strong> “{right}” is the answer.
          </>
        ) : (
          <>
            <strong>Not quite.</strong> The answer is “{right}”.
          </>
        )}
      </p>
      <p>
        It comes from{" "}
        <a href={lessonHref(quiz.courseUuid, quiz.activityUuid)}>{quiz.lessonName}</a> in{" "}
        {quiz.courseName}. Type <code>/quiz</code> in the channel for another one.
      </p>
    </div>
  );
}

export function HelpReply() {
  return (
    <div className="hb-text">
      <p>Here is what I can do in this channel:</p>
      <ul className="hb-help">
        <li>
          <code>/learn &lt;topic&gt;</code> searches every lesson and course in the academy
        </li>
        <li>
          <code>/lesson</code> posts another lesson from today’s course
        </li>
        <li>
          <code>/quiz</code> posts another quiz question
        </li>
      </ul>
      <p>Every morning I post a lesson of the day and a quiz to answer in the thread.</p>
    </div>
  );
}
