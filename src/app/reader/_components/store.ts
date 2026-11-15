"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type ActivityDetail,
  type CourseStructure,
  isDoc,
  readingMinutes,
} from "@/lib/api";
import { fetchJson, useCourse } from "@/lib/client";
import { useProgress } from "@/lib/progress";

/** Learner state for this demo lives under one localStorage namespace. */
export const NS = "reader";

/* ───────────────────────── Reading preferences ───────────────────────── */

export type Palette = "paper" | "sepia" | "night";
export type Measure = "narrow" | "wide";

export interface Prefs {
  /** Index into TEXT_SIZES. */
  size: number;
  measure: Measure;
  palette: Palette;
}

export const TEXT_SIZES = [1.125, 1.25, 1.375, 1.5]; // rem
export const PALETTES: { id: Palette; label: string }[] = [
  { id: "paper", label: "Paper" },
  { id: "sepia", label: "Sepia" },
  { id: "night", label: "Night" },
];

const DEFAULT_PREFS: Prefs = { size: 1, measure: "narrow", palette: "paper" };

export function usePrefs() {
  const { state, setExtra } = useProgress(NS);
  const stored = state.extra.prefs as Partial<Prefs> | undefined;
  const prefs = useMemo<Prefs>(() => {
    const p = { ...DEFAULT_PREFS, ...stored };
    p.size = Math.min(Math.max(Number(p.size) || 0, 0), TEXT_SIZES.length - 1);
    return p;
  }, [stored]);

  const setPref = useCallback(
    <K extends keyof Prefs>(key: K, value: Prefs[K]) => setExtra("prefs", { ...prefs, [key]: value }),
    [prefs, setExtra]
  );

  return { prefs, setPref };
}

/* ───────────────────────── Reading history ───────────────────────── */

/** Remembers when each series was last opened, to order "Continue reading". */
const NO_DATES: Record<string, number> = {};

export function useReadAt() {
  const { state, setExtra } = useProgress(NS);
  const readAt = (state.extra.readAt as Record<string, number> | undefined) || NO_DATES;
  // Keep `touch` stable so callers can run it from effects without looping.
  const latest = useRef(readAt);
  useEffect(() => {
    latest.current = readAt;
  }, [readAt]);
  const touch = useCallback(
    (courseUuid: string) => setExtra("readAt", { ...latest.current, [courseUuid]: Date.now() }),
    [setExtra]
  );
  return { readAt, touch };
}

/* ───────────────────────── Reading time ───────────────────────── */

/** Minutes for one essay, or null when it isn't text (video, PDF…). */
export function essayMinutes(activity: ActivityDetail | undefined | null): number | null {
  if (!activity) return null;
  if (activity.activity_type === "TYPE_DYNAMIC" && isDoc(activity.content)) {
    return readingMinutes(activity.content);
  }
  return null;
}

export function totalMinutes(content: Record<string, ActivityDetail>): number {
  return Object.values(content).reduce((sum, a) => sum + (essayMinutes(a) || 0), 0);
}

/**
 * /content is the heaviest call in the API (one request per lesson
 * upstream), so the front page asks for at most two series at a time and
 * only once a row scrolls near the viewport. Results share the same
 * in-memory cache as useCourseContent, so the series page gets them free.
 */
const MAX_PARALLEL = 2;
let running = 0;
const waiting: (() => void)[] = [];

function queued<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      running++;
      task()
        .then(resolve, reject)
        .finally(() => {
          running--;
          waiting.shift()?.();
        });
    };
    if (running < MAX_PARALLEL) start();
    else waiting.push(start);
  });
}

export interface SeriesStats {
  course: CourseStructure | null;
  essays: number | null;
  minutes: number | null;
  failed: boolean;
}

export function useSeriesStats(courseUuid: string, active: boolean): SeriesStats {
  const { data: course, error } = useCourse(active ? courseUuid : null);
  const [minutes, setMinutes] = useState<{ uuid: string; value: number | null; failed: boolean } | null>(
    null
  );

  useEffect(() => {
    if (!active) return;
    let alive = true;
    queued(() => fetchJson<Record<string, ActivityDetail>>(`/api/courses/${courseUuid}/content`))
      .then((content) => alive && setMinutes({ uuid: courseUuid, value: totalMinutes(content), failed: false }))
      .catch(() => alive && setMinutes({ uuid: courseUuid, value: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [active, courseUuid]);

  const own = minutes?.uuid === courseUuid ? minutes : null;
  return {
    course,
    essays: course ? course.chapters.reduce((n, c) => n + c.activities.length, 0) : null,
    minutes: own?.value ?? null,
    failed: !!error || !!own?.failed,
  };
}

/* ───────────────────────── Formatting ───────────────────────── */

const ROMAN: [number, string][] = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function roman(n: number): string {
  let out = "";
  for (const [value, glyph] of ROMAN) {
    while (n >= value) {
      out += glyph;
      n -= value;
    }
  }
  return out;
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatMinutes(m: number) {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** Label shown in place of a reading time for non-text essays. */
export function kindLabel(activityType: string): string | null {
  switch (activityType) {
    case "TYPE_VIDEO":
      return "Video";
    case "TYPE_DOCUMENT":
      return "PDF";
    case "TYPE_ASSIGNMENT":
      return "Assignment";
    case "TYPE_DYNAMIC":
      return null;
    default:
      return "Interactive";
  }
}
