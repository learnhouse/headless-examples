"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CalendarDots, CheckCircle, UsersThree } from "@phosphor-icons/react";
import { type CourseStructure, getThumbnailUrl } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";
import { CohortShell } from "./shell";
import { addDays, dayKey, lastMonday, long, parseDay, plural, short, useCohorts, useToday } from "./model";

export default function CohortSetup() {
  const router = useRouter();
  const { data, error, loading } = useCourses();
  const { cohorts, join } = useCohorts();
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const [startInput, setStartInput] = useState<string | null>(null);

  const courses = data?.courses ?? [];
  const orgUuid = data?.orgUuid ?? "";
  const courseUuid = picked ?? courses[0]?.course_uuid ?? null;
  const { data: structure } = useCourse(courseUuid);
  const defaultStart = today ? dayKey(lastMonday(today)) : "";
  const start = startInput ?? defaultStart;

  const joined = Object.entries(cohorts).filter(([uuid]) => courses.some((c) => c.course_uuid === uuid));

  const begin = () => {
    if (!courseUuid || !start) return;
    join(courseUuid, start);
    router.push(`/cohort/${courseUuid}`);
  };

  return (
    <CohortShell>
      <main id="main" className="co-setup">
        <section className="co-intro">
          <p className="co-eyebrow">
            <UsersThree size={16} weight="bold" aria-hidden="true" /> Self-paced, in step
          </p>
          <h1 className="co-title">Run a course as a weekly cohort</h1>
          <p className="co-lede">
            Pick a course and a start date. Chapter one opens on day one, and a new chapter unlocks
            every seven days after that, so everyone moves through the material together.
          </p>
        </section>

        {joined.length > 0 && (
          <section className="co-joined" aria-labelledby="co-joined-h">
            <h2 id="co-joined-h" className="co-h2">
              Your cohorts
            </h2>
            <ul className="co-joined__list">
              {joined.map(([uuid, c]) => {
                const course = courses.find((x) => x.course_uuid === uuid)!;
                return (
                  <li key={uuid}>
                    <Link href={`/cohort/${uuid}`} className="co-joined__item">
                      <span>
                        <strong>{course.name}</strong>
                        <span className="co-muted">Started {long(parseDay(c.start))}</span>
                      </span>
                      <ArrowRight size={18} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="co-form" aria-labelledby="co-pick-h">
          <div className="co-form__col">
            <h2 id="co-pick-h" className="co-h2">
              1. Choose a course
            </h2>
            {error ? (
              <p className="co-error" role="alert">
                We couldn&rsquo;t load courses from LearnHouse ({error}). Reload to try again.
              </p>
            ) : loading ? (
              <div className="co-picks" aria-busy="true">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="co-pick co-pick--skel" />
                ))}
              </div>
            ) : (
              <div className="co-picks" role="radiogroup" aria-label="Course">
                {courses.map((c) => {
                  const thumb = getThumbnailUrl(orgUuid, c.course_uuid, c.thumbnail_image);
                  const on = c.course_uuid === courseUuid;
                  return (
                    <label key={c.course_uuid} className={`co-pick${on ? " is-on" : ""}`}>
                      <input
                        type="radio"
                        name="course"
                        value={c.course_uuid}
                        checked={on}
                        onChange={() => setPicked(c.course_uuid)}
                      />
                      {thumb && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" loading="lazy" />
                      )}
                      <span className="co-pick__text">
                        <strong>{c.name}</strong>
                        {cohorts[c.course_uuid] && (
                          <span className="co-pick__tag">
                            <CheckCircle size={13} weight="fill" aria-hidden="true" /> Joined
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="co-form__col co-form__side">
            <h2 className="co-h2">2. Pick a start date</h2>
            <label className="co-date">
              <span>Cohort starts on</span>
              <input
                type="date"
                value={start}
                onChange={(e) => setStartInput(e.target.value)}
                required
              />
            </label>
            <p className="co-muted co-date__hint">
              Defaults to this week&rsquo;s Monday. Pick a date in the past to see later weeks
              already open.
            </p>
            <SchedulePreview structure={structure} start={start} />
            <button type="button" className="co-btn co-btn--block" onClick={begin} disabled={!courseUuid || !start}>
              {courseUuid && cohorts[courseUuid] ? "Update and open schedule" : "Start the cohort"}
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>
    </CohortShell>
  );
}

function SchedulePreview({ structure, start }: { structure: CourseStructure | null; start: string }) {
  if (!structure || !start) {
    return (
      <div className="co-preview co-preview--skel" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    );
  }
  const s = parseDay(start);
  const weeks = structure.chapters.length;
  return (
    <div className="co-preview">
      <p className="co-preview__head">
        <CalendarDots size={16} aria-hidden="true" />
        {plural(weeks, "week")}: {short(s)} to {short(addDays(s, weeks * 7 - 1))}
      </p>
      <ol className="co-preview__list">
        {structure.chapters.map((ch, i) => (
          <li key={ch.chapter_uuid}>
            <span className="co-preview__wk">W{i + 1}</span>
            <span className="co-preview__name">{ch.name}</span>
            <span className="co-preview__date">{short(addDays(s, i * 7))}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
