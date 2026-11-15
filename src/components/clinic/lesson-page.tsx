"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowLeft, ArrowRight, Certificate, CheckCircle, Circle, ListBullets, SealCheck } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { flattenCourse } from "@/lib/api";
import { useActivity } from "@/lib/client";
import { courseRecord, fmtHours, lessonMinutes, useClinician, useEntry } from "./data";
import { Bar, Failed, Loading } from "./ui";

export default function LessonPage({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const router = useRouter();
  const { data: entry, error, loading } = useEntry(courseUuid);
  const { state, isDone, markDone, toggleDone, setLastActivity, recordQuiz } = useClinician();
  const cached = entry?.content[activityUuid];
  const fallback = useActivity(entry && !cached ? activityUuid : null);
  const activity = cached || fallback.data;

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
    window.scrollTo(0, 0);
  }, [courseUuid, activityUuid, setLastActivity]);

  if (loading) return <div className="cp-wrap cp-page"><Loading label="Loading lesson…" /></div>;
  if (error || !entry)
    return (
      <div className="cp-wrap cp-page">
        <Failed message={error ? `This lesson didn't load: ${error}` : "Lesson not found."} />
      </div>
    );

  const { course, seat } = entry;
  const flat = flattenCourse(course);
  const idx = flat.findIndex((f) => f.activity.activity_uuid === activityUuid);
  const here = flat[idx];
  const prev = idx > 0 ? flat[idx - 1] : null;
  const next = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null;
  const rec = courseRecord(entry, state.completed);
  const done = isDone(activityUuid);
  const openLesson = flat.find((f) => !isDone(f.activity.activity_uuid));

  if (!here)
    return (
      <div className="cp-wrap cp-page">
        <Failed message="This lesson isn't part of the activity." retry={false} />
        <Link href={`/clinic/${courseUuid}`} className="cp-btn">
          Back to the activity
        </Link>
      </div>
    );

  const outline = (
    <ol className="cp-outline__list">
      {course.chapters.map((ch, ci) => (
        <li key={ch.chapter_uuid}>
          <span className="cp-outline__module">
            Module {ci + 1} · {ch.name}
          </span>
          <ol>
            {ch.activities.map((a) => (
              <li key={a.activity_uuid}>
                <Link
                  href={`/clinic/${courseUuid}/${a.activity_uuid}`}
                  className="cp-outline__link"
                  aria-current={a.activity_uuid === activityUuid ? "page" : undefined}
                >
                  {isDone(a.activity_uuid) ? (
                    <CheckCircle weight="fill" className="cp-ok" aria-label="Completed" />
                  ) : (
                    <Circle className="cp-faint" aria-label="Not completed" />
                  )}
                  <span>{a.name}</span>
                </Link>
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  );

  const goNext = () => {
    markDone(activityUuid);
    if (next) router.push(`/clinic/${courseUuid}/${next.activity.activity_uuid}`);
  };

  return (
    <div className="cp-wrap cp-page cp-lesson-page">
      <Link href={`/clinic/${courseUuid}`} className="cp-back">
        <ArrowLeft aria-hidden="true" /> {course.name}
      </Link>
      <div className="cp-lesson-grid">
        <aside className="cp-outline" aria-label="Activity outline">
          <div className="cp-outline__head">
            <strong>{fmtHours(seat.hours)} contact hours</strong>
            <span className="cp-muted">
              {rec.done}/{rec.total} lessons
            </span>
            <Bar value={rec.percent} label="Activity progress" />
          </div>
          <details className="cp-outline__mobile">
            <summary>
              <ListBullets aria-hidden="true" /> Outline
            </summary>
            {outline}
          </details>
          <div className="cp-outline__desk">{outline}</div>
        </aside>

        <article className="cp-card cp-lesson">
          <header className="cp-lesson__head">
            <p className="cp-eyebrow">
              Module {here.chapterIndex + 1} · Lesson {idx + 1} of {flat.length}
            </p>
            <h1 className="cp-h1">{here.activity.name}</h1>
            <p className="cp-muted">
              {here.chapter.name} · about {Math.round(lessonMinutes(activity || undefined))} min
              {done && (
                <span className="cp-status cp-status--done cp-inline">
                  <CheckCircle weight="fill" aria-hidden="true" /> Completed
                </span>
              )}
            </p>
          </header>

          {!activity && !fallback.error && <Loading label="Loading lesson content…" />}
          {fallback.error && <Failed message={`The lesson content didn't load: ${fallback.error}`} />}
          {activity && (
            <ActivityBody
              activity={activity}
              orgUuid={course.org_uuid || ""}
              courseUuid={courseUuid}
              className="cp-lh"
              embedColors={{ bgcolor: "FFFFFF", textcolor: "0F172A", accentcolor: "0E7490", bordercolor: "E2E8EE" }}
              onQuiz={(q) => recordQuiz(`${activityUuid}:${q.quizId}`, q.correct, q.total)}
            />
          )}

          {rec.complete && (
            <div className="cp-complete" role="status">
              <SealCheck weight="fill" aria-hidden="true" />
              <div>
                <strong>Activity complete. {fmtHours(seat.hours)} contact hours added to your transcript.</strong>
                <span className="cp-muted">Your certificate is ready to view and print.</span>
              </div>
              <Link href={`/clinic/certificate/${courseUuid}`} className="cp-btn">
                <Certificate aria-hidden="true" /> View certificate
              </Link>
            </div>
          )}

          <footer className="cp-lesson__foot">
            <button
              type="button"
              className={`cp-btn cp-btn--ghost${done ? " is-done" : ""}`}
              aria-pressed={done}
              onClick={() => toggleDone(activityUuid)}
            >
              {done ? <CheckCircle weight="fill" aria-hidden="true" /> : <Circle aria-hidden="true" />}
              {done ? "Completed" : "Mark complete"}
            </button>
            <div className="cp-lesson__nav">
              {prev && (
                <Link href={`/clinic/${courseUuid}/${prev.activity.activity_uuid}`} className="cp-btn cp-btn--ghost">
                  <ArrowLeft aria-hidden="true" /> <span className="cp-hide-sm">Previous</span>
                  <span className="cp-sr"> lesson</span>
                </Link>
              )}
              {next ? (
                <button type="button" className="cp-btn" onClick={goNext}>
                  {done ? "Next lesson" : "Complete and continue"} <ArrowRight aria-hidden="true" />
                </button>
              ) : (
                !rec.complete &&
                (done && openLesson ? (
                  <Link href={`/clinic/${courseUuid}/${openLesson.activity.activity_uuid}`} className="cp-btn">
                    {rec.total - rec.done} open {rec.total - rec.done === 1 ? "lesson" : "lessons"} left
                    <ArrowRight aria-hidden="true" />
                  </Link>
                ) : (
                  <button type="button" className="cp-btn" onClick={() => markDone(activityUuid)}>
                    Finish activity <CheckCircle aria-hidden="true" />
                  </button>
                ))
              )}
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
