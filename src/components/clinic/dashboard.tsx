"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Certificate, Info, PlayCircle } from "@phosphor-icons/react";
import { getThumbnailUrl } from "@/lib/api";
import {
  type CatalogEntry,
  REQUIRED_HOURS,
  RULE_TEXT,
  courseRecord,
  fmtDate,
  fmtHours,
  renewalCycle,
  useCatalog,
  useClinician,
} from "./data";
import { Bar, Failed, Loading, Status } from "./ui";

type Filter = "all" | "todo" | "progress" | "done";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All activities" },
  { id: "todo", label: "Not started" },
  { id: "progress", label: "In progress" },
  { id: "done", label: "Completed" },
];

export default function Dashboard() {
  const { data, error, loading } = useCatalog();
  const { state, displayName } = useClinician();
  const [filter, setFilter] = useState<Filter>("all");
  const cycle = renewalCycle();

  const rows = useMemo(
    () => (data?.entries || []).map((entry) => ({ entry, rec: courseRecord(entry, state.completed) })),
    [data, state.completed]
  );

  const earned = rows.filter((r) => r.rec.complete).reduce((n, r) => n + r.entry.seat.hours, 0);
  const inProgress = rows
    .filter((r) => !r.rec.complete && r.rec.done > 0)
    .reduce((n, r) => n + r.entry.seat.hours, 0);
  const remaining = Math.max(0, REQUIRED_HOURS - earned);
  const met = earned >= REQUIRED_HOURS;
  const completedCount = rows.filter((r) => r.rec.complete).length;

  const resume = rows
    .filter((r) => !r.rec.complete && r.rec.done > 0)
    .map((r) => ({ ...r, last: state.lastActivity[r.entry.course.course_uuid] }))
    .find((r) => r.last);

  const visible = rows.filter(({ rec }) =>
    filter === "all"
      ? true
      : filter === "done"
        ? rec.complete
        : filter === "progress"
          ? !rec.complete && rec.done > 0
          : rec.done === 0
  );

  const first = displayName.split(" ")[0];

  return (
    <div className="cp-wrap cp-page">
      <section className="cp-hello">
        <div>
          <p className="cp-eyebrow">RN license renewal</p>
          <h1 className="cp-h1">Welcome back, {first}</h1>
          <p className="cp-sub">
            Your current cycle runs {fmtDate(cycle.start)} to {fmtDate(cycle.end)}.{" "}
            {met
              ? "You have met this cycle's continuing education requirement."
              : `${fmtHours(remaining)} contact hours to go, ${cycle.daysLeft} days left.`}
          </p>
        </div>
      </section>

      <section className="cp-card cp-renewal" aria-labelledby="cp-renewal-title">
        <div className="cp-renewal__head">
          <div>
            <h2 id="cp-renewal-title" className="cp-h2">
              Renewal requirement
            </h2>
            <p className="cp-muted">
              {fmtHours(REQUIRED_HOURS)} contact hours from approved activities, due {fmtDate(cycle.end)}
            </p>
          </div>
          <span className={`cp-pill ${met ? "cp-pill--ok" : cycle.daysLeft < 30 ? "cp-pill--warn" : "cp-pill--info"}`}>
            {met ? "Requirement met" : cycle.daysLeft < 30 ? "Due soon" : "On track"}
          </span>
        </div>
        <div className="cp-renewal__figure">
          <span className="cp-big">{loading ? "–" : fmtHours(earned)}</span>
          <span className="cp-muted">of {fmtHours(REQUIRED_HOURS)} hours earned</span>
        </div>
        <Bar
          value={(earned / REQUIRED_HOURS) * 100}
          pending={(inProgress / REQUIRED_HOURS) * 100}
          label="Contact hours earned toward renewal"
        />
        <ul className="cp-legend">
          <li>
            <span className="cp-dot cp-dot--earned" aria-hidden="true" /> Earned {fmtHours(earned)} h
          </li>
          <li>
            <span className="cp-dot cp-dot--pending" aria-hidden="true" /> In progress {fmtHours(inProgress)} h
          </li>
          <li>
            <span className="cp-dot" aria-hidden="true" /> Remaining {fmtHours(remaining)} h
          </li>
        </ul>
        <dl className="cp-stats">
          <div>
            <dt>Activities completed</dt>
            <dd>{loading ? "–" : `${completedCount} / ${rows.length}`}</dd>
          </div>
          <div>
            <dt>Hours available</dt>
            <dd>{loading ? "–" : fmtHours(rows.reduce((n, r) => n + r.entry.seat.hours, 0))}</dd>
          </div>
          <div>
            <dt>Days left in cycle</dt>
            <dd>{cycle.daysLeft}</dd>
          </div>
        </dl>
      </section>

      {resume && (
        <Link
          href={`/clinic/${resume.entry.course.course_uuid}/${resume.last}`}
          className="cp-card cp-resume"
        >
          <PlayCircle weight="fill" className="cp-resume__icon" aria-hidden="true" />
          <span>
            <span className="cp-muted">Continue where you left off</span>
            <strong>{resume.entry.course.name}</strong>
          </span>
          <span className="cp-resume__meta">
            {resume.rec.done} of {resume.rec.total} lessons
            <ArrowRight aria-hidden="true" />
          </span>
        </Link>
      )}

      <section aria-labelledby="cp-catalog-title" className="cp-catalog">
        <div className="cp-section-head">
          <h2 id="cp-catalog-title" className="cp-h2">
            Approved activities
          </h2>
          <div className="cp-filters" role="group" aria-label="Filter activities">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="cp-chip"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loading && <Loading label="Loading activities and calculating contact hours…" />}
        {error && <Failed message={`The activity catalog didn't load: ${error}`} />}
        {data && !visible.length && (
          <p className="cp-state">
            {filter === "done"
              ? "No completed activities yet. Finish every lesson in an activity to earn its hours."
              : "Nothing matches this filter."}
          </p>
        )}
        {data && visible.length > 0 && (
          <ul className="cp-list">
            {visible.map(({ entry, rec }) => (
              <ActivityRow key={entry.course.course_uuid} entry={entry} rec={rec} orgUuid={data.orgUuid} />
            ))}
          </ul>
        )}

        <p className="cp-rule">
          <Info aria-hidden="true" />
          <span>
            <strong>How contact hours are calculated.</strong> {RULE_TEXT}
          </span>
        </p>
      </section>
    </div>
  );
}

