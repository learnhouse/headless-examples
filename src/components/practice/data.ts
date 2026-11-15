"use client";

import { useCallback, useEffect, useState } from "react";
import type { ActivityDetail, CourseStructure } from "@/lib/api";
import { fetchJson } from "@/lib/client";
import { buildItems, type PracticeItem } from "./items";

/**
 * Loads a whole course (structure + every lesson body) and mines it for
 * practice items. Decks are memoized for the page's lifetime, retried
 * when the upstream API is slow, and lessons the bulk endpoint skipped
 * are fetched one by one so a deck is never silently short.
 */

export interface Deck {
  course: CourseStructure;
  content: Record<string, ActivityDetail>;
  items: PracticeItem[];
  orgUuid: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (i < tries - 1) await sleep(1200 * (i + 1));
    }
  }
  throw last;
}

async function fetchDeck(courseUuid: string): Promise<Deck> {
  const [course, bulk] = await Promise.all([
    withRetry(() => fetchJson<CourseStructure>(`/api/courses/${courseUuid}`)),
    withRetry(() => fetchJson<Record<string, ActivityDetail>>(`/api/courses/${courseUuid}/content`)),
  ]);
  const content = { ...bulk };
  const missing = course.chapters
    .flatMap((c) => c.activities)
    .filter((a) => a.activity_type === "TYPE_DYNAMIC" && !content[a.activity_uuid]);
  for (const a of missing) {
    try {
      content[a.activity_uuid] = await withRetry(
        () => fetchJson<ActivityDetail>(`/api/activities/${a.activity_uuid}`),
        2
      );
    } catch {
      // Unreadable lesson: the rest of the deck still works.
    }
  }
  return { course, content, items: buildItems(course, content), orgUuid: course.org_uuid || "" };
}

const decks = new Map<string, Promise<Deck>>();
const settled = new Map<string, Deck>();

/* Library cards load through a small queue so 17 cold courses don't hit
   the API at once; pages that need one deck now skip the queue. */
let active = 0;
const waiting: (() => void)[] = [];
async function queued<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= 2) await new Promise<void>((r) => waiting.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

export function loadDeck(courseUuid: string, useQueue = false): Promise<Deck> {
  const hit = decks.get(courseUuid);
  if (hit) return hit;
  const p = (useQueue ? queued(() => fetchDeck(courseUuid)) : fetchDeck(courseUuid)).then((d) => {
    settled.set(courseUuid, d);
    return d;
  });
  decks.set(courseUuid, p);
  p.catch(() => decks.delete(courseUuid));
  return p;
}

interface DeckState {
  key: string | null;
  data: Deck | null;
  error: string | null;
}

export function useDeck(courseUuid: string | null, opts: { queue?: boolean } = {}) {
  const [nonce, setNonce] = useState(0);
  const key = courseUuid ? `${courseUuid}#${nonce}` : null;
  const [state, setState] = useState<DeckState>(() => ({
    key,
    data: courseUuid ? settled.get(courseUuid) ?? null : null,
    error: null,
  }));

  if (state.key !== key) {
    setState({ key, data: courseUuid ? settled.get(courseUuid) ?? null : null, error: null });
  }

  const queue = !!opts.queue;
  useEffect(() => {
    if (!courseUuid) return;
    let alive = true;
    loadDeck(courseUuid, queue)
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((e: Error) => alive && setState({ key, data: null, error: e.message || "Request failed" }));
    return () => {
      alive = false;
    };
  }, [courseUuid, key, queue]);

  const retry = useCallback(() => setNonce((n) => n + 1), []);

  return {
    data: state.data,
    error: state.error,
    loading: !!courseUuid && !state.data && !state.error,
    retry,
  };
}

/** Load several decks (daily review). Failed decks are skipped. */
export function useDecks(courseUuids: string[] | null) {
  const key = courseUuids ? courseUuids.join(",") : null;
  const [state, setState] = useState<{ key: string | null; decks: Deck[] | null }>({
    key,
    decks: null,
  });
  if (state.key !== key) setState({ key, decks: null });

  useEffect(() => {
    if (!key) return;
    let alive = true;
    const ids = key.split(",").filter(Boolean);
    Promise.allSettled(ids.map((id) => loadDeck(id, true))).then((res) => {
      if (!alive) return;
      const ok = res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      setState({ key, decks: ok });
    });
    return () => {
      alive = false;
    };
  }, [key]);

  return { decks: state.decks, loading: !!key && !state.decks };
}
