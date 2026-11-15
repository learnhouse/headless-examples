"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  CalendarBlank,
  CalendarPlus,
  CaretLeft,
  CaretRight,
  Clock,
  DownloadSimple,
  FlagCheckered,
  ListBullets,
} from "@phosphor-icons/react";
import type { ActivityDetail, CourseStructure } from "@/lib/api";
import { fetchJson, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import {
  DAY_PATTERNS,
  ESTIMATE_RULES,
  type PlanLesson,
  type Session,
  WEEKDAYS,
  buildIcs,
  buildSchedule,
  courseLessons,
  dayKey,
  downloadIcs,
  mondayIndex,
  parseDay,
} from "./plan";

const noSubscribe = () => () => {};
/** This page's origin, for links and snippets (a placeholder during SSR). */
function useOrigin(fallback = "") {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => fallback);
}


const NS = "planner";
const SESSION_LENGTHS = [10, 15, 20, 30, 45, 60];

interface Settings {
  courses: string[];
  days: number[];
  minutes: number;
  start: string;
  time: string;
}

const fmtDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const fmtLong = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const fmtMonth = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const fmtTime = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

function hours(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Structure + lesson bodies for every selected course, in order. */
function usePlanLessons(uuids: string[]) {
  const key = uuids.join(",");
  const [state, setState] = useState<{ key: string; lessons: PlanLesson[]; error: string | null }>({
    key: "",
    lessons: [],
    error: null,
  });

  useEffect(() => {
    if (!key) return;
    let alive = true;
    Promise.all(
      key.split(",").map(async (uuid) => {
        const [course, content] = await Promise.all([
          fetchJson<CourseStructure>(`/api/courses/${uuid}`),
          fetchJson<Record<string, ActivityDetail>>(`/api/courses/${uuid}/content`),
        ]);
        return courseLessons(course, content);
      })
    )
      .then((lists) => alive && setState({ key, lessons: lists.flat(), error: null }))
      .catch((e: Error) => alive && setState({ key, lessons: [], error: e.message }));
    return () => {
      alive = false;
    };
  }, [key]);

  if (!key) return { lessons: [], error: null, loading: false };
  const ready = state.key === key;
  return { lessons: ready ? state.lessons : [], error: ready ? state.error : null, loading: !ready };
}

function MonthCalendar({
  sessions,
  month,
  onMonth,
  selected,
  onSelect,
  canPrev,
  canNext,
}: {
  sessions: Session[];
  month: Date;
  onMonth: (delta: number) => void;
  selected: string | null;
  onSelect: (key: string) => void;
  canPrev: boolean;
  canNext: boolean;
}) {
  const byDay = useMemo(() => {
    const m = new Map<string, Session>();
    sessions.forEach((s) => m.set(dayKey(s.date), s));
    return m;
  }, [sessions]);

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = mondayIndex(first);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((lead + daysInMonth) / 7) * 7;
  const today = dayKey(new Date());
  const lastIndex = sessions.length - 1;

  return (
    <section className="pl-cal" aria-labelledby="pl-cal-title">
      <header className="pl-cal__head">
        <h2 id="pl-cal-title">{fmtMonth.format(month)}</h2>
        <div className="pl-cal__nav">
          <button type="button" onClick={() => onMonth(-1)} disabled={!canPrev} aria-label="Previous month">
            <CaretLeft weight="bold" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onMonth(1)} disabled={!canNext} aria-label="Next month">
            <CaretRight weight="bold" aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="pl-cal__grid" role="grid" aria-labelledby="pl-cal-title">
        <div role="row" className="pl-cal__row pl-cal__row--head">
          {WEEKDAYS.map((d) => (
            <span key={d} role="columnheader" className="pl-cal__dow">
              {d}
            </span>
          ))}
        </div>
        {Array.from({ length: cells / 7 }, (_, w) => (
          <div role="row" className="pl-cal__row" key={w}>
            {Array.from({ length: 7 }, (_, d) => {
              const n = w * 7 + d - lead + 1;
              if (n < 1 || n > daysInMonth) return <span key={d} role="gridcell" className="pl-day pl-day--out" />;
              const date = new Date(month.getFullYear(), month.getMonth(), n);
              const k = dayKey(date);
              const s = byDay.get(k);
              const label = `${fmtLong.format(date)}${s ? `, session ${s.index + 1}, ${s.minutes} minutes` : ""}`;
              const cls = `pl-day${s ? " has-session" : ""}${k === today ? " is-today" : ""}${selected === k ? " is-selected" : ""}${
                s && s.index === lastIndex ? " is-last" : ""
              }`;
              return (
                <span key={d} role="gridcell" className="pl-day-cell">
                  {s ? (
                    <button type="button" className={cls} aria-label={label} aria-pressed={selected === k} onClick={() => onSelect(k)}>
                      <span className="pl-day__n">{n}</span>
                      <span className="pl-day__chip">
                        <span className="pl-day__min">{s.minutes}m</span>
                        <span className="pl-day__count">
                          {s.lessons.length} lesson{s.lessons.length === 1 ? "" : "s"}
                        </span>
                      </span>
                    </button>
                  ) : (
                    <span className={cls} aria-label={label}>
                      <span className="pl-day__n">{n}</span>
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function SessionCard({ s, total, open }: { s: Session; total: number; open?: boolean }) {
  return (
    <li className={`pl-session${open ? " is-open" : ""}`} id={`pl-s-${dayKey(s.date)}`}>
      <div className="pl-session__when">
        <span className="pl-session__date">{fmtDay.format(s.date)}</span>
        <span className="pl-session__time">
          {fmtTime.format(s.date)} · {s.minutes} min
        </span>
      </div>
      <div className="pl-session__body">
        <p className="pl-session__label">
          Session {s.index + 1} of {total}
        </p>
        <ol className="pl-session__lessons">
          {s.lessons.map((l) => (
            <li key={l.activityUuid}>
              <Link href={`/docs/${l.courseUuid}/${l.activityUuid}`}>{l.title}</Link>
              <span>
                {l.chapterName} · {l.minutes} min
              </span>
            </li>
          ))}
        </ol>
      </div>
    </li>
  );
}

export default function Planner() {
  const { data, loading: coursesLoading, error: coursesError } = useCourses();
  const courses = useMemo(() => data?.courses ?? [], [data]);
  const { state, setExtra } = useProgress(NS);

  const [settings, setSettings] = useState<Settings | null>(null);
  const saved = state.extra.settings as Settings | undefined;

  // Defaults: first course, three days a week, 20 minutes from today at 18:00.
  const fallback: Settings | null = courses.length
    ? { courses: [courses[0].course_uuid], days: DAY_PATTERNS[3], minutes: 20, start: dayKey(new Date()), time: "18:00" }
    : null;
  const s: Settings | null = settings ?? saved ?? fallback;
  const valid = s ? { ...s, courses: s.courses.filter((c) => courses.some((x) => x.course_uuid === c)) } : null;

  const update = (patch: Partial<Settings>) => {
    if (!s) return;
    const next = { ...s, ...patch };
    setSettings(next);
    setExtra("settings", next);
  };

  const picked = valid?.courses.join(",") ?? "";
  const ordered = useMemo(
    () => courses.filter((c) => picked.split(",").includes(c.course_uuid)).map((c) => c.course_uuid),
    [courses, picked]
  );
  const { lessons, loading, error } = usePlanLessons(ordered);
  const sessions = useMemo(
    () =>
      valid && lessons.length
        ? buildSchedule(lessons, { days: valid.days, sessionMinutes: valid.minutes, start: valid.start, time: valid.time })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lessons, valid?.days.join(), valid?.minutes, valid?.start, valid?.time]
  );

  const totalMinutes = lessons.reduce((n, l) => n + l.minutes, 0);
  const finish = sessions[sessions.length - 1]?.date;

  // Month shown in the calendar, and the selected day.
  const [monthOffset, setMonthOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const startMonth = sessions[0] ? new Date(sessions[0].date.getFullYear(), sessions[0].date.getMonth(), 1) : new Date();
  const endMonth = finish ? new Date(finish.getFullYear(), finish.getMonth(), 1) : startMonth;
  const monthSpan = (endMonth.getFullYear() - startMonth.getFullYear()) * 12 + endMonth.getMonth() - startMonth.getMonth();
  const offset = Math.min(Math.max(monthOffset, 0), monthSpan);
  const month = new Date(startMonth.getFullYear(), startMonth.getMonth() + offset, 1);
  const selectedSession = sessions.find((x) => dayKey(x.date) === selected) ?? null;

  const origin = useOrigin();

  const planName = useMemo(() => {
    const names = courses.filter((c) => ordered.includes(c.course_uuid)).map((c) => c.name);
    return names.length > 1 ? `Study plan: ${names.length} courses` : `Study plan: ${names[0] ?? "course"}`;
  }, [courses, ordered]);

  const download = () => {
    const ics = buildIcs(sessions, origin, planName);
    const slug = planName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    downloadIcs(ics, `${slug}.ics`);
  };

  const toggleCourse = (uuid: string) => {
    if (!valid) return;
    const has = valid.courses.includes(uuid);
    if (has && valid.courses.length === 1) return; // keep at least one
    update({ courses: has ? valid.courses.filter((c) => c !== uuid) : [...valid.courses, uuid] });
    setMonthOffset(0);
  };

  const toggleDay = (d: number) => {
    if (!valid) return;
    const has = valid.days.includes(d);
    if (has && valid.days.length === 1) return;
    update({ days: has ? valid.days.filter((x) => x !== d) : [...valid.days, d].sort() });
  };

  return (
    <div className="pl-page">
      <header className="pl-top">
        <span className="pl-top__mark" aria-hidden="true">
          <CalendarPlus weight="bold" />
        </span>
        <div>
          <h1>Study planner</h1>
          <p>Pick courses and a rhythm. We split the lessons into sessions by study time and put them on your calendar.</p>
        </div>
      </header>

      <div className="pl-layout">
        <aside className="pl-settings" aria-label="Plan settings">
          <fieldset className="pl-field">
            <legend>Courses</legend>
            {coursesLoading && <p className="pl-note">Loading courses…</p>}
            {coursesError && <p className="pl-note pl-note--error">Courses couldn&rsquo;t load. {coursesError}</p>}
            <div className="pl-courses">
              {courses.map((c) => {
                const on = !!valid?.courses.includes(c.course_uuid);
                return (
                  <label key={c.course_uuid} className={`pl-check${on ? " is-on" : ""}`}>
                    <input type="checkbox" checked={on} onChange={() => toggleCourse(c.course_uuid)} />
                    <span>{c.name}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="pl-field">
            <legend>Days per week</legend>
            <div className="pl-seg" role="radiogroup" aria-label="Days per week">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={valid?.days.length === n}
                  onClick={() => update({ days: DAY_PATTERNS[n] })}
                  disabled={!valid}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="pl-days" aria-label="Study days">
              {WEEKDAYS.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  className="pl-dayToggle"
                  aria-pressed={!!valid?.days.includes(i)}
                  onClick={() => toggleDay(i)}
                  disabled={!valid}
                >
                  {d}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="pl-field">
            <legend>Minutes per session</legend>
            <div className="pl-seg pl-seg--wide" role="radiogroup" aria-label="Minutes per session">
              {SESSION_LENGTHS.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={valid?.minutes === m}
                  onClick={() => update({ minutes: m })}
                  disabled={!valid}
                >
                  {m}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="pl-field pl-row">
            <label>
              <span>Start date</span>
              <input
                type="date"
                value={valid?.start ?? ""}
                onChange={(e) => {
                  if (!e.target.value) return;
                  update({ start: e.target.value });
                  setMonthOffset(0);
                  setSelected(null);
                }}
                disabled={!valid}
              />
            </label>
            <label>
              <span>Time</span>
              <input
                type="time"
                value={valid?.time ?? "18:00"}
                onChange={(e) => e.target.value && update({ time: e.target.value })}
                disabled={!valid}
              />
            </label>
          </div>

          <details className="pl-how">
            <summary>How study time is estimated</summary>
            <p>
              Reading time at {ESTIMATE_RULES.wpm} words a minute, plus 20 seconds per screenshot, {ESTIMATE_RULES.perVideo}{" "}
              minutes per video, 30 seconds per quiz question, 15 seconds per flipcard and a minute to settle in. Sessions
              may run 10% over rather than split a lesson.
            </p>
          </details>
        </aside>

        <main className="pl-main">
          <section className="pl-stats" aria-label="Plan summary">
            <div>
              <ListBullets weight="bold" aria-hidden="true" />
              <strong>{loading ? "…" : sessions.length}</strong>
              <span>sessions</span>
            </div>
            <div>
              <Clock weight="bold" aria-hidden="true" />
              <strong>{loading ? "…" : hours(totalMinutes)}</strong>
              <span>
                of study, {lessons.length} lesson{lessons.length === 1 ? "" : "s"}
              </span>
            </div>
            <div>
              <FlagCheckered weight="bold" aria-hidden="true" />
              <strong>{loading || !finish ? "…" : fmtDay.format(finish)}</strong>
              <span>last session</span>
            </div>
            <button type="button" className="pl-download" onClick={download} disabled={!sessions.length || loading}>
              <DownloadSimple weight="bold" aria-hidden="true" /> Download .ics
            </button>
          </section>

          {error && <p className="pl-note pl-note--error">Lessons couldn&rsquo;t load. {error}</p>}
          {loading && (
            <div className="pl-loading" aria-label="Reading lessons">
              <CalendarBlank weight="duotone" aria-hidden="true" />
              Reading every lesson to estimate study time…
            </div>
          )}

          {!loading && sessions.length > 0 && (
            <>
              <MonthCalendar
                sessions={sessions}
                month={month}
                onMonth={(d) => setMonthOffset(offset + d)}
                selected={selected}
                onSelect={(k) => setSelected(selected === k ? null : k)}
                canPrev={offset > 0}
                canNext={offset < monthSpan}
              />

              {selectedSession && (
                <section className="pl-picked" aria-live="polite" aria-label="Selected session">
                  <ol className="pl-sessions">
                    <SessionCard s={selectedSession} total={sessions.length} open />
                  </ol>
                </section>
              )}

              <section className="pl-agenda" aria-labelledby="pl-agenda-title">
                <h2 id="pl-agenda-title">All sessions</h2>
                <ol className="pl-sessions">
                  {sessions.map((x) => (
                    <SessionCard key={x.index} s={x} total={sessions.length} />
                  ))}
                </ol>
              </section>
            </>
          )}
          {valid && !loading && !error && ordered.length > 0 && lessons.length === 0 && (
            <p className="pl-note">These courses have no lessons yet.</p>
          )}
          {valid && parseDay(valid.start).getTime() < parseDay(dayKey(new Date())).getTime() && (
            <p className="pl-note">The start date is in the past, so some sessions are too.</p>
          )}
        </main>
      </div>
    </div>
  );
}
