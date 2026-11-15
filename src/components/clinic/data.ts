"use client";

import { useEffect, useState } from "react";
import {
  type ActivityDetail,
  type CourseStructure,
  type DocNode,
  docFlipcards,
  docQuizzes,
  flattenCourse,
  isDoc,
  wordCount,
} from "@/lib/api";
import { fetchJson } from "@/lib/client";
import { useProgress } from "@/lib/progress";

/**
 * CarePoint CE data layer. Every course in the org becomes an approved
 * CE activity; its contact hours come from the real lesson bodies
 * (seat time), so they change when the course content changes.
 */

export const NS = "clinic";

/* ───────────── Credit rule ───────────── */

export const RULE = {
  wpm: 220,
  perVideo: 3,
  perQuiz: 2,
  perFlashcard: 0.5,
  /** Minutes of seat time per 0.25 contact hour. */
  quarterEvery: 15,
  minimumHours: 0.5,
  fallbackLessonMinutes: 2,
};

export const RULE_TEXT =
  "Seat time = reading at 220 words a minute + 3 min per video + 2 min per quiz + 30 s per flashcard. " +
  "Each 15 minutes earns 0.25 contact hour, rounded to the nearest quarter, with a 0.5 hour minimum per activity.";

export interface SeatTime {
  reading: number;
  videos: number;
  quizzes: number;
  flashcards: number;
  minutes: number;
  hours: number;
}

function countType(node: DocNode | undefined, type: string): number {
  if (!node) return 0;
  let n = node.type === type ? 1 : 0;
  node.content?.forEach((c) => (n += countType(c, type)));
  return n;
}

export function lessonMinutes(detail: ActivityDetail | undefined): number {
  if (!detail || !isDoc(detail.content)) return RULE.fallbackLessonMinutes;
  const doc = detail.content;
  const m =
    wordCount(doc) / RULE.wpm +
    (countType(doc, "blockVideo") + countType(doc, "youtube")) * RULE.perVideo +
    countType(doc, "blockQuiz") * RULE.perQuiz +
    docFlipcards(doc).length * RULE.perFlashcard;
  return Math.max(1, m);
}

export function seatTime(course: CourseStructure, content: Record<string, ActivityDetail>): SeatTime {
  let reading = 0;
  let videos = 0;
  let quizzes = 0;
  let flashcards = 0;
  for (const { activity } of flattenCourse(course)) {
    const d = content[activity.activity_uuid];
    if (!d || !isDoc(d.content)) {
      reading += RULE.fallbackLessonMinutes;
      continue;
    }
    reading += wordCount(d.content) / RULE.wpm;
    videos += countType(d.content, "blockVideo") + countType(d.content, "youtube");
    quizzes += countType(d.content, "blockQuiz");
    flashcards += docFlipcards(d.content).length;
  }
  const minutes =
    reading + videos * RULE.perVideo + quizzes * RULE.perQuiz + flashcards * RULE.perFlashcard;
  const hours = Math.max(RULE.minimumHours, Math.round(minutes / RULE.quarterEvery) / 4);
  return { reading, videos, quizzes, flashcards, minutes: Math.round(minutes), hours };
}

export function quizCount(content: Record<string, ActivityDetail>): number {
  return Object.values(content).reduce(
    (n, d) => n + (isDoc(d.content) ? docQuizzes(d.content).length : 0),
    0
  );
}

export const fmtHours = (h: number) => h.toFixed(2).replace(/0$/, "");

/* ───────────── Loading ───────────── */

export interface CatalogEntry {
  course: CourseStructure;
  content: Record<string, ActivityDetail>;
  activityUuids: string[];
  seat: SeatTime;
}

const entries = new Map<string, Promise<CatalogEntry>>();

async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
  throw last;
}

export function loadEntry(courseUuid: string): Promise<CatalogEntry> {
  const hit = entries.get(courseUuid);
  if (hit) return hit;
  const p = Promise.all([
    withRetry(() => fetchJson<CourseStructure>(`/api/courses/${courseUuid}`)),
    withRetry(() => fetchJson<Record<string, ActivityDetail>>(`/api/courses/${courseUuid}/content`)).catch(
      () => ({}) as Record<string, ActivityDetail>
    ),
  ]).then(([course, content]) => ({
    course,
    content,
    activityUuids: flattenCourse(course).map((f) => f.activity.activity_uuid),
    seat: seatTime(course, content),
  }));
  entries.set(courseUuid, p);
  p.catch(() => entries.delete(courseUuid));
  return p;
}

