"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CalendarBlank, ShieldCheck, WarningCircle, BookOpen } from "@phosphor-icons/react";
import { getThumbnailUrl } from "@/lib/api";
import { useProgress } from "@/lib/progress";
import {
  LEARNER,
  NS,
  addDays,
  dueLabel,
  fmtDate,
  statusOf,
  useCatalog,
  useToday,
  type Status,
  type TrainingItem,
} from "./data";
import { Bar, ErrorState, Loading, StatusBadge } from "./ui";

type Filter = "all" | "todo" | "complete";

export interface Row {
  item: TrainingItem;
  done: number;
  total: number;
  percent: number;
  status: Status;
  resumeId: string | null;
}

/** Progress, status and the lesson to resume for every training item. */
export function useRows(items: TrainingItem[] | undefined): Row[] {
  const { state, courseProgress } = useProgress(NS);
  return (items ?? []).map((item) => {
    const { done, total, percent } = courseProgress(item.lessonIds);
    const status = statusOf(done, total, item.dueOffset);
    const last = state.lastActivity[item.course.course_uuid];
    const firstOpen = item.lessonIds.find((id) => !state.completed[id]);
    const resumeId =
      status === "complete" ? item.lessonIds[0] ?? null : (last && !state.completed[last] ? last : firstOpen) ?? null;
    return { item, done, total, percent, status, resumeId };
  });
}

function actionLabel(row: Row) {
  if (row.status === "complete") return "Review";
  if (row.done > 0) return "Continue";
  return "Start";
}

