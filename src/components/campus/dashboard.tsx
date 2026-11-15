"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  MapPin,
  Megaphone,
} from "@phosphor-icons/react";
import { authorName, getThumbnailUrl } from "@/lib/api";
import { useProgress } from "@/lib/progress";
import {
  DAYS,
  NS,
  SLOTS,
  addDays,
  buildWeek,
  currentWeek,
  getTerms,
  shortDate,
  teachingWeeks,
  toneOf,
  useCampus,
  type Module,
  type Session,
  type Term,
  type TermId,
} from "./data";
import { Failure, Loading, Meter } from "./shell";

export default function Dashboard() {
  const { data, error, loading, retry } = useCampus();
  const progress = useProgress(NS);
  const terms = useMemo(() => getTerms(), []);
  const stored = progress.state.extra.term;
  const termId: TermId = stored === "next" ? "next" : "current";
  const term = terms.find((t) => t.id === termId)!;

  if (loading) return <Loading label="Loading your modules…" />;
  if (error || !data) return <Failure message={`Your modules couldn't be loaded. ${error ?? ""}`} onRetry={retry} />;

  const modules = data.modules.filter((m) => m.termId === termId);
  const weeks = teachingWeeks(modules);
  const lessonIds = modules.flatMap((m) => m.course.chapters.flatMap((c) => c.activities.map((a) => a.activity_uuid)));
  const overall = progress.courseProgress(lessonIds);
  const credits = modules.reduce((n, m) => n + m.credits, 0);
  const week = term.id === "current" ? currentWeek(term, weeks) : 0;

  return (
    <div className="nb-wrap nb-dash">
      <section className="nb-hero" aria-labelledby="nb-hello">
        <div>
          <p className="nb-eyebrow">School of Learning Technology</p>
          <h1 id="nb-hello" className="nb-h1">
            Welcome back, Jordan
          </h1>
          <p className="nb-lede">
            Your modules, timetable and coursework for the term. Lessons you complete are saved on this device.
          </p>
        </div>
        <TermSwitch terms={terms} value={termId} onChange={(id) => progress.setExtra("term", id)} />
      </section>

      <dl className="nb-stats">
        <div className="nb-stat">
          <dt>Term</dt>
          <dd>
            {term.label}
            <span className={`nb-pill nb-pill--${term.id}`}>{term.status}</span>
          </dd>
        </div>
        <div className="nb-stat">
          <dt>Teaching week</dt>
          <dd>{term.id === "current" ? `${week + 1} of ${weeks}` : `Starts ${shortDate(term.start)}`}</dd>
        </div>
        <div className="nb-stat">
          <dt>Credits</dt>
          <dd>
            {credits} <small>across {modules.length} modules</small>
          </dd>
        </div>
        <div className="nb-stat">
          <dt>Lessons complete</dt>
          <dd>
            {overall.done}/{overall.total} <small>{overall.percent}%</small>
          </dd>
        </div>
      </dl>

      {modules.length === 0 ? (
        <p className="nb-empty">No modules are scheduled for {term.label} yet.</p>
      ) : (
        <>
          <div className="nb-dash__grid">
            <Timetable key={term.id} term={term} modules={modules} weeks={weeks} initialWeek={week} />
            <aside className="nb-dash__side" aria-label="Up next and notices">
              <NextUp term={term} modules={modules} week={week} />
              <Notices />
            </aside>
          </div>
          <ModuleList modules={modules} orgUuid={data.orgUuid} term={term} week={week} />
        </>
      )}
      {data.missing > 0 && (
        <p className="nb-note">
          {data.missing} module{data.missing > 1 ? "s" : ""} couldn&apos;t be loaded right now.
        </p>
      )}
    </div>
  );
}

function TermSwitch({ terms, value, onChange }: { terms: Term[]; value: TermId; onChange: (id: TermId) => void }) {
  return (
    <div className="nb-terms" role="radiogroup" aria-label="Term">
      {terms.map((t) => (
        <button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={value === t.id}
          className="nb-terms__opt"
          onClick={() => onChange(t.id)}
        >
          <span className="nb-terms__label">{t.label}</span>
          <span className="nb-terms__status">{t.status}</span>
        </button>
      ))}
    </div>
  );
}

/* ───────────── Timetable ───────────── */

