"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  type Activity,
  type ActivityDetail,
  type Chapter,
  type CourseStructure,
  type DocNode,
  type QuizQuestion,
  docFlipcards,
  docQuizzes,
  docSections,
  isDoc,
} from "@/lib/api";
import { fetchJson, useCourseContent, useCourses } from "@/lib/client";

export const NS = "daily";

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const noop = () => () => {};

/** Local day key on the client, "" during server render. */
export function useTodayKey(): string {
  return useSyncExternalStore(noop, () => dayKey(new Date()), () => "");
}

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface LessonRef {
  activity: Activity;
  chapter: Chapter;
  course: CourseStructure;
}

/** Blocks that become the end-of-card check rather than a slide. */
const CHECK_BLOCKS = new Set(["blockQuiz", "flipcardGrid", "flipcard"]);

function stripChecks(nodes: DocNode[]): DocNode[] {
  return nodes.filter((n) => !CHECK_BLOCKS.has(n.type));
}

export function slidesOf(detail: ActivityDetail | undefined): DocNode[][] {
  if (!detail || !isDoc(detail.content)) return [];
  return docSections({ type: "doc", content: stripChecks(detail.content.content || []) });
}

export type Check =
  | { kind: "quiz"; question: QuizQuestion; from: string }
  | { kind: "flip"; question: string; answer: string; from: string };

/**
 * The card's closing check: the lesson's own first quiz question, else a
 * question from its chapter, else a flipcard from the lesson or chapter.
 */
export function checkFor(
  lesson: LessonRef,
  content: Record<string, ActivityDetail>,
  seed: number
): Check | null {
  const own = content[lesson.activity.activity_uuid];
  const doc = own && isDoc(own.content) ? own.content : null;
  const ownQuiz = docQuizzes(doc);
  if (ownQuiz.length) return { kind: "quiz", question: ownQuiz[0], from: lesson.activity.name };

  const siblings = lesson.chapter.activities
    .map((a) => ({ a, d: content[a.activity_uuid] }))
    .filter((x) => x.d && isDoc(x.d.content));
  const chapterQuiz = siblings.flatMap((x) =>
    docQuizzes(x.d!.content as DocNode).map((q) => ({ q, from: x.a.name }))
  );
  if (chapterQuiz.length) {
    const pick = chapterQuiz[seed % chapterQuiz.length];
    return { kind: "quiz", question: pick.q, from: pick.from };
  }

  const ownFlip = docFlipcards(doc);
  if (ownFlip.length) return { kind: "flip", ...ownFlip[0], from: lesson.activity.name };
  const chapterFlip = siblings.flatMap((x) =>
    docFlipcards(x.d!.content as DocNode).map((f) => ({ ...f, from: x.a.name }))
  );
  if (chapterFlip.length) return { kind: "flip", ...chapterFlip[seed % chapterFlip.length] };
  return null;
}

/**
 * Today's card: a deterministic pick from every lesson across every course,
 * seeded by the date. Lessons with fewer than two slides (pure quiz pages)
 * hand over to the next lesson in the same course.
 */
export function useTodaysCard(dateKey: string) {
  const { data, error: listError } = useCourses();
  const [structures, setStructures] = useState<CourseStructure[] | null>(null);
  const [structError, setStructError] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    let alive = true;
    Promise.all(data.courses.map((c) => fetchJson<CourseStructure>(`/api/courses/${c.course_uuid}`)))
      .then((list) => alive && setStructures(list))
      .catch((e: Error) => alive && setStructError(e.message));
    return () => {
      alive = false;
    };
  }, [data]);

  const all: LessonRef[] = (structures ?? []).flatMap((course) =>
    course.chapters.flatMap((chapter) => chapter.activities.map((activity) => ({ activity, chapter, course })))
  );
  const seed = dateKey ? hash(`daily:${dateKey}`) : 0;
  const first = all.length && dateKey ? all[seed % all.length] : null;

  const { data: content, error: contentError } = useCourseContent(first?.course.course_uuid ?? null);

  let lesson: LessonRef | null = null;
  if (first && content) {
    const inCourse = all.filter((x) => x.course === first.course);
    const start = inCourse.indexOf(first);
    for (let i = 0; i < inCourse.length; i++) {
      const cand = inCourse[(start + i) % inCourse.length];
      if (slidesOf(content[cand.activity.activity_uuid]).length >= 2) {
        lesson = cand;
        break;
      }
    }
    lesson ??= first;
  }

  return {
    lesson,
    content,
    total: all.length,
    seed,
    error: listError || structError || contentError,
    loading: !lesson && !(listError || structError || contentError),
  };
}
