"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { Course, CourseStructure } from "@/lib/api";
import { fetchJson } from "@/lib/client";

export const DEFAULT_GUIDE_NAME = "LearnHouse Essentials";

/**
 * Loads every course's chapter tree (a few at a time, the API is slow on
 * a cold cache) so the "Change guide" picker can list only courses that
 * actually have steps. Results stream in as they arrive.
 */
export function useGuideCatalog(courses: Course[] | undefined) {
  const [structures, setStructures] = useState<Record<string, CourseStructure | null>>({});

  useEffect(() => {
    if (!courses?.length) return;
    let alive = true;
    const queue = courses.map((c) => c.course_uuid);
    const worker = async () => {
      while (alive && queue.length) {
        const uuid = queue.shift()!;
        const result = await fetchJson<CourseStructure>(`/api/courses/${uuid}`).catch(() => null);
        if (alive) setStructures((s) => ({ ...s, [uuid]: result }));
      }
    };
    Array.from({ length: 3 }, worker);
    return () => {
      alive = false;
    };
  }, [courses]);

  const loaded = !!courses && courses.every((c) => c.course_uuid in structures);
  const guides = (courses || [])
    .map((course) => {
      const s = structures[course.course_uuid];
      const steps = s ? s.chapters.reduce((n, ch) => n + ch.activities.length, 0) : 0;
      return { course, steps };
    })
    .filter((g) => g.steps > 0);

  return { guides, loaded };
}

/** True below the given width. Server snapshot is "desktop". */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, video[controls], [tabindex]:not([tabindex="-1"])';

/**
 * Keeps Tab focus inside `ref` while active, closes on Escape, and hands
 * focus back to whatever had it before when it deactivates.
 */
export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onEscape: () => void
) {
  const escape = useRef(onEscape);
  useEffect(() => {
    escape.current = onEscape;
  });

  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    const previous = document.activeElement as HTMLElement | null;
    const initial = root.querySelector<HTMLElement>("[data-autofocus]") || root;
    initial.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        escape.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === root)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [active, ref]);
}
