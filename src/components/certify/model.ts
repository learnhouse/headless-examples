"use client";

import { useEffect, useState } from "react";
import {
  type ActivityDetail,
  type Course,
  type CourseStructure,
  type QuizAnswer,
  docQuizzes,
  isDoc,
} from "@/lib/api";
import { fetchJson, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";

export const NS = "certify";
export const PASS_MARK = 0.8;
export const SECONDS_PER_QUESTION = 60;

export interface ExamQuestion {
  id: string;
  text: string;
  answers: QuizAnswer[];
  multi: boolean;
  chapterIndex: number;
  chapterName: string;
  lessonName: string;
}

/** Every quiz question in a course, in reading order, tagged with its chapter. */
export function buildQuestions(
  course: CourseStructure,
  content: Record<string, ActivityDetail>
): ExamQuestion[] {
  const out: ExamQuestion[] = [];
  const seen = new Set<string>();
  course.chapters.forEach((chapter, chapterIndex) => {
    for (const a of chapter.activities) {
      const d = content[a.activity_uuid];
      if (!d || !isDoc(d.content)) continue;
      for (const q of docQuizzes(d.content)) {
        if (seen.has(q.question_id) || !q.answers?.length) continue;
        if (!q.answers.some((x) => x.correct)) continue;
        seen.add(q.question_id);
        out.push({
          id: q.question_id,
          text: q.question,
          answers: q.answers,
          multi: q.answers.filter((x) => x.correct).length > 1,
          chapterIndex,
          chapterName: chapter.name,
          lessonName: a.name,
        });
      }
    }
  });
  return out;
}

/** Small seeded PRNG so an attempt's answer order is stable while it runs. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleAnswers(questions: ExamQuestion[], seed: number): ExamQuestion[] {
  const rand = mulberry32(seed);
  return questions.map((q) => {
    const answers = [...q.answers];
    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    return { ...q, answers };
  });
}

export function isRight(q: ExamQuestion, picked: string[] | undefined): boolean {
  const want = q.answers.filter((a) => a.correct).map((a) => a.answer_id).sort();
  const got = [...(picked ?? [])].sort();
  return want.length === got.length && want.every((w, i) => w === got[i]);
}

export interface Attempt {
  at: number;
  correct: number;
  total: number;
  passed: boolean;
  /** chapter index → [correct, total] */
  chapters: [number, number][];
  /** question id → picked answer ids */
  picked: Record<string, string[]>;
  timedOut: boolean;
}

export function useCertifyStore() {
  const progress = useProgress(NS);
  const attempts = (progress.state.extra.attempts as Record<string, Attempt[]> | undefined) ?? {};
  const name = (progress.state.extra.name as string | undefined) ?? "";
  const addAttempt = (courseUuid: string, a: Attempt) => {
    progress.setExtra("attempts", { ...attempts, [courseUuid]: [...(attempts[courseUuid] ?? []), a] });
    progress.recordQuiz(`exam:${courseUuid}`, a.correct, a.total);
  };
  const setName = (n: string) => progress.setExtra("name", n);
  return { attempts, name, addAttempt, setName };
}

export function bestPass(list: Attempt[] | undefined): Attempt | null {
  const passed = (list ?? []).filter((a) => a.passed);
  if (!passed.length) return null;
  return passed.reduce((b, a) => (a.correct / a.total > b.correct / b.total ? a : b));
}

/** A short, stable credential id derived from course and attempt time. */
export function credentialId(courseUuid: string, at: number): string {
  let h = 2166136261;
  for (const ch of `${courseUuid}:${at}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
  return `CRT-${hex.slice(0, 4)}-${hex.slice(4)}`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Question counts for every course, for the picker. */
export function useExamCatalog() {
  const { data, error, loading } = useCourses();
  const [counts, setCounts] = useState<Record<string, { questions: number; chapters: number }>>({});

  useEffect(() => {
    if (!data) return;
    let alive = true;
    for (const c of data.courses) {
      Promise.all([
        fetchJson<CourseStructure>(`/api/courses/${c.course_uuid}`),
        fetchJson<Record<string, ActivityDetail>>(`/api/courses/${c.course_uuid}/content`),
      ])
        .then(([s, content]) => {
          if (!alive) return;
          const qs = buildQuestions(s, content);
          setCounts((m) => ({
            ...m,
            [c.course_uuid]: { questions: qs.length, chapters: new Set(qs.map((q) => q.chapterIndex)).size },
          }));
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [data]);

  const courses: Course[] = data?.courses ?? [];
  return { courses, orgUuid: data?.orgUuid ?? "", counts, error, loading };
}
