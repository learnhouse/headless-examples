"use client";

import Link from "next/link";
import { flattenCourse, parseLearnings } from "@/lib/api";
import { useCourse } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Breadcrumbs, NS, Status } from "./shell";

export default function CivicCourse({ courseUuid }: { courseUuid: string }) {
  const { data: course, error, loading } = useCourse(courseUuid);
  const { isDone, courseProgress, state } = useProgress(NS);

  const steps = course ? flattenCourse(course) : [];
  const { done, total } = courseProgress(steps.map((s) => s.activity.activity_uuid));
  const resume = state.lastActivity[courseUuid];
  const firstOpen = steps.find((s) => !isDone(s.activity.activity_uuid)) ?? steps[0];
  const learnings = parseLearnings(course?.learnings);

  return (
    <main id="main" className="cl-main cl-wrap">
      <Breadcrumbs
        items={[
          { href: "/civic", label: "Training courses" },
          { label: course?.name ?? "Course" },
        ]}
      />
      {error && <Status kind="error">We could not load this course ({error}). Please try again later.</Status>}
      {loading && <Status>Loading the course…</Status>}

      {course && (
        <div className="cl-columns">
          <div className="cl-columns__main">
            <h1 className="cl-h1">{course.name}</h1>
            {course.description && <p className="cl-lead">{course.description}</p>}

            <dl className="cl-facts cl-facts--wide">
              <div>
                <dt>Parts</dt>
                <dd>{course.chapters.length}</dd>
              </div>
              <div>
                <dt>Lessons</dt>
                <dd>{total}, about a minute each</dd>
              </div>
              <div>
                <dt>Your progress</dt>
                <dd>{done === 0 ? "Not started" : done === total ? "Finished" : `${done} of ${total} finished`}</dd>
              </div>
            </dl>

            {firstOpen && (
              <Link
                className="cl-button cl-button--start"
                href={`/civic/${courseUuid}/${(done && resume) || firstOpen.activity.activity_uuid}`}
              >
                {done === 0 ? "Start the course" : done === total ? "Read the course again" : "Continue the course"}
              </Link>
            )}

            <h2 className="cl-h2" id="contents">
              Contents
            </h2>
            <ol className="cl-parts">
              {course.chapters.map((ch, ci) => (
                <li key={ch.chapter_uuid} className="cl-part">
                  <h3 className="cl-h3">
                    <span className="cl-part__num">Part {ci + 1}:</span> {ch.name}
                  </h3>
                  <ol className="cl-lessons">
                    {ch.activities.map((a) => {
                      const finished = isDone(a.activity_uuid);
                      return (
                        <li key={a.activity_uuid} className="cl-lesson-row">
                          <Link href={`/civic/${courseUuid}/${a.activity_uuid}`}>{a.name}</Link>
                          <span className={`cl-tag${finished ? " cl-tag--done" : ""}`}>
                            {finished ? "Finished" : "Not started"}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </li>
              ))}
            </ol>
          </div>

          {learnings.length > 0 && (
            <aside className="cl-columns__side" aria-labelledby="cl-learn">
              <div className="cl-panel cl-panel--side">
                <h2 className="cl-panel__title" id="cl-learn">
                  What you will learn
                </h2>
                <ul className="cl-list">
                  {learnings.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
