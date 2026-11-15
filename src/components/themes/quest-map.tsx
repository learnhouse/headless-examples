"use client";

import Link from "next/link";
import { type CourseStructure, flattenCourse } from "@/lib/api";
import { useProgress } from "@/lib/progress";

const STEP = 96;
const TOP = 70;

/**
 * Kids theme: the course as a winding quest path. Each lesson is a stop,
 * finished stops turn into stars, and the next stop pulses.
 */
export default function QuestMap({ course }: { course: CourseStructure }) {
  const stops = flattenCourse(course).filter((s) => s.activity.published);
  const { isDone, state, streak } = useProgress("kids");
  if (stops.length === 0) return null;

  const points = stops.map((_, i) => ({
    x: 50 + 30 * Math.sin(i * 1.15),
    y: TOP + i * STEP,
  }));
  const height = TOP + (stops.length - 1) * STEP + 70;
  const nextIndex = stops.findIndex((s) => !isDone(s.activity.activity_uuid));
  const doneCount = stops.filter((s) => isDone(s.activity.activity_uuid)).length;
  const stars = stops.filter((s) => {
    const q = state.quizzes[s.activity.activity_uuid];
    return q && q.correct === q.total;
  }).length;

  // Smooth path through every stop (x in %, y in px → scaled viewBox).
  const d = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const midY = (prev.y + p.y) / 2;
      return `C ${prev.x} ${midY}, ${p.x} ${midY}, ${p.x} ${p.y}`;
    })
    .join(" ");

  return (
    <section className="quest" aria-label="Quest map">
      <div className="quest__header">
        <div className="t-section-label">Your quest</div>
        <div className="quest__stats">
          <span className="quest__stat">🏁 {doneCount}/{stops.length} stops</span>
          <span className="quest__stat">⭐ {stars} stars</span>
          <span className="quest__stat">🔥 {streak} day streak</span>
        </div>
      </div>
      <div className="quest__map" style={{ height }}>
        <svg
          className="quest__path"
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={d} className="quest__road" vectorEffect="non-scaling-stroke" />
          <path d={d} className="quest__dash" vectorEffect="non-scaling-stroke" />
        </svg>
        {stops.map((s, i) => {
          const done = isDone(s.activity.activity_uuid);
          const firstOfChapter = i === 0 || stops[i - 1].chapter !== s.chapter;
          const quiz = state.quizzes[s.activity.activity_uuid];
          const starred = quiz && quiz.correct === quiz.total;
          return (
            <div key={s.activity.activity_uuid}>
              {firstOfChapter && (
                <span
                  className={`quest__chapter ${points[i].x > 50 ? "is-left" : "is-right"}`}
                  style={{ top: points[i].y - 34 }}
                >
                  Level {s.chapterIndex + 1}: {s.chapter.name}
                </span>
              )}
              <Link
                href={`/kids/courses/${course.course_uuid}/activity/${s.activity.activity_uuid}`}
                className={`quest__stop ${done ? "is-done" : ""} ${i === nextIndex ? "is-next" : ""}`}
                style={{ left: `${points[i].x}%`, top: points[i].y }}
                title={s.activity.name}
              >
                <span className="quest__badge" aria-hidden="true">
                  {done ? (starred ? "⭐" : "✓") : i + 1}
                </span>
                <span className="quest__name">{s.activity.name}</span>
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
