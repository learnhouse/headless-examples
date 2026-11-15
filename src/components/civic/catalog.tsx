"use client";

import Link from "next/link";
import { useState } from "react";
import { flattenCourse, type Course } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Breadcrumbs, NS, Seal, Status } from "./shell";

export default function CivicCatalog() {
  const { data, error, loading } = useCourses();
  const [query, setQuery] = useState("");
  const courses = data?.courses ?? [];
  const q = query.trim().toLowerCase();
  const shown = q
    ? courses.filter((c) => `${c.name} ${c.description ?? ""} ${c.tags ?? ""}`.toLowerCase().includes(q))
    : courses;

  return (
    <main id="main" className="cl-main cl-wrap">
      <Breadcrumbs items={[{ href: "/civic", label: "Home" }, { label: "Training courses" }]} />
      <div className="cl-intro">
        <div>
          <h1 className="cl-h1">Free training courses</h1>
          <p className="cl-lead">
            Short online courses from the city. They are free, you do not need an account, and each lesson takes about
            a minute to read.
          </p>
        </div>
        <div className="cl-intro__seal" aria-hidden="true">
          <Seal size={150} />
        </div>
      </div>

      <ContinueBox courses={courses} />

      <div className="cl-search">
        <label htmlFor="cl-search" className="cl-label">
          Search courses
        </label>
        <p id="cl-search-hint" className="cl-hint">
          For example, “certificates” or “security”.
        </p>
        <input
          id="cl-search"
          type="search"
          className="cl-input"
          aria-describedby="cl-search-hint"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && <Status kind="error">We could not load the list of courses ({error}). Please try again later.</Status>}
      {loading && <Status>Loading courses…</Status>}

      {data && (
        <>
          <h2 className="cl-h2" aria-live="polite">
            {q ? `${shown.length} ${shown.length === 1 ? "course matches" : "courses match"} “${query.trim()}”` : `All courses (${courses.length})`}
          </h2>
          {shown.length === 0 ? (
            <p className="cl-p">No courses match your search. Try a shorter word, or clear the search box.</p>
          ) : (
            <ul className="cl-courses">
              {shown.map((c) => (
                <CourseRow key={c.course_uuid} course={c} />
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}

function CourseRow({ course }: { course: Course }) {
  const { data } = useCourse(course.course_uuid);
  const { courseProgress } = useProgress(NS);
  const lessons = data ? flattenCourse(data).map((s) => s.activity.activity_uuid) : [];
  const { done, total } = courseProgress(lessons);

  return (
    <li className="cl-course">
      <h3 className="cl-course__title">
        <Link href={`/civic/${course.course_uuid}`}>{course.name}</Link>
      </h3>
      {course.description && <p className="cl-p">{course.description}</p>}
      <dl className="cl-facts">
        <div>
          <dt>Length</dt>
          <dd>{data ? `${data.chapters.length} parts, ${total} lessons` : "Loading…"}</dd>
        </div>
        <div>
          <dt>Your progress</dt>
          <dd>
            {!data ? "Loading…" : done === 0 ? "Not started" : done === total ? "Finished" : `${done} of ${total} lessons finished`}
          </dd>
        </div>
      </dl>
    </li>
  );
}

function ContinueBox({ courses }: { courses: Course[] }) {
  const { state } = useProgress(NS);
  const recent = typeof state.extra.recent === "string" ? state.extra.recent : "";
  const courseUuid = recent || Object.keys(state.lastActivity)[0];
  const activityUuid = courseUuid ? state.lastActivity[courseUuid] : undefined;
  if (!courseUuid || !activityUuid) return null;
  const course = courses.find((c) => c.course_uuid === courseUuid);
  if (!course) return null;
  return (
    <div className="cl-panel">
      <h2 className="cl-panel__title">Continue where you left off</h2>
      <p className="cl-p">
        You were reading <strong>{course.name}</strong>.
      </p>
      <Link className="cl-button" href={`/civic/${courseUuid}/${activityUuid}`}>
        Continue the course
      </Link>
    </div>
  );
}
