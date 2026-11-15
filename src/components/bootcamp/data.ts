"use client";

import { useEffect, useMemo, useState } from "react";
import type { ActivityDetail, Course, CourseStructure, DocNode } from "@/lib/api";
import { isDoc } from "@/lib/api";
import { fetchJson, useCourses } from "@/lib/client";
import type { ProgressState } from "@/lib/progress";

/** Progress namespace for this demo. */
export const NS = "bootcamp";

/** A challenge counts as passed at 60% or better on every quiz block. */
export const PASS_RATIO = 0.6;

export const XP_PER_LESSON = 10;
export const XP_PER_ANSWER = 5;

/**
 * Every course (a "track") with its structure. Structures arrive one by
 * one; the picker and the log fill in as they land.
 */
export function useTracks() {
  const { data, error, loading } = useCourses();
  const [structures, setStructures] = useState<Record<string, CourseStructure>>({});

  useEffect(() => {
    if (!data) return;
    let alive = true;
    data.courses.forEach((c) => {
      fetchJson<CourseStructure>(`/api/courses/${c.course_uuid}`)
        .then((s) => alive && setStructures((prev) => ({ ...prev, [c.course_uuid]: s })))
        .catch(() => {
          // A track that fails to load just shows without its sprint count.
        });
    });
    return () => {
      alive = false;
    };
  }, [data]);

  return {
    courses: (data?.courses ?? []) as Course[],
    orgUuid: data?.orgUuid ?? "",
    structures,
    error,
    loading,
  };
}

/** Lesson uuid → where it lives, across every loaded track. */
export interface LessonRef {
  name: string;
  courseUuid: string;
  courseName: string;
  sprint: number;
}

export function useLessonIndex(structures: Record<string, CourseStructure>) {
  return useMemo(() => {
    const map = new Map<string, LessonRef>();
    for (const s of Object.values(structures)) {
      s.chapters.forEach((ch, ci) =>
        ch.activities.forEach((a) =>
          map.set(a.activity_uuid, {
            name: a.name,
            courseUuid: s.course_uuid,
            courseName: s.name,
            sprint: ci + 1,
          })
        )
      );
    }
    return map;
  }, [structures]);
}

/** Quiz blocks of a lesson, with the key their results are stored under. */
export function quizBlocks(activityUuid: string, doc: unknown): { key: string; questions: number }[] {
  if (!isDoc(doc)) return [];
  const out: { key: string; questions: number }[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "blockQuiz") {
      const id = (n.attrs?.quizId as string) || activityUuid;
      out.push({ key: `${activityUuid}:${id}`, questions: (n.attrs?.questions as unknown[])?.length ?? 0 });
    }
    n.content?.forEach(walk);
  };
  walk(doc);
  return out.filter((b) => b.questions > 0);
}

export type ChallengeStatus = "open" | "passed" | "failed";

export function challengeStatus(
  blocks: { key: string }[],
  quizzes: ProgressState["quizzes"]
): ChallengeStatus {
  const results = blocks.map((b) => quizzes[b.key]);
  if (results.some((r) => r && r.correct / r.total < PASS_RATIO)) return "failed";
  if (results.length && results.every((r) => r && r.correct / r.total >= PASS_RATIO)) return "passed";
  return "open";
}

/** Challenge lessons of a track, keyed by activity uuid. */
export function challengesOf(content: Record<string, ActivityDetail> | null) {
  const map: Record<string, { key: string; questions: number }[]> = {};
  if (!content) return map;
  for (const [uuid, a] of Object.entries(content)) {
    const blocks = quizBlocks(uuid, a.content);
    if (blocks.length) map[uuid] = blocks;
  }
  return map;
}

export function xpOf(state: ProgressState) {
  const lessons = Object.keys(state.completed).length * XP_PER_LESSON;
  const answers = Object.values(state.quizzes).reduce((n, q) => n + q.correct, 0) * XP_PER_ANSWER;
  return lessons + answers;
}

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function stamp(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * A fictional cohort for the leaderboard. Handles and XP are made up;
 * only the "you" row comes from real progress.
 */
export const COHORT: { handle: string; xp: number; streak: number }[] = [
  { handle: "mara.k", xp: 640, streak: 12 },
  { handle: "devon_o", xp: 515, streak: 9 },
  { handle: "priya-s", xp: 470, streak: 15 },
  { handle: "tomasz.w", xp: 385, streak: 4 },
  { handle: "lin.wei", xp: 310, streak: 6 },
  { handle: "jo_ahn", xp: 240, streak: 3 },
  { handle: "sam.r", xp: 165, streak: 2 },
  { handle: "ife.o", xp: 90, streak: 1 },
  { handle: "noor.h", xp: 35, streak: 0 },
];
