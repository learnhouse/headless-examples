"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { WarningCircle } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";

/** Shield crest drawn inline so the brand has no image dependency. */
export function Crest({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true" className="nb-crest">
      <path d="M20 2 L37 8 V22 C37 33 29.5 40.5 20 44 C10.5 40.5 3 33 3 22 V8 Z" fill="currentColor" />
      <path
        d="M20 6.5 L33 11 V22 C33 30.6 27.4 36.6 20 39.6 C12.6 36.6 7 30.6 7 22 V11 Z"
        fill="none"
        stroke="#f5e9d6"
        strokeWidth="1.2"
        opacity="0.7"
      />
      <path d="M13 29 V16 L20 25 L27 16 V29" fill="none" stroke="#f5e9d6" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}

export function CampusShell({ children }: { children: ReactNode }) {
  return (
    <div className="nb">
      <a href="#nb-main" className="nb-skip">
        Skip to content
      </a>
      <header className="nb-top">
        <div className="nb-top__inner">
          <Link href="/campus" className="nb-brand" aria-label="Northbridge University, student portal home">
            <Crest />
            <span className="nb-brand__text">
              <span className="nb-brand__name">Northbridge University</span>
              <span className="nb-brand__sub">Student portal</span>
            </span>
          </Link>
          <div className="nb-user" aria-label="Signed-in student">
            <span className="nb-user__avatar" aria-hidden="true">
              JE
            </span>
            <span className="nb-user__text">
              <span className="nb-user__name">Jordan Ellis</span>
              <span className="nb-user__id">BSc Learning Technology · Year 2</span>
            </span>
          </div>
        </div>
      </header>
      <main id="nb-main" className="nb-main">
        {children}
      </main>
      <footer className="nb-foot">
        <span>Northbridge University is a fictional institution. Modules are real LearnHouse University courses.</span>
      </footer>
      <BackToDemos className="nb-demo-back" />
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="nb-state" role="status" aria-live="polite">
      <span className="nb-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Failure({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="nb-state nb-state--error" role="alert">
      <WarningCircle size={22} weight="duotone" aria-hidden="true" />
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="nb-btn nb-btn--ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Meter({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      className="nb-meter"
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <span className="nb-meter__fill" style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav className="nb-crumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((it, i) => (
          <li key={i}>
            {it.href ? <Link href={it.href}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
