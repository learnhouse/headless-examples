"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CheckCircle, CircleNotch, Clock, WarningCircle } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { useClinician } from "./data";

function Mark() {
  return (
    <svg className="cp-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff" />
    </svg>
  );
}

export function ClinicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/clinic";
  const { displayName, profile } = useClinician();
  const nav = [
    { href: "/clinic", label: "Dashboard", active: pathname === "/clinic" },
    { href: "/clinic/transcript", label: "Transcript", active: pathname.startsWith("/clinic/transcript") },
  ];
  const initials = displayName
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="cp">
      <a href="#cp-main" className="cp-skip">
        Skip to content
      </a>
      <div className="cp-strip">
        <BackToDemos className="cp-demo-back" />
        <span className="cp-strip__note">Clinician portal · continuing education</span>
      </div>
      <header className="cp-header">
        <div className="cp-wrap cp-header__inner">
          <Link href="/clinic" className="cp-brand">
            <Mark />
            <span>
              CarePoint <b>CE</b>
            </span>
          </Link>
          <nav className="cp-nav" aria-label="Main">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="cp-nav__link" aria-current={n.active ? "page" : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="cp-user" title={`${displayName}${profile.credential ? `, ${profile.credential}` : ""}`}>
            <span className="cp-user__avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="cp-user__name">
              {displayName}
              {profile.credential && <small>{profile.credential}</small>}
            </span>
          </div>
        </div>
      </header>
      <main id="cp-main" className="cp-main" tabIndex={-1}>
        {children}
      </main>
      <footer className="cp-footer">
        <div className="cp-wrap">
          CarePoint CE is a fictional provider. Courses come live from a LearnHouse academy; hours and certificates
          are a demo and are not a valid continuing education record.
        </div>
      </footer>
    </div>
  );
}

export function Bar({ value, pending = 0, label }: { value: number; pending?: number; label: string }) {
  const v = Math.min(100, Math.max(0, value));
  const p = Math.min(100 - v, Math.max(0, pending));
  return (
    <div className="cp-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
      <span className="cp-bar__fill" style={{ width: `${v}%` }} />
      {p > 0 && <span className="cp-bar__pending" style={{ left: `${v}%`, width: `${p}%` }} />}
    </div>
  );
}

export function Status({ percent, complete }: { percent: number; complete: boolean }) {
  if (complete)
    return (
      <span className="cp-status cp-status--done">
        <CheckCircle weight="fill" aria-hidden="true" /> Completed
      </span>
    );
  if (percent > 0)
    return (
      <span className="cp-status cp-status--progress">
        <Clock weight="bold" aria-hidden="true" /> In progress · {percent}%
      </span>
    );
  return <span className="cp-status">Not started</span>;
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="cp-state" role="status">
      <CircleNotch className="cp-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Failed({ message, retry = true }: { message: string; retry?: boolean }) {
  return (
    <div className="cp-state cp-state--error" role="alert">
      <WarningCircle aria-hidden="true" />
      <span>{message}</span>
      {retry && (
        <button type="button" className="cp-btn cp-btn--ghost" onClick={() => window.location.reload()}>
          Try again
        </button>
      )}
    </div>
  );
}
