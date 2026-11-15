"use client";

import Link from "next/link";
import { ArrowLeft, Certificate, CheckCircle, Circle, LockSimple } from "@phosphor-icons/react";
import { flattenCourse, getThumbnailUrl, parseLearnings } from "@/lib/api";
import { courseRecord, fmtHours, lessonMinutes, useClinician, useEntry } from "./data";
import { Bar, Failed, Loading, Status } from "./ui";

export default function CoursePage({ courseUuid }: { courseUuid: string }) {
  const { data: entry, error, loading } = useEntry(courseUuid);
  const { state, isDone } = useClinician();

  if (loading) return <div className="cp-wrap cp-page"><Loading label="Loading activity…" /></div>;
  if (error || !entry)
    return (
      <div className="cp-wrap cp-page">
        <Failed message={error ? `This activity didn't load: ${error}` : "Activity not found."} />
      </div>
    );

  const { course, content, seat } = entry;
  const rec = courseRecord(entry, state.completed);
  const flat = flattenCourse(course);
  const nextUp =
    flat.find((f) => f.activity.activity_uuid === state.lastActivity[courseUuid] && !isDone(f.activity.activity_uuid)) ||
    flat.find((f) => !isDone(f.activity.activity_uuid)) ||
    flat[0];
  const learnings = parseLearnings(course.learnings);
  const thumb = getThumbnailUrl(course.org_uuid || "", course.course_uuid, course.thumbnail_image);

  return (
    <div className="cp-wrap cp-page">
      <Link href="/clinic" className="cp-back">
        <ArrowLeft aria-hidden="true" /> All activities
      </Link>
      <div className="cp-course">
        <div className="cp-course__main">
          <p className="cp-eyebrow">Approved CE activity</p>
          <h1 className="cp-h1">{course.name}</h1>
          {course.description && <p className="cp-sub">{course.description}</p>}

          {learnings.length > 0 && (
            <section className="cp-card cp-objectives" aria-labelledby="cp-obj">
              <h2 id="cp-obj" className="cp-h2">
                Learning objectives
              </h2>
              <p className="cp-muted">After completing this activity, you will be able to:</p>
              <ul>
                {learnings.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="cp-modules" className="cp-modules">
            <h2 id="cp-modules" className="cp-h2">
              Modules
            </h2>
            {course.chapters.map((ch, ci) => (
              <div key={ch.chapter_uuid} className="cp-card cp-module">
                <h3 className="cp-h3">
                  <span className="cp-module__num">Module {ci + 1}</span> {ch.name}
                </h3>
                <ol className="cp-lessons">
                  {ch.activities.map((a) => {
                    const done = isDone(a.activity_uuid);
                    return (
                      <li key={a.activity_uuid}>
                        <Link href={`/clinic/${courseUuid}/${a.activity_uuid}`} className="cp-lesson-link">
                          {done ? (
                            <CheckCircle weight="fill" className="cp-ok" aria-label="Completed" />
                          ) : (
                            <Circle className="cp-faint" aria-label="Not completed" />
                          )}
                          <span className="cp-lesson-link__name">{a.name}</span>
                          <span className="cp-muted cp-num">
                            {Math.round(lessonMinutes(content[a.activity_uuid]))} min
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </section>
        </div>

        <aside className="cp-course__side">
          <div className="cp-card cp-side">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {thumb && <img src={thumb} alt="" className="cp-side__img" />}
            <div className="cp-side__credit">
              <span className="cp-big">{fmtHours(seat.hours)}</span>
              <span>contact hours</span>
            </div>
            <dl className="cp-breakdown">
              <div>
                <dt>Reading</dt>
                <dd>{Math.round(seat.reading)} min</dd>
              </div>
              <div>
                <dt>Videos ({seat.videos})</dt>
                <dd>{seat.videos * 3} min</dd>
              </div>
              <div>
                <dt>Knowledge checks ({seat.quizzes})</dt>
                <dd>{seat.quizzes * 2} min</dd>
              </div>
              <div>
                <dt>Flashcards ({seat.flashcards})</dt>
                <dd>{Math.round(seat.flashcards * 0.5)} min</dd>
              </div>
              <div className="cp-breakdown__total">
                <dt>Seat time</dt>
                <dd>{seat.minutes} min</dd>
              </div>
            </dl>
            <div className="cp-side__progress">
              <Status percent={rec.percent} complete={rec.complete} />
              <Bar value={rec.percent} label="Activity progress" />
              <p className="cp-muted">
                {rec.done} of {rec.total} lessons completed. Hours are awarded when every lesson is complete.
              </p>
            </div>
            {nextUp && !rec.complete && (
              <Link href={`/clinic/${courseUuid}/${nextUp.activity.activity_uuid}`} className="cp-btn cp-btn--block">
                {rec.done ? "Continue activity" : "Start activity"}
              </Link>
            )}
            {rec.complete ? (
              <Link href={`/clinic/certificate/${courseUuid}`} className="cp-btn cp-btn--block cp-btn--ghost">
                <Certificate aria-hidden="true" /> View certificate
              </Link>
            ) : (
              <p className="cp-locked">
                <LockSimple aria-hidden="true" /> Certificate unlocks on completion
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
