"use client";

/**
 * Loads one or more courses (structure + every lesson body) and turns
 * each lesson into text blocks. Shared by the "AI & experiments" demos.
 * Built courses are cached for the session, so switching scope is instant.
 */

import { useEffect, useMemo, useState } from "react";
import { type ActivityDetail, type CourseStructure, flattenCourse, isDoc } from "@/lib/api";
import { fetchJson } from "@/lib/client";
import { type LessonText, lessonText } from "./text";

export interface CorpusLesson {
  courseUuid: string;
  courseName: string;
  chapterUuid: string;
  chapterName: string;
  chapterIndex: number;
  activityUuid: string;
  name: string;
  /** Reading order within the course. */
  index: number;
  detail: ActivityDetail | null;
  text: LessonText;
}

export interface CorpusCourse {
  course: CourseStructure;
  lessons: CorpusLesson[];
}

const EMPTY_TEXT: LessonText = { blocks: [], quizzes: [], cards: [] };
const built = new Map<string, Promise<CorpusCourse>>();

export function loadCourse(uuid: string): Promise<CorpusCourse> {
  const hit = built.get(uuid);
  if (hit) return hit;
  const p = Promise.all([
    fetchJson<CourseStructure>(`/api/courses/${uuid}`),
    fetchJson<Record<string, ActivityDetail>>(`/api/courses/${uuid}/content`),
  ]).then(([course, content]) => ({
    course,
    lessons: flattenCourse(course).map(({ activity, chapter, chapterIndex, index }) => {
      const detail = content[activity.activity_uuid] ?? null;
      return {
        courseUuid: course.course_uuid,
        courseName: course.name,
        chapterUuid: chapter.chapter_uuid,
        chapterName: chapter.name,
        chapterIndex,
        activityUuid: activity.activity_uuid,
        name: activity.name,
        index,
        detail,
        text: detail && isDoc(detail.content) ? lessonText(detail.content) : EMPTY_TEXT,
      };
    }),
  }));
  built.set(uuid, p);
  p.catch(() => built.delete(uuid));
  return p;
}

export interface Corpus {
  /** Loaded courses, in the order asked for. */
  courses: CorpusCourse[];
  lessons: CorpusLesson[];
  loaded: number;
  total: number;
  done: boolean;
  error: string | null;
}

/** Load several courses at once; results arrive course by course. */
export function useCorpus(uuids: string[] | null): Corpus {
  const key = uuids?.join(",") ?? "";
  const [state, setState] = useState<{
    key: string;
    map: Record<string, CorpusCourse>;
    error: string | null;
  }>({ key, map: {}, error: null });

  // Reset during render when the set of courses changes.
  if (state.key !== key) setState({ key, map: {}, error: null });

  useEffect(() => {
    if (!key) return;
    let alive = true;
    for (const uuid of key.split(",")) {
      loadCourse(uuid)
        .then((c) => {
          if (alive) setState((s) => (s.key === key ? { ...s, map: { ...s.map, [uuid]: c } } : s));
        })
        .catch((e: Error) => {
          if (alive) setState((s) => (s.key === key ? { ...s, error: e.message } : s));
        });
    }
    return () => {
      alive = false;
    };
  }, [key]);

  return useMemo(() => {
    const ids = key ? key.split(",") : [];
    const courses = ids.map((u) => state.map[u]).filter(Boolean);
    return {
      courses,
      lessons: courses.flatMap((c) => c.lessons),
      loaded: courses.length,
      total: ids.length,
      done: ids.length > 0 && courses.length === ids.length,
      error: state.error,
    };
  }, [key, state.map, state.error]);
}

/** Plain text of a lesson's prose blocks (headings excluded). */
export function lessonProse(lesson: CorpusLesson): string {
  return lesson.text.blocks
    .filter((b) => b.kind !== "heading")
    .map((b) => b.text)
    .join("\n");
}

/** Title plus headings, used as boosted text for key terms. */
export function lessonHeadings(lesson: CorpusLesson): string {
  return [lesson.name, ...lesson.text.blocks.filter((b) => b.kind === "heading").map((b) => b.text)].join(". ");
}
