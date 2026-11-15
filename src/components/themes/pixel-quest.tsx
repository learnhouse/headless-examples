"use client";

import Link from "next/link";
import { Star } from "@phosphor-icons/react";
import { type CourseStructure, docQuizzes, flattenCourse, isDoc } from "@/lib/api";
import { useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";

/**
 * Pixel Quest theme: every lesson is a level worth up to three stars.
 * A level without a quiz earns all three when cleared; a level with a
 * quiz earns one for clearing it, two for taking the quiz and three for
 * a perfect score.
 */
function usePixelLevels(course: CourseStructure) {
  const content = useCourseContent(course.course_uuid);
  const { isDone, state } = useProgress("pixel");
  const all = flattenCourse(course).filter((s) => s.activity.published);
  const perWorld = new Map<number, number>();
  const levels = all.map((s) => {
    const uuid = s.activity.activity_uuid;
    const body = content.data?.[uuid]?.content;
    const hasQuiz = isDoc(body) && docQuizzes(body).length > 0;
    const done = isDone(uuid);
    const quiz = state.quizzes[uuid];
    let stars = 0;
    if (done) stars = hasQuiz ? 1 : 3;
    if (hasQuiz && quiz) stars = quiz.correct === quiz.total ? 3 : Math.max(stars, 2);
    const levelInWorld = (perWorld.get(s.chapterIndex) ?? 0) + 1;
    perWorld.set(s.chapterIndex, levelInWorld);
    return { ...s, uuid, done, stars, label: `${s.chapterIndex + 1}-${levelInWorld}` };
  });
  const earned = levels.reduce((n, l) => n + l.stars, 0);
  return { levels, earned, max: levels.length * 3 };
}

function Stars({ count }: { count: number }) {
  return (
    <span className="pxq-stars" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Star key={i} size={14} weight={i < count ? "fill" : "bold"} className={i < count ? "is-on" : ""} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Course page: level select grid, grouped by world (chapter). */
export function PixelStageSelect({ course }: { course: CourseStructure }) {
  const { levels, earned, max } = usePixelLevels(course);
  if (levels.length === 0) return null;
  const next = levels.find((l) => !l.done);
  const worlds = course.chapters
    .map((ch, ci) => ({ ch, ci, levels: levels.filter((l) => l.chapterIndex === ci) }))
    .filter((w) => w.levels.length > 0);

  return (
    <section className="pxq" aria-label="Level select">
      <div className="pxq__head">
        <span className="pxq__title">Level select</span>
        <span className="pxq__total">
          <Star size={16} weight="fill" aria-hidden="true" /> {earned}/{max}
        </span>
      </div>
      {worlds.map((w) => (
        <div key={w.ch.chapter_uuid} className="pxq__world">
          <div className="pxq__world-name">
            World {w.ci + 1}: {w.ch.name}
          </div>
          <ol className="pxq__grid">
            {w.levels.map((l) => (
              <li key={l.uuid}>
                <Link
                  href={`/pixel/courses/${course.course_uuid}/activity/${l.uuid}`}
                  className={`pxq__level ${l.done ? "is-clear" : ""} ${next?.uuid === l.uuid ? "is-next" : ""}`}
                  title={l.activity.name}
                >
                  <span className="pxq__num">{l.label}</span>
                  <span className="pxq__name">{l.activity.name}</span>
                  <Stars count={l.stars} />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}

/** Lesson page: a status bar with world, level and stars. */
export function PixelHud({ course, currentUuid }: { course: CourseStructure; currentUuid: string }) {
  const { levels, earned, max } = usePixelLevels(course);
  const current = levels.find((l) => l.uuid === currentUuid);
  if (!current) return null;
  return (
    <div className="pxq-hud" role="status" aria-label="Level status">
      <span>
        World <b>{current.chapterIndex + 1}</b>
      </span>
      <span>
        Level <b>{current.label}</b>
      </span>
      <Stars count={current.stars} />
      <span className="pxq-hud__total">
        <Star size={14} weight="fill" aria-hidden="true" /> {earned}/{max}
      </span>
    </div>
  );
}
