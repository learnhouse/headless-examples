"use client";

import { useEffect, useState } from "react";
import type {
  ActivityDetail,
  Certification,
  Course,
  CourseStructure,
  SearchResults,
} from "./api";

/**
 * Browser-side data hooks. They call this app's own /api routes (never
 * LearnHouse directly), share an in-memory cache across components and
 * return { data, error, loading }.
 */

export interface Resource<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

const memo = new Map<string, Promise<unknown>>();

// One retry for upstream hiccups (5xx / network), so a slow LearnHouse
// doesn't leave a page stuck on an error until reload.
async function fetchWithRetry(url: string): Promise<Response> {
  try {
    const res = await fetch(url);
    if (res.status < 500) return res;
  } catch {
    // fall through to the retry
  }
  await new Promise((r) => setTimeout(r, 1200));
  return fetch(url);
}

export function fetchJson<T>(url: string): Promise<T> {
  const hit = memo.get(url);
  if (hit) return hit as Promise<T>;
  const p = fetchWithRetry(url).then(async (res) => {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
    // Partial results (some lessons timed out upstream) are used but not
    // remembered, so the next mount asks again.
    if (res.headers.get("X-LH-Partial")) setTimeout(() => memo.delete(url), 0);
    return body as T;
  });
  memo.set(url, p);
  p.catch(() => memo.delete(url));
  return p;
}

export function useResource<T>(url: string | null): Resource<T> {
  const [state, setState] = useState<Resource<T> & { url: string | null }>({
    url,
    data: null,
    error: null,
    loading: !!url,
  });

  // Reset synchronously when the URL changes so stale data never shows.
  if (state.url !== url) {
    setState({ url, data: null, error: null, loading: !!url });
  }

  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetchJson<T>(url)
      .then((data) => alive && setState({ url, data, error: null, loading: false }))
      .catch((e: Error) => alive && setState({ url, data: null, error: e.message, loading: false }));
    return () => {
      alive = false;
    };
  }, [url]);

  return { data: state.data, error: state.error, loading: state.loading };
}

export function useCourses() {
  return useResource<{ courses: Course[]; orgUuid: string }>("/api/courses");
}

export function useCourse(uuid: string | null) {
  return useResource<CourseStructure>(uuid ? `/api/courses/${uuid}` : null);
}

/** Every lesson body of a course, keyed by activity_uuid. */
export function useCourseContent(uuid: string | null) {
  return useResource<Record<string, ActivityDetail>>(
    uuid ? `/api/courses/${uuid}/content` : null
  );
}

export function useActivity(uuid: string | null) {
  return useResource<ActivityDetail>(uuid ? `/api/activities/${uuid}` : null);
}

export function useCertifications(courseUuid: string | null) {
  return useResource<Certification[]>(
    courseUuid ? `/api/courses/${courseUuid}/certifications` : null
  );
}

/** Debounced org-wide search. LearnHouse needs at least 3 characters. */
export function useSearch(query: string, delay = 200, limit = 10) {
  const [debounced, setDebounced] = useState(query);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), delay);
    return () => clearTimeout(t);
  }, [query, delay]);
  const url =
    debounced.length >= 3
      ? `/api/search?q=${encodeURIComponent(debounced)}&limit=${limit}`
      : null;
  const res = useResource<SearchResults>(url);
  return { ...res, query: debounced, pending: res.loading || debounced !== query.trim() };
}
