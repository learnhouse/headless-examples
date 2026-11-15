"use client";

import { useEffect, useState } from "react";
import {
  type Activity,
  type ActivityDetail,
  type Course,
  type CourseStructure,
  docFlipcards,
  docHeadings,
  docQuizzes,
  isDoc,
  readingMinutes,
} from "@/lib/api";
import { fetchJson, useCourses } from "@/lib/client";

/**
 * Shelf loads the course list first, then each course's tree and lesson
 * bodies in the background, so cards show up at once and fill in their
 * length, chapter count and lesson mix as the details arrive.
 */

export type LessonKind = "video" | "practice" | "reading" | "document" | "assignment" | "other";

export interface CourseStats {
  chapters: number;
  lessons: number;
  minutes: number;
  videos: number;
  quizQuestions: number;
  flipcards: number;
}

export interface ShelfEntry {
  course: Course;
  structure: CourseStructure | null;
  content: Record<string, ActivityDetail> | null;
  stats: CourseStats | null;
}

export function lessonKind(activity: Activity, detail?: ActivityDetail): LessonKind {
  if (activity.activity_type === "TYPE_VIDEO") return "video";
  if (activity.activity_type === "TYPE_DOCUMENT") return "document";
  if (activity.activity_type === "TYPE_ASSIGNMENT") return "assignment";
  if (activity.activity_type !== "TYPE_DYNAMIC") return "other";
  if (!detail || !isDoc(detail.content)) return "reading";
  const doc = detail.content;
  if ((doc.content || []).some((n) => n.type === "blockVideo")) return "video";
  if (docHeadings(doc).length === 0 && docQuizzes(doc).length > 0) return "practice";
  return "reading";
}

export const KIND_LABEL: Record<LessonKind, string> = {
  video: "Video lesson",
  practice: "Practice",
  reading: "Reading",
  document: "Document",
  assignment: "Assignment",
  other: "Activity",
};

export function lessonMinutes(detail?: ActivityDetail): number {
  if (detail && isDoc(detail.content)) return readingMinutes(detail.content);
  return 1;
}

export function statsOf(
  structure: CourseStructure,
  content: Record<string, ActivityDetail> | null
): CourseStats {
  const activities = structure.chapters.flatMap((c) => c.activities);
  let minutes = 0;
  let videos = 0;
  let quizQuestions = 0;
  let flipcards = 0;
  for (const a of activities) {
    const d = content?.[a.activity_uuid];
    minutes += lessonMinutes(d);
    if (d && isDoc(d.content)) {
      videos += (d.content.content || []).filter((n) => n.type === "blockVideo").length;
      quizQuestions += docQuizzes(d.content).length;
      flipcards += docFlipcards(d.content).length;
    } else if (a.activity_type === "TYPE_VIDEO") {
      videos += 1;
    }
  }
  return {
    chapters: structure.chapters.length,
    lessons: activities.length,
    minutes,
    videos,
    quizQuestions,
    flipcards,
  };
}

export type LengthBucket = "quick" | "standard" | "deep";

export const LENGTHS: { id: LengthBucket; label: string; hint: string }[] = [
  { id: "quick", label: "Quick", hint: "under 20 min" },
  { id: "standard", label: "Standard", hint: "20 to 24 min" },
  { id: "deep", label: "Deep dive", hint: "25 min or more" },
];

export function lengthOf(minutes: number): LengthBucket {
  if (minutes < 20) return "quick";
  if (minutes < 25) return "standard";
  return "deep";
}

export function useShelf() {
  const { data, error, loading } = useCourses();
  const [details, setDetails] = useState<
    Record<string, { structure: CourseStructure; content: Record<string, ActivityDetail> | null }>
  >({});

  useEffect(() => {
    if (!data) return;
    let alive = true;
    for (const c of data.courses) {
      const uuid = c.course_uuid;
      Promise.all([
        fetchJson<CourseStructure>(`/api/courses/${uuid}`),
        fetchJson<Record<string, ActivityDetail>>(`/api/courses/${uuid}/content`).catch(() => null),
      ])
        .then(([structure, content]) => {
          if (alive) setDetails((d) => ({ ...d, [uuid]: { structure, content } }));
        })
        .catch(() => {
          // The card still shows without stats.
        });
    }
    return () => {
      alive = false;
    };
  }, [data]);

  const entries: ShelfEntry[] = (data?.courses ?? []).map((course) => {
    const d = details[course.course_uuid];
    return {
      course,
      structure: d?.structure ?? null,
      content: d?.content ?? null,
      stats: d ? statsOf(d.structure, d.content) : null,
    };
  });

  return {
    entries,
    orgUuid: data?.orgUuid ?? "",
    error,
    loading,
    ready: entries.length > 0 && entries.every((e) => e.stats),
  };
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
