"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Course, CourseStructure } from "@/lib/api";
import { fetchJson } from "@/lib/client";

/**
 * Acme Academy's training plan. The courses and lessons are the real
 * LearnHouse University catalog; which of them Acme makes mandatory, the
 * policy they map to and the due dates are this demo's framing.
 */

export const NS = "corporate";
export const LEARNER = { name: "Jordan Reyes", team: "Customer Success", initials: "JR" };

export type Kind = "required" | "optional";
export type Status = "complete" | "overdue" | "in_progress" | "not_started";

interface PlanRule {
  match: string;
  kind: Kind;
  /** Days from today; negative = already past. Null for self-paced. */
  due: number | null;
  policy: string;
}

// Matched against course names so the plan survives re-imports.
const PLAN: PlanRule[] = [
  { match: "essentials", kind: "required", due: -4, policy: "New starter onboarding" },
  { match: "run and grow", kind: "required", due: 3, policy: "Access and security policy" },
  { match: "assess", kind: "required", due: 11, policy: "Quality standard QS-4" },
  { match: "ai in", kind: "required", due: 24, policy: "Responsible AI use policy" },
  { match: "analytics", kind: "required", due: 38, policy: "Data handling standard" },
  { match: "course creation", kind: "optional", due: null, policy: "Recommended for your role" },
  { match: "engage", kind: "optional", due: null, policy: "Recommended for your role" },
  { match: "boards", kind: "optional", due: null, policy: "Elective" },
  { match: "podcasts", kind: "optional", due: null, policy: "Elective" },
];

export interface TrainingItem {
  course: CourseStructure;
  kind: Kind;
  policy: string;
  /** Days from today (null = self-paced). */
  dueOffset: number | null;
  lessonIds: string[];
}

function ruleFor(course: Course): PlanRule {
  const name = course.name.toLowerCase();
  return (
    PLAN.find((r) => name.includes(r.match)) ?? {
      match: "",
      kind: "optional",
      due: null,
      policy: "Elective",
    }
  );
}

export interface Catalog {
  items: TrainingItem[];
  orgUuid: string;
}

async function loadCatalog(): Promise<Catalog> {
  const { courses, orgUuid } = await fetchJson<{ courses: Course[]; orgUuid: string }>("/api/courses");
  const structures = await Promise.all(
    courses.map((c) => fetchJson<CourseStructure>(`/api/courses/${c.course_uuid}`))
  );
  const items = structures.map((course) => {
    const rule = ruleFor(course);
    return {
      course,
      kind: rule.kind,
      policy: rule.policy,
      dueOffset: rule.due,
      lessonIds: course.chapters.flatMap((ch) => ch.activities.map((a) => a.activity_uuid)),
    };
  });
  // Required first, by due date; then optional in catalog order.
  items.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "required" ? -1 : 1;
    return (a.dueOffset ?? 999) - (b.dueOffset ?? 999);
  });
  return { items, orgUuid: orgUuid || structures[0]?.org_uuid || "" };
}

/** The whole training plan: every course with its structure. */
export function useCatalog() {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<{ data: Catalog | null; error: string | null; nonce: number }>({
    data: null,
    error: null,
    nonce: -1,
  });

  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then((data) => alive && setState({ data, error: null, nonce }))
      .catch((e: Error) => alive && setState({ data: null, error: e.message || "Request failed", nonce }));
    return () => {
      alive = false;
    };
  }, [nonce]);

  const loading = state.nonce !== nonce;
  return {
    data: loading ? null : state.data,
    error: loading ? null : state.error,
    loading,
    retry: () => setNonce((n) => n + 1),
  };
}

/* ───────────── Dates ───────────── */

const DAY = 86_400_000;
const noop = () => () => {};
let cachedKey = "";
let cachedDate: Date | null = null;
function todaySnapshot(): Date {
  const now = new Date();
  const key = now.toDateString();
  if (key !== cachedKey || !cachedDate) {
    cachedKey = key;
    cachedDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return cachedDate;
}

/** Start of today in the browser; null while server rendering. */
export function useToday(): Date | null {
  return useSyncExternalStore(noop, todaySnapshot, () => null);
}

export function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * DAY);
}

export function fmtDate(d: Date | number) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function fmtShort(d: Date | number) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/* ───────────── Status ───────────── */

export function statusOf(done: number, total: number, dueOffset: number | null): Status {
  if (total > 0 && done >= total) return "complete";
  if (dueOffset !== null && dueOffset < 0) return "overdue";
  if (done > 0) return "in_progress";
  return "not_started";
}

export const STATUS_LABEL: Record<Status, string> = {
  complete: "Complete",
  overdue: "Overdue",
  in_progress: "In progress",
  not_started: "Not started",
};

export function dueLabel(dueOffset: number | null, status: Status): string {
  if (dueOffset === null) return "Self-paced";
  if (status === "complete") return "Done";
  if (dueOffset < 0) return `${-dueOffset} day${dueOffset === -1 ? "" : "s"} overdue`;
  if (dueOffset === 0) return "Due today";
  if (dueOffset === 1) return "Due tomorrow";
  return `Due in ${dueOffset} days`;
}

/* ───────────── Sample team (fictional) ───────────── */

export interface TeamMember {
  name: string;
  role: string;
  initials: string;
  /** Completion % for each required course, in plan order. */
  scores: number[];
  lastActive: number; // days ago
}

/**
 * Made-up teammates for the manager view. Their numbers are fixed sample
 * data; only "You" comes from real progress in this browser.
 */
export const TEAM: TeamMember[] = [
  { name: "Amara Okonkwo", role: "Team lead", initials: "AO", scores: [100, 100, 100, 67, 20], lastActive: 0 },
  { name: "Lukas Brandt", role: "Support engineer", initials: "LB", scores: [100, 80, 47, 0, 0], lastActive: 2 },
  { name: "Priya Nair", role: "Account manager", initials: "PN", scores: [100, 100, 100, 100, 100], lastActive: 1 },
  { name: "Tomás Herrera", role: "Support engineer", initials: "TH", scores: [60, 0, 0, 0, 0], lastActive: 9 },
  { name: "Mei Lin", role: "Onboarding specialist", initials: "ML", scores: [100, 100, 73, 33, 0], lastActive: 0 },
  { name: "Oskar Lindqvist", role: "Account manager", initials: "OL", scores: [100, 27, 0, 0, 0], lastActive: 4 },
  { name: "Fatima Zahra", role: "Support engineer", initials: "FZ", scores: [100, 100, 100, 100, 40], lastActive: 1 },
];