interface State<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/** Every course with its structure, lesson bodies and contact hours. */
export function useCatalog(): State<{ entries: CatalogEntry[]; orgUuid: string }> {
  const [state, setState] = useState<State<{ entries: CatalogEntry[]; orgUuid: string }>>({
    data: null,
    error: null,
    loading: true,
  });
  useEffect(() => {
    let alive = true;
    withRetry(() => fetchJson<{ courses: { course_uuid: string }[]; orgUuid: string }>("/api/courses"))
      .then(async ({ courses, orgUuid }) => {
        const loaded = await Promise.all(
          courses.map((c) => loadEntry(c.course_uuid).catch(() => null))
        );
        const ok = loaded.filter((e): e is CatalogEntry => !!e);
        if (!ok.length && courses.length) throw new Error("Courses could not be loaded");
        if (alive) setState({ data: { entries: ok, orgUuid }, error: null, loading: false });
      })
      .catch((e: Error) => alive && setState({ data: null, error: e.message, loading: false }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

export function useEntry(courseUuid: string): State<CatalogEntry> {
  const [state, setState] = useState<State<CatalogEntry> & { id: string }>({
    id: courseUuid,
    data: null,
    error: null,
    loading: true,
  });
  if (state.id !== courseUuid) setState({ id: courseUuid, data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    loadEntry(courseUuid)
      .then((data) => alive && setState({ id: courseUuid, data, error: null, loading: false }))
      .catch((e: Error) => alive && setState({ id: courseUuid, data: null, error: e.message, loading: false }));
    return () => {
      alive = false;
    };
  }, [courseUuid]);
  return state;
}

/* ───────────── Learner record ───────────── */

export interface Profile {
  name: string;
  credential: string;
}

export const DEFAULT_PROFILE: Profile = { name: "Jordan Avery", credential: "RN" };

export const REQUIRED_HOURS = 3;

/** The renewal cycle ends on the last day of the month, two months out. */
export function renewalCycle(now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth() + 3, 0);
  const start = new Date(end.getFullYear() - 2, end.getMonth(), end.getDate() + 1);
  const daysLeft = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
  return { start, end, daysLeft };
}

export function fmtDate(d: Date | number) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(d);
}

export interface CourseRecord {
  done: number;
  total: number;
  percent: number;
  complete: boolean;
  completedAt: number | null;
}

export function courseRecord(entry: CatalogEntry, completed: Record<string, number>): CourseRecord {
  const stamps = entry.activityUuids.map((u) => completed[u]).filter(Boolean);
  const total = entry.activityUuids.length;
  const complete = total > 0 && stamps.length === total;
  return {
    done: stamps.length,
    total,
    percent: total ? Math.round((stamps.length / total) * 100) : 0,
    complete,
    completedAt: complete ? Math.max(...stamps) : null,
  };
}

/** Stable certificate number: course hash + completion date. */
export function certificateId(courseUuid: string, completedAt: number) {
  let h = 0x811c9dc5;
  for (let i = 0; i < courseUuid.length; i++) {
    h ^= courseUuid.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const d = new Date(completedAt);
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `CP-${h.toString(36).toUpperCase().padStart(7, "0").slice(0, 6)}-${ymd}`;
}

export function useClinician() {
  const progress = useProgress(NS);
  const raw = progress.state.extra.profile as Partial<Profile> | undefined;
  const profile: Profile = {
    name: raw?.name ?? DEFAULT_PROFILE.name,
    credential: raw?.credential ?? DEFAULT_PROFILE.credential,
  };
  const setProfile = (p: Partial<Profile>) => progress.setExtra("profile", { ...profile, ...p });
  const displayName = profile.name.trim() || DEFAULT_PROFILE.name;
  return { ...progress, profile, displayName, setProfile };
}
