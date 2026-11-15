"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { ArrowLeft, ArrowRight, Check, Medal } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { flattenCourse } from "@/lib/api";
import { useActivity, useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Brand, ErrorState, Loading, NS } from "./shared";

export default function VolunteerLesson({
  courseUuid,
  activityUuid,
}: {
  courseUuid: string;
  activityUuid: string;
}) {
  const router = useRouter();
  const { data: list } = useCourses();
  const { data: course, error: courseError } = useCourse(courseUuid);
  const { data: activity, error, loading } = useActivity(activityUuid);
  const { isDone, markDone, recordQuiz, setLastActivity, courseProgress } = useProgress(NS);

  const steps = useMemo(() => (course ? flattenCourse(course) : []), [course]);
  const index = steps.findIndex((s) => s.activity.activity_uuid === activityUuid);
  const here = index >= 0 ? steps[index] : null;
  const prev = index > 0 ? steps[index - 1] : null;
  const next = index >= 0 && index < steps.length - 1 ? steps[index + 1] : null;
  const done = isDone(activityUuid);
  const progress = courseProgress(steps.map((s) => s.activity.activity_uuid));
  const orgUuid = course?.org_uuid || list?.orgUuid || "";

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
  }, [courseUuid, activityUuid, setLastActivity]);

  const finish = () => {
    markDone(activityUuid);
    const remaining = steps.filter(
      (s) => s.activity.activity_uuid !== activityUuid && !isDone(s.activity.activity_uuid)
    );
    if (next && !isDone(next.activity.activity_uuid)) {
      router.push(`/nonprofit/${courseUuid}/${next.activity.activity_uuid}`);
    } else if (remaining.length) {
      router.push(`/nonprofit/${courseUuid}/${remaining[0].activity.activity_uuid}`);
    } else {
      router.push("/nonprofit/badge");
    }
  };

  return (
    <div className="vh-page vh-page--lesson">
      <header className="vh-top">
        <Brand />
        <Link href="/nonprofit" className="vh-top__link">
          <ArrowLeft size={18} aria-hidden="true" />
          My checklist
        </Link>
      </header>

      <div className="vh-lessonbar" aria-hidden={!steps.length}>
        <div className="vh-lessonbar__fill" style={{ width: `${progress.percent}%` }} />
      </div>

      <main id="main" className="vh-lesson">
        {courseError && <ErrorState message={courseError} />}
        {error && <ErrorState message={error} />}
        {loading && <Loading label="Opening the lesson…" />}

        {activity && (
          <article className="vh-article">
            <p className="vh-eyebrow">
              {here ? `Step ${index + 1} of ${steps.length} · ${here.chapter.name}` : "Orientation"}
            </p>
            <h1 className="vh-article__title">{activity.name}</h1>
            {done && (
              <p className="vh-done-pill">
                <Check size={14} weight="bold" aria-hidden="true" /> You&apos;ve done this one
              </p>
            )}

            <ActivityBody
              activity={activity}
              orgUuid={orgUuid}
              courseUuid={courseUuid}
              className="vh-body"
              onQuiz={(o) => {
                recordQuiz(activityUuid, o.correct, o.total);
                markDone(activityUuid);
              }}
            />

            <footer className="vh-article__foot">
              <div className="vh-finish">
                <p>
                  {done
                    ? "Nice work. On to the next one whenever you’re ready."
                    : "All read? Tick it off and we’ll take you to the next step."}
                </p>
                <button type="button" className="vh-btn vh-btn--primary" onClick={finish}>
                  {next ? (
                    <>
                      {done ? "Next step" : "Done, next step"}
                      <ArrowRight size={18} weight="bold" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      Finish orientation <Medal size={18} weight="bold" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
              <nav className="vh-pager" aria-label="Lessons">
                {prev ? (
                  <Link href={`/nonprofit/${courseUuid}/${prev.activity.activity_uuid}`} className="vh-pager__link">
                    <ArrowLeft size={16} aria-hidden="true" />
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
                    href={`/nonprofit/${courseUuid}/${next.activity.activity_uuid}`}
                    className="vh-pager__link vh-pager__link--next"
                  >
                    <span>
                      <small>Up next</small>
                      {next.activity.name}
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                )}
              </nav>
            </footer>
          </article>
        )}
      </main>
    </div>
  );
}
