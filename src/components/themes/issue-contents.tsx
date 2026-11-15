"use client";

import Link from "next/link";
import { type CourseStructure, isDoc, readingMinutes } from "@/lib/api";
import { useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/**
 * Luxe theme: the course laid out as a magazine's contents page, with
 * reading times computed from every lesson's body.
 */
export default function IssueContents({ course }: { course: CourseStructure }) {
  const content = useCourseContent(course.course_uuid);
  const { isDone } = useProgress("luxe");

  const minutesOf = (uuid: string) => {
    const a = content.data?.[uuid];
    if (!a) return null;
    return isDoc(a.content) ? readingMinutes(a.content) : null;
  };
  const total = content.data
    ? Object.values(content.data).reduce(
        (sum, a) => sum + (isDoc(a.content) ? readingMinutes(a.content) : 0),
        0
      )
    : null;

  // Fake magazine page numbers: each article takes two pages per minute.
  const pages = new Map<string, number>();
  let page = 4;
  for (const ch of course.chapters) {
    for (const a of ch.activities) {
      page += Math.max(2, (minutesOf(a.activity_uuid) || 1) * 2);
      pages.set(a.activity_uuid, page);
    }
  }

  return (
    <section className="issue" aria-label="In this issue">
      <header className="issue__head">
        <span className="issue__kicker">In this issue</span>
        <span className="issue__total">
          {total === null ? "Measuring…" : `${total} minutes of reading`}
        </span>
      </header>
      {course.chapters.map((ch, ci) => (
        <div key={ch.chapter_uuid} className="issue__part">
          <h3 className="issue__part-title">
            <span className="issue__numeral">{ROMAN[ci] || ci + 1}</span>
            {ch.name}
          </h3>
          {ch.activities.length === 0 ? (
            <p className="issue__empty">Forthcoming.</p>
          ) : (
            <ol className="issue__list">
              {ch.activities.map((a) => {
                const mins = minutesOf(a.activity_uuid);
                return (
                  <li key={a.activity_uuid}>
                    <Link
                      href={`/luxe/courses/${course.course_uuid}/activity/${a.activity_uuid}`}
                      className={`issue__row ${isDone(a.activity_uuid) ? "is-read" : ""}`}
                    >
                      <span className="issue__title">{a.name}</span>
                      <span className="issue__leader" aria-hidden="true" />
                      <span className="issue__meta">
                        {mins === null ? (content.loading ? "·" : "") : `${mins} min`}
                      </span>
                      <span className="issue__page">{pages.get(a.activity_uuid)}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ))}
    </section>
  );
}
