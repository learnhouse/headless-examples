"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useProgress } from "@/lib/progress";
import type { ItemKind, PracticeItem } from "./items";

/**
 * Leitner-box spaced repetition on top of the shared progress store.
 *
 * Each item lives in box 1–5 (no record = new). A correct answer moves it
 * up one box (two for "Easy"), a miss sends it back to box 1. Each box
 * has a longer review interval, so well-known items come back rarely and
 * shaky ones come back soon. Everything is stored with setExtra under
 * one key per item (`box:<item id>`), so concurrent writes never clobber
 * each other.
 */

export const NAMESPACE = "practice";
export const BOX_COUNT = 5;
/** Review interval in days for an item that just landed in box N. */
export const INTERVAL_DAYS = [0, 1, 2, 4, 8, 16];
const DAY = 86_400_000;

export interface BoxRecord {
  /** Box 1–5 */
  b: number;
  /** Next due time (ms) */
  d: number;
  /** Course uuid, so daily review can find the item's deck */
  c: string;
  /** Reviews */
  n: number;
  /** Lapses (times sent back to box 1) */
  l: number;
}

export interface DeckSummary {
  counts: Record<ItemKind, number>;
  ids: string[];
  at: number;
}

export interface LastSession {
  at: number;
  correct: number;
  total: number;
}

export type Grade = "again" | "good" | "easy";
export type ItemState = "new" | "learning" | "mastered";

export const STATE_LABEL: Record<ItemState, string> = {
  new: "New",
  learning: "Learning",
  mastered: "Mastered",
};

export function stateOf(rec: BoxRecord | undefined): ItemState {
  if (!rec) return "new";
  return rec.b >= 4 ? "mastered" : "learning";
}

export function schedule(
  rec: BoxRecord | undefined,
  grade: Grade,
  courseUuid: string,
  now: number
): BoxRecord {
  const box = rec?.b ?? 0;
  if (grade === "again") {
    return { b: 1, d: now, c: courseUuid, n: (rec?.n ?? 0) + 1, l: (rec?.l ?? 0) + 1 };
  }
  const next = Math.min(BOX_COUNT, box + (grade === "easy" ? 2 : 1));
  return {
    b: next,
    d: now + INTERVAL_DAYS[next] * DAY,
    c: courseUuid,
    n: (rec?.n ?? 0) + 1,
    l: rec?.l ?? 0,
  };
}

/**
 * Pick what to practice: overdue items first (oldest first), then new
 * items in reading order, then not-yet-due items from the lowest boxes,
 * so there is always something to practice.
 */
export function planSession(
  pool: PracticeItem[],
  boxes: Record<string, BoxRecord>,
  now: number,
  max = 20
): PracticeItem[] {
  const due: PracticeItem[] = [];
  const fresh: PracticeItem[] = [];
  const ahead: PracticeItem[] = [];
  for (const it of pool) {
    const rec = boxes[it.id];
    if (!rec) fresh.push(it);
    else if (rec.d <= now) due.push(it);
    else ahead.push(it);
  }
  due.sort((a, b) => boxes[a.id].d - boxes[b.id].d || boxes[a.id].b - boxes[b.id].b);
  ahead.sort((a, b) => boxes[a.id].b - boxes[b.id].b || boxes[a.id].d - boxes[b.id].d);
  return [...due, ...fresh, ...ahead].slice(0, max);
}