function ActivityRow({
  entry,
  rec,
  orgUuid,
}: {
  entry: CatalogEntry;
  rec: ReturnType<typeof courseRecord>;
  orgUuid: string;
}) {
  const { course, seat } = entry;
  const thumb = getThumbnailUrl(orgUuid || course.org_uuid || "", course.course_uuid, course.thumbnail_image);
  return (
    <li className="cp-row">
      <div className="cp-row__thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumb ? <img src={thumb} alt="" loading="lazy" /> : null}
      </div>
      <div className="cp-row__body">
        <div className="cp-row__top">
          <h3 className="cp-h3">
            <Link href={`/clinic/${course.course_uuid}`}>{course.name}</Link>
          </h3>
          <span className="cp-credit" title={`${seat.minutes} min seat time`}>
            <b>{fmtHours(seat.hours)}</b> contact h
          </span>
        </div>
        {course.description && <p className="cp-row__desc">{course.description}</p>}
        <div className="cp-row__meta">
          <span>{rec.total} lessons</span>
          <span>{seat.minutes} min seat time</span>
          <span>{seat.quizzes} knowledge checks</span>
        </div>
        <div className="cp-row__progress">
          <Status percent={rec.percent} complete={rec.complete} />
          {!rec.complete && rec.done > 0 && <Bar value={rec.percent} label={`${course.name} progress`} />}
        </div>
      </div>
      <div className="cp-row__action">
        {rec.complete ? (
          <Link href={`/clinic/certificate/${course.course_uuid}`} className="cp-btn cp-btn--ghost">
            <Certificate aria-hidden="true" /> Certificate
          </Link>
        ) : (
          <Link href={`/clinic/${course.course_uuid}`} className="cp-btn">
            {rec.done ? "Continue" : "Start"}
            <span className="cp-sr"> {course.name}</span>
          </Link>
        )}
      </div>
    </li>
  );
}
