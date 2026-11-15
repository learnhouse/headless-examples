"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Buildings,
  CheckCircle,
  CircleDashed,
  Clock,
  WarningCircle,
  ArrowClockwise,
} from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { LEARNER, STATUS_LABEL, type Status } from "./data";

export function CorporateShell({ children }: { children: ReactNode }) {
  return (
    <div className="ac">
      <a href="#ac-main" className="ac-skip">
        Skip to content
      </a>
      <TopBar />
      <main id="ac-main" className="ac-main">
        {children}
      </main>
      <footer className="ac-footer">
        Acme Academy is a fictional company. Courses and lessons are live from the LearnHouse API; due dates
        and team data are sample framing.
      </footer>
    </div>
  );
}

function TopBar() {
  const path = usePathname() || "";
  const onTeam = path.startsWith("/corporate/team");
  return (
    <header className="ac-top">
      <div className="ac-top__inner">
        <Link href="/corporate" className="ac-brand">
          <span className="ac-brand__mark" aria-hidden="true">
            <Buildings weight="fill" size={18} />
          </span>
          <span className="ac-brand__name">
            Acme <span>Academy</span>
          </span>
        </Link>
        <nav className="ac-nav" aria-label="Acme Academy">
          <Link href="/corporate" className="ac-nav__link" aria-current={!onTeam ? "page" : undefined}>
            My training
          </Link>
          <Link href="/corporate/team" className="ac-nav__link" aria-current={onTeam ? "page" : undefined}>
            Manager view
          </Link>
        </nav>
        <div className="ac-top__right">
          <BackToDemos className="ac-demo-back" />
          <span className="ac-avatar" title={`${LEARNER.name} · ${LEARNER.team}`} aria-hidden="true">
            {LEARNER.initials}
          </span>
        </div>
      </div>
    </header>
  );
}

const STATUS_ICON: Record<Status, ReactNode> = {
  complete: <CheckCircle weight="fill" size={14} />,
  overdue: <WarningCircle weight="fill" size={14} />,
  in_progress: <Clock weight="bold" size={14} />,
  not_started: <CircleDashed weight="bold" size={14} />,
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`ac-badge ac-badge--${status}`}>
      {STATUS_ICON[status]}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Bar({ percent, status, label }: { percent: number; status?: Status; label: string }) {
  return (
    <span
      className={`ac-bar${status ? ` ac-bar--${status}` : ""}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
    >
      <span className="ac-bar__fill" style={{ width: `${percent}%` }} />
    </span>
  );
}

export function Loading({ label = "Loading your training plan" }: { label?: string }) {
  return (
    <div className="ac-state" role="status" aria-live="polite">
      <span className="ac-spinner" aria-hidden="true" />
      <p>{label}…</p>
      <div className="ac-skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="ac-state ac-state--error" role="alert">
      <WarningCircle size={28} weight="duotone" aria-hidden="true" />
      <p>
        <strong>The training plan couldn&apos;t load.</strong> {message}
      </p>
      {onRetry && (
        <button type="button" className="ac-btn ac-btn--ghost" onClick={onRetry}>
          <ArrowClockwise size={16} aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}
