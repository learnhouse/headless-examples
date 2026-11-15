"use client";

import { useSyncExternalStore } from "react";
import BackToDemos from "@/components/back-to-demos";
import { useCourse } from "@/lib/client";
import CourseCard, { type CardOptions, CourseCardSkeleton } from "./course-card";

const noop = () => () => {};

/** The page an iframe snippet loads: just the card, on a transparent page. */
export default function EmbedView({ courseUuid, options }: { courseUuid: string; options: CardOptions }) {
  const course = useCourse(courseUuid);
  // Inside an iframe the card stands alone; opened directly, offer a way back.
  const framed = useSyncExternalStore(noop, () => window.self !== window.top, () => true);

  return (
    <main className={`wg-embed-page wg-embed-page--${options.theme}`}>
      {!framed && <BackToDemos className="wg-back" />}
      {course.error ? (
        <p className="wg-embed-error" role="alert">
          This course is not available right now.
        </p>
      ) : course.data ? (
        <CourseCard course={course.data} options={options} target="_top" />
      ) : (
        <CourseCardSkeleton options={options} />
      )}
    </main>
  );
}