export function relativeDue(due: number, now: number): string {
  const diff = due - now;
  if (diff <= 0) return "Due now";
  const days = Math.round(diff / DAY);
  if (days <= 0) return "Due later today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

export function relativeAgo(at: number, now: number): string {
  const days = Math.floor((now - at) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

/* ───────────────────────── Clock ───────────────────────── */

// A shared, slow-ticking clock so components can compare due dates
// during render without calling Date.now() there.
let nowValue = Date.now();
const clockSubs = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;

function subscribeClock(cb: () => void) {
  clockSubs.add(cb);
  nowValue = Date.now();
  if (!clockTimer) {
    clockTimer = setInterval(() => {
      nowValue = Date.now();
      clockSubs.forEach((f) => f());
    }, 30_000);
  }
  return () => {
    clockSubs.delete(cb);
    if (!clockSubs.size && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(
    subscribeClock,
    () => nowValue,
    () => nowValue
  );
}

/* ───────────────────────── Store hook ───────────────────────── */

export function usePractice() {
  const progress = useProgress(NAMESPACE);
  const { extra } = progress.state;
  const { setExtra, recordQuiz } = progress;

  const boxes = useMemo(() => {
    const out: Record<string, BoxRecord> = {};
    for (const [k, v] of Object.entries(extra)) {
      if (k.startsWith("box:")) out[k.slice(4)] = v as BoxRecord;
    }
    return out;
  }, [extra]);

  const decks = useMemo(() => {
    const out: Record<string, DeckSummary> = {};
    for (const [k, v] of Object.entries(extra)) {
      if (k.startsWith("deck:")) out[k.slice(5)] = v as DeckSummary;
    }
    return out;
  }, [extra]);

  const grade = useCallback(
    (item: PracticeItem, g: Grade) => {
      const before = boxes[item.id];
      const after = schedule(before, g, item.courseUuid, Date.now());
      setExtra(`box:${item.id}`, after);
      return { before: before?.b ?? 0, after: after.b };
    },
    [boxes, setExtra]
  );

  const saveDeck = useCallback(
    (courseUuid: string, summary: DeckSummary) => setExtra(`deck:${courseUuid}`, summary),
    [setExtra]
  );

  const saveLastSession = useCallback(
    (courseUuid: string, s: LastSession) => setExtra(`last:${courseUuid}`, s),
    [setExtra]
  );

  const lastSession = useCallback(
    (courseUuid: string) => extra[`last:${courseUuid}`] as LastSession | undefined,
    [extra]
  );

  return {
    boxes,
    decks,
    grade,
    saveDeck,
    saveLastSession,
    lastSession,
    recordQuiz,
    streak: progress.streak,
    reset: progress.reset,
  };
}

/* ───────────────────────── Aggregates ───────────────────────── */

/** [new, box1, box2, box3, box4, box5] for a set of item ids. */
export function boxCounts(ids: string[], boxes: Record<string, BoxRecord>): number[] {
  const out = [0, 0, 0, 0, 0, 0];
  for (const id of ids) out[boxes[id]?.b ?? 0]++;
  return out;
}

export function stateCounts(ids: string[], boxes: Record<string, BoxRecord>) {
  const out: Record<ItemState, number> = { new: 0, learning: 0, mastered: 0 };
  for (const id of ids) out[stateOf(boxes[id])]++;
  return out;
}

export function dueCount(ids: string[], boxes: Record<string, BoxRecord>, now: number): number {
  return ids.filter((id) => boxes[id] && boxes[id].d <= now).length;
}

export const REVIEW_MAX_DUE = 20;
export const REVIEW_MIN = 10;

/**
 * Daily review across every deck the learner has opened: everything due
 * (oldest first, up to 20), topped up with new items, a few per deck,
 * so a short review always has something in it.
 */
export function planReview(
  boxes: Record<string, BoxRecord>,
  decks: Record<string, DeckSummary>,
  now: number
) {
  const known = new Set(Object.values(decks).flatMap((d) => d.ids));
  const due = Object.entries(boxes)
    .filter(([id, r]) => r.d <= now && known.has(id))
    .sort((a, b) => a[1].d - b[1].d)
    .slice(0, REVIEW_MAX_DUE)
    .map(([id, r]) => ({ id, course: r.c }));

  const fresh: { id: string; course: string }[] = [];
  const room = Math.max(0, REVIEW_MIN - due.length);
  if (room) {
    const perDeck = Object.entries(decks)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([course, d]) => d.ids.filter((id) => !boxes[id]).slice(0, 3).map((id) => ({ id, course })));
    for (let round = 0; fresh.length < room && perDeck.some((l) => l[round]); round++) {
      for (const list of perDeck) {
        if (list[round] && fresh.length < room) fresh.push(list[round]);
      }
    }
  }

  const picks = [...due, ...fresh];
  return {
    ids: picks.map((p) => p.id),
    courses: [...new Set(picks.map((p) => p.course))].sort(),
    due: due.length,
    fresh: fresh.length,
  };
}
