"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CheckCircle } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { flattenCourse, type Course } from "@/lib/api";
import { useActivity, useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { KioskBar, NS, Notice } from "./shell";

/* ───────────── module list ───────────── */

export function TrainingModules() {
  const { data, error, loading } = useCourses();
  return (
    <div className="fl-page">
      <KioskBar title="Training" back={{ href: "/factory", label: "Menu" }} />
      <main id="main" className="fl-train">
        <h1 className="fl-h1">Pick a module</h1>
        {error && <Notice kind="error">Can&apos;t load modules: {error}</Notice>}
        {loading && <Notice>Loading modules…</Notice>}
        <ul className="fl-modules">
          {data?.courses.map((c, i) => (
            <ModuleButton key={c.course_uuid} course={c} n={i + 1} />
          ))}
        </ul>
      </main>
    </div>
  );
}

function ModuleButton({ course, n }: { course: Course; n: number }) {
  const { data } = useCourse(course.course_uuid);
  const { courseProgress } = useProgress(NS);
  const ids = data ? flattenCourse(data).map((s) => s.activity.activity_uuid) : [];
  const { done, total } = courseProgress(ids);
  return (
    <li>
      <Link href={`/factory/train/${course.course_uuid}`} className={`fl-module${total && done === total ? " is-done" : ""}`}>
        <span className="fl-module__n">M{String(n).padStart(2, "0")}</span>
        <span className="fl-module__name">{course.name}</span>
        <span className="fl-module__meta">{data ? `${done}/${total} done` : "…"}</span>
      </Link>
    </li>
  );
}

/* ───────────── one module ───────────── */

export function TrainingModule({ courseUuid }: { courseUuid: string }) {
  const { data: course, error, loading } = useCourse(courseUuid);
  const { isDone } = useProgress(NS);
  const steps = course ? flattenCourse(course) : [];
  return (
    <div className="fl-page">
      <KioskBar title={course?.name ?? "Module"} back={{ href: "/factory/train", label: "Modules" }} />
      <main id="main" className="fl-train">
        {error && <Notice kind="error">Can&apos;t load this module: {error}</Notice>}
        {loading && <Notice>Loading lessons…</Notice>}
        {course && (
          <>
            <h1 className="fl-h1">{course.name}</h1>
            <ol className="fl-cards">
              {steps.map(({ activity, chapter }, i) => {
                const d = isDone(activity.activity_uuid);
                return (
                  <li key={activity.activity_uuid}>
                    <Link
                      href={`/factory/train/${courseUuid}/${activity.activity_uuid}`}
                      className={`fl-card${d ? " is-done" : ""}`}
                    >
                      <span className="fl-card__n">{String(i + 1).padStart(2, "0")}</span>
                      <span className="fl-card__name">{activity.name}</span>
                      <span className="fl-card__chapter">{chapter.name}</span>
                      <span className="fl-card__status">
                        {d ? (
                          <>
                            <CheckCircle size={28} weight="fill" aria-hidden="true" /> DONE
                          </>
                        ) : (
                          "TO DO"
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </main>
    </div>
  );
}

/* ───────────── one lesson ───────────── */

export function TrainingLesson({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const router = useRouter();
  const { data: list } = useCourses();
  const { data: course } = useCourse(courseUuid);
  const { data: activity, error, loading } = useActivity(activityUuid);
  const { isDone, markDone, recordQuiz, setLastActivity } = useProgress(NS);

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
  }, [courseUuid, activityUuid, setLastActivity]);

  const steps = course ? flattenCourse(course) : [];
  const i = steps.findIndex((s) => s.activity.activity_uuid === activityUuid);
  const next = i >= 0 ? steps[i + 1] : undefined;
  const done = isDone(activityUuid);
  const orgUuid = course?.org_uuid || list?.orgUuid || "";

  return (
    <div className="fl-page fl-page--lesson">
      <KioskBar
        title={i >= 0 ? `Lesson ${i + 1} of ${steps.length}` : "Lesson"}
        back={{ href: `/factory/train/${courseUuid}`, label: "Lessons" }}
      />
      <main id="main" className="fl-lesson">
        {error && <Notice kind="error">Can&apos;t load this lesson: {error}</Notice>}
        {loading && <Notice>Loading lesson…</Notice>}
        {activity && (
          <>
            <h1 className="fl-lesson__title">{activity.name}</h1>
            <ActivityBody
              activity={activity}
              orgUuid={orgUuid}
              courseUuid={courseUuid}
              className="fl-body"
              onQuiz={(o) => {
                recordQuiz(activityUuid, o.correct, o.total);
                markDone(activityUuid);
              }}
            />
          </>
        )}
      </main>
      {activity && (
        <footer className="fl-dock">
          <span className={`fl-dock__status${done ? " is-done" : ""}`}>{done ? "DONE" : "NOT DONE"}</span>
          <button
            type="button"
            className="fl-btn fl-btn--yellow fl-btn--xxl"
            onClick={() => {
              markDone(activityUuid);
              router.push(next ? `/factory/train/${courseUuid}/${next.activity.activity_uuid}` : `/factory/train/${courseUuid}`);
            }}
          >
            {next ? "Done, next lesson" : "Done, finish module"}
          </button>
        </footer>
      )}
    </div>
  );
}
