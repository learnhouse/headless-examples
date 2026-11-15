"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, Circle, ListBullets, Seal } from "@phosphor-icons/react";
import { flattenCourse, getActivityTypeLabel } from "@/lib/api";
import { useActivity } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import ActivityBody from "@/components/lesson/activity-body";
import { NS, addDays, dueLabel, fmtDate, statusOf, useCatalog, useToday } from "./data";
import { Bar, ErrorState, Loading, StatusBadge } from "./ui";

const EMBED = { bgcolor: "FFFFFF", textcolor: "0F172A", accentcolor: "1E40AF", bordercolor: "E2E8F0" };

export default function LessonPage({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const router = useRouter();
  const { data, error, loading, retry } = useCatalog();
  const today = useToday();
  const { data: activity, error: actError, loading: actLoading } = useActivity(activityUuid);
  const { isDone, markDone, toggleDone, setLastActivity, recordQuiz, courseProgress } = useProgress(NS);

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
    window.scrollTo(0, 0);
  }, [courseUuid, activityUuid, setLastActivity]);

  if (loading || !today) return <Loading label="Loading lesson" />;
  if (error || !data) return <ErrorState message={error || "No data returned."} onRetry={retry} />;

  const item = data.items.find((i) => i.course.course_uuid === courseUuid);
  const flat = item ? flattenCourse(item.course) : [];
  const index = flat.findIndex((f) => f.activity.activity_uuid === activityUuid);
  if (!item || index < 0)
    return (
      <div className="ac-wrap">
        <div className="ac-state">
          <p>This lesson isn&apos;t part of your training plan.</p>
          <Link href="/corporate" className="ac-btn ac-btn--ghost">
            Back to my training
          </Link>
        </div>
      </div>
    );

  const here = flat[index];
  const prev = flat[index - 1];
  const next = flat[index + 1];
  const { done, total, percent } = courseProgress(item.lessonIds);
  const status = statusOf(done, total, item.dueOffset);
  const thisDone = isDone(activityUuid);
  const course = item.course;

  const completeAndGo = () => {
    markDone(activityUuid);
    router.push(next ? `/corporate/${courseUuid}/${next.activity.activity_uuid}` : `/corporate/${courseUuid}`);
  };

  return (
    <div className="ac-lessonwrap">
      <aside className="ac-outline" aria-label="Course outline">
        <details className="ac-outline__details" open>
          <summary className="ac-outline__summary">
            <ListBullets size={16} aria-hidden="true" /> Outline
            <span className="ac-muted">
              {done}/{total}
            </span>
          </summary>
          <Link href={`/corporate/${courseUuid}`} className="ac-outline__course">
            {course.name}
          </Link>
          <div className="ac-outline__status">
            <StatusBadge status={status} />
            <span className="ac-muted">
              {item.dueOffset === null
                ? "Self-paced"
                : `Due ${fmtDate(addDays(today, item.dueOffset))}`}
            </span>
          </div>
          <Bar percent={percent} status={status} label={`${course.name} progress`} />
          <ol className="ac-outline__chapters">
            {course.chapters.map((ch, ci) => (
              <li key={ch.chapter_uuid}>
                <p className="ac-outline__chapter">
                  {ci + 1}. {ch.name}
                </p>
                <ul>
                  {ch.activities.map((a) => {
                    const d = isDone(a.activity_uuid);
                    const current = a.activity_uuid === activityUuid;
                    return (
                      <li key={a.activity_uuid}>
                        <Link
                          href={`/corporate/${courseUuid}/${a.activity_uuid}`}
                          className={`ac-outline__lesson${current ? " is-current" : ""}`}
                          aria-current={current ? "page" : undefined}
                        >
                          {d ? (
                            <CheckCircle size={16} weight="fill" className="ac-ok" aria-label="Completed" />
                          ) : (
                            <Circle size={16} className="ac-faint" aria-label="Not completed" />
                          )}
                          <span>{a.name}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </details>
      </aside>

      <article className="ac-reader">
        <nav className="ac-crumbs" aria-label="Breadcrumb">
          <Link href="/corporate">My training</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/corporate/${courseUuid}`}>{course.name}</Link>
        </nav>
        <header className="ac-reader__head">
          <p className="ac-eyebrow">
            Module {here.chapterIndex + 1} · {here.chapter.name} · Lesson {index + 1} of {flat.length}
          </p>
          <h1 className="ac-h1">{here.activity.name}</h1>
          <p className="ac-muted">
            {getActivityTypeLabel(here.activity.activity_type)}
            {item.kind === "required" && status !== "complete" && item.dueOffset !== null && (
              <> · {dueLabel(item.dueOffset, status)}</>
            )}
          </p>
        </header>

        <div className="ac-reader__body">
          {actLoading ? (
            <Loading label="Loading lesson content" />
          ) : actError || !activity ? (
            <ErrorState message={actError || "This lesson didn't load."} />
          ) : (
            <ActivityBody
              activity={activity}
              orgUuid={data.orgUuid}
              courseUuid={courseUuid}
              embedColors={EMBED}
              onQuiz={(q) => recordQuiz(`${activityUuid}:${q.quizId}`, q.correct, q.total)}
              className="ac-lh"
            />
          )}
        </div>

        <footer className="ac-reader__foot">
          <label className="ac-check ac-check--inline">
            <input type="checkbox" checked={thisDone} onChange={() => toggleDone(activityUuid)} />
            <span>{thisDone ? "Completed" : "Mark as complete"}</span>
          </label>
          <div className="ac-reader__nav">
            {prev && (
              <Link
                href={`/corporate/${courseUuid}/${prev.activity.activity_uuid}`}
                className="ac-btn ac-btn--ghost"
                aria-label={`Previous lesson: ${prev.activity.name}`}
              >
                <ArrowLeft size={14} aria-hidden="true" /> Previous
              </Link>
            )}
            <button type="button" className="ac-btn ac-btn--primary" onClick={completeAndGo}>
              {next ? (
                <>
                  {thisDone ? "Next lesson" : "Complete and continue"} <ArrowRight size={14} aria-hidden="true" />
                </>
              ) : (
                <>
                  <Seal size={16} aria-hidden="true" /> {thisDone ? "Back to course" : "Finish course"}
                </>
              )}
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
}
