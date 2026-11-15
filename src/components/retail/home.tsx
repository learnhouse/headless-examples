"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle,
  Coffee,
  Lightning,
  Plus,
  Timer,
  Trophy,
} from "@phosphor-icons/react";
import { flattenCourse } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";
import {
  Avatar,
  DEVICE,
  POINTS_PER_ANSWER,
  POINTS_PER_LESSON,
  SAMPLE_POINTS,
  StateBox,
  STORE,
  TopBar,
  WhoChip,
  lessonKey,
  quizKey,
  shortName,
  useShift,
  type Staff,
} from "./store";

export default function ShiftHome() {
  const shift = useShift();
  if (!shift.active) return <Picker />;
  return <Home />;
}

/* ───────────────────────── Who's learning? ───────────────────────── */

function Picker() {
  const { staff, setActive, addStaff, pointsOf } = useShift();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  return (
    <div className="sh-page sh-page--picker">
      <TopBar>
        <span className="sh-device">{DEVICE}</span>
      </TopBar>
      <main id="main" className="sh-picker">
        <h1 className="sh-picker__title">Who&apos;s learning?</h1>
        <p className="sh-picker__sub">Tap your name. Your lessons and points stay on this tablet.</p>
        <ul className="sh-people">
          {staff.map((s) => (
            <li key={s.id}>
              <button type="button" className="sh-person" onClick={() => setActive(s.id)}>
                <Avatar staff={s} size={84} />
                <span className="sh-person__name">{s.name}</span>
                <span className="sh-person__pts">{pointsOf(s.id)} pts</span>
              </button>
            </li>
          ))}
          <li>
            {adding ? (
              <form
                className="sh-person sh-person--form"
                onSubmit={(e) => {
                  e.preventDefault();
                  addStaff(name);
                }}
              >
                <label htmlFor="sh-new-name">Your first name</label>
                <input
                  id="sh-new-name"
                  autoFocus
                  value={name}
                  maxLength={24}
                  autoComplete="off"
                  onChange={(e) => setName(e.target.value)}
                />
                <div className="sh-person__actions">
                  <button type="button" className="sh-btn sh-btn--ghost" onClick={() => setAdding(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="sh-btn" disabled={!name.trim()}>
                    Add me
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" className="sh-person sh-person--add" onClick={() => setAdding(true)}>
                <span className="sh-person__plus" aria-hidden="true">
                  <Plus size={36} weight="bold" />
                </span>
                <span className="sh-person__name">I&apos;m new here</span>
                <span className="sh-person__pts">Add your name</span>
              </button>
            )}
          </li>
        </ul>
      </main>
    </div>
  );
}

/* ───────────────────────── Home ───────────────────────── */

function Home() {
  const shift = useShift();
  const active = shift.active as Staff;
  const { data: list, error: listError, loading: listLoading } = useCourses();
  const courses = list?.courses ?? [];
  const selected = courses.find((c) => c.course_uuid === shift.courseId) ?? courses[0];
  const { data: course, error, loading } = useCourse(selected?.course_uuid ?? null);

  const steps = course ? flattenCourse(course) : [];
  const done = (uuid: string) => shift.isDone(lessonKey(active.id, uuid));
  const doneCount = steps.filter((s) => done(s.activity.activity_uuid)).length;
  const next = steps.find((s) => !done(s.activity.activity_uuid));
  const quiz = course ? shift.state.quizzes[quizKey(active.id, course.course_uuid)] : undefined;

  return (
    <div className="sh-page">
      <TopBar>
        <WhoChip staff={active} onSwitch={() => shift.setActive("")} />
      </TopBar>

      <main id="main" className="sh-home">
        <div className="sh-home__main">
          <nav className="sh-topics" aria-label="Topics">
            {listError && <StateBox kind="error">Couldn&apos;t load topics: {listError}</StateBox>}
            {listLoading && <StateBox>Loading topics…</StateBox>}
            {courses.map((c) => {
              const on = c.course_uuid === selected?.course_uuid;
              return (
                <button
                  key={c.course_uuid}
                  type="button"
                  className={`sh-topic${on ? " is-on" : ""}`}
                  aria-pressed={on}
                  onClick={() => shift.setCourse(c.course_uuid)}
                >
                  {shortName(c)}
                </button>
              );
            })}
          </nav>

          {error && <StateBox kind="error">Couldn&apos;t load this topic: {error}</StateBox>}
          {loading && <StateBox>Loading lessons…</StateBox>}

          {course && (
            <>
              <section className="sh-next" aria-labelledby="sh-next-title">
                <div>
                  <p className="sh-kicker">
                    <Lightning size={16} weight="fill" aria-hidden="true" />
                    {next ? `Up next for ${active.name}` : `${active.name}, you finished this topic`}
                  </p>
                  <h1 id="sh-next-title" className="sh-next__title">
                    {next ? next.activity.name : course.name}
                  </h1>
                  <p className="sh-next__meta">
                    {next
                      ? `${next.chapter.name} · about a minute`
                      : `All ${steps.length} lessons done. Try the quick quiz for bonus points.`}
                  </p>
                </div>
                <div className="sh-next__actions">
                  {next && (
                    <Link
                      className="sh-btn sh-btn--xl"
                      href={`/retail/${course.course_uuid}/${next.activity.activity_uuid}`}
                    >
                      Start lesson <ArrowRight size={22} weight="bold" aria-hidden="true" />
                    </Link>
                  )}
                  <Link className="sh-btn sh-btn--xl sh-btn--dark" href={`/retail/quiz/${course.course_uuid}`}>
                    Quick quiz {quiz ? `· best ${quiz.correct}/${quiz.total}` : ""}
                  </Link>
                </div>
                <div className="sh-next__bar" aria-label={`${doneCount} of ${steps.length} lessons done`}>
                  <span style={{ width: `${steps.length ? (doneCount / steps.length) * 100 : 0}%` }} />
                </div>
              </section>

              <section aria-labelledby="sh-sets-title">
                <div className="sh-sets__head">
                  <h2 id="sh-sets-title">{course.name}</h2>
                  <span>
                    {doneCount}/{steps.length} done
                  </span>
                </div>
                <ol className="sh-sets">
                  {course.chapters.map((ch, i) => (
                    <li key={ch.chapter_uuid} className="sh-set">
                      <h3 className="sh-set__title">
                        <span>Set {i + 1}</span> {ch.name}
                        <small>
                          <Timer size={15} aria-hidden="true" /> {Math.max(3, ch.activities.length)} min
                        </small>
                      </h3>
                      <ul className="sh-tiles">
                        {ch.activities.map((a) => {
                          const d = done(a.activity_uuid);
                          return (
                            <li key={a.activity_uuid}>
                              <Link
                                href={`/retail/${course.course_uuid}/${a.activity_uuid}`}
                                className={`sh-tile${d ? " is-done" : ""}`}
                              >
                                <span className="sh-tile__name">{a.name}</span>
                                <span className="sh-tile__meta">
                                  {d ? (
                                    <>
                                      <CheckCircle size={18} weight="fill" aria-hidden="true" /> Done
                                    </>
                                  ) : (
                                    `+${POINTS_PER_LESSON} pts`
                                  )}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </div>

        <Leaderboard />
      </main>
    </div>
  );
}

function Leaderboard() {
  const { staff, active, pointsOf } = useShift();
  const rows = staff
    .map((s) => ({ s, pts: pointsOf(s.id) }))
    .sort((a, b) => b.pts - a.pts || a.s.name.localeCompare(b.s.name));
  const top = rows[0]?.pts || 1;

  return (
    <aside className="sh-board" aria-labelledby="sh-board-title">
      <h2 id="sh-board-title" className="sh-board__title">
        <Coffee size={22} weight="duotone" aria-hidden="true" /> Break-room board
      </h2>
      <p className="sh-board__sub">This week at {STORE}</p>
      <ol className="sh-ranks">
        {rows.map(({ s, pts }, i) => (
          <li key={s.id} className={`sh-rank${s.id === active?.id ? " is-me" : ""}`}>
            <span className="sh-rank__pos">{i === 0 ? <Trophy size={20} weight="fill" aria-label="First" /> : i + 1}</span>
            <Avatar staff={s} size={34} />
            <span className="sh-rank__name">
              {s.name}
              {s.id === active?.id && <small> (you)</small>}
            </span>
            <span className="sh-rank__pts">{pts}</span>
            <span className="sh-rank__bar" aria-hidden="true">
              <span style={{ width: `${(pts / top) * 100}%`, background: s.color }} />
            </span>
          </li>
        ))}
      </ol>
      <p className="sh-board__rules">
        {POINTS_PER_LESSON} pts a lesson, {POINTS_PER_ANSWER} pts a right quiz answer.
      </p>
      <p className="sh-board__fine">
        Demo: teammates start with sample points ({Object.keys(SAMPLE_POINTS).length} people). Your points are
        real and stay on this device.
      </p>
    </aside>
  );
}
