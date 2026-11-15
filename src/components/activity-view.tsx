"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import {
  type CourseStructure,
  flattenCourse,
  getActivityTypeLabel,
  readingMinutes,
  isDoc,
} from "@/lib/api";
import { useActivity } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import ActivityBody from "./lesson/activity-body";
import type { QuizOutcome } from "./lesson/lesson-content";
import Celebration from "./themes/celebration";
import { PixelHud } from "./themes/pixel-quest";
import { useTheme, useThemeMeta } from "./theme-provider";

export default function ActivityView({
  course,
  initialActivityUuid,
}: {
  course: CourseStructure;
  initialActivityUuid: string;
}) {
  const meta = useThemeMeta();
  const { theme } = useTheme();
  const themePrefix = `/${theme}`;
  const [currentUuid, setCurrentUuid] = useState(initialActivityUuid);
  const all = useMemo(() => flattenCourse(course), [course]);
  const progress = useProgress(theme);
  const { isDone, markDone, toggleDone, recordQuiz, setLastActivity } = progress;
  const lesson = useActivity(currentUuid);
  const [celebrate, setCelebrate] = useState(0);

  useEffect(() => {
    setLastActivity(course.course_uuid, currentUuid);
  }, [course.course_uuid, currentUuid, setLastActivity]);

  const onQuiz = useCallback(
    ({ correct, total }: QuizOutcome) => {
      recordQuiz(currentUuid, correct, total);
      if (correct === total) {
        markDone(currentUuid);
        setCelebrate((n) => n + 1);
      }
    },
    [currentUuid, markDone, recordQuiz]
  );

  const idx = all.findIndex((a) => a.activity.activity_uuid === currentUuid);
  const current = all[idx];
  const prev = idx > 0 ? all[idx - 1] : null;
  const next = idx < all.length - 1 ? all[idx + 1] : null;

  const navigateTo = useCallback(
    (uuid: string, completeCurrent = false) => {
      if (completeCurrent) markDone(currentUuid);
      setCurrentUuid(uuid);
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.history.replaceState(
        null,
        "",
        `${themePrefix}/courses/${course.course_uuid}/activity/${uuid}`
      );
    },
    [course.course_uuid, themePrefix, currentUuid, markDone]
  );

  if (!current) {
    return (
      <div className="t-error">
        <strong>Activity not found.</strong>
        <Link href={`${themePrefix}/courses/${course.course_uuid}`} className="t-pill">
          ← Back to course
        </Link>
      </div>
    );
  }

  const { done: doneCount, total, percent } = progress.courseProgress(
    all.map((a) => a.activity.activity_uuid)
  );
  const currentDone = isDone(currentUuid);

  return (
    <div className="av">
      <nav className="av-breadcrumb">
        <Link href={themePrefix} className="av-breadcrumb__item">
          Courses
        </Link>
        <span className="av-breadcrumb__sep">/</span>
        <Link
          href={`${themePrefix}/courses/${course.course_uuid}`}
          className="av-breadcrumb__item"
        >
          {course.name.length > 28
            ? course.name.slice(0, 28) + "…"
            : course.name}
        </Link>
        <span className="av-breadcrumb__sep">/</span>
        <span className="av-breadcrumb__current">{current.activity.name}</span>
      </nav>

      <div className="av-progress">
        <button
          className="av-progress__arrow"
          disabled={!prev}
          onClick={() => prev && navigateTo(prev.activity.activity_uuid)}
          aria-label="Previous lesson"
        >
          ←
        </button>
        <div className="av-progress__track">
          {all.map((a, i) => {
            const active = i === idx;
            const done = isDone(a.activity.activity_uuid);
            return (
              <button
                key={a.activity.activity_uuid}
                className={`av-progress__seg ${active ? "is-active" : ""} ${
                  done ? "is-done" : ""
                }`}
                title={a.activity.name}
                onClick={() => navigateTo(a.activity.activity_uuid)}
              />
            );
          })}
        </div>
        <button
          className="av-progress__arrow"
          disabled={!next}
          onClick={() => next && navigateTo(next.activity.activity_uuid)}
          aria-label="Next lesson"
        >
          →
        </button>
        <span className="av-progress__label">
          {doneCount}/{total} · {percent}%
        </span>
      </div>

      {theme === "pixel" && <PixelHud course={course} currentUuid={currentUuid} />}

      <div className="av-header">
        <div className="av-header__label">
          Chapter {current.chapterIndex + 1} · {current.chapter.name} ·{" "}
          {getActivityTypeLabel(current.activity.activity_type)}
          {lesson.data && isDoc(lesson.data.content) && (
            <> · {readingMinutes(lesson.data.content)} min read</>
          )}
        </div>
        <h1 className="av-header__title">{current.activity.name}</h1>
      </div>

      <div className="av-content">
        <aside className="av-sidebar">
          <div className="av-sidebar__label">Contents</div>
          {course.chapters.map((ch, ci) => (
            <div key={ch.chapter_uuid} className="av-sidebar__group">
              <div className="av-sidebar__group-title">
                {ci + 1}. {ch.name}
              </div>
              {ch.activities.map((a) => {
                const active = a.activity_uuid === currentUuid;
                const done = isDone(a.activity_uuid);
                if (!a.published) {
                  return (
                    <div
                      key={a.activity_uuid}
                      className="av-sidebar__item av-sidebar__item--disabled"
                    >
                      <span className="av-sidebar__check" />
                      <span className="av-sidebar__name">{a.name}</span>
                    </div>
                  );
                }
                return (
                  <button
                    key={a.activity_uuid}
                    className={`av-sidebar__item ${
                      active ? "is-active" : ""
                    } ${done ? "is-done" : ""}`}
                    onClick={() => navigateTo(a.activity_uuid)}
                  >
                    <span className="av-sidebar__check">
                      {done ? "✓" : active ? "●" : "○"}
                    </span>
                    <span className="av-sidebar__name">{a.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <article className="av-lesson" key={currentUuid}>
          {lesson.loading && (
            <div className="av-lesson__loading" aria-busy="true">
              <span className="t-skeleton av-lesson__line" />
              <span className="t-skeleton av-lesson__line" />
              <span className="t-skeleton av-lesson__line av-lesson__line--short" />
            </div>
          )}
          {lesson.error && (
            <div className="t-error">
              <strong>Could not load this lesson.</strong>
              <span>{lesson.error}</span>
            </div>
          )}
          {lesson.data && (
            <ActivityBody
              activity={lesson.data}
              orgUuid={course.org_uuid || ""}
              courseUuid={course.course_uuid}
              embedColors={meta.embedColors}
              onQuiz={onQuiz}
            />
          )}
          {lesson.data && (
            <div className="av-lesson__done">
              <button
                type="button"
                className={`av-done ${currentDone ? "is-done" : ""}`}
                onClick={() => toggleDone(currentUuid)}
                aria-pressed={currentDone}
              >
                {currentDone ? "✓ Completed" : "Mark as complete"}
              </button>
            </div>
          )}
          <Celebration trigger={celebrate} />
        </article>
      </div>

      <div className="av-bottomnav">
        {prev ? (
          <button
            className="av-bottomnav__btn"
            onClick={() => navigateTo(prev.activity.activity_uuid)}
          >
            <span className="av-bottomnav__label">← Previous</span>
            <span className="av-bottomnav__name">{prev.activity.name}</span>
          </button>
        ) : (
          <span />
        )}
        {next ? (
          <button
            className="av-bottomnav__btn av-bottomnav__btn--next"
            onClick={() => navigateTo(next.activity.activity_uuid, true)}
          >
            <span className="av-bottomnav__label">Next →</span>
            <span className="av-bottomnav__name">{next.activity.name}</span>
          </button>
        ) : (
          <Link
            href={`${themePrefix}/courses/${course.course_uuid}`}
            className="av-bottomnav__btn av-bottomnav__btn--next"
            onClick={() => markDone(currentUuid)}
          >
            <span className="av-bottomnav__label">Finished</span>
            <span className="av-bottomnav__name">Back to course</span>
          </Link>
        )}
      </div>
    </div>
  );
}
