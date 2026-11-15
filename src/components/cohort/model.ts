"use client";

import { useSyncExternalStore } from "react";
import type { Chapter, CourseStructure } from "@/lib/api";
import { useProgress } from "@/lib/progress";

export const NS = "cohort";

/* ───────── Dates (local calendar days, stored as YYYY-MM-DD) ───────── */

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((parseDay(dayKey(b)).getTime() - parseDay(dayKey(a)).getTime()) / 86400000);
}

/** Monday of the current week, or today when today is Monday. */
export function lastMonday(today: Date): Date {
  const d = parseDay(dayKey(today));
  const offset = (d.getDay() + 6) % 7;
  return addDays(d, -offset);
}

const fmtShort = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const fmtDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const fmtLong = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });

export const short = (d: Date) => fmtShort.format(d);
export const withDay = (d: Date) => fmtDay.format(d);
export const long = (d: Date) => fmtLong.format(d);

const noop = () => () => {};

/**
 * Today's date on the client, null during server render, so the schedule
 * never renders with the server's clock or timezone.
 */
export function useToday(): Date | null {
  const key = useSyncExternalStore(noop, () => dayKey(new Date()), () => "");
  return key ? parseDay(key) : null;
}

/* ───────── Cohort state ───────── */

export interface CohortEnrollment {
  start: string;
  joinedAt: number;
}

export function useCohorts() {
  const progress = useProgress(NS);
  const cohorts = (progress.state.extra.cohorts as Record<string, CohortEnrollment> | undefined) ?? {};
  const join = (courseUuid: string, start: string) =>
    progress.setExtra("cohorts", {
      ...cohorts,
      [courseUuid]: { start, joinedAt: cohorts[courseUuid]?.joinedAt ?? Date.now() },
    });
  const leave = (courseUuid: string) => {
    const next = { ...cohorts };
    delete next[courseUuid];
    progress.setExtra("cohorts", next);
  };
  return { cohorts, join, leave, progress };
}

/* ───────── Weeks ───────── */

export type WeekState = "locked" | "open" | "done";

export interface Week {
  index: number;
  chapter: Chapter;
  unlocks: Date;
  ends: Date;
  state: WeekState;
  isCurrent: boolean;
  done: number;
  total: number;
}

export function buildWeeks(
  course: CourseStructure,
  start: Date,
  today: Date,
  isDone: (uuid: string) => boolean
): Week[] {
  return course.chapters.map((chapter, index) => {
    const unlocks = addDays(start, index * 7);
    const ends = addDays(unlocks, 6);
    const total = chapter.activities.length;
    const done = chapter.activities.filter((a) => isDone(a.activity_uuid)).length;
    const unlocked = daysBetween(unlocks, today) >= 0;
    const state: WeekState = !unlocked ? "locked" : total > 0 && done === total ? "done" : "open";
    const isCurrent = unlocked && daysBetween(today, ends) >= 0;
    return { index, chapter, unlocks, ends, state, isCurrent, done, total };
  });
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