function Timetable({
  term,
  modules,
  weeks,
  initialWeek,
}: {
  term: Term;
  modules: Module[];
  weeks: number;
  initialWeek: number;
}) {
  const [week, setWeek] = useState(initialWeek);
  const { isDone } = useProgress(NS);
  const sessions = useMemo(() => buildWeek(modules, week), [modules, week]);
  const monday = addDays(term.start, week * 7);
  const now = new Date();
  const todayIdx =
    term.id === "current" && week === initialWeek && now.getDay() >= 1 && now.getDay() <= 5 ? now.getDay() - 1 : -1;
  const at = (day: number, slot: number) => sessions.find((s) => s.day === day && s.slot === slot);

  return (
    <section className="nb-card nb-tt" aria-labelledby="nb-tt-title">
      <header className="nb-tt__head">
        <div>
          <h2 id="nb-tt-title" className="nb-h2">
            <CalendarBlank size={20} weight="duotone" aria-hidden="true" /> Timetable
          </h2>
          <p className="nb-muted">
            Week {week + 1} · {shortDate(monday)} – {shortDate(addDays(monday, 4))}
          </p>
        </div>
        <div className="nb-tt__nav">
          <button
            type="button"
            className="nb-iconbtn"
            onClick={() => setWeek((w) => w - 1)}
            disabled={week === 0}
            aria-label="Previous week"
          >
            <CaretLeft size={16} weight="bold" />
          </button>
          <span className="nb-tt__wk" aria-live="polite">
            Week {week + 1} of {weeks}
          </span>
          <button
            type="button"
            className="nb-iconbtn"
            onClick={() => setWeek((w) => w + 1)}
            disabled={week >= weeks - 1}
            aria-label="Next week"
          >
            <CaretRight size={16} weight="bold" />
          </button>
        </div>
      </header>

      {sessions.length === 0 ? (
        <p className="nb-empty">No classes are timetabled this week.</p>
      ) : (
        <>
          {/* Grid: wide screens */}
          <div className="nb-grid" role="table" aria-label={`Timetable, week ${week + 1}`}>
            <div role="row" className="nb-grid__row nb-grid__row--head">
              <span role="columnheader" className="nb-grid__corner">
                <span className="nb-sr">Time</span>
              </span>
              {DAYS.map((d, i) => (
                <span
                  role="columnheader"
                  key={d}
                  className={`nb-grid__day${i === todayIdx ? " is-today" : ""}`}
                >
                  <span>{d.slice(0, 3)}</span>
                  <small>{shortDate(addDays(monday, i))}</small>
                </span>
              ))}
            </div>
            {SLOTS.map((time, slot) => (
              <div role="row" key={time} className={`nb-grid__row${slot === 3 ? " nb-grid__row--afternoon" : ""}`}>
                <span role="rowheader" className="nb-grid__time">
                  {time}
                </span>
                {DAYS.map((d, day) => {
                  const s = at(day, slot);
                  return (
                    <span role="cell" key={d} className={`nb-grid__cell${day === todayIdx ? " is-today" : ""}`}>
                      {s && <SessionCard session={s} done={isDone(s.activity.activity_uuid)} />}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Agenda: narrow screens */}
          <ol className="nb-agenda" aria-label={`Classes, week ${week + 1}`}>
            {DAYS.map((d, day) => {
              const list = sessions.filter((s) => s.day === day);
              return (
                <li key={d} className={`nb-agenda__day${day === todayIdx ? " is-today" : ""}`}>
                  <h3 className="nb-agenda__title">
                    {d} <small>{shortDate(addDays(monday, day))}</small>
                    {day === todayIdx && <span className="nb-pill nb-pill--current">Today</span>}
                  </h3>
                  {list.length === 0 ? (
                    <p className="nb-muted nb-agenda__none">No classes</p>
                  ) : (
                    <ul>
                      {list.map((s) => (
                        <li key={s.activity.activity_uuid} className="nb-agenda__item">
                          <span className="nb-agenda__time">{SLOTS[s.slot]}</span>
                          <SessionCard session={s} done={isDone(s.activity.activity_uuid)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
      <ul className="nb-legend" aria-label="Modules this term">
        {modules.map((m) => (
          <li key={m.course.course_uuid} className={`nb-tone-${toneOf(m)}`}>
            <span className="nb-legend__dot" aria-hidden="true" />
            {m.code}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SessionCard({ session: s, done }: { session: Session; done: boolean }) {
  return (
    <Link
      href={`/campus/${s.module.course.course_uuid}/${s.activity.activity_uuid}`}
      className={`nb-sess nb-tone-${toneOf(s.module)}${done ? " is-done" : ""}`}
    >
      <span className="nb-sess__top">
        <span className="nb-sess__code">{s.module.code}</span>
        <span className="nb-sess__kind">{s.kind}</span>
        {done && <CheckCircle className="nb-sess__check" size={14} weight="fill" aria-label="Completed" />}
      </span>
      <span className="nb-sess__name">{s.activity.name}</span>
      <span className="nb-sess__room">{s.room}</span>
    </Link>
  );
}

/* ───────────── Side column ───────────── */

function NextUp({ term, modules, week }: { term: Term; modules: Module[]; week: number }) {
  const { isDone } = useProgress(NS);
  const sessions = useMemo(() => buildWeek(modules, week), [modules, week]);
  const today = new Date().getDay() - 1;
  const fromToday = term.id === "current" ? sessions.filter((s) => s.day >= today) : sessions;
  const upcoming = [...fromToday, ...sessions].filter((s) => !isDone(s.activity.activity_uuid));
  const unique = upcoming.filter(
    (s, i) => upcoming.findIndex((o) => o.activity.activity_uuid === s.activity.activity_uuid) === i
  );
  const next = unique.slice(0, 3);
  const monday = addDays(term.start, week * 7);

  return (
    <section className="nb-card nb-next" aria-labelledby="nb-next-title">
      <h2 id="nb-next-title" className="nb-h3">
        <Clock size={18} weight="duotone" aria-hidden="true" /> {term.id === "current" ? "Up next" : "First week"}
      </h2>
      {next.length === 0 ? (
        <p className="nb-muted">You&apos;re caught up on this week&apos;s classes.</p>
      ) : (
        <ul className="nb-next__list">
          {next.map((s) => (
            <li key={s.activity.activity_uuid}>
              <Link
                href={`/campus/${s.module.course.course_uuid}/${s.activity.activity_uuid}`}
                className={`nb-next__item nb-tone-${toneOf(s.module)}`}
              >
                <span className="nb-next__when">
                  {DAYS[s.day].slice(0, 3)} {shortDate(addDays(monday, s.day))} · {SLOTS[s.slot]}
                </span>
                <span className="nb-next__name">{s.activity.name}</span>
                <span className="nb-next__meta">
                  <span>
                    {s.module.code} {s.kind.toLowerCase()}
                  </span>
                  <span className="nb-next__room">
                    <MapPin size={12} aria-hidden="true" /> {s.room}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Notices() {
  return (
    <section className="nb-card nb-notices" aria-labelledby="nb-notices-title">
      <h2 id="nb-notices-title" className="nb-h3">
        <Megaphone size={18} weight="duotone" aria-hidden="true" /> Notices
      </h2>
      <ul>
        <li>
          <strong>Library hours extended.</strong>{" "}
          The Ashby reading rooms stay open until 22:00 during teaching
          weeks.
        </li>
        <li>
          <strong>Module feedback is open.</strong>{" "}
          Tell your convenors what&apos;s working before the end of term.
        </li>
      </ul>
    </section>
  );
}

/* ───────────── Modules ───────────── */

function ModuleList({ modules, orgUuid, term, week }: { modules: Module[]; orgUuid: string; term: Term; week: number }) {
  const { courseProgress } = useProgress(NS);
  return (
    <section className="nb-modules" aria-labelledby="nb-modules-title">
      <div className="nb-section-head">
        <h2 id="nb-modules-title" className="nb-h2">
          Your modules
        </h2>
        <p className="nb-muted">{term.label}</p>
      </div>
      <ul className="nb-modules__grid">
        {modules.map((m) => {
          const ids = m.course.chapters.flatMap((c) => c.activities.map((a) => a.activity_uuid));
          const p = courseProgress(ids);
          const thumb = getThumbnailUrl(orgUuid, m.course.course_uuid, m.course.thumbnail_image);
          const convenor = m.course.authors[0] ? authorName(m.course.authors[0]) : "Module team";
          const topic = m.course.chapters[week];
          return (
            <li key={m.course.course_uuid}>
              <Link href={`/campus/${m.course.course_uuid}`} className={`nb-mod nb-tone-${toneOf(m)}`}>
                <span className="nb-mod__thumb">
                  {thumb && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" loading="lazy" />
                  )}
                </span>
                <span className="nb-mod__body">
                  <span className="nb-mod__code">{m.code}</span>
                  <span className="nb-mod__name">{m.course.name}</span>
                  <span className="nb-mod__meta">
                    {m.credits} credits · {m.course.chapters.length} weeks · {convenor}
                  </span>
                  {topic && (
                    <span className="nb-mod__topic">
                      Week {week + 1}: {topic.name}
                    </span>
                  )}
                  <Meter percent={p.percent} label={`${m.code} progress`} />
                  <span className="nb-mod__foot">
                    <span>
                      {p.done} of {p.total} lessons
                    </span>
                    <span className="nb-mod__go">
                      Open module <ArrowRight size={14} weight="bold" aria-hidden="true" />
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
