"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarCheck, Heart } from "@phosphor-icons/react";
import { useProgress } from "@/lib/progress";
import { Brand, ErrorState, Loading, NS, ORG, SHIFTS, useTraining } from "./shared";

export default function VolunteerBadge() {
  const { course, steps, loading, error } = useTraining();
  const { state, courseProgress, isDone } = useProgress(NS);
  const uuids = steps.map((s) => s.activity.activity_uuid);
  const { done, total } = courseProgress(uuids);
  const ready = total > 0 && done === total;
  const name = typeof state.extra.name === "string" && state.extra.name.trim() ? state.extra.name.trim() : "";
  const shift = SHIFTS.find((s) => s.id === state.extra.shift);
  const finishedAt = ready ? Math.max(...uuids.map((u) => state.completed[u] || 0)) : 0;
  const next = steps.find((s) => !isDone(s.activity.activity_uuid));

  return (
    <div className="vh-page">
      <header className="vh-top">
        <Brand />
        <Link href="/nonprofit" className="vh-top__link">
          <ArrowLeft size={18} aria-hidden="true" />
          My checklist
        </Link>
      </header>

      <main id="main" className="vh-badge-page">
        {error && <ErrorState message={error} />}
        {loading && !error && <Loading label="Checking your progress…" />}

        {course && ready && (
          <section className="vh-thanks" aria-labelledby="vh-thanks-title">
            <BadgeArt name={name} />
            <p className="vh-eyebrow">Orientation complete</p>
            <h1 id="vh-thanks-title" className="vh-thanks__title">
              Thank you{name ? `, ${name}` : ""}. You&apos;re ready for your first shift.
            </h1>
            <p className="vh-thanks__sub">
              You finished all {total} steps
              {finishedAt
                ? ` on ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(finishedAt)}`
                : ""}
              . Everyone at {ORG} is looking forward to meeting you.
            </p>
            {shift ? (
              <div className="vh-card vh-thanks__shift">
                <CalendarCheck size={22} weight="duotone" aria-hidden="true" />
                <div>
                  <strong>
                    {shift.day}: {shift.title}
                  </strong>
                  <span>
                    {shift.time} · {shift.place}
                  </span>
                </div>
              </div>
            ) : (
              <Link href="/nonprofit#vh-shift-title" className="vh-btn vh-btn--ghost">
                <CalendarCheck size={18} aria-hidden="true" /> Pick your first shift
              </Link>
            )}
          </section>
        )}

        {course && !ready && (
          <section className="vh-thanks vh-thanks--pending" aria-labelledby="vh-pending-title">
            <BadgeArt name={name} locked />
            <h1 id="vh-pending-title" className="vh-thanks__title">
              Your badge is waiting for you
            </h1>
            <p className="vh-thanks__sub">
              {done
                ? `You’ve done ${done} of ${total} steps. ${total - done} to go, then it’s yours.`
                : `Finish the ${total} short steps on your checklist and your volunteer badge appears here.`}
            </p>
            {next && (
              <Link
                href={`/nonprofit/${course.course_uuid}/${next.activity.activity_uuid}`}
                className="vh-btn vh-btn--primary"
              >
                Continue with “{next.activity.name}” <ArrowRight size={18} weight="bold" aria-hidden="true" />
              </Link>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function BadgeArt({ name, locked = false }: { name: string; locked?: boolean }) {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <div className={`vh-badge${locked ? " is-locked" : ""}`}>
      <svg viewBox="0 0 200 200" role="img" aria-label={locked ? "Locked volunteer badge" : "Volunteer badge"}>
        <g className="vh-badge__ribbons">
          <path d="M70 140 52 196l22-10 12 18 14-54Z" />
          <path d="M130 140l18 56-22-10-12 18-14-54Z" />
        </g>
        <g className="vh-badge__petals">
          {petals.map((deg) => (
            <ellipse key={deg} cx="100" cy="42" rx="20" ry="30" transform={`rotate(${deg} 100 92)`} />
          ))}
        </g>
        <circle cx="100" cy="92" r="56" className="vh-badge__disc" />
        <circle cx="100" cy="92" r="47" className="vh-badge__ring" />
        <text x="100" y="76" className="vh-badge__small">
          VOLUNTEER
        </text>
        <path
          className="vh-badge__heart"
          d="M100 116s-17-10-17-22a9.2 9.2 0 0 1 17-5 9.2 9.2 0 0 1 17 5c0 12-17 22-17 22Z"
        />
      </svg>
      {!locked && (
        <span className="vh-badge__name">
          <Heart size={14} weight="fill" aria-hidden="true" /> {name || "Northside volunteer"}
        </span>
      )}
    </div>
  );
}
