"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CaretDown,
  CheckCircle,
  Circle,
  LockSimple,
  PencilSimple,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import type { Activity, ActivityDetail } from "@/lib/api";
import { useCourse, useCourseContent } from "@/lib/client";
import ActivityBody from "@/components/lesson/activity-body";
import { CohortShell } from "./shell";
import {
  type Week,
  buildWeeks,
  dayKey,
  daysBetween,
  lastMonday,
  parseDay,
  plural,
  short,
  useCohorts,
  useToday,
  withDay,
} from "./model";

export default function CohortSchedule({ courseUuid }: { courseUuid: string }) {
  const router = useRouter();
  const { data: course, error, loading } = useCourse(courseUuid);
  const { data: content } = useCourseContent(courseUuid);
  const { cohorts, join, leave, progress } = useCohorts();
  const today = useToday();
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const enrollment = cohorts[courseUuid];
  const startKey = enrollment?.start ?? (today ? dayKey(lastMonday(today)) : "");

  if (error) {
    return (
      <CohortShell>
        <main id="main" className="co-page">
          <div className="co-empty" role="alert">
            <h1>This cohort&rsquo;s course didn&rsquo;t load</h1>
            <p>{error}. LearnHouse may be busy; try again in a moment.</p>
            <Link href="/cohort" className="co-btn">
              Back to cohorts
            </Link>
          </div>
        </main>
      </CohortShell>
    );
  }

  if (loading || !course || !today || !startKey) {
    return (
      <CohortShell>
        <main id="main" className="co-page" aria-busy="true">
          <div className="co-skel co-skel--title" />
          <div className="co-skel co-skel--card" />
          <div className="co-skel co-skel--row" />
          <div className="co-skel co-skel--row" />
          <div className="co-skel co-skel--row" />
          <p className="co-sr">Loading the schedule…</p>
        </main>
      </CohortShell>
    );
  }

  const start = parseDay(startKey);
  const weeks = buildWeeks(course, start, today, progress.isDone);
  const lastEnd = weeks.length ? weeks[weeks.length - 1].ends : start;
  const current = weeks.find((w) => w.isCurrent) ?? null;
  const beforeStart = daysBetween(today, start) > 0;
  const finished = daysBetween(lastEnd, today) > 0;

  const unlockedLessons = weeks
    .filter((w) => w.state !== "locked")
    .flatMap((w) => w.chapter.activities.map((activity) => ({ activity, week: w })));
  const nextLesson = unlockedLessons.find((x) => !progress.isDone(x.activity.activity_uuid));
  const allLessons = course.chapters.flatMap((c) => c.activities);
  const overall = progress.courseProgress(allLessons.map((a) => a.activity_uuid));

  const quizFor = (w: Week) => {
    let correct = 0;
    let total = 0;
    for (const a of w.chapter.activities) {
      for (const [key, r] of Object.entries(progress.state.quizzes)) {
        if (key.startsWith(a.activity_uuid)) {
          correct += r.correct;
          total += r.total;
        }
      }
    }
    return total ? { correct, total } : null;
  };

  const isExpanded = (w: Week) => expanded[w.index] ?? (w.isCurrent || (finished && w.state === "open"));

  const opened = openLesson ? unlockedLessons.find((x) => x.activity.activity_uuid === openLesson) : null;
  const openedIdx = opened ? unlockedLessons.indexOf(opened) : -1;

  return (
    <CohortShell
      right={
        <button type="button" className="co-btn co-btn--ghost co-top__edit" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          <PencilSimple size={16} aria-hidden="true" /> Edit schedule
        </button>
      }
    >
      <main id="main" className="co-page">
        <Link href="/cohort" className="co-back">
          <ArrowLeft size={14} aria-hidden="true" /> All cohorts
        </Link>
        <header className="co-head">
          <p className="co-eyebrow">
            {plural(weeks.length, "week")} · {short(start)} to {short(lastEnd)}
          </p>
          <h1 className="co-title">{course.name}</h1>
          {!enrollment && (
            <p className="co-note">
              <Sparkle size={16} weight="fill" aria-hidden="true" /> Preview with this week&rsquo;s Monday as
              the start date.{" "}
              <button type="button" className="co-linkbtn" onClick={() => join(courseUuid, startKey)}>
                Join this cohort
              </button>{" "}
              to keep the schedule.
            </p>
          )}
        </header>

        {editing && (
          <EditSchedule
            startKey={startKey}
            onSave={(s) => {
              join(courseUuid, s);
              setEditing(false);
            }}
            onLeave={() => {
              leave(courseUuid);
              router.push("/cohort");
            }}
            onCancel={() => setEditing(false)}
            joined={!!enrollment}
          />
        )}

        <ThisWeek
          current={current}
          weeks={weeks}
          today={today}
          beforeStart={beforeStart}
          finished={finished}
          start={start}
          overall={overall}
          next={nextLesson ? nextLesson.activity : null}
          onOpen={(uuid) => setOpenLesson(uuid)}
        />

        <section aria-labelledby="co-tl-h" className="co-timeline">
          <h2 id="co-tl-h" className="co-h2">
            Week by week
          </h2>
          <ol className="co-weeks">
            {weeks.map((w) => {
              const open = isExpanded(w) && w.state !== "locked";
              const quiz = quizFor(w);
              const id = `co-week-${w.index}`;
              return (
                <li
                  key={w.chapter.chapter_uuid}
                  className={`co-week is-${w.state}${w.isCurrent ? " is-current" : ""}`}
                >
                  <span className="co-week__node" aria-hidden="true">
                    {w.state === "done" ? (
                      <CheckCircle size={22} weight="fill" />
                    ) : w.state === "locked" ? (
                      <LockSimple size={16} weight="bold" />
                    ) : (
                      <Circle size={22} weight={w.isCurrent ? "fill" : "bold"} />
                    )}
                  </span>
                  <div className="co-week__card">
                    <div className="co-week__head">
                      <div className="co-week__when">
                        <span className="co-week__n">Week {w.index + 1}</span>
                        <span className="co-week__dates">
                          {short(w.unlocks)} to {short(w.ends)}
                        </span>
                      </div>
                      <h3 className="co-week__title">
                        {w.state === "locked" ? (
                          w.chapter.name
                        ) : (
                          <button
                            type="button"
                            className="co-week__toggle"
                            aria-expanded={open}
                            aria-controls={id}
                            onClick={() => setExpanded((e) => ({ ...e, [w.index]: !open }))}
                          >
                            {w.chapter.name}
                            <CaretDown size={16} className="co-caret" aria-hidden="true" />
                          </button>
                        )}
                      </h3>
                      {w.chapter.description && <p className="co-week__desc">{w.chapter.description}</p>}
                      <div className="co-week__meta">
                        <StatePill week={w} />
                        <span>
                          {w.done}/{w.total} lessons
                        </span>
                        {quiz && (
                          <span>
                            Check-ins {quiz.correct}/{quiz.total}
                          </span>
                        )}
                        {w.state === "locked" && (
                          <span>
                            Unlocks {withDay(w.unlocks)}, in {plural(daysBetween(today, w.unlocks), "day")}
                          </span>
                        )}
                      </div>
                    </div>
                    {open && (
                      <ul className="co-lessons" id={id}>
                        {w.chapter.activities.map((a) => (
                          <LessonRow
                            key={a.activity_uuid}
                            activity={a}
                            done={progress.isDone(a.activity_uuid)}
                            onOpen={() => setOpenLesson(a.activity_uuid)}
                          />
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      {opened && (
        <LessonPanel
          key={opened.activity.activity_uuid}
          activity={opened.activity}
          week={opened.week}
          detail={content?.[opened.activity.activity_uuid]}
          orgUuid={course.org_uuid ?? ""}
          courseUuid={courseUuid}
          done={progress.isDone(opened.activity.activity_uuid)}
          onToggle={() => progress.toggleDone(opened.activity.activity_uuid)}
          onQuiz={(quizId, correct, total) =>
            progress.recordQuiz(`${opened.activity.activity_uuid}:${quizId}`, correct, total)
          }
          prev={unlockedLessons[openedIdx - 1]?.activity}
          next={unlockedLessons[openedIdx + 1]?.activity}
          onGo={setOpenLesson}
          onClose={() => setOpenLesson(null)}
        />
      )}
    </CohortShell>
  );
}

function StatePill({ week }: { week: Week }) {
  if (week.state === "done") return <span className="co-pill co-pill--done">Done</span>;
  if (week.state === "locked") return <span className="co-pill co-pill--locked">Locked</span>;
  return <span className="co-pill co-pill--open">{week.isCurrent ? "This week" : "Open"}</span>;
}

function LessonRow({ activity, done, onOpen }: { activity: Activity; done: boolean; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className={`co-lesson${done ? " is-done" : ""}`} onClick={onOpen}>
        <span className="co-lesson__check" aria-hidden="true">
          {done ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
        </span>
        <span className="co-lesson__name">{activity.name}</span>
        <span className="co-sr">{done ? "(done)" : "(not done)"}</span>
        <ArrowRight size={16} className="co-lesson__go" aria-hidden="true" />
      </button>
    </li>
  );
}

function ThisWeek({
  current,
  weeks,
  today,
  beforeStart,
  finished,
  start,
  overall,
  next,
  onOpen,
}: {
  current: Week | null;
  weeks: Week[];
  today: Date;
  beforeStart: boolean;
  finished: boolean;
  start: Date;
  overall: { done: number; total: number; percent: number };
  next: Activity | null;
  onOpen: (uuid: string) => void;
}) {
  const upcoming = weeks.find((w) => w.state === "locked");
  const behind = weeks.filter((w) => w.state === "open" && !w.isCurrent);

  let title: string;
  let detail: string;
  if (beforeStart) {
    title = `Starts ${withDay(start)}`;
    detail = `Week 1 opens in ${plural(daysBetween(today, start), "day")}. Nothing to do yet.`;
  } else if (finished) {
    title = overall.percent === 100 ? "Cohort complete" : "Every chapter is open";
    detail =
      overall.percent === 100
        ? "You finished every lesson in the schedule."
        : `The last week ended ${short(weeks[weeks.length - 1].ends)}. ${plural(overall.total - overall.done, "lesson")} left to catch up on.`;
  } else if (current) {
    const left = daysBetween(today, current.ends) + 1;
    title = `Week ${current.index + 1}: ${current.chapter.name}`;
    detail = `${short(current.unlocks)} to ${short(current.ends)} · ${plural(left, "day")} left this week`;
  } else {
    title = "Between weeks";
    detail = "";
  }

  const cw = current;
  const pct = cw && cw.total ? Math.round((cw.done / cw.total) * 100) : overall.percent;

  return (
    <section className="co-now" aria-labelledby="co-now-h">
      <div className="co-now__main">
        <p className="co-now__label">This week</p>
        <h2 id="co-now-h" className="co-now__title">
          {title}
        </h2>
        {detail && <p className="co-now__detail">{detail}</p>}
        {behind.length > 0 && !finished && (
          <p className="co-now__behind">
            Catching up: {behind.map((w) => `week ${w.index + 1}`).join(", ")} still open.
          </p>
        )}
        {next && !beforeStart && (
          <button type="button" className="co-btn co-btn--light" onClick={() => onOpen(next.activity_uuid)}>
            {overall.done ? "Continue" : "Start"}: {next.name}
            <ArrowRight size={16} weight="bold" aria-hidden="true" />
          </button>
        )}
      </div>
      <dl className="co-now__stats">
        <div>
          <dt>{cw ? "This week" : "Overall"}</dt>
          <dd>
            <span className="co-ring" style={{ ["--p" as string]: pct }} aria-hidden="true" />
            {cw ? `${cw.done}/${cw.total}` : `${overall.done}/${overall.total}`} lessons
          </dd>
        </div>
        <div>
          <dt>Course</dt>
          <dd>{overall.percent}% done</dd>
        </div>
        <div>
          <dt>Next unlock</dt>
          <dd>{upcoming ? `${withDay(upcoming.unlocks)}, week ${upcoming.index + 1}` : "All open"}</dd>
        </div>
      </dl>
    </section>
  );
}

function EditSchedule({
  startKey,
  onSave,
  onLeave,
  onCancel,
  joined,
}: {
  startKey: string;
  onSave: (s: string) => void;
  onLeave: () => void;
  onCancel: () => void;
  joined: boolean;
}) {
  const [value, setValue] = useState(startKey);
  return (
    <form
      className="co-edit"
      onSubmit={(e) => {
        e.preventDefault();
        if (value) onSave(value);
      }}
    >
      <label className="co-date">
        <span>Start date</span>
        <input type="date" value={value} onChange={(e) => setValue(e.target.value)} required autoFocus />
      </label>
      <p className="co-muted">
        Week 1 opens on this date; each later week opens seven days after the one before. Your
        lesson progress stays as it is.
      </p>
      <div className="co-edit__actions">
        <button type="submit" className="co-btn">
          Save start date
        </button>
        <button type="button" className="co-btn co-btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        {joined && (
          <button type="button" className="co-linkbtn co-edit__leave" onClick={onLeave}>
            Leave cohort
          </button>
        )}
      </div>
    </form>
  );
}

function LessonPanel({
  activity,
  week,
  detail,
  orgUuid,
  courseUuid,
  done,
  onToggle,
  onQuiz,
  prev,
  next,
  onGo,
  onClose,
}: {
  activity: Activity;
  week: Week;
  detail?: ActivityDetail;
  orgUuid: string;
  courseUuid: string;
  done: boolean;
  onToggle: () => void;
  onQuiz: (quizId: string, correct: number, total: number) => void;
  prev?: Activity;
  next?: Activity;
  onGo: (uuid: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    document.documentElement.classList.add("co-lock");
    return () => document.documentElement.classList.remove("co-lock");
  }, []);

  return (
    <dialog
      ref={ref}
      className="co-panel"
      aria-labelledby="co-panel-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
    >
      <div className="co-panel__inner">
        <header className="co-panel__head">
          <div>
            <p className="co-eyebrow">
              Week {week.index + 1} · {week.chapter.name}
            </p>
            <h2 id="co-panel-title" className="co-panel__title">
              {activity.name}
            </h2>
          </div>
          <button type="button" className="co-iconbtn" onClick={() => ref.current?.close()} aria-label="Close lesson">
            <X size={18} weight="bold" />
          </button>
        </header>
        <div className="co-panel__body">
          {detail ? (
            <ActivityBody
              activity={detail}
              orgUuid={orgUuid}
              courseUuid={courseUuid}
              onQuiz={(o) => onQuiz(o.quizId, o.correct, o.total)}
            />
          ) : (
            <div className="co-panel__loading" role="status">
              <div className="co-skel co-skel--row" />
              <div className="co-skel co-skel--card" />
              <span className="co-sr">Loading lesson…</span>
            </div>
          )}
        </div>
        <footer className="co-panel__foot">
          <button type="button" className={`co-btn${done ? " co-btn--ghost" : ""}`} onClick={onToggle} aria-pressed={done}>
            {done ? (
              <>
                <CheckCircle size={16} weight="fill" aria-hidden="true" /> Completed
              </>
            ) : (
              "Mark complete"
            )}
          </button>
          <div className="co-panel__nav">
            <button
              type="button"
              className="co-iconbtn"
              disabled={!prev}
              onClick={() => prev && onGo(prev.activity_uuid)}
              aria-label={prev ? `Previous lesson: ${prev.name}` : "No previous lesson"}
            >
              <ArrowLeft size={16} weight="bold" />
            </button>
            <button
              type="button"
              className="co-iconbtn"
              disabled={!next}
              onClick={() => next && onGo(next.activity_uuid)}
              aria-label={next ? `Next lesson: ${next.name}` : "No more unlocked lessons"}
            >
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
