"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Check, CheckCircle, GraduationCap, WarningCircle } from "@phosphor-icons/react";
import { type Course, type CourseStructure, flattenCourse } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";

export type WidgetSize = "small" | "medium" | "large";
export const NS = "progress";

/**
 * The courses HR assigned to this employee, by name, with a due date in
 * days from today. Course data comes from the API; the assignment and
 * the dates are the intranet's own framing.
 */
const ASSIGNMENTS: { name: string; dueInDays: number; assignedBy: string }[] = [
  { name: "LearnHouse Essentials", dueInDays: 3, assignedBy: "People team" },
  { name: "Assess, Grade and Certify", dueInDays: 12, assignedBy: "Your manager" },
  { name: "AI in LearnHouse", dueInDays: 26, assignedBy: "Learning & development" },
];

export interface Assigned {
  course: Course;
  due: Date;
  dueInDays: number;
  assignedBy: string;
}

export function useAssigned(): { items: Assigned[]; orgUuid: string; loading: boolean; error: string | null } {
  const { data, loading, error } = useCourses();
  const items = useMemo(() => {
    const courses = data?.courses ?? [];
    const out: Assigned[] = [];
    ASSIGNMENTS.forEach((a, i) => {
      const course =
        courses.find((c) => c.name === a.name) ??
        courses.filter((c) => !out.some((o) => o.course.course_uuid === c.course_uuid))[i];
      if (!course) return;
      const due = new Date();
      due.setHours(17, 0, 0, 0);
      due.setDate(due.getDate() + a.dueInDays);
      out.push({ course, due, dueInDays: a.dueInDays, assignedBy: a.assignedBy });
    });
    return out;
  }, [data]);
  return { items, orgUuid: data?.orgUuid ?? "", loading, error };
}

export function dueLabel(days: number): string {
  if (days < 0) return `Overdue by ${-days} day${days === -1 ? "" : "s"}`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days < 7) return `Due in ${days} days`;
  return `Due ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
    new Date(Date.now() + days * 86400000)
  )}`;
}

function dueTone(days: number, done: boolean): "ok" | "soon" | "late" | "done" {
  if (done) return "done";
  if (days < 0) return "late";
  if (days <= 5) return "soon";
  return "ok";
}

export function Ring({ percent, size = 48, stroke = 5, label }: { percent: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="pg-ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${percent}% complete`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="pg-ring__track" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="pg-ring__bar"
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percent / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="pg-ring__num" aria-hidden="true">
        {percent}
        <small>%</small>
      </span>
    </span>
  );
}

/** Progress for one course, from the learner store. */
function useCourseState(structure: CourseStructure | null) {
  const { courseProgress, isDone } = useProgress(NS);
  const flat = useMemo(() => (structure ? flattenCourse(structure) : []), [structure]);
  const uuids = useMemo(() => flat.map((f) => f.activity.activity_uuid), [flat]);
  const progress = courseProgress(uuids);
  const next = flat.find((f) => !isDone(f.activity.activity_uuid)) ?? null;
  const chapters = (structure?.chapters ?? []).map((ch) => ({
    chapter: ch,
    ...courseProgress(ch.activities.map((a) => a.activity_uuid)),
  }));
  return { flat, progress, next, chapters };
}

