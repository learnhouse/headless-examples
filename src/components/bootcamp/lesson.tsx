"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowCounterClockwise,
  CheckSquare,
  Clock,
  Square,
  Target,
} from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { flattenCourse, isDoc, readingMinutes } from "@/lib/api";
import { useActivity, useCourse, useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { NS, PASS_RATIO, challengeStatus, challengesOf, pad2, quizBlocks, slug, stamp } from "./data";
import { ErrorState, Loading, Shell, TopBar } from "./shell";

export default function LessonView({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const router = useRouter();
  const { data: course, error: courseError } = useCourse(courseUuid);
  const { data: activity, error, loading } = useActivity(activityUuid);
  const { data: content } = useCourseContent(courseUuid);
  const { state, markDone, toggleDone, recordQuiz, setLastActivity, setExtra } = useProgress(NS);

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
  }, [courseUuid, activityUuid, setLastActivity]);

  const track = state.extra.track;
  useEffect(() => {
    if (track !== courseUuid) setExtra("track", courseUuid);
  }, [track, courseUuid, setExtra]);

  const flat = useMemo(() => (course ? flattenCourse(course) : []), [course]);
  const here = flat.find((x) => x.activity.activity_uuid === activityUuid);
  const prev = here ? flat[here.index - 1] : undefined;
  const next = here ? flat[here.index + 1] : undefined;
  const challenges = useMemo(() => challengesOf(content), [content]);

  const blocks = useMemo(() => (activity ? quizBlocks(activityUuid, activity.content) : []), [activity, activityUuid]);
  const isChallenge = blocks.length > 0;
  const status = isChallenge ? challengeStatus(blocks, state.quizzes) : null;
  const done = !!state.completed[activityUuid];
  const lastRun = isChallenge ? state.quizzes[blocks[0].key] : undefined;

  const onQuiz = (q: { quizId: string; correct: number; total: number }) => {
    const key = `${activityUuid}:${q.quizId}`;
    recordQuiz(key, q.correct, q.total);
    const quizzes = { ...state.quizzes, [key]: { correct: q.correct, total: q.total, at: 0 } };
    if (challengeStatus(blocks, quizzes) === "passed") markDone(activityUuid);
  };

  const chapterIndex = here?.chapterIndex ?? 0;
  const lessonInSprint = here ? here.chapter.activities.findIndex((a) => a.activity_uuid === activityUuid) : 0;

  const nextHref = next
    ? `/bootcamp/${courseUuid}/${next.activity.activity_uuid}`
    : `/bootcamp/${courseUuid}`;

  return (
    <Shell>
      <TopBar
        crumbs={[
          { href: `/bootcamp/${courseUuid}`, label: course ? slug(course.name) : "track" },
          ...(here ? [{ label: `sprint-${pad2(chapterIndex + 1)}` }] : []),
        ]}
      />
      <div className="fg-lessonview">
        <aside className="fg-outline" aria-label="Sprints in this track">
          {courseError && <ErrorState message={courseError} />}
          {!course && !courseError && <Loading label="git fetch sprints" />}
          {course?.chapters.map((ch, ci) => {
            const open = ci === chapterIndex;
            return (
              <details key={ch.chapter_uuid} className="fg-outline__sprint" open={open}>
                <summary>
                  <span className="fg-outline__num">s{pad2(ci + 1)}</span>
                  <span className="fg-outline__name">{ch.name}</span>
                </summary>
                <ul>
                  {ch.activities.map((a) => {
                    const on = a.activity_uuid === activityUuid;
                    const d = !!state.completed[a.activity_uuid];
                    return (
                      <li key={a.activity_uuid}>
                        <Link
                          href={`/bootcamp/${courseUuid}/${a.activity_uuid}`}
                          className={`fg-outline__link${on ? " is-on" : ""}${d ? " is-done" : ""}`}
                          aria-current={on ? "page" : undefined}
                        >
                          <span aria-hidden="true">
                            {challenges[a.activity_uuid] ? (
                              <Target size={14} weight={d ? "fill" : "regular"} />
                            ) : d ? (
                              <CheckSquare size={14} weight="fill" />
                            ) : (
                              <Square size={14} />
                            )}
                          </span>
                          <span>{a.name}</span>
                          <span className="fg-sr">{d ? " (done)" : ""}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </details>
            );
          })}
        </aside>

        <main id="fg-main" className="fg-article">
          {error && <ErrorState message={error} />}
          {loading && <Loading label="cat lesson.md" />}
          {activity && (
            <article>
              <header className="fg-article__head">
                <p className="fg-label">
                  sprint {pad2(chapterIndex + 1)} · lesson {pad2(lessonInSprint + 1)}
                  {here ? `/${pad2(here.chapter.activities.length)}` : ""}
                </p>
                <h1 className="fg-article__title">{activity.name}</h1>
                <div className="fg-article__meta">
                  {isChallenge ? (
                    <span className={`fg-tag fg-tag--${status}`}>
                      <Target size={12} weight="bold" aria-hidden="true" /> challenge ·{" "}
                      {blocks.reduce((s, b) => s + b.questions, 0)} questions · pass at {Math.round(PASS_RATIO * 100)}%
                    </span>
                  ) : (
                    <span className="fg-tag">
                      <Clock size={12} weight="bold" aria-hidden="true" /> ~
                      {isDoc(activity.content) ? readingMinutes(activity.content) : 1} min
                    </span>
                  )}
                  {done && <span className="fg-tag fg-tag--passed">shipped {stamp(state.completed[activityUuid])}</span>}
                </div>
              </header>

              <ActivityBody
                activity={activity}
                orgUuid={course?.org_uuid ?? ""}
                courseUuid={courseUuid}
                className="fg-body"
                embedColors={{ bgcolor: "0C0C0E", textcolor: "E4E4E7", accentcolor: "FF7A1A", bordercolor: "27272A" }}
                onQuiz={onQuiz}
              />

              <footer className="fg-ship">
                <div className="fg-ship__status" aria-live="polite">
                  <span className="fg-term__ps">$</span>{" "}
                  {done
                    ? "lesson shipped. on to the next one."
                    : isChallenge
                      ? status === "failed" && lastRun
                        ? `last run ${lastRun.correct}/${lastRun.total}. need ${Math.round(PASS_RATIO * 100)}% to pass. try again above.`
                        : "pass the challenge above to ship this lesson."
                      : "read it, then ship it."}
                </div>
                <div className="fg-ship__actions">
                  {prev && (
                    <Link className="fg-btn fg-btn--ghost" href={`/bootcamp/${courseUuid}/${prev.activity.activity_uuid}`}>
                      <ArrowLeft size={16} weight="bold" aria-hidden="true" /> Prev
                    </Link>
                  )}
                  {done ? (
                    <>
                      <button type="button" className="fg-btn fg-btn--ghost" onClick={() => toggleDone(activityUuid)}>
                        <ArrowCounterClockwise size={16} weight="bold" aria-hidden="true" /> Reopen
                      </button>
                      <Link className="fg-btn" href={nextHref}>
                        {next ? "Next lesson" : "Back to track"} <ArrowRight size={16} weight="bold" aria-hidden="true" />
                      </Link>
                    </>
                  ) : isChallenge ? (
                    next && (
                      <Link className="fg-btn fg-btn--ghost" href={nextHref}>
                        Skip for now <ArrowRight size={16} weight="bold" aria-hidden="true" />
                      </Link>
                    )
                  ) : (
                    <button
                      type="button"
                      className="fg-btn"
                      onClick={() => {
                        markDone(activityUuid);
                        router.push(nextHref);
                      }}
                    >
                      Ship it{next ? " & next" : ""} <ArrowRight size={16} weight="bold" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </footer>
            </article>
          )}
        </main>
      </div>
    </Shell>
  );
}
