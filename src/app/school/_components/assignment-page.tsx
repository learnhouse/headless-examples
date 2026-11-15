"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Clock,
  Confetti,
  PaperPlaneTilt,
  Question,
} from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { docQuizzes, isDoc, readingMinutes } from "@/lib/api";
import { useActivity, useCourse } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { ErrorCard, Loading, TopBar } from "./chrome";
import { CLASS, NS, STATUS_LABEL, assignmentsOf, dueLabel, fmtTime, statusOf, useToday } from "./schedule";

const EMBED = { bgcolor: "FFFFFF", textcolor: "1F2A1F", accentcolor: "16A34A", bordercolor: "E7E2D6" };

export default function AssignmentPage({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const today = useToday();
  const { data: course, error: courseError } = useCourse(courseUuid);
  const { data: activity, error, loading } = useActivity(activityUuid);
  const { state, markDone, toggleDone, recordQuiz, setLastActivity, setExtra } = useProgress(NS);

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
  }, [courseUuid, activityUuid, setLastActivity]);

  // Returning to the class page shows the unit this lesson belongs to.
  const unit = state.extra.unit;
  useEffect(() => {
    if (unit !== courseUuid) setExtra("unit", courseUuid);
  }, [unit, courseUuid, setExtra]);

  const list = useMemo(() => (course && today ? assignmentsOf(course, today) : []), [course, today]);
  const index = list.findIndex((a) => a.activity.activity_uuid === activityUuid);
  const here = index >= 0 ? list[index] : null;
  const prev = index > 0 ? list[index - 1] : null;
  const next = index >= 0 && index < list.length - 1 ? list[index + 1] : null;

  const doneAt = state.completed[activityUuid];
  const status = here && today ? statusOf(here, today, doneAt) : null;
  const quiz = Object.entries(state.quizzes)
    .filter(([k]) => k.startsWith(`${activityUuid}:`))
    .reduce((acc, [, r]) => ({ correct: acc.correct + r.correct, total: acc.total + r.total }), { correct: 0, total: 0 });
  const doc = activity && isDoc(activity.content) ? activity.content : null;
  const hasQuiz = doc ? docQuizzes(doc).length > 0 : false;

  // Move focus to the confirmation so keyboard and screen reader users hear it.
  const confirmRef = useRef<HTMLDivElement>(null);
  const justTurnedIn = useRef(false);
  useEffect(() => {
    if (doneAt && justTurnedIn.current) {
      confirmRef.current?.focus();
      justTurnedIn.current = false;
    }
  }, [doneAt]);

  const turnIn = () => {
    justTurnedIn.current = true;
    markDone(activityUuid);
  };

  return (
    <>
      <TopBar />
      <main id="main" className="ms-main ms-main--lesson">
        <Link href="/school" className="ms-backlink">
          <ArrowLeft weight="bold" aria-hidden="true" /> Back to class
        </Link>

        {error || courseError ? (
          <ErrorCard title="We couldn't open this assignment." detail={error || courseError} />
        ) : loading || !activity ? (
          <Loading label="Opening the assignment…" />
        ) : (
          <>
            <header className="ms-lhead">
              {here && (
                <p className="ms-eyebrow">
                  {course?.name} · Week {here.week + 1}: {here.chapter.name}
                </p>
              )}
              <h1 className="ms-lhead__title">{activity.name}</h1>
              <p className="ms-lhead__meta">
                {status && <span className={`ms-pill ms-pill--${status}`}>{STATUS_LABEL[status]}</span>}
                {here && today && <span>{dueLabel(here.due, today)}</span>}
                {doc && (
                  <span>
                    <Clock aria-hidden="true" /> {readingMinutes(doc)} min read
                  </span>
                )}
                {hasQuiz && (
                  <span>
                    <Question aria-hidden="true" /> Practice quiz inside
                  </span>
                )}
              </p>
            </header>

            <div className="ms-lgrid">
              <article className="ms-paper">
                <ActivityBody
                  activity={activity}
                  orgUuid={course?.org_uuid ?? ""}
                  courseUuid={courseUuid}
                  embedColors={EMBED}
                  className="ms-lesson"
                  onQuiz={(q) => recordQuiz(`${activityUuid}:${q.quizId}`, q.correct, q.total)}
                />
              </article>

              <aside className="ms-turnin" aria-label="Turn in">
                {doneAt ? (
                  <div className="ms-turnin__done" ref={confirmRef} tabIndex={-1} role="status">
                    <span className="ms-burst" aria-hidden="true">
                      <Confetti weight="fill" />
                    </span>
                    <p className="ms-turnin__title">Turned in!</p>
                    <p className="ms-turnin__text">
                      Nice work. {CLASS.teacher} can see it now.
                      <br />
                      <small>
                        {fmtTime(doneAt)}
                        {status === "late" ? " · after the due date" : ""}
                      </small>
                    </p>
                    {quiz.total > 0 && (
                      <p className="ms-turnin__quiz">
                        Practice quiz: {quiz.correct} of {quiz.total} right
                      </p>
                    )}
                    {next ? (
                      <Link href={`/school/${courseUuid}/${next.activity.activity_uuid}`} className="ms-btn">
                        Next: {next.activity.name} <ArrowRight weight="bold" aria-hidden="true" />
                      </Link>
                    ) : (
                      <Link href="/school" className="ms-btn">
                        Back to class
                      </Link>
                    )}
                    <button type="button" className="ms-btn ms-btn--ghost" onClick={() => toggleDone(activityUuid)}>
                      <ArrowCounterClockwise weight="bold" aria-hidden="true" /> Undo turn in
                    </button>
                  </div>
                ) : (
                  <div className="ms-turnin__todo">
                    <p className="ms-turnin__title">Your work</p>
                    <p className="ms-turnin__text">
                      Done reading? Turn it in so {CLASS.teacher} knows you finished.
                    </p>
                    {hasQuiz && (
                      <p className="ms-turnin__quiz">
                        {quiz.total > 0
                          ? `Practice quiz: ${quiz.correct} of ${quiz.total} right`
                          : "Try the practice quiz first. It's just for you."}
                      </p>
                    )}
                    {status === "missing" && (
                      <p className="ms-missing">This was due already. You can still turn it in.</p>
                    )}
                    <button type="button" className="ms-btn ms-btn--big" onClick={turnIn}>
                      <PaperPlaneTilt weight="fill" aria-hidden="true" /> Turn in
                    </button>
                  </div>
                )}
              </aside>
            </div>

            <nav className="ms-pager" aria-label="Other assignments">
              {prev ? (
                <Link href={`/school/${courseUuid}/${prev.activity.activity_uuid}`} className="ms-pager__link">
                  <ArrowLeft weight="bold" aria-hidden="true" />
                  <span>
                    <small>Previous</small>
                    {prev.activity.name}
                  </span>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link
                  href={`/school/${courseUuid}/${next.activity.activity_uuid}`}
                  className="ms-pager__link ms-pager__link--next"
                >
                  <span>
                    <small>Next</small>
                    {next.activity.name}
                  </span>
                  <ArrowRight weight="bold" aria-hidden="true" />
                </Link>
              )}
            </nav>
          </>
        )}
      </main>
    </>
  );
}
