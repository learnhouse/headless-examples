"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Lightning } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { useProgress } from "@/lib/progress";
import { NS, xpOf } from "./data";

/** Slim top bar shared by every Forge page. */
export function TopBar({ crumbs }: { crumbs?: { href?: string; label: string }[] }) {
  const { state, streak } = useProgress(NS);
  const xp = xpOf(state);
  return (
    <header className="fg-top">
      <div className="fg-top__left">
        <Link href="/bootcamp" className="fg-logo" aria-label="Forge dashboard">
          <span className="fg-logo__mark" aria-hidden="true">
            &gt;_
          </span>
          forge
        </Link>
        {crumbs && crumbs.length > 0 && (
          <nav className="fg-crumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={i} className="fg-crumbs__item">
                <span className="fg-crumbs__sep" aria-hidden="true">
                  /
                </span>
                {c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
      </div>
      <div className="fg-top__right">
        <span className="fg-pill" title="Experience points from lessons and challenges">
          <Lightning size={14} weight="fill" aria-hidden="true" />
          {xp} xp
        </span>
        <span className="fg-pill fg-pill--muted" title="Days in a row with activity">
          {streak}d streak
        </span>
        <BackToDemos className="fg-back" />
      </div>
    </header>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="fg">
      <a href="#fg-main" className="fg-skip">
        Skip to content
      </a>
      {children}
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="fg-state" role="status">
      <span className="fg-state__prompt">$</span> {label}
      <span className="fg-caret" aria-hidden="true" />
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="fg-state fg-state--error" role="alert">
      <span className="fg-state__prompt">error:</span> {message}
      <p className="fg-state__hint">The course API didn&apos;t answer. Reload the page to try again.</p>
    </div>
  );
}
