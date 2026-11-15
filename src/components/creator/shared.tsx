"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef } from "react";
import { X } from "@phosphor-icons/react";
import { flattenCourse, type Activity, type Course } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";

export const NS = "creator";
export const PRICE = 149;

/** Fictional creator persona wrapped around a real course. */
export const CREATOR = {
  name: "Noor Valdés",
  first: "Noor",
  role: "Course designer",
  studio: "Noor Valdés Studio",
  bio: "I spent nine years building online academies for small schools and solo teachers. This is the course I wish I’d had on day one: the editor, every kind of activity, and the habits that make a course people finish.",
};

const COURSE_NAME = "Course Creation Mastery";

export function pickCourse(courses: Course[] | undefined) {
  if (!courses?.length) return undefined;
  return courses.find((c) => c.name === COURSE_NAME) ?? courses[0];
}

/** The course on sale, its tree, and which lessons are free previews. */
export function useOffer() {
  const list = useCourses();
  const picked = pickCourse(list.data?.courses);
  const tree = useCourse(picked?.course_uuid ?? null);
  const course = tree.data;
  const previews = useMemo(() => {
    const set = new Set<string>();
    course?.chapters.forEach((ch) => {
      const first = ch.activities[0];
      if (first) set.add(first.activity_uuid);
    });
    return set;
  }, [course]);
  const lessons = useMemo(() => (course ? flattenCourse(course) : []), [course]);
  return {
    course,
    lessons,
    previews,
    orgUuid: course?.org_uuid || list.data?.orgUuid || "",
    loading: list.loading || tree.loading || (!!picked && !course && !tree.error),
    error: list.error || tree.error,
  };
}

export function previewHref(a: Activity) {
  return `/creator/lesson/${a.activity_uuid}`;
}

export function Portrait({ size = 64 }: { size?: number }) {
  const bg = useId();
  return (
    <svg className="st-portrait" width={size} height={size} viewBox="0 0 80 80" role="img" aria-label={`Illustrated portrait of ${CREATOR.name}`}>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f9a8d4" />
          <stop offset="1" stopColor="#be185d" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="40" fill={`url(#${bg})`} />
      <path d="M17 80c2-14 11-21 23-21s21 7 23 21Z" fill="#2a1427" />
      <path d="M22 40c0-15 8-24 18-24s19 8 19 23c0 7-2 14-4 18-2-6-3-12-3-16H28c0 5-1 10-3 16-2-4-3-10-3-17Z" fill="#2a1427" />
      <ellipse cx="40" cy="41" rx="12" ry="14" fill="#f3c9a8" />
      <path d="M28 36c4-1 9-5 12-10 3 5 8 9 12 10-1-8-6-13-12-13s-11 5-12 13Z" fill="#2a1427" />
      <path d="M35 47c3 2 7 2 10 0" stroke="#7a2a43" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Modal shown instead of a checkout: nothing is sold in this demo. */
export function DemoCheckout({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="st-dialog" aria-labelledby="st-dialog-title" onClose={onClose} onCancel={onClose}>
      <button type="button" className="st-dialog__x" onClick={onClose} aria-label="Close">
        <X size={20} weight="bold" />
      </button>
      <p className="st-eyebrow">Demo checkout</p>
      <h2 id="st-dialog-title" className="st-dialog__title">
        No payment here
      </h2>
      <p>
        This sales page is a demo built on the LearnHouse API. The price, the creator and the reviews are made up, and
        nothing is charged. In a real academy, this is where checkout would run and enrol the buyer in the course.
      </p>
      <div className="st-dialog__actions">
        <Link href="#curriculum" className="st-btn st-btn--ghost" onClick={onClose}>
          See the free previews
        </Link>
        <button type="button" className="st-btn" onClick={onClose} autoFocus>
          Got it
        </button>
      </div>
    </dialog>
  );
}
