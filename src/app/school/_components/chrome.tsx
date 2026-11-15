"use client";

import Link from "next/link";
import { CircleNotch, Leaf, WarningCircle } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { CLASS } from "./schedule";

/** School header: crest, class, teacher. The demo pill sits in the bar. */
export function TopBar() {
  return (
    <header className="ms-top">
      <div className="ms-top__inner">
        <Link href="/school" className="ms-brand" aria-label="Maple School, class page">
          <span className="ms-brand__crest" aria-hidden="true">
            <Leaf weight="fill" />
          </span>
          <span className="ms-brand__text">
            <span className="ms-brand__name">Maple School</span>
            <span className="ms-brand__class">{CLASS.name}</span>
          </span>
        </Link>
        <div className="ms-top__right">
          <span className="ms-teacher">
            <span className="ms-avatar" aria-hidden="true">
              {CLASS.initials}
            </span>
            <span className="ms-teacher__text">
              {CLASS.teacher}
              <small>{CLASS.room}</small>
            </span>
          </span>
          <BackToDemos className="ms-demo-back" />
        </div>
      </div>
    </header>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="ms-state" role="status">
      <CircleNotch className="ms-spin" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorCard({ title, detail }: { title: string; detail?: string | null }) {
  return (
    <div className="ms-state ms-state--error" role="alert">
      <WarningCircle aria-hidden="true" />
      <p className="ms-state__title">{title}</p>
      {detail && <p className="ms-state__detail">{detail}</p>}
      <button type="button" className="ms-btn ms-btn--ghost" onClick={() => location.reload()}>
        Try again
      </button>
    </div>
  );
}
