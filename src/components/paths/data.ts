"use client";

import { useEffect, useState } from "react";
import {
  type Activity,
  type ActivityDetail,
  type Chapter,
  type Course,
  type CourseStructure,
  isDoc,
  readingMinutes,
} from "@/lib/api";
import { fetchJson, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";

export const NS = "paths";

/* ───────── Library: every course with its tree and reading time ───────── */

export interface LibCourse {
  course: Course;
  structure: CourseStructure | null;
  /** activity_uuid → minutes; null until the lesson bodies arrive */
  minutes: Record<string, number> | null;
  lessons: number;
  chapters: number;
  totalMinutes: number | null;
}

export function useLibrary() {
  const { data, error, loading } = useCourses();
  const [trees, setTrees] = useState<Record<string, CourseStructure>>({});
  const [mins, setMins] = useState<Record<string, Record<string, number>>>({});

  useEffect(() => {
    if (!data) return;
    let alive = true;
    for (const c of data.courses) {
      const uuid = c.course_uuid;
      fetchJson<CourseStructure>(`/api/courses/${uuid}`)
        .then((s) => alive && setTrees((t) => ({ ...t, [uuid]: s })))
        .catch(() => {});
      fetchJson<Record<string, ActivityDetail>>(`/api/courses/${uuid}/content`)
        .then((content) => {
          if (!alive) return;
          const m: Record<string, number> = {};
          for (const [k, d] of Object.entries(content))
            m[k] = isDoc(d.content) ? readingMinutes(d.content) : 1;
          setMins((x) => ({ ...x, [uuid]: m }));
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [data]);

  const courses: LibCourse[] = (data?.courses ?? []).map((course) => {
    const structure = trees[course.course_uuid] ?? null;
    const minutes = mins[course.course_uuid] ?? null;
    const acts = structure?.chapters.flatMap((c) => c.activities) ?? [];
    return {
      course,
      structure,
      minutes,
      lessons: acts.length,
      chapters: structure?.chapters.length ?? 0,
      totalMinutes:
        structure && minutes ? acts.reduce((n, a) => n + (minutes[a.activity_uuid] ?? 1), 0) : null,
    };
  });

  const byUuid = new Map(courses.map((c) => [c.course.course_uuid, c]));
  return { courses, byUuid, orgUuid: data?.orgUuid ?? "", error, loading };
}

/* ───────── Paths ───────── */

export interface LearningPath {
  id: string;
  name: string;
  description?: string;
  courses: string[];
  preset?: boolean;
  updatedAt: number;
}

const PRESETS: { id: string; name: string; description: string; courseNames: string[] }[] = [
  {
    id: "launch-an-academy",
    name: "Launch an academy",
    description:
      "From an empty dashboard to a course people can enroll in, with quizzes, grading and certificates on top.",
    courseNames: ["LearnHouse Essentials", "Course Creation Mastery", "Assess, Grade and Certify"],
  },
  {
    id: "grow-a-community",
    name: "Grow a community",
    description:
      "Keep learners coming back: communities and live boards, a podcast, then the numbers that show what works.",
    courseNames: [
      "Engage Learners and Build Community",
      "Boards in LearnHouse",
      "Podcasts in LearnHouse",
      "Analytics Across LearnHouse",
    ],
  },
];

/** Presets resolve course names against the live catalog; missing ones drop out. */
export function presetPaths(courses: Course[]): LearningPath[] {
  return PRESETS.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    preset: true,
    updatedAt: 0,
    courses: p.courseNames
      .map((n) => courses.find((c) => c.name.toLowerCase() === n.toLowerCase())?.course_uuid)
      .filter((x): x is string => !!x),
  })).filter((p) => p.courses.length > 0);
}

export function usePaths(courses: Course[]) {
  const progress = useProgress(NS);
  const mine = (progress.state.extra.paths as Record<string, LearningPath> | undefined) ?? {};
  const presets = presetPaths(courses);
  const all = [...presets, ...Object.values(mine).sort((a, b) => b.updatedAt - a.updatedAt)];

  const save = (p: LearningPath) => progress.setExtra("paths", { ...mine, [p.id]: { ...p, updatedAt: Date.now() } });
  const remove = (id: string) => {
    const next = { ...mine };
    delete next[id];
    progress.setExtra("paths", next);
  };
  const find = (id: string) => all.find((p) => p.id === id) ?? null;
  return { presets, mine: Object.values(mine), all, save, remove, find, progress };
}

export function newPathId(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `${slug || "path"}-${Date.now().toString(36)}`;
}

/** Lessons of a path in order, with their course and chapter. */
export function pathLessons(
  path: LearningPath,
  byUuid: Map<string, LibCourse>
): { activity: Activity; chapter: Chapter; course: CourseStructure }[] {
  return path.courses.flatMap((uuid) => {
    const s = byUuid.get(uuid)?.structure;
    if (!s) return [];
    return s.chapters.flatMap((chapter) => chapter.activities.map((activity) => ({ activity, chapter, course: s })));
  });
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