export default function MyTraining() {
  const { data, error, loading, retry } = useCatalog();
  const today = useToday();
  const rows = useRows(data?.items);
  const [filter, setFilter] = useState<Filter>("all");

  if (loading || !today) return <Loading />;
  if (error || !data) return <ErrorState message={error || "No data returned."} onRetry={retry} />;
  if (!data.items.length)
    return (
      <div className="ac-state">
        <BookOpen size={28} aria-hidden="true" />
        <p>No training has been assigned yet.</p>
      </div>
    );

  const required = rows.filter((r) => r.item.kind === "required");
  const optional = rows.filter((r) => r.item.kind === "optional");
  const reqDone = required.filter((r) => r.status === "complete").length;
  const overdue = required.filter((r) => r.status === "overdue");
  const nextDue = required.find((r) => r.status !== "complete" && (r.item.dueOffset ?? 0) >= 0);
  const optDone = optional.filter((r) => r.status === "complete").length;
  const compliance = required.length ? Math.round((reqDone / required.length) * 100) : 100;

  const visible = (list: Row[]) =>
    list.filter((r) =>
      filter === "all" ? true : filter === "complete" ? r.status === "complete" : r.status !== "complete"
    );

  return (
    <div className="ac-wrap">
      <section className="ac-hero" aria-labelledby="ac-hello">
        <div>
          <p className="ac-eyebrow">{LEARNER.team} · Training plan FY27</p>
          <h1 id="ac-hello" className="ac-h1">
            Welcome back, {LEARNER.name.split(" ")[0]}
          </h1>
          <p className="ac-lede">
            {required.length - reqDone === 0
              ? "You're fully compliant. Nice work. Optional courses are below if you want to keep going."
              : `You have ${required.length - reqDone} required course${required.length - reqDone === 1 ? "" : "s"} left this cycle.`}
          </p>
        </div>
        <div className="ac-ring" aria-label={`Compliance ${compliance}%`} role="img">
          <svg viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r="19" className="ac-ring__track" />
            <circle
              cx="22"
              cy="22"
              r="19"
              className="ac-ring__fill"
              strokeDasharray={`${(compliance / 100) * 119.4} 119.4`}
            />
          </svg>
          <span>
            <strong>{compliance}%</strong>
            compliant
          </span>
        </div>
      </section>

      {overdue.length > 0 && (
        <div className="ac-alert" role="alert">
          <WarningCircle size={20} weight="fill" aria-hidden="true" />
          <p>
            <strong>
              {overdue.length} required course{overdue.length === 1 ? " is" : "s are"} overdue.
            </strong>{" "}
            {overdue.map((r) => r.item.course.name).join(", ")} was due{" "}
            {fmtDate(addDays(today, overdue[0].item.dueOffset ?? 0))}. Finish it to get back in good standing.
          </p>
          {overdue[0].resumeId && (
            <Link
              className="ac-btn ac-btn--danger"
              href={`/corporate/${overdue[0].item.course.course_uuid}/${overdue[0].resumeId}`}
            >
              Resume now
            </Link>
          )}
        </div>
      )}

      <dl className="ac-stats">
        <div className="ac-stat">
          <dt>Required complete</dt>
          <dd>
            {reqDone}
            <span>/ {required.length}</span>
          </dd>
        </div>
        <div className={`ac-stat${overdue.length ? " ac-stat--bad" : ""}`}>
          <dt>Overdue</dt>
          <dd>{overdue.length}</dd>
        </div>
        <div className="ac-stat">
          <dt>Next deadline</dt>
          <dd className="ac-stat__text">
            {nextDue ? (
              <>
                {fmtDate(addDays(today, nextDue.item.dueOffset ?? 0))}
                <small>{nextDue.item.course.name}</small>
              </>
            ) : (
              "None"
            )}
          </dd>
        </div>
        <div className="ac-stat">
          <dt>Optional complete</dt>
          <dd>
            {optDone}
            <span>/ {optional.length}</span>
          </dd>
        </div>
      </dl>

      <div className="ac-toolbar">
        <h2 className="ac-h2">
          <ShieldCheck size={20} weight="duotone" aria-hidden="true" /> Required training
        </h2>
        <div className="ac-seg" role="group" aria-label="Filter courses">
          {(
            [
              ["all", "All"],
              ["todo", "To do"],
              ["complete", "Complete"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              className="ac-seg__btn"
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="ac-table" role="table" aria-label="Required training">
        <div className="ac-table__head" role="row">
          <span role="columnheader">Course</span>
          <span role="columnheader">Due</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Progress</span>
          <span role="columnheader">
            <span className="ac-sr">Action</span>
          </span>
        </div>
        {visible(required).map((row) => (
          <RequiredRow key={row.item.course.course_uuid} row={row} today={today} orgUuid={data.orgUuid} />
        ))}
        {visible(required).length === 0 && (
          <p className="ac-table__empty" role="row">
            <span role="cell">Nothing here for this filter.</span>
          </p>
        )}
      </div>

      <h2 className="ac-h2 ac-h2--spaced">
        <BookOpen size={20} weight="duotone" aria-hidden="true" /> Optional learning
      </h2>
      <p className="ac-sub">Self-paced courses picked for your role. They don&apos;t affect compliance.</p>
      <ul className="ac-cards">
        {visible(optional).map((row) => {
          const thumb = getThumbnailUrl(data.orgUuid, row.item.course.course_uuid, row.item.course.thumbnail_image);
          return (
            <li key={row.item.course.course_uuid} className="ac-card">
              <div className="ac-card__img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {thumb ? <img src={thumb} alt="" loading="lazy" /> : null}
              </div>
              <div className="ac-card__body">
                <p className="ac-card__policy">{row.item.policy}</p>
                <h3 className="ac-card__title">
                  <Link href={`/corporate/${row.item.course.course_uuid}`}>{row.item.course.name}</Link>
                </h3>
                <p className="ac-card__desc">{row.item.course.description}</p>
                <div className="ac-card__foot">
                  <StatusBadge status={row.status} />
                  <span className="ac-muted">
                    {row.done}/{row.total} lessons
                  </span>
                </div>
                <Bar percent={row.percent} status={row.status} label={`${row.item.course.name} progress`} />
              </div>
            </li>
          );
        })}
        {visible(optional).length === 0 && <li className="ac-table__empty">Nothing here for this filter.</li>}
      </ul>
    </div>
  );
}

function RequiredRow({ row, today, orgUuid }: { row: Row; today: Date; orgUuid: string }) {
  const { item } = row;
  const due = item.dueOffset === null ? null : addDays(today, item.dueOffset);
  const thumb = getThumbnailUrl(orgUuid, item.course.course_uuid, item.course.thumbnail_image);
  return (
    <div className={`ac-row ac-row--${row.status}`} role="row">
      <span role="cell" className="ac-row__course">
        <span className="ac-row__thumb">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumb ? <img src={thumb} alt="" loading="lazy" /> : null}
        </span>
        <span>
          <Link href={`/corporate/${item.course.course_uuid}`} className="ac-row__name">
            {item.course.name}
          </Link>
          <span className="ac-row__policy">{item.policy}</span>
        </span>
      </span>
      <span role="cell" className="ac-row__due">
        <CalendarBlank size={15} aria-hidden="true" />
        <span>
          {due ? fmtDate(due) : "Self-paced"}
          <small className={row.status === "overdue" ? "ac-danger" : undefined}>
            {dueLabel(item.dueOffset, row.status)}
          </small>
        </span>
      </span>
      <span role="cell">
        <StatusBadge status={row.status} />
      </span>
      <span role="cell" className="ac-row__progress">
        <Bar percent={row.percent} status={row.status} label={`${item.course.name} progress`} />
        <small>
          {row.done}/{row.total}
        </small>
      </span>
      <span role="cell" className="ac-row__action">
        {row.resumeId && (
          <Link
            href={`/corporate/${item.course.course_uuid}/${row.resumeId}`}
            className={`ac-btn ${row.status === "complete" ? "ac-btn--ghost" : "ac-btn--primary"}`}
            aria-label={`${actionLabel(row)} ${item.course.name}`}
          >
            {actionLabel(row)} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </span>
    </div>
  );
}
