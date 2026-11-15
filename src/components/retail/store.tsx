"use client";

import Link from "next/link";
import { useCallback, useMemo } from "react";
import { UsersThree } from "@phosphor-icons/react";
import type { Course } from "@/lib/api";
import { useProgress } from "@/lib/progress";

export const NS = "retail";
export const STORE = "Fernway Market";
export const DEVICE = "Store 214 · Break room tablet";

export interface Staff {
  id: string;
  name: string;
  color: string;
}

/** Fictional teammates who share the tablet. */
const DEFAULT_STAFF: Staff[] = [
  { id: "priya", name: "Priya", color: "#ea580c" },
  { id: "marcus", name: "Marcus", color: "#0f766e" },
  { id: "jo", name: "Jo", color: "#7c3aed" },
  { id: "dana", name: "Dana", color: "#be123c" },
  { id: "luis", name: "Luis", color: "#1d4ed8" },
];

/** Points teammates earned "earlier this week". Sample data, labelled as such. */
export const SAMPLE_POINTS: Record<string, number> = {
  priya: 85,
  marcus: 60,
  jo: 40,
  dana: 25,
  luis: 10,
};

const COLORS = ["#ea580c", "#0f766e", "#7c3aed", "#be123c", "#1d4ed8", "#a16207", "#047857", "#c026d3"];

export const POINTS_PER_LESSON = 10;
export const POINTS_PER_ANSWER = 5;

export const lessonKey = (staffId: string, activityUuid: string) => `${staffId}:${activityUuid}`;
export const quizKey = (staffId: string, courseUuid: string) => `${staffId}:quiz:${courseUuid}`;

/** Shorter topic names for the big tablet chips. */
export function shortName(course: Course) {
  return course.name.replace(/ in LearnHouse$/, "").replace(/^LearnHouse /, "");
}

/** Everyone on the tablet, who is learning right now, and their points. */
export function useShift() {
  const progress = useProgress(NS);
  const { state, setExtra } = progress;

  const staff = useMemo(
    () => (Array.isArray(state.extra.staff) ? (state.extra.staff as Staff[]) : DEFAULT_STAFF),
    [state.extra.staff]
  );
  const activeId = typeof state.extra.active === "string" ? state.extra.active : "";
  const active = staff.find((s) => s.id === activeId) ?? null;
  const courseId = typeof state.extra.course === "string" ? state.extra.course : "";

  const pointsOf = useCallback(
    (id: string) => {
      const prefix = `${id}:`;
      const lessons = Object.keys(state.completed).filter(
        (k) => k.startsWith(prefix) && !k.startsWith(`${id}:quiz:`)
      ).length;
      const quiz = Object.entries(state.quizzes)
        .filter(([k]) => k.startsWith(`${id}:quiz:`))
        .reduce((n, [, r]) => n + r.correct, 0);
      return (SAMPLE_POINTS[id] ?? 0) + lessons * POINTS_PER_LESSON + quiz * POINTS_PER_ANSWER;
    },
    [state.completed, state.quizzes]
  );

  const addStaff = (name: string) => {
    const clean = name.trim().slice(0, 24);
    if (!clean) return;
    const id = `${clean.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${staff.length + 1}`;
    const color = COLORS[staff.length % COLORS.length];
    setExtra("staff", [...staff, { id, name: clean, color }]);
    setExtra("active", id);
  };

  return {
    ...progress,
    staff,
    active,
    courseId,
    pointsOf,
    addStaff,
    setActive: (id: string) => setExtra("active", id),
    setCourse: (id: string) => setExtra("course", id),
  };
}

export function Avatar({ staff, size = 44 }: { staff: Staff; size?: number }) {
  return (
    <span
      className="sh-avatar"
      style={{ background: staff.color, width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {staff.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sh-bar">
      <Link href="/retail" className="sh-logo" aria-label={`Shift, ${STORE} training`}>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="currentColor" />
          <path d="M9 20.5c1.4 1.5 3.6 2.4 6.2 2.4 3.6 0 5.8-1.7 5.8-4.3 0-5.3-10.4-3.2-10.4-7.4 0-1.5 1.5-2.6 4-2.6 2 0 3.7.7 4.9 1.8" fill="none" stroke="#1c1917" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
        <span>
          <strong>Shift</strong>
          <small>{STORE}</small>
        </span>
      </Link>
      <div className="sh-bar__right">{children}</div>
    </header>
  );
}

export function WhoChip({ staff, onSwitch }: { staff: Staff; onSwitch: () => void }) {
  return (
    <div className="sh-who">
      <Avatar staff={staff} size={36} />
      <span className="sh-who__text">
        <small>Learning now</small>
        {staff.name}
      </span>
      <button type="button" className="sh-who__switch" onClick={onSwitch}>
        <UsersThree size={18} weight="bold" aria-hidden="true" /> Switch
      </button>
    </div>
  );
}

export function StateBox({ kind = "loading", children }: { kind?: "loading" | "error"; children: React.ReactNode }) {
  return (
    <div className={`sh-state sh-state--${kind}`} role={kind === "error" ? "alert" : "status"}>
      {kind === "loading" && <span className="sh-spinner" aria-hidden="true" />}
      <span>{children}</span>
    </div>
  );
}
