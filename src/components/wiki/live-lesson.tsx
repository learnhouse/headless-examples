"use client";

import { ArrowSquareOut, CaretDown, CheckCircle, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import ActivityBody from "@/components/lesson/activity-body";
import LessonContent from "@/components/lesson/lesson-content";
import { flattenCourse, isDoc } from "@/lib/api";
import { useActivity, useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";

/**
 * A LearnHouse lesson living inside the wiki page as a block. It reads
 * the lesson from the API every time the page renders, so it never
 * drifts from what learners see in the academy.
 */
export default function LiveLesson({
  courseUuid,
  activityUuid,
  onRemove,
}: {
  courseUuid: string;
  activityUuid: string;
  onRemove?: () => void;
}) {
  const courses = useCourses();
  const course = useCourse(courseUuid);
  const activity = useActivity(activityUuid);
  const progress = useProgress("wiki");
  const [open, setOpen] = useState(true);
  const quiz = progress.state.quizzes[activityUuid];

  const where = course.data
    ? flattenCourse(course.data).find((f) => f.activity.activity_uuid === activityUuid)
    : null;
  const error = courses.error || course.error || activity.error;
  const bodyId = `wk-live-${activityUuid}`;

  return (
    <section className="wk-live" aria-label={`LearnHouse lesson: ${activity.data?.name ?? "loading"}`}>
      <header className="wk-live__head">
        <span className="wk-live__mark" aria-hidden="true">
          LH
        </span>
        <div className="wk-live__titles">
          <p className="wk-live__crumb">
            {course.data?.name ?? "LearnHouse"}
            {where && where.chapter.name !== activity.data?.name && <> · {where.chapter.name}</>}
          </p>
          <p className="wk-live__title">{activity.data?.name ?? "Loading lesson…"}</p>
        </div>
        <span className="wk-live__sync" title="Read from LearnHouse on every page load">
          <span className="wk-live__dot" aria-hidden="true" />
          Live
        </span>
        {quiz && (
          <span className="wk-live__score">
            <CheckCircle size={14} weight="fill" aria-hidden="true" />
            {quiz.correct}/{quiz.total}
          </span>
        )}
        <div className="wk-live__tools">
          <a
            className="wk-tool"
            href={`/reader/${courseUuid}/${activityUuid}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in the academy"
            title="Open in the academy"
          >
            <ArrowSquareOut size={15} />
          </a>
          {onRemove && (
            <button type="button" className="wk-tool" onClick={onRemove} aria-label="Remove block" title="Remove block">
              <Trash size={15} />
            </button>
          )}
          <button
            type="button"
            className={`wk-tool${open ? "" : " is-closed"}`}
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={bodyId}
            aria-label={open ? "Collapse lesson" : "Expand lesson"}
            title={open ? "Collapse" : "Expand"}
          >
            <CaretDown size={15} />
          </button>
        </div>
      </header>

      {open && (
        <div className="wk-live__body" id={bodyId}>
          {error ? (
            <p className="wk-note wk-note--error">This lesson could not load: {error}</p>
          ) : !activity.data || !courses.data ? (
            <div className="wk-skel" aria-busy="true" aria-label="Loading lesson">
              <span />
              <span />
              <span />
            </div>
          ) : isDoc(activity.data.content) ? (
            <LessonContent
              doc={activity.data.content}
              ctx={{ orgUuid: courses.data.orgUuid, courseUuid, activityUuid }}
              onQuiz={(o) => progress.recordQuiz(activityUuid, o.correct, o.total)}
              className="wk-lesson"
            />
          ) : (
            <ActivityBody
              activity={activity.data}
              orgUuid={courses.data.orgUuid}
              courseUuid={courseUuid}
              className="wk-lesson"
            />
          )}
        </div>
      )}
    </section>
  );
}
