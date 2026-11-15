"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Path, Plus } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";

export function PathsShell({ children, hideNew }: { children: ReactNode; hideNew?: boolean }) {
  return (
    <div className="pa-root">
      <a href="#main" className="pa-skip">
        Skip to content
      </a>
      <header className="pa-top">
        <div className="pa-top__inner">
          <Link href="/paths" className="pa-brand">
            <span className="pa-brand__mark" aria-hidden="true">
              <Path size={18} weight="bold" />
            </span>
            Paths
          </Link>
          {!hideNew && (
            <Link href="/paths/new" className="pa-btn pa-btn--ghost pa-top__new">
              <Plus size={16} weight="bold" aria-hidden="true" /> New path
            </Link>
          )}
        </div>
      </header>
      {children}
      <BackToDemos className="pa-demo-back" />
    </div>
  );
}