function CourseRow({ item, size }: { item: Assigned; size: WidgetSize }) {
  const { data: structure, loading, error } = useCourse(item.course.course_uuid);
  const { progress, next, chapters } = useCourseState(structure);
  const { markDone, setLastActivity } = useProgress(NS);
  const complete = !!structure && progress.total > 0 && progress.done === progress.total;
  const tone = dueTone(item.dueInDays, complete);
  const href = next
    ? `/docs/${item.course.course_uuid}/${next.activity.activity_uuid}`
    : `/docs/${item.course.course_uuid}`;

  return (
    <li className={`pg-course pg-course--${size}`}>
      <div className="pg-course__main">
        {loading ? (
          <span className="pg-ring pg-ring--loading" style={{ width: 48, height: 48 }} aria-hidden="true" />
        ) : (
          <Ring percent={progress.percent} label={`${item.course.name}: ${progress.percent}% complete`} />
        )}
        <div className="pg-course__text">
          <p className="pg-course__name">{item.course.name}</p>
          <p className="pg-course__meta">
            <span className={`pg-due pg-due--${tone}`}>
              {tone === "done" ? <CheckCircle weight="fill" aria-hidden="true" /> : tone === "soon" || tone === "late" ? <WarningCircle weight="fill" aria-hidden="true" /> : null}
              {complete ? "Completed" : dueLabel(item.dueInDays)}
            </span>
            {structure && (
              <span className="pg-course__count">
                {progress.done} of {progress.total} lessons
              </span>
            )}
          </p>
        </div>
      </div>

      {error && <p className="pg-error">Couldn&rsquo;t load this course. {error}</p>}

      {structure && !complete && next && (
        <div className="pg-next">
          <div className="pg-next__text">
            <span className="pg-next__label">Up next</span>
            <span className="pg-next__title">{next.activity.name}</span>
            {size === "large" && <span className="pg-next__chapter">Chapter: {next.chapter.name}</span>}
          </div>
          <div className="pg-next__actions">
            <button
              type="button"
              className="pg-iconbtn"
              onClick={() => markDone(next.activity.activity_uuid)}
              aria-label={`Mark “${next.activity.name}” as done`}
              title="Mark as done"
            >
              <Check weight="bold" aria-hidden="true" />
            </button>
            <Link
              href={href}
              className="pg-continue"
              onClick={() => setLastActivity(item.course.course_uuid, next.activity.activity_uuid)}
            >
              {progress.done === 0 ? "Start" : "Continue"}
              <ArrowRight weight="bold" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {size === "large" && structure && (
        <ol className="pg-chapters" aria-label={`${item.course.name} chapters`}>
          {chapters.map(({ chapter, done, total, percent }) => (
            <li key={chapter.chapter_uuid} className="pg-chapter">
              <span className="pg-chapter__name">{chapter.name}</span>
              <span className="pg-chapter__bar" aria-hidden="true">
                <span style={{ width: `${percent}%` }} />
              </span>
              <span className="pg-chapter__count">
                {done}/{total}
              </span>
            </li>
          ))}
        </ol>
      )}
      {size === "large" && <p className="pg-course__by">Assigned by {item.assignedBy}</p>}
    </li>
  );
}

/** Small: one combined ring, the most urgent course and a single link. */
function SmallBody({ items }: { items: Assigned[] }) {
  const first = items[0];
  const s0 = useCourse(items[0]?.course.course_uuid ?? null).data;
  const s1 = useCourse(items[1]?.course.course_uuid ?? null).data;
  const s2 = useCourse(items[2]?.course.course_uuid ?? null).data;
  const structures = [s0, s1, s2];
  const { courseProgress, isDone, setLastActivity } = useProgress(NS);

  const all = structures.flatMap((s) => (s ? flattenCourse(s) : []));
  const overall = courseProgress(all.map((f) => f.activity.activity_uuid));
  const loaded = structures.slice(0, items.length).every(Boolean);

  // Most urgent unfinished course, and its next lesson.
  const urgentIndex = items.findIndex((_, i) => {
    const s = structures[i];
    return s && flattenCourse(s).some((f) => !isDone(f.activity.activity_uuid));
  });
  const urgent = urgentIndex >= 0 ? items[urgentIndex] : null;
  const urgentNext =
    urgentIndex >= 0
      ? flattenCourse(structures[urgentIndex] as CourseStructure).find((f) => !isDone(f.activity.activity_uuid))
      : null;

  if (!first) return null;
  return (
    <div className="pg-small">
      {loaded ? (
        <Ring percent={overall.percent} size={72} stroke={7} label={`All assigned courses: ${overall.percent}% complete`} />
      ) : (
        <span className="pg-ring pg-ring--loading" style={{ width: 72, height: 72 }} aria-hidden="true" />
      )}
      <div className="pg-small__text">
        <p className="pg-small__lead">
          {loaded ? `${overall.done} of ${overall.total} lessons` : "Loading your courses…"}
        </p>
        {urgent && urgentNext ? (
          <>
            <p className="pg-small__sub">
              <span className={`pg-due pg-due--${dueTone(urgent.dueInDays, false)}`}>{dueLabel(urgent.dueInDays)}</span>{" "}
              {urgent.course.name}
            </p>
            <Link
              href={`/docs/${urgent.course.course_uuid}/${urgentNext.activity.activity_uuid}`}
              className="pg-continue pg-continue--inline"
              onClick={() => setLastActivity(urgent.course.course_uuid, urgentNext.activity.activity_uuid)}
            >
              Continue <ArrowRight weight="bold" aria-hidden="true" />
            </Link>
          </>
        ) : loaded ? (
          <p className="pg-small__sub">Every assigned course is done.</p>
        ) : null}
      </div>
    </div>
  );
}

export default function ProgressWidget({ size, standalone = false }: { size: WidgetSize; standalone?: boolean }) {
  const { items, loading, error } = useAssigned();

  return (
    <section className={`pg-widget pg-widget--${size}${standalone ? " pg-widget--standalone" : ""}`} aria-labelledby="pg-widget-title">
      <header className="pg-widget__head">
        <h2 id="pg-widget-title" className="pg-widget__title">
          <GraduationCap weight="duotone" aria-hidden="true" />
          My learning
        </h2>
        {size !== "small" && items.length > 0 && <span className="pg-widget__pill">{items.length} assigned</span>}
      </header>

      {loading && (
        <ul className="pg-skeleton" aria-label="Loading assigned courses">
          {[0, 1, 2].slice(0, size === "small" ? 1 : 3).map((i) => (
            <li key={i} />
          ))}
        </ul>
      )}
      {error && !loading && <p className="pg-error">Your courses couldn&rsquo;t load right now. {error}</p>}
      {!loading && !error && items.length === 0 && <p className="pg-empty">Nothing assigned to you yet.</p>}

      {!loading && items.length > 0 &&
        (size === "small" ? (
          <SmallBody items={items} />
        ) : (
          <ul className="pg-courses">
            {items.map((item) => (
              <CourseRow key={item.course.course_uuid} item={item} size={size} />
            ))}
          </ul>
        ))}

      <footer className="pg-widget__foot">
        <Link href="/docs">Browse all courses</Link>
        <span>Powered by LearnHouse</span>
      </footer>
    </section>
  );
}
