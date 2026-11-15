"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  CheckCircle,
  Circle,
  Clock,
  Megaphone,
  PushPin,
  Question,
  Sun,
} from "@phosphor-icons/react";
import { docQuizzes, isDoc, readingMinutes, type CourseStructure } from "@/lib/api";
import { useCourse, useCourseContent, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { ErrorCard, Loading, TopBar } from "./chrome";
import {
  CLASS,
  CURRENT_WEEK,
  NS,
  STATUS_LABEL,
  WEEKDAYS,
  assignmentsOf,
  dueLabel,
  fmtLongDay,
  fmtShort,
  statusOf,
  useToday,
  weekStart,
  type Assignment,
  type Status,
} from "./schedule";

export default function ClassPage() {
  const today = useToday();
  const { data: list, error: listError } = useCourses();
  const progress = useProgress(NS);
  const courses = list?.courses ?? [];
  const saved = progress.state.extra.unit as string | undefined;
  const unitUuid =
    courses.find((c) => c.course_uuid === saved)?.course_uuid ?? courses[0]?.course_uuid ?? null;
  const unitIndex = courses.findIndex((c) => c.course_uuid === unitUuid);
  const { data: course, error: courseError } = useCourse(unitUuid);

  return (
    <>
      <TopBar />
      <main id="main" className="ms-main">
        <section className="ms-hello" aria-labelledby="ms-hello-title">
          <div>
            <p className="ms-hello__date">
              <Sun weight="fill" aria-hidden="true" />
              {today ? fmtLongDay(today) : " "}
            </p>
            <h1 id="ms-hello-title" className="ms-hello__title">
              Hi there! Here&apos;s your week.
            </h1>
            <p className="ms-hello__sub">
              {CLASS.teacher} picks the lessons. You read them, try the quiz, and press <strong>Turn in</strong>
              {" when you're done."}
            </p>
          </div>
          {courses.length > 0 && (
            <label className="ms-unit">
              <span className="ms-unit__label">Current unit</span>
              <select
                className="ms-unit__select"
                value={unitUuid ?? ""}
                onChange={(e) => progress.setExtra("unit", e.target.value)}
              >
                {courses.map((c, i) => (
                  <option key={c.course_uuid} value={c.course_uuid}>
                    Unit {i + 1}: {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>

        {listError || courseError ? (
          <ErrorCard title="We couldn't load the class page." detail={listError || courseError} />
        ) : !list ? (
          <Loading label="Opening the class page…" />
        ) : courses.length === 0 ? (
          <div className="ms-state">
            <p className="ms-state__title">No units yet.</p>
            <p className="ms-state__detail">When {CLASS.teacher} adds a unit, it shows up here.</p>
          </div>
        ) : !course || !today ? (
          <Loading label="Getting this week's assignments…" />
        ) : (
          <Unit key={course.course_uuid} course={course} unitNumber={unitIndex + 1} today={today} />
        )}
      </main>
    </>
  );
}

function Unit({ course, unitNumber, today }: { course: CourseStructure; unitNumber: number; today: Date }) {
  const { state } = useProgress(NS);
  const { data: content } = useCourseContent(course.course_uuid);
  const weeks = course.chapters.length;
  const [week, setWeek] = useState(Math.min(CURRENT_WEEK, Math.max(0, weeks - 1)));

  const all = useMemo(() => assignmentsOf(course, today), [course, today]);
  const statusFor = (a: Assignment) => statusOf(a, today, state.completed[a.activity.activity_uuid]);
  const thisWeek = all.filter((a) => a.week === week);
  const turnedIn = thisWeek.filter((a) => state.completed[a.activity.activity_uuid]).length;
  const missing = all.filter((a) => statusFor(a) === "missing");
  const unitDone = all.filter((a) => state.completed[a.activity.activity_uuid]).length;
  const unitPct = all.length ? Math.round((unitDone / all.length) * 100) : 0;

  const meta = (uuid: string) => {
    const detail = content?.[uuid];
    if (!detail || !isDoc(detail.content)) return null;
    return { minutes: readingMinutes(detail.content), quiz: docQuizzes(detail.content).length > 0 };
  };

  const start = weekStart(today, week);
  const end = new Date(start);
  end.setDate(end.getDate() + 4);
  const chapter = course.chapters[week];

  if (weeks === 0) {
    return (
      <div className="ms-state">
        <p className="ms-state__title">This unit doesn&apos;t have any lessons yet.</p>
      </div>
    );
  }

  return (
    <div className="ms-grid">
      <section className="ms-week" aria-labelledby="ms-week-title">
        <div className="ms-week__head">
          <button
            type="button"
            className="ms-iconbtn"
            onClick={() => setWeek((w) => w - 1)}
            disabled={week === 0}
            aria-label="Previous week"
          >
            <CaretLeft weight="bold" />
          </button>
          <div className="ms-week__title">
            <p className="ms-eyebrow">
              Week {week + 1} of {weeks} · {fmtShort(start)} – {fmtShort(end)}
              {week === CURRENT_WEEK && <span className="ms-tag ms-tag--now">This week</span>}
            </p>
            <h2 id="ms-week-title">{chapter?.name}</h2>
          </div>
          <button
            type="button"
            className="ms-iconbtn"
            onClick={() => setWeek((w) => w + 1)}
            disabled={week >= weeks - 1}
            aria-label="Next week"
          >
            <CaretRight weight="bold" />
          </button>
        </div>

        <p className="ms-week__count" aria-live="polite">
          {turnedIn} of {thisWeek.length} turned in this week
          <span className="ms-dots" aria-hidden="true">
            {thisWeek.map((a) => (
              <span key={a.activity.activity_uuid} className={state.completed[a.activity.activity_uuid] ? "is-on" : ""} />
            ))}
          </span>
        </p>

        <ol className="ms-days">
          {WEEKDAYS.map((name, day) => {
            const date = new Date(start);
            date.setDate(date.getDate() + day);
            const items = thisWeek.filter((a) => a.day === day);
            const isToday = date.getTime() === today.getTime();
            return (
              <li key={name} className={`ms-day${isToday ? " is-today" : ""}${items.length ? "" : " is-empty"}`}>
                <div className="ms-day__label">
                  <span className="ms-day__name">{name}</span>
                  <span className="ms-day__date">{fmtShort(date)}</span>
                  {isToday && <span className="ms-tag ms-tag--today">Today</span>}
                </div>
                {items.length === 0 ? (
                  <p className="ms-day__none">Nothing due</p>
                ) : (
                  <ul className="ms-cards">
                    {items.map((a) => (
                      <li key={a.activity.activity_uuid}>
                        <AssignmentCard
                          a={a}
                          courseUuid={course.course_uuid}
                          status={statusFor(a)}
                          due={dueLabel(a.due, today)}
                          meta={meta(a.activity.activity_uuid)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <aside className="ms-side">
        <Announcements today={today} chapterName={course.chapters[CURRENT_WEEK]?.name ?? chapter?.name ?? ""} />

        <section className="ms-panel" aria-labelledby="ms-unit-title">
          <p className="ms-eyebrow">Unit {unitNumber}</p>
          <h2 id="ms-unit-title" className="ms-panel__title">
            {course.name}
          </h2>
          <div className="ms-meter" aria-hidden="true">
            <span style={{ width: `${unitPct}%` }} />
          </div>
          <p className="ms-panel__note">
            {unitDone} of {all.length} lessons turned in · {unitPct}%
          </p>
          {missing.length > 0 && (
            <p className="ms-missing">
              {missing.length} missing. You can still turn {missing.length === 1 ? "it" : "them"} in.
            </p>
          )}
          <ul className="ms-weeks">
            {course.chapters.map((ch, i) => {
              const items = all.filter((a) => a.week === i);
              const done = items.filter((a) => state.completed[a.activity.activity_uuid]).length;
              return (
                <li key={ch.chapter_uuid}>
                  <button
                    type="button"
                    className={`ms-weeks__btn${i === week ? " is-on" : ""}`}
                    onClick={() => setWeek(i)}
                    aria-current={i === week ? "true" : undefined}
                  >
                    <span className="ms-weeks__n">Week {i + 1}</span>
                    <span className="ms-weeks__name">{ch.name}</span>
                    <span className={`ms-weeks__count${done === items.length && items.length ? " is-done" : ""}`}>
                      {done}/{items.length}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </aside>
    </div>
  );
}

function AssignmentCard({
  a,
  courseUuid,
  status,
  due,
  meta,
}: {
  a: Assignment;
  courseUuid: string;
  status: Status;
  due: string;
  meta: { minutes: number; quiz: boolean } | null;
}) {
  const done = status === "turned-in" || status === "late";
  return (
    <Link href={`/school/${courseUuid}/${a.activity.activity_uuid}`} className={`ms-card is-${status}`}>
      <span className="ms-card__check" aria-hidden="true">
        {done ? <CheckCircle weight="fill" /> : <Circle weight="bold" />}
      </span>
      <span className="ms-card__body">
        <span className="ms-card__title">{a.activity.name}</span>
        <span className="ms-card__meta">
          <span>{due}</span>
          {meta && (
            <span>
              <Clock aria-hidden="true" /> {meta.minutes} min
            </span>
          )}
          {meta?.quiz && (
            <span>
              <Question aria-hidden="true" /> Quiz inside
            </span>
          )}
        </span>
      </span>
      <span className={`ms-pill ms-pill--${status}`}>{STATUS_LABEL[status]}</span>
    </Link>
  );
}

function Announcements({ today, chapterName }: { today: Date; chapterName: string }) {
  const monday = weekStart(today, CURRENT_WEEK);
  const at = (offset: number) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + offset);
    return fmtShort(d);
  };
  const notes = [
    {
      pinned: true,
      date: at(0),
      title: `This week: ${chapterName}`,
      body: "Read each lesson by the day it's due, then press Turn in. The quizzes are practice, so they don't count toward your grade.",
    },
    {
      date: at(-3),
      title: "Library day moves to Thursday",
      body: "We'll meet in the library for quiet reading. Bring headphones if you want to watch the lesson videos.",
    },
    {
      date: at(-5),
      title: "Something says Missing?",
      body: "You can still turn it in. It will show as turned in late, and that's okay.",
    },
  ];
  return (
    <section className="ms-panel ms-panel--notes" aria-labelledby="ms-notes-title">
      <h2 id="ms-notes-title" className="ms-panel__title ms-panel__title--icon">
        <Megaphone weight="fill" aria-hidden="true" /> Class announcements
      </h2>
      <ul className="ms-notes">
        {notes.map((n) => (
          <li key={n.title} className={`ms-note${n.pinned ? " is-pinned" : ""}`}>
            <p className="ms-note__head">
              <span className="ms-avatar ms-avatar--sm" aria-hidden="true">
                {CLASS.initials}
              </span>
              <span>
                {CLASS.teacher} · {n.date}
              </span>
              {n.pinned && (
                <span className="ms-note__pin">
                  <PushPin weight="fill" aria-hidden="true" /> Pinned
                </span>
              )}
            </p>
            <p className="ms-note__title">{n.title}</p>
            <p className="ms-note__body">{n.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
