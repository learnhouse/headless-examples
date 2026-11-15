"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Learner progress, kept in the browser.
 *
 * LearnHouse tracks progress per signed-in user (trails), and API tokens
 * act for an organization, not a learner, so a headless frontend owns its
 * learners' state. This store keeps it in localStorage per demo; swap it
 * for your own backend in a real integration.
 */

export interface QuizResult {
  correct: number;
  total: number;
  at: number;
}

export interface ProgressState {
  /** activity_uuid → completion timestamp */
  completed: Record<string, number>;
  /** quiz key (usually activity_uuid) → last result */
  quizzes: Record<string, QuizResult>;
  /** course_uuid → last opened activity_uuid */
  lastActivity: Record<string, string>;
  /** Day keys (YYYY-MM-DD) with any learning activity, for streaks. */
  days: string[];
  /** Free-form per-demo data (flashcard boxes, bookmarks, notes…). */
  extra: Record<string, unknown>;
}

const EMPTY: ProgressState = {
  completed: {},
  quizzes: {},
  lastActivity: {},
  days: [],
  extra: {},
};

const listeners = new Set<() => void>();
const snapshots = new Map<string, ProgressState>();

function storageKey(ns: string) {
  return `lh-demo-progress:${ns}`;
}

function read(ns: string): ProgressState {
  const cached = snapshots.get(ns);
  if (cached) return cached;
  let state = EMPTY;
  try {
    const raw = localStorage.getItem(storageKey(ns));
    if (raw) state = { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    // Private mode / blocked storage: start empty.
  }
  snapshots.set(ns, state);
  return state;
}

function write(ns: string, next: ProgressState) {
  snapshots.set(ns, next);
  try {
    localStorage.setItem(storageKey(ns), JSON.stringify(next));
  } catch {
    // Still works for this page view.
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith("lh-demo-progress:")) {
      snapshots.clear();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** YYYY-MM-DD in the learner's own time zone, so streaks follow their day. */
function dayKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function today() {
  return dayKey(new Date());
}

function touchDay(days: string[]) {
  const d = today();
  return days.includes(d) ? days : [...days, d].slice(-365);
}

/** Consecutive days with activity, ending today or yesterday. */
export function streakOf(days: string[]): number {
  const set = new Set(days);
  const cursor = new Date();
  if (!set.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(cursor))) {
    n++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

export function useProgress(namespace: string) {
  const state = useSyncExternalStore(
    subscribe,
    () => read(namespace),
    () => EMPTY
  );

  const update = useCallback(
    (fn: (s: ProgressState) => ProgressState) => write(namespace, fn(read(namespace))),
    [namespace]
  );

  const markDone = useCallback(
    (activityUuid: string) =>
      update((s) =>
        s.completed[activityUuid]
          ? s
          : { ...s, completed: { ...s.completed, [activityUuid]: Date.now() }, days: touchDay(s.days) }
      ),
    [update]
  );

  const toggleDone = useCallback(
    (activityUuid: string) =>
      update((s) => {
        const completed = { ...s.completed };
        if (completed[activityUuid]) delete completed[activityUuid];
        else completed[activityUuid] = Date.now();
        return { ...s, completed, days: touchDay(s.days) };
      }),
    [update]
  );

  const recordQuiz = useCallback(
    (key: string, correct: number, total: number) =>
      update((s) => ({
        ...s,
        quizzes: { ...s.quizzes, [key]: { correct, total, at: Date.now() } },
        days: touchDay(s.days),
      })),
    [update]
  );

  const setLastActivity = useCallback(
    (courseUuid: string, activityUuid: string) =>
      update((s) =>
        s.lastActivity[courseUuid] === activityUuid
          ? s
          : { ...s, lastActivity: { ...s.lastActivity, [courseUuid]: activityUuid } }
      ),
    [update]
  );

  const setExtra = useCallback(
    (key: string, value: unknown) =>
      update((s) => ({ ...s, extra: { ...s.extra, [key]: value } })),
    [update]
  );

  const reset = useCallback(() => write(namespace, EMPTY), [namespace]);

  const isDone = useCallback((uuid: string) => !!state.completed[uuid], [state]);

  /** Completed count and percentage for a list of activity uuids. */
  const courseProgress = useCallback(
    (activityUuids: string[]) => {
      const done = activityUuids.filter((u) => state.completed[u]).length;
      const total = activityUuids.length;
      return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
    },
    [state]
  );

  return {
    state,
    isDone,
    markDone,
    toggleDone,
    recordQuiz,
    setLastActivity,
    setExtra,
    reset,
    courseProgress,
    streak: streakOf(state.days),
  };
}
