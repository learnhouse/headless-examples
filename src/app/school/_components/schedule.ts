"use client";

import { useSyncExternalStore } from "react";
import type { Activity, Chapter, CourseStructure } from "@/lib/api";

/**
 * The class calendar. A unit is one real course; each chapter is one
 * school week and its lessons are spread Monday → Friday. Week 1 started
 * last Monday, so "this week" is week 2. The dates are invented framing;
 * the lessons are the course's real ones.
 */

export const NS = "school";
export const CLASS = {
  teacher: "Ms. Okafor",
  initials: "MO",
  name: "Grade 7 · Digital Studio",
  room: "Room 12",
};

const DAY = 24 * 60 * 60 * 1000;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

/** Index of the current week inside a unit (week 1 was last week). */
export const CURRENT_WEEK = 1;

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function mondayOf(d: Date): Date {
  const x = startOfDay(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

/** Monday of week `index` of the unit. */
export function weekStart(today: Date, index: number): Date {
  const m = mondayOf(today);
  m.setDate(m.getDate() + (index - CURRENT_WEEK) * 7);
  return m;
}

/** Weekday (0 = Monday … 4 = Friday) a lesson is due, spread across the week. */
export function slotDay(position: number, count: number): number {
  if (count <= 1) return 4;
  return Math.round((position * 4) / (count - 1));
}

export type Status = "turned-in" | "late" | "missing" | "due-today" | "todo";

export interface Assignment {
  activity: Activity;
  chapter: Chapter;
  week: number;
  day: number;
  due: Date;
}

export function assignmentsOf(course: CourseStructure, today: Date): Assignment[] {
  const out: Assignment[] = [];
  course.chapters.forEach((chapter, week) => {
    const n = chapter.activities.length;
    chapter.activities.forEach((activity, i) => {
      const day = slotDay(i, n);
      const due = weekStart(today, week);
      due.setDate(due.getDate() + day);
      out.push({ activity, chapter, week, day, due });
    });
  });
  return out;
}

export function statusOf(a: Assignment, today: Date, doneAt: number | undefined): Status {
  const dueEnd = a.due.getTime() + DAY;
  if (doneAt) return doneAt > dueEnd ? "late" : "turned-in";
  const t = startOfDay(today).getTime();
  if (a.due.getTime() < t) return "missing";
  if (a.due.getTime() === t) return "due-today";
  return "todo";
}

export const STATUS_LABEL: Record<Status, string> = {
  "turned-in": "Turned in",
  late: "Turned in late",
  missing: "Missing",
  "due-today": "Due today",
  todo: "To do",
};

const short = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const longDay = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" });
const time = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });

export const fmtShort = (d: Date) => short.format(d);
export const fmtLongDay = (d: Date) => longDay.format(d);
export const fmtTime = (ts: number) => time.format(new Date(ts));

/** "Due today", "Due tomorrow", "Due Friday", "Was due Monday", "Due Mon, Nov 16". */
export function dueLabel(due: Date, today: Date): string {
  const t = startOfDay(today).getTime();
  const diff = Math.round((due.getTime() - t) / DAY);
  const weekday = WEEKDAYS[(due.getDay() + 6) % 7] ?? "";
  const sameWeek = mondayOf(due).getTime() === mondayOf(today).getTime();
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  if (diff === -1) return "Was due yesterday";
  if (sameWeek) return diff > 0 ? `Due ${weekday}` : `Was due ${weekday}`;
  return `${diff > 0 ? "Due" : "Was due"} ${weekday.slice(0, 3)}, ${fmtShort(due)}`;
}

/* Today's date, only on the client (null during server render) so the
   calendar never mismatches between server and browser. */
const noop = () => () => {};
let cachedKey = "";
let cachedDate: Date | null = null;
function todaySnapshot(): Date {
  const key = new Date().toDateString();
  if (key !== cachedKey || !cachedDate) {
    cachedKey = key;
    cachedDate = startOfDay(new Date());
  }
  return cachedDate;
}
export function useToday(): Date | null {
  return useSyncExternalStore(noop, todaySnapshot, () => null);
}
