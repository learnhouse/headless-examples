"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Sparkle } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import type { KeyTerm } from "@/components/ask/kit/text";

export function Shell({ children, crumb }: { children: ReactNode; crumb?: { href: string; label: string } }) {
  return (
    <div className="tl">
      <header className="tl-top">
        <BackToDemos className="tl-back" />
        <Link href="/tldr" className="tl-brand">
          <span className="tl-brand__mark" aria-hidden="true">
            <Sparkle weight="fill" />
          </span>
          TL;DR
        </Link>
        {crumb && (
          <Link href={crumb.href} className="tl-crumb">
            {crumb.label}
          </Link>
        )}
      </header>
      {children}
    </div>
  );
}

export function TermChips({
  terms,
  active,
  onPick,
  counts,
}: {
  terms: KeyTerm[];
  active?: string | null;
  onPick?: (key: string | null) => void;
  /** Lessons per term, shown as a small number. */
  counts?: Map<string, number>;
}) {
  if (!terms.length) return null;
  return (
    <ul className="tl-terms">
      {terms.map((t) => (
        <li key={t.key}>
          {onPick ? (
            <button
              type="button"
              className={`tl-term${active === t.key ? " is-active" : ""}`}
              aria-pressed={active === t.key}
              onClick={() => onPick(active === t.key ? null : t.key)}
            >
              {t.label}
              {counts?.get(t.key) ? (
                <span className="tl-term__n" aria-label={`in ${counts.get(t.key)} lessons`}>
                  {counts.get(t.key)}
                </span>
              ) : null}
            </button>
          ) : (
            <span className="tl-term">{t.label}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="tl-state" role="status">
      <span className="tl-loader" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function HowItWorks() {
  return (
    <details className="tl-how">
      <summary>How these summaries are made</summary>
      <p>
        Nothing here is rewritten. Each lesson&apos;s sentences are scored by how often their words appear across the
        lesson (words from the title and headings count extra) and by how early they come. The top two or three are
        shown in their original order. Key terms are the words and two-word phrases that are frequent in one lesson but
        rare in the rest of the course (TF-IDF). It all runs in your browser.
      </p>
    </details>
  );
}
