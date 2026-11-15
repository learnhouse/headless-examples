"use client";

import Link from "next/link";
import { useMemo } from "react";
import { flattenCourse, type Course } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";

export const NS = "nonprofit";
export const ORG = "Northside Food Collective";

/** The course this hub hands every new volunteer. */
const TRAINING_COURSE = "LearnHouse Essentials";

export interface Shift {
  id: string;
  day: string;
  title: string;
  time: string;
  place: string;
  spots: number;
}

/** Fictional shifts: framing for the demo, nothing is booked anywhere. */
export const SHIFTS: Shift[] = [
  { id: "sat-sort", day: "Saturday", title: "Morning sort", time: "9:00 to 12:00", place: "Warehouse, bay 2", spots: 4 },
  { id: "tue-pantry", day: "Tuesday", title: "Pantry floor", time: "16:00 to 19:00", place: "Elm Street pantry", spots: 2 },
  { id: "thu-drive", day: "Thursday", title: "Delivery run", time: "10:00 to 13:00", place: "Loading dock", spots: 3 },
];

export function pickCourse(courses: Course[] | undefined): Course | undefined {
  if (!courses?.length) return undefined;
  return courses.find((c) => c.name === TRAINING_COURSE) ?? courses[0];
}

/** The training course with its full tree and lessons in order. */
export function useTraining() {
  const list = useCourses();
  const picked = pickCourse(list.data?.courses);
  const tree = useCourse(picked?.course_uuid ?? null);
  const steps = useMemo(() => (tree.data ? flattenCourse(tree.data) : []), [tree.data]);
  return {
    course: tree.data,
    orgUuid: list.data?.orgUuid ?? "",
    steps,
    loading: list.loading || tree.loading || (!!picked && !tree.data && !tree.error),
    error: list.error || tree.error,
  };
}

export function Brand() {
  return (
    <Link href="/nonprofit" className="vh-brand">
      <svg className="vh-brand__mark" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="20" fill="currentColor" />
        <path
          d="M20 29.5s-8.5-5.1-8.5-11.1a4.6 4.6 0 0 1 8.5-2.5 4.6 4.6 0 0 1 8.5 2.5c0 6-8.5 11.1-8.5 11.1Z"
          fill="#fff"
        />
      </svg>
      <span className="vh-brand__text">
        <span className="vh-brand__name">Volunteer Hub</span>
        <span className="vh-brand__org">{ORG}</span>
      </span>
    </Link>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="vh-state" role="status">
      <span className="vh-spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="vh-state vh-state--error" role="alert">
      <strong>We couldn&apos;t load your training.</strong>
      <span>{message}. Refresh the page to try again.</span>
    </div>
  );
}
