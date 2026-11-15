"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarDots } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";

export function CohortShell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="co-root">
      <a href="#main" className="co-skip">
        Skip to content
      </a>
      <header className="co-top">
        <div className="co-top__inner">
          <Link href="/cohort" className="co-brand">
            <span className="co-brand__mark" aria-hidden="true">
              <CalendarDots size={18} weight="fill" />
            </span>
            Cohort
          </Link>
          {right}
        </div>
      </header>
      {children}
      <BackToDemos className="co-demo-back" />
    </div>
  );
}
