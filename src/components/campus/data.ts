"use client";

import { useCallback, useEffect, useState } from "react";
import type { Activity, Course, CourseStructure } from "@/lib/api";
import { fetchJson } from "@/lib/client";

/**
 * Northbridge U frames the real LearnHouse University courses as modules
 * of a degree programme. Everything that isn't course data (module codes,
 * credits, terms, rooms, timetable slots) is derived deterministically
 * from the courses so it stays stable between visits.
 */

export const NS = "campus";

export interface Module {
  course: CourseStructure;
  code: string;
  credits: number;
  termId: TermId;
  /** Position in the catalogue, used for colours and codes. */
  index: number;
}

export type TermId = "current" | "next";

export interface Term {
  id: TermId;
  label: string;
  start: Date;
  status: "In session" | "Upcoming";
}

export interface Session {
  module: Module;
  activity: Activity;
  chapterIndex: number;
  lessonIndex: number;
  day: number;
  slot: number;
  kind: string;
  room: string;
}

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
export const SLOTS = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00"];
export const KINDS = ["Lecture", "Seminar", "Lab"];
const BUILDINGS = ["Hale Hall", "Linden Building", "Ashby Labs", "Cartwright Hall", "Quarry Wing"];

/* ───────────── Codes, credits, rooms ───────────── */

const STOP = new Set(["and", "in", "your", "the", "of", "across", "a", "to"]);

export function moduleCode(name: string, index: number): string {
  const words = name
    .replace(/[^A-Za-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()));
  let letters = words
    .map((w) => (w === "LearnHouse" ? "LH" : w === w.toUpperCase() ? w : w[0].toUpperCase()))
    .join("");
  if (letters.length < 3) letters += (words.at(-1) ?? "MOD").slice(1).toUpperCase();
  const level = 1 + Math.floor(index / 3);
  return `${letters.slice(0, 3)} ${level}0${(index % 3) + 1}`;
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function roomFor(module: Module, kind: string): string {
  const h = hash(module.course.course_uuid + kind);
  const building = BUILDINGS[(module.index + (kind === "Lab" ? 2 : 0)) % BUILDINGS.length];
  return `${building} ${1 + (h % 3)}.${String(10 + (h % 30)).padStart(2, "0")}`;
}

/* ───────────── Terms ───────────── */

function mondayOf(d: Date): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}

function seasonLabel(d: Date): string {
  const m = d.getMonth();
  const season = m >= 7 ? "Autumn" : m <= 4 ? "Spring" : "Summer";
  return `${season} ${d.getFullYear()}`;
}

/** The current term always sits in its fourth teaching week, so the demo lands mid-term. */
export function getTerms(now = new Date()): Term[] {
  const start = mondayOf(now);
  start.setDate(start.getDate() - 21);
  const next = new Date(start);
  next.setDate(next.getDate() + 16 * 7);
  return [
    { id: "current", label: seasonLabel(start), start, status: "In session" },
    { id: "next", label: seasonLabel(next), start: next, status: "Upcoming" },
  ];
}

export function addDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

export function shortDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function teachingWeeks(modules: Module[]): number {
  return Math.max(1, ...modules.map((m) => m.course.chapters.length));
}

/** Zero-based teaching week for today, clamped to the term. */
export function currentWeek(term: Term, weeks: number, now = new Date()): number {
  const diff = Math.floor((mondayOf(now).getTime() - term.start.getTime()) / (7 * 864e5));
  return Math.min(Math.max(diff, 0), weeks - 1);
}

/* ───────────── Timetable ───────────── */

/**
 * Each module teaches the chapter for that week: its first lesson is the
 * lecture, then a seminar and a lab. Slots are picked from a hash and
 * probed forward until free, so the grid never double-books.
 */
export function buildWeek(modules: Module[], week: number): Session[] {
  const total = DAYS.length * SLOTS.length;
  const taken = new Set<number>();
  const out: Session[] = [];
  modules.forEach((m) => {
    const chapter = m.course.chapters[week];
    if (!chapter) return;
    chapter.activities.forEach((activity, lessonIndex) => {
      if (taken.size >= total) return;
      let pos = (hash(m.course.course_uuid) + lessonIndex * 12 + week * 3) % total;
      while (taken.has(pos)) pos = (pos + 1) % total;
      taken.add(pos);
      const kind = KINDS[lessonIndex % KINDS.length];
      out.push({
        module: m,
        activity,
        chapterIndex: week,
        lessonIndex,
        day: pos % DAYS.length,
        slot: Math.floor(pos / DAYS.length),
        kind,
        room: roomFor(m, kind),
      });
    });
  });
  return out.sort((a, b) => a.day - b.day || a.slot - b.slot);
}

/** Where a lesson sits in its module's week. */
export function findSession(modules: Module[], module: Module, activityUuid: string): Session | null {
  const termModules = modules.filter((m) => m.termId === module.termId);
  const week = module.course.chapters.findIndex((c) =>
    c.activities.some((a) => a.activity_uuid === activityUuid)
  );
  if (week < 0) return null;
  return buildWeek(termModules, week).find((s) => s.activity.activity_uuid === activityUuid) ?? null;
}

/* ───────────── Loading ───────────── */

export interface CampusData {
  modules: Module[];
  orgUuid: string;
  /** Courses that failed to load, so the page can say so. */
  missing: number;
}

let cache: Promise<CampusData> | null = null;

async function loadCampus(): Promise<CampusData> {
  const { courses, orgUuid } = await fetchJson<{ courses: Course[]; orgUuid: string }>("/api/courses");
  const results = await Promise.allSettled(
    courses.map((c) => fetchJson<CourseStructure>(`/api/courses/${c.course_uuid}`))
  );
  const modules: Module[] = [];
  // First half of the catalogue runs this term, the rest next term.
  const split = Math.ceil(courses.length / 2);
  results.forEach((r, index) => {
    if (r.status !== "fulfilled") return;
    const course = r.value;
    modules.push({
      course,
      code: moduleCode(course.name, index),
      credits: Math.max(1, course.chapters.length) * 3,
      termId: index < split ? "current" : "next",
      index,
    });
  });
  if (!modules.length) throw new Error("No modules could be loaded.");
  return { modules, orgUuid, missing: courses.length - modules.length };
}

export function useCampus() {
  const [state, setState] = useState<{ data: CampusData | null; error: string | null }>({
    data: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    if (!cache) cache = loadCampus();
    const p = cache;
    p.then(
      (data) => alive && setState({ data, error: null }),
      (e: Error) => {
        cache = null;
        if (alive) setState({ data: null, error: e.message || "Something went wrong." });
      }
    );
    return () => {
      alive = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ data: null, error: null });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, loading: !state.data && !state.error, retry };
}

/** Accent tints per module, cycled by catalogue position. */
export const MODULE_TONES = ["maroon", "navy", "forest", "ochre", "slate", "plum"] as const;
export function toneOf(m: Module) {
  return MODULE_TONES[m.index % MODULE_TONES.length];
}
