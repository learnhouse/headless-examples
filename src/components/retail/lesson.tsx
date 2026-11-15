"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, Storefront, Timer } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { flattenCourse } from "@/lib/api";
import { useActivity, useCourse, useCourses } from "@/lib/client";
import { Avatar, POINTS_PER_LESSON, StateBox, TopBar, WhoChip, lessonKey, useShift } from "./store";

const BUDGET = 5 * 60;

function useLessonClock() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return seconds;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function ShiftLesson({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const router = useRouter();
  const shift = useShift();
  const { active, staff } = shift;
  const { data: list } = useCourses();
  const { data: course } = useCourse(courseUuid);
  const { data: activity, error, loading } = useActivity(activityUuid);
  const seconds = useLessonClock();

  const steps = course ? flattenCourse(course) : [];
  const i = steps.findIndex((s) => s.activity.activity_uuid === activityUuid);
  const next = i >= 0 ? steps[i + 1] : undefined;
  const done = active ? shift.isDone(lessonKey(active.id, activityUuid)) : false;
  const orgUuid = course?.org_uuid || list?.orgUuid || "";
  const over = seconds >= BUDGET;

  const { setLastActivity } = shift;
  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
  }, [courseUuid, activityUuid, setLastActivity]);

  const complete = (then: "floor" | "next") => {
    if (active) shift.markDone(lessonKey(active.id, activityUuid));
    if (then === "next" && next) router.push(`/retail/${courseUuid}/${next.activity.activity_uuid}`);
    else router.push("/retail");
  };

  if (!active) {
    return (
      <div className="sh-page sh-page--picker">
        <TopBar />
        <main id="main" className="sh-picker">
          <h1 className="sh-picker__title">Who&apos;s learning?</h1>
          <p className="sh-picker__sub">Pick your name so this lesson counts for you.</p>
          <ul className="sh-people">
            {staff.map((s) => (
              <li key={s.id}>
                <button type="button" className="sh-person" onClick={() => shift.setActive(s.id)}>
                  <Avatar staff={s} size={72} />
                  <span className="sh-person__name">{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </main>
      </div>
    );
  }

  return (
    <div className="sh-page">
      <TopBar>
        <WhoChip
          staff={active}
          onSwitch={() => {
            shift.setActive("");
            router.push("/retail");
          }}
        />
      </TopBar>

      <div className="sh-lessonhead">
        <Link href="/retail" className="sh-back">
          <ArrowLeft size={20} weight="bold" aria-hidden="true" /> All lessons
        </Link>
        <span className="sh-crumb">
          {course?.name}
          {i >= 0 && ` · ${steps[i].chapter.name} · ${i + 1} of ${steps.length}`}
        </span>
        <span className={`sh-clock${over ? " is-over" : ""}`} role="timer" aria-live="off">
          <Timer size={18} weight="bold" aria-hidden="true" />
          {mmss(seconds)} <small>/ 5:00</small>
        </span>
      </div>

      <main id="main" className="sh-lesson">
        {error && <StateBox kind="error">Couldn&apos;t open this lesson: {error}</StateBox>}
        {loading && <StateBox>Opening lesson…</StateBox>}
        {activity && (
          <>
            <h1 className="sh-lesson__title">{activity.name}</h1>
            {over && (
              <p className="sh-nudge">
                <Storefront size={18} weight="bold" aria-hidden="true" /> Five minutes up. Finish later if the floor
                needs you, your place is saved.
              </p>
            )}
            <ActivityBody
              activity={activity}
              orgUuid={orgUuid}
              courseUuid={courseUuid}
              className="sh-body"
              onQuiz={(o) => {
                shift.recordQuiz(`${active.id}:lesson:${activityUuid}`, o.correct, o.total);
                shift.markDone(lessonKey(active.id, activityUuid));
              }}
            />
          </>
        )}
      </main>

      {activity && (
        <footer className="sh-dock">
          <span className="sh-dock__status">
            {done ? (
              <>
                <CheckCircle size={22} weight="fill" aria-hidden="true" /> Done
              </>
            ) : (
              `+${POINTS_PER_LESSON} pts for ${active.name}`
            )}
          </span>
          <button type="button" className="sh-btn sh-btn--xl sh-btn--dark" onClick={() => complete("floor")}>
            {done ? "Back to lessons" : "Done, back to the floor"}
          </button>
          {next && (
            <button type="button" className="sh-btn sh-btn--xl" onClick={() => complete("next")}>
              {done ? "Next lesson" : "Done, next lesson"} <ArrowRight size={22} weight="bold" aria-hidden="true" />
            </button>
          )}
        </footer>
      )}
    </div>
  );
}
