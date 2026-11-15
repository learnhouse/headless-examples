"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import {
  ArrowRight,
  CheckSquare,
  Square,
  Target,
  Terminal,
  Trophy,
} from "@phosphor-icons/react";
import { flattenCourse, type CourseStructure } from "@/lib/api";
import { useCourseContent } from "@/lib/client";
import { useProgress, type ProgressState } from "@/lib/progress";
import {
  COHORT,
  NS,
  PASS_RATIO,
  XP_PER_ANSWER,
  XP_PER_LESSON,
  challengeStatus,
  challengesOf,
  pad2,
  slug,
  stamp,
  useLessonIndex,
  useTracks,
  xpOf,
  type LessonRef,
} from "./data";
import { ErrorState, Loading, Shell, TopBar } from "./shell";

export default function Dashboard({ courseUuid }: { courseUuid?: string }) {
  const tracks = useTracks();
  const progress = useProgress(NS);
  const { state } = progress;
  const index = useLessonIndex(tracks.structures);

  const remembered = typeof state.extra.track === "string" ? (state.extra.track as string) : null;
  const selectedUuid =
    courseUuid ??
    (remembered && tracks.courses.some((c) => c.course_uuid === remembered) ? remembered : null) ??
    tracks.courses[0]?.course_uuid ??
    null;
  const course = selectedUuid ? tracks.structures[selectedUuid] : undefined;

  const { setExtra } = progress;
  useEffect(() => {
    if (courseUuid && remembered !== courseUuid) setExtra("track", courseUuid);
  }, [courseUuid, remembered, setExtra]);

  return (
    <Shell>
      <TopBar crumbs={course ? [{ label: slug(course.name) }] : undefined} />
      <div className="fg-dash" id="fg-main">
        <aside className="fg-tracks" aria-label="Tracks">
          <h2 className="fg-label">~/tracks</h2>
          {tracks.error && <ErrorState message={tracks.error} />}
          {tracks.loading && <Loading label="ls tracks" />}
          <ul className="fg-tracks__list">
            {tracks.courses.map((c) => {
              const s = tracks.structures[c.course_uuid];
              const uuids = s ? flattenCourse(s).map((x) => x.activity.activity_uuid) : [];
              const p = progress.courseProgress(uuids);
              const on = c.course_uuid === selectedUuid;
              return (
                <li key={c.course_uuid}>
                  <Link
                    href={`/bootcamp/${c.course_uuid}`}
                    className={`fg-track${on ? " is-on" : ""}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => progress.setExtra("track", c.course_uuid)}
                  >
                    <span className="fg-track__name">{c.name}</span>
                    <span className="fg-track__meta">
                      {s ? `${s.chapters.length} sprints · ${p.percent}%` : "…"}
                    </span>
                    <span className="fg-track__bar" aria-hidden="true">
                      <span style={{ width: `${p.percent}%` }} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>

        <main className="fg-main">
          {!course && !tracks.error && <Loading label="forge checkout track" />}
          {course && <Track course={course} state={state} />}
        </main>

        <div className="fg-side">
          <ProgressLog state={state} index={index} />
          <Leaderboard state={state} streak={progress.streak} />
        </div>
      </div>
    </Shell>
  );
}

function Track({ course, state }: { course: CourseStructure; state: ProgressState }) {
  const { data: content, loading, error } = useCourseContent(course.course_uuid);
  const challenges = useMemo(() => challengesOf(content), [content]);
  const flat = flattenCourse(course);
  const done = flat.filter((x) => state.completed[x.activity.activity_uuid]).length;
  const percent = flat.length ? Math.round((done / flat.length) * 100) : 0;
  const challengeIds = Object.keys(challenges);
  const passed = challengeIds.filter((id) => challengeStatus(challenges[id], state.quizzes) === "passed").length;

  const last = state.lastActivity[course.course_uuid];
  const resume =
    flat.find((x) => x.activity.activity_uuid === last && !state.completed[last]) ??
    flat.find((x) => !state.completed[x.activity.activity_uuid]) ??
    null;
  const currentSprint = resume ? resume.chapterIndex + 1 : course.chapters.length;

  return (
    <>
      <section className="fg-hero" aria-labelledby="fg-track-title">
        <p className="fg-label">~/tracks/{slug(course.name)}</p>
        <h1 id="fg-track-title" className="fg-hero__title">
          {course.name}
        </h1>
        {course.description && <p className="fg-hero__desc">{course.description}</p>}
        <dl className="fg-stats">
          <div>
            <dt>lessons</dt>
            <dd>
              {done}
              <small>/{flat.length}</small>
            </dd>
          </div>
          <div>
            <dt>challenges</dt>
            <dd>
              {loading ? "…" : passed}
              <small>/{loading ? "…" : challengeIds.length}</small>
            </dd>
          </div>
          <div>
            <dt>sprint</dt>
            <dd>
              {pad2(currentSprint)}
              <small>/{pad2(course.chapters.length)}</small>
            </dd>
          </div>
          <div>
            <dt>complete</dt>
            <dd>
              {percent}
              <small>%</small>
            </dd>
          </div>
        </dl>
        <div className="fg-hero__actions">
          {resume ? (
            <Link className="fg-btn" href={`/bootcamp/${course.course_uuid}/${resume.activity.activity_uuid}`}>
              {done === 0 ? "Start sprint 01" : `Resume: ${resume.activity.name}`}
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </Link>
          ) : (
            <span className="fg-shipped">
              <CheckSquare size={18} weight="fill" aria-hidden="true" /> Track shipped. Pick another track.
            </span>
          )}
          {error && <span className="fg-note">Challenges couldn&apos;t be scanned: {error}</span>}
        </div>
      </section>

      <section aria-labelledby="fg-sprints-title">
        <h2 id="fg-sprints-title" className="fg-h2">
          Sprints
        </h2>
        <ol className="fg-sprints">
          {course.chapters.map((ch, ci) => {
            const ids = ch.activities.map((a) => a.activity_uuid);
            const n = ids.filter((id) => state.completed[id]).length;
            const shipped = n === ids.length && ids.length > 0;
            return (
              <li key={ch.chapter_uuid} className={`fg-sprint${shipped ? " is-shipped" : ""}`}>
                <div className="fg-sprint__head">
                  <span className="fg-sprint__num">sprint {pad2(ci + 1)}</span>
                  <span className="fg-sprint__count">
                    {n}/{ids.length}
                  </span>
                </div>
                <h3 className="fg-sprint__name">{ch.name}</h3>
                <div className="fg-segs" aria-hidden="true">
                  {ids.map((id) => (
                    <span key={id} className={state.completed[id] ? "is-done" : ""} />
                  ))}
                </div>
                <ul className="fg-lessons">
                  {ch.activities.map((a, ai) => {
                    const isDone = !!state.completed[a.activity_uuid];
                    const blocks = challenges[a.activity_uuid];
                    const status = blocks ? challengeStatus(blocks, state.quizzes) : null;
                    const result = blocks ? state.quizzes[blocks[0].key] : undefined;
                    return (
                      <li key={a.activity_uuid}>
                        <Link
                          className={`fg-lesson${isDone ? " is-done" : ""}`}
                          href={`/bootcamp/${course.course_uuid}/${a.activity_uuid}`}
                        >
                          <span className="fg-lesson__icon" aria-hidden="true">
                            {blocks ? (
                              <Target size={16} weight={isDone ? "fill" : "regular"} />
                            ) : isDone ? (
                              <CheckSquare size={16} weight="fill" />
                            ) : (
                              <Square size={16} />
                            )}
                          </span>
                          <span className="fg-lesson__idx">{pad2(ai + 1)}</span>
                          <span className="fg-lesson__name">{a.name}</span>
                          {blocks && (
                            <span className={`fg-tag fg-tag--${status}`}>
                              {status === "passed" && result
                                ? `pass ${result.correct}/${result.total}`
                                : status === "failed" && result
                                  ? `fail ${result.correct}/${result.total}`
                                  : `${blocks.reduce((s, b) => s + b.questions, 0)}q`}
                            </span>
                          )}
                          <span className="fg-sr">{isDone ? " (done)" : " (to do)"}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}

interface LogLine {
  at: number;
  kind: "done" | "pass" | "fail";
  text: string;
  detail?: string;
}

function ProgressLog({ state, index }: { state: ProgressState; index: Map<string, LessonRef> }) {
  const lines = useMemo(() => {
    const out: LogLine[] = [];
    const where = (r?: LessonRef) => (r ? `${slug(r.courseName).slice(0, 18)}/s${pad2(r.sprint)}` : "lesson");
    for (const [uuid, at] of Object.entries(state.completed)) {
      const r = index.get(uuid);
      out.push({ at, kind: "done", text: r?.name ?? "Lesson", detail: where(r) });
    }
    for (const [key, q] of Object.entries(state.quizzes)) {
      const r = index.get(key.split(":")[0]);
      const ok = q.correct / q.total >= PASS_RATIO;
      out.push({
        at: q.at,
        kind: ok ? "pass" : "fail",
        text: `${q.correct}/${q.total} ${r?.name ?? "Challenge"}`,
        detail: where(r),
      });
    }
    return out.sort((a, b) => b.at - a.at).slice(0, 14);
  }, [state, index]);

  return (
    <section className="fg-term" aria-labelledby="fg-log-title">
      <div className="fg-term__bar">
        <Terminal size={14} aria-hidden="true" />
        <h2 id="fg-log-title" className="fg-term__title">
          progress.log
        </h2>
      </div>
      <div className="fg-term__body" tabIndex={0} aria-label="Progress log, newest first">
        <p className="fg-term__cmd">
          <span className="fg-term__ps">$</span> forge log --all
        </p>
        {lines.length === 0 ? (
          <>
            <p className="fg-term__muted">no commits yet.</p>
            <p className="fg-term__muted">open a lesson and ship it to start your log.</p>
            <p className="fg-term__cmd">
              <span className="fg-term__ps">$</span> forge start<span className="fg-caret" aria-hidden="true" />
            </p>
          </>
        ) : (
          <ol className="fg-term__lines">
            {lines.map((l, i) => (
              <li key={i} className={`fg-line fg-line--${l.kind}`}>
                <span className="fg-line__at">[{stamp(l.at)}]</span>{" "}
                <span className="fg-line__kind">{l.kind.padEnd(4, " ")}</span>{" "}
                <span className="fg-line__where">{l.detail}</span>{" "}
                <span className="fg-line__text">{l.text}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Leaderboard({ state, streak }: { state: ProgressState; streak: number }) {
  const you = { handle: "you", xp: xpOf(state), streak, you: true };
  const rows = [...COHORT.map((c) => ({ ...c, you: false })), you].sort(
    (a, b) => b.xp - a.xp || Number(b.you) - Number(a.you)
  );
  const top = rows[0]?.xp || 1;
  return (
    <section className="fg-board" aria-labelledby="fg-board-title">
      <div className="fg-board__head">
        <h2 id="fg-board-title" className="fg-h2">
          <Trophy size={16} weight="bold" aria-hidden="true" /> Cohort 14 leaderboard
        </h2>
        <p className="fg-note">
          Classmates are fictional. Your row is live: {XP_PER_LESSON} xp per lesson, {XP_PER_ANSWER} per correct
          answer.
        </p>
      </div>
      <ol className="fg-board__rows">
        {rows.map((r, i) => (
          <li key={r.handle} className={`fg-row${r.you ? " is-you" : ""}`}>
            <span className="fg-row__rank">{pad2(i + 1)}</span>
            <span className="fg-row__handle">{r.handle}</span>
            <span className="fg-row__bar" aria-hidden="true">
              <span style={{ width: `${Math.max(2, (r.xp / top) * 100)}%` }} />
            </span>
            <span className="fg-row__xp">{r.xp} xp</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
