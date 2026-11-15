"use client";

import Link from "next/link";
import { useEffect } from "react";
import ActivityBody from "@/components/lesson/activity-body";
import { docHeadings, flattenCourse, isDoc, readingMinutes } from "@/lib/api";
import { useActivity, useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Breadcrumbs, NS, Status } from "./shell";

export default function CivicLesson({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const { data: list } = useCourses();
  const { data: course, error: courseError } = useCourse(courseUuid);
  const { data: activity, error, loading } = useActivity(activityUuid);
  const { isDone, toggleDone, recordQuiz, markDone, setLastActivity, setExtra } = useProgress(NS);

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
    setExtra("recent", courseUuid);
  }, [courseUuid, activityUuid, setLastActivity, setExtra]);

  // Move focus to the heading on lesson change, so screen readers announce it.
  useEffect(() => {
    if (activity) document.getElementById("cl-lesson-title")?.focus({ preventScroll: true });
  }, [activity]);

  const steps = course ? flattenCourse(course) : [];
  const i = steps.findIndex((s) => s.activity.activity_uuid === activityUuid);
  const here = i >= 0 ? steps[i] : null;
  const prev = i > 0 ? steps[i - 1] : null;
  const next = i >= 0 ? steps[i + 1] : undefined;
  const doc = activity && isDoc(activity.content) ? activity.content : null;
  const headings = docHeadings(doc).filter((h) => h.level <= 3);
  const finished = isDone(activityUuid);
  const orgUuid = course?.org_uuid || list?.orgUuid || "";

  return (
    <main id="main" className="cl-main cl-wrap">
      <Breadcrumbs
        items={[
          { href: "/civic", label: "Training courses" },
          { href: `/civic/${courseUuid}`, label: course?.name ?? "Course" },
          { label: activity?.name ?? "Lesson" },
        ]}
      />
      {(error || courseError) && (
        <Status kind="error">We could not load this lesson ({error || courseError}). Please try again later.</Status>
      )}
      {loading && <Status>Loading the lesson…</Status>}

      {activity && (
        <div className="cl-columns cl-columns--lesson">
          <article className="cl-columns__main">
            {here && (
              <p className="cl-caption">
                {course?.name}, part {here.chapterIndex + 1}: {here.chapter.name}
              </p>
            )}
            <h1 className="cl-h1" id="cl-lesson-title" tabIndex={-1}>
              {activity.name}
            </h1>
            <p className="cl-meta">
              {here ? `Lesson ${i + 1} of ${steps.length}. ` : ""}
              {doc ? `About ${readingMinutes(doc)} minute${readingMinutes(doc) === 1 ? "" : "s"} to read.` : ""}
              {finished ? " You have finished this lesson." : ""}
            </p>

            <ActivityBody
              activity={activity}
              orgUuid={orgUuid}
              courseUuid={courseUuid}
              className="cl-body"
              onQuiz={(o) => {
                recordQuiz(activityUuid, o.correct, o.total);
                markDone(activityUuid);
              }}
            />

            <div className="cl-finish">
              <button
                type="button"
                className={`cl-button${finished ? " cl-button--secondary" : ""}`}
                aria-pressed={finished}
                onClick={() => toggleDone(activityUuid)}
              >
                {finished ? "Finished. Mark as not finished" : "Mark this lesson as finished"}
              </button>
            </div>

            <nav className="cl-pager" aria-label="Previous and next lesson">
              {prev && (
                <Link href={`/civic/${courseUuid}/${prev.activity.activity_uuid}`} rel="prev" className="cl-pager__link">
                  <span className="cl-pager__dir">Previous lesson</span>
                  <span className="cl-pager__name">{prev.activity.name}</span>
                </Link>
              )}
              {next ? (
                <Link
                  href={`/civic/${courseUuid}/${next.activity.activity_uuid}`}
                  rel="next"
                  className="cl-pager__link cl-pager__link--next"
                >
                  <span className="cl-pager__dir">Next lesson</span>
                  <span className="cl-pager__name">{next.activity.name}</span>
                </Link>
              ) : (
                course && (
                  <Link href={`/civic/${courseUuid}`} className="cl-pager__link cl-pager__link--next">
                    <span className="cl-pager__dir">End of course</span>
                    <span className="cl-pager__name">Back to the course contents</span>
                  </Link>
                )
              )}
            </nav>
          </article>

          {headings.length > 1 && (
            <aside className="cl-columns__side">
              <nav className="cl-toc" aria-labelledby="cl-toc-title">
                <h2 className="cl-toc__title" id="cl-toc-title">
                  On this page
                </h2>
                <ul>
                  {headings.map((h) => (
                    <li key={h.id} className={h.level === 3 ? "cl-toc__sub" : undefined}>
                      <a href={`#${h.id}`}>{h.text}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
