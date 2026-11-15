"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarBlank, CheckCircle, Circle, Clock, Seal, ListChecks } from "@phosphor-icons/react";
import { getThumbnailUrl, parseLearnings, readingMinutes, isDoc } from "@/lib/api";
import { useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { NS, addDays, dueLabel, fmtDate, useCatalog, useToday } from "./data";
import { useRows } from "./my-training";
import { Bar, ErrorState, Loading, StatusBadge } from "./ui";

export default function CoursePage({ courseUuid }: { courseUuid: string }) {
  const { data, error, loading, retry } = useCatalog();
  const today = useToday();
  const rows = useRows(data?.items);
  const { state, isDone, setExtra } = useProgress(NS);
  const { data: content } = useCourseContent(courseUuid);

  if (loading || !today) return <Loading label="Loading course" />;
  if (error || !data) return <ErrorState message={error || "No data returned."} onRetry={retry} />;

  const row = rows.find((r) => r.item.course.course_uuid === courseUuid);
  if (!row)
    return (
      <div className="ac-wrap">
        <div className="ac-state">
          <p>This course isn&apos;t in your training plan.</p>
          <Link href="/corporate" className="ac-btn ac-btn--ghost">
            Back to my training
          </Link>
        </div>
      </div>
    );

  const { item } = row;
  const course = item.course;
  const thumb = getThumbnailUrl(data.orgUuid, course.course_uuid, course.thumbnail_image);
  const learnings = parseLearnings(course.learnings);
  const minutesOf = (id: string) => {
    const a = content?.[id];
    return a && isDoc(a.content) ? readingMinutes(a.content) : null;
  };
  const totalMinutes = content ? item.lessonIds.reduce((sum, id) => sum + (minutesOf(id) ?? 1), 0) : null;
  const attestKey = `attest:${courseUuid}`;
  const attestedAt = state.extra[attestKey] as number | undefined;
  const complete = row.status === "complete";
  const due = item.dueOffset === null ? null : addDays(today, item.dueOffset);

  return (
    <div className="ac-wrap">
      <Link href="/corporate" className="ac-back">
        <ArrowLeft size={14} aria-hidden="true" /> My training
      </Link>

      <section className="ac-course">
        <div className="ac-course__img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumb ? <img src={thumb} alt="" /> : null}
        </div>
        <div className="ac-course__info">
          <p className="ac-eyebrow">
            {item.kind === "required" ? "Required" : "Optional"} · {item.policy}
          </p>
          <h1 className="ac-h1">{course.name}</h1>
          {course.description && <p className="ac-lede">{course.description}</p>}
          <ul className="ac-facts">
            <li>
              <CalendarBlank size={16} aria-hidden="true" />
              {due ? (
                <span>
                  Due {fmtDate(due)} <em className={row.status === "overdue" ? "ac-danger" : ""}>({dueLabel(item.dueOffset, row.status)})</em>
                </span>
              ) : (
                <span>Self-paced</span>
              )}
            </li>
            <li>
              <ListChecks size={16} aria-hidden="true" />
              {row.total} lessons in {course.chapters.length} modules
            </li>
            <li>
              <Clock size={16} aria-hidden="true" />
              {totalMinutes ? `About ${totalMinutes} min` : "Estimating time…"}
            </li>
          </ul>
          <div className="ac-course__status">
            <StatusBadge status={row.status} />
            <Bar percent={row.percent} status={row.status} label={`${course.name} progress`} />
            <span className="ac-muted">{row.percent}%</span>
          </div>
          {row.resumeId && (
            <Link href={`/corporate/${courseUuid}/${row.resumeId}`} className="ac-btn ac-btn--primary ac-btn--lg">
              {complete ? "Review course" : row.done ? "Continue where you left off" : "Start course"}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </section>

      <div className="ac-course__grid">
        <section aria-labelledby="ac-modules">
          <h2 id="ac-modules" className="ac-h2">
            Modules
          </h2>
          <ol className="ac-modules">
            {course.chapters.map((ch, ci) => {
              const ids = ch.activities.map((a) => a.activity_uuid);
              const doneCount = ids.filter((id) => isDone(id)).length;
              return (
                <li key={ch.chapter_uuid} className="ac-module">
                  <div className="ac-module__head">
                    <span className="ac-module__num">{String(ci + 1).padStart(2, "0")}</span>
                    <h3>{ch.name}</h3>
                    <span className="ac-muted">
                      {doneCount}/{ids.length}
                    </span>
                  </div>
                  <ul className="ac-lessons">
                    {ch.activities.map((a) => {
                      const done = isDone(a.activity_uuid);
                      const mins = minutesOf(a.activity_uuid);
                      return (
                        <li key={a.activity_uuid}>
                          <Link href={`/corporate/${courseUuid}/${a.activity_uuid}`} className="ac-lesson">
                            {done ? (
                              <CheckCircle size={18} weight="fill" className="ac-ok" aria-label="Completed" />
                            ) : (
                              <Circle size={18} className="ac-faint" aria-label="Not completed" />
                            )}
                            <span className="ac-lesson__name">{a.name}</span>
                            {mins !== null && <span className="ac-muted">{mins} min</span>}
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

        <aside className="ac-side">
          {item.kind === "required" && (
            <div className="ac-panel">
              <h2 className="ac-h3">
                <Seal size={18} weight="duotone" aria-hidden="true" /> Attestation
              </h2>
              {attestedAt ? (
                <p className="ac-attested">
                  <CheckCircle size={16} weight="fill" aria-hidden="true" /> Signed {fmtDate(attestedAt)}. This
                  completion counts toward the {item.policy.toLowerCase()}.
                </p>
              ) : (
                <>
                  <p className="ac-muted">
                    {complete
                      ? "One last step: confirm you've read and understood this training."
                      : `Available once all ${row.total} lessons are complete.`}
                  </p>
                  <label className={`ac-check${complete ? "" : " is-disabled"}`}>
                    <input
                      type="checkbox"
                      disabled={!complete}
                      onChange={(e) => e.target.checked && setExtra(attestKey, Date.now())}
                    />
                    <span>
                      I confirm I completed {course.name} and understand the {item.policy.toLowerCase()}.
                    </span>
                  </label>
                </>
              )}
            </div>
          )}
          {learnings.length > 0 && (
            <div className="ac-panel">
              <h2 className="ac-h3">What you&apos;ll learn</h2>
              <ul className="ac-learn">
                {learnings.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
