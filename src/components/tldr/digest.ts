"use client";

import { useMemo } from "react";
import {
  type CorpusCourse,
  type CorpusLesson,
  lessonHeadings,
  lessonProse,
  useCorpus,
} from "@/components/ask/kit/corpus";
import { type KeyTerm, type SummarySentence, keyTerms, summarize, termGrams } from "@/components/ask/kit/text";

export interface LessonDigest {
  lesson: CorpusLesson;
  summary: SummarySentence[];
  terms: KeyTerm[];
  words: number;
  summaryWords: number;
  /** Every word and two-word phrase key in the lesson, for filtering. */
  keys: Set<string>;
}

export interface CourseDigest {
  course: CorpusCourse;
  lessons: LessonDigest[];
  terms: KeyTerm[];
  /** Lessons that mention each course key term. */
  termLessons: Map<string, number>;
}

const countWords = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function digestCourse(course: CorpusCourse): CourseDigest {
  const { perDoc, overall } = keyTerms(
    course.lessons.map((l) => ({ id: l.activityUuid, text: lessonProse(l), boost: lessonHeadings(l) })),
    { perDoc: 5, overall: 14 }
  );
  const lessons = course.lessons.map((lesson) => {
    const summary = summarize(lesson.text, lesson.name);
    return {
      lesson,
      summary,
      terms: perDoc.get(lesson.activityUuid) ?? [],
      words: countWords(lesson.text.blocks.map((b) => b.text).join(" ")),
      summaryWords: countWords(summary.map((s) => s.text).join(" ")),
      keys: new Set(termGrams(`${lesson.name}. ${lessonProse(lesson)}`).map((t) => t.key)),
    };
  });
  const termLessons = new Map(overall.map((t) => [t.key, lessons.filter((l) => l.keys.has(t.key)).length]));
  return { course, lessons, terms: overall, termLessons };
}

const cache = new WeakMap<CorpusCourse, CourseDigest>();

/** Digests for the given courses, computed once per loaded course. */
export function useDigests(uuids: string[] | null) {
  const corpus = useCorpus(uuids);
  const digests = useMemo(
    () =>
      corpus.courses.map((c) => {
        let d = cache.get(c);
        if (!d) cache.set(c, (d = digestCourse(c)));
        return d;
      }),
    [corpus.courses]
  );
  return { ...corpus, digests };
}

/** Wrap occurrences of a term's written form in a sentence. */
export function markTerm(text: string, label: string | null): { text: string; hit: boolean }[] {
  if (!label) return [{ text, hit: false }];
  const re = new RegExp(`(${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}\\w*)`, "ig");
  return text.split(re).map((part, i) => ({ text: part, hit: i % 2 === 1 }));
}
