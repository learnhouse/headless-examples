"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BookmarkSimple, Storefront } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { useProgress } from "@/lib/progress";

export const NS = "catalog";

/** course_uuid → enrollment timestamp */
export function useEnrollments() {
  const progress = useProgress(NS);
  const enrolled = (progress.state.extra.enrolled as Record<string, number> | undefined) ?? {};
  const enroll = (uuid: string) => progress.setExtra("enrolled", { ...enrolled, [uuid]: Date.now() });
  const leave = (uuid: string) => {
    const next = { ...enrolled };
    delete next[uuid];
    progress.setExtra("enrolled", next);
  };
  return { enrolled, enroll, leave, progress };
}

export function ShelfShell({ children, search }: { children: ReactNode; search?: ReactNode }) {
  const { enrolled } = useEnrollments();
  const count = Object.keys(enrolled).length;
  return (
    <div className="sh-root">
      <a href="#main" className="sh-skip">
        Skip to content
      </a>
      <header className="sh-top">
        <div className="sh-top__inner">
          <Link href="/catalog" className="sh-brand" aria-label="Shelf, all courses">
            <span className="sh-brand__mark" aria-hidden="true">
              <Storefront size={18} weight="fill" />
            </span>
            Shelf
          </Link>
          <div className="sh-top__search">{search}</div>
          <Link href="/catalog#mine" className="sh-top__mine">
            <BookmarkSimple size={18} weight={count ? "fill" : "regular"} aria-hidden="true" />
            <span>My courses</span>
            <span className="sh-count" aria-label={`${count} enrolled`}>
              {count}
            </span>
          </Link>
        </div>
      </header>
      {children}
      <footer className="sh-foot">
        <p>
          Shelf is a storefront built on the LearnHouse API. Courses, chapters and lessons come
          live from LearnHouse University; enrollments stay in this browser.
        </p>
      </footer>
      <BackToDemos className="sh-demo-back" />
    </div>
  );
}
