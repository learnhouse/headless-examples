"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  Clock,
  MapPin,
  Medal,
  Question,
} from "@phosphor-icons/react";
import { isDoc, readingMinutes } from "@/lib/api";
import { useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Brand, ErrorState, Loading, NS, ORG, SHIFTS, useTraining } from "./shared";

export default function VolunteerHome() {
  const { course, steps, loading, error } = useTraining();
  const { data: content } = useCourseContent(course?.course_uuid ?? null);
  const { state, isDone, toggleDone, setExtra, courseProgress } = useProgress(NS);

  const name = typeof state.extra.name === "string" ? state.extra.name : "";
  const shiftId = typeof state.extra.shift === "string" ? state.extra.shift : "";
  const uuids = steps.map((s) => s.activity.activity_uuid);
  const { done, total, percent } = courseProgress(uuids);
  const next = steps.find((s) => !isDone(s.activity.activity_uuid));
  const allDone = total > 0 && done === total;

  const minutes = (uuid: string) => {
    const a = content?.[uuid];
    return a && isDoc(a.content) ? readingMinutes(a.content) : null;
  };
  const totalMinutes = content ? uuids.reduce((n, u) => n + (minutes(u) ?? 1), 0) : null;

  return (
    <div className="vh-page">
      <header className="vh-top">
        <Brand />
        <Link href="/nonprofit/badge" className="vh-top__link">
          <Medal size={18} weight="duotone" aria-hidden="true" />
          Your badge
        </Link>
      </header>

      <main id="main" className="vh-main">
        <section className="vh-hero" aria-labelledby="vh-hero-title">
          <div className="vh-hero__text">
            <p className="vh-eyebrow">New volunteer orientation</p>
            <h1 id="vh-hero-title" className="vh-hero__title">
              {name ? `Welcome aboard, ${name}.` : "Welcome aboard. We’re so glad you’re here."}
            </h1>
            <p className="vh-hero__sub">
              A few short lessons before your first shift at {ORG}. Go at your own pace, tick
              things off as you go, and you&apos;ll get your volunteer badge at the end.
            </p>
            <label className="vh-name">
              <span>What should we call you?</span>
              <input
                type="text"
                value={name}
                maxLength={40}
                autoComplete="given-name"
                placeholder="Your first name"
                onChange={(e) => setExtra("name", e.target.value)}
              />
            </label>
          </div>

          <div className="vh-meter" aria-label="Orientation progress">
            <Ring percent={percent} />
            <div className="vh-meter__text">
              <strong>
                {done} of {total || "…"} done
              </strong>
              <span>
                {totalMinutes ? `About ${totalMinutes} minutes in total` : "Short lessons, about a minute each"}
              </span>
            </div>
            {course &&
              (allDone ? (
                <Link className="vh-btn vh-btn--primary" href="/nonprofit/badge">
                  Collect your badge <Medal size={18} weight="bold" aria-hidden="true" />
                </Link>
              ) : next ? (
                <Link
                  className="vh-btn vh-btn--primary"
                  href={`/nonprofit/${course.course_uuid}/${next.activity.activity_uuid}`}
                >
                  {done ? "Pick up where you left off" : "Start the first lesson"}
                  <ArrowRight size={18} weight="bold" aria-hidden="true" />
                </Link>
              ) : null)}
          </div>
        </section>

        <div className="vh-grid">
          <section className="vh-checklist" aria-labelledby="vh-checklist-title">
            <div className="vh-section-head">
              <h2 id="vh-checklist-title">Before your first shift</h2>
              {course && <p>From the course “{course.name}”, in the order we suggest.</p>}
            </div>

            {error && <ErrorState message={error} />}
            {loading && !error && <Loading label="Getting your checklist ready…" />}

            {course && (
              <ol className="vh-steps">
                {course.chapters.map((chapter, ci) => {
                  const ids = chapter.activities.map((a) => a.activity_uuid);
                  const p = courseProgress(ids);
                  return (
                    <li key={chapter.chapter_uuid} className={`vh-step${p.done === p.total ? " is-done" : ""}`}>
                      <div className="vh-step__head">
                        <span className="vh-step__num" aria-hidden="true">
                          {p.done === p.total ? <Check size={16} weight="bold" /> : ci + 1}
                        </span>
                        <h3>{chapter.name}</h3>
                        <span className="vh-step__count">
                          {p.done}/{p.total}
                        </span>
                      </div>
                      <ul className="vh-items">
                        {chapter.activities.map((a) => {
                          const checked = isDone(a.activity_uuid);
                          const quiz = /check your understanding/i.test(a.name);
                          const m = minutes(a.activity_uuid);
                          return (
                            <li key={a.activity_uuid} className={`vh-item${checked ? " is-checked" : ""}`}>
                              <button
                                type="button"
                                className="vh-check"
                                aria-pressed={checked}
                                aria-label={`${checked ? "Untick" : "Tick off"} “${a.name}”`}
                                onClick={() => toggleDone(a.activity_uuid)}
                              >
                                <Check size={14} weight="bold" aria-hidden="true" />
                              </button>
                              <Link
                                className="vh-item__link"
                                href={`/nonprofit/${course.course_uuid}/${a.activity_uuid}`}
                              >
                                <span className="vh-item__name">{a.name}</span>
                                <span className="vh-item__meta">
                                  {quiz ? (
                                    <>
                                      <Question size={14} aria-hidden="true" /> Quick check
                                    </>
                                  ) : (
                                    <>
                                      <Clock size={14} aria-hidden="true" /> {m ? `${m} min read` : "Short read"}
                                    </>
                                  )}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <aside className="vh-side">
            <ShiftCard
              shiftId={shiftId}
              ready={allDone}
              onPick={(id) => setExtra("shift", id === shiftId ? "" : id)}
            />
            <div className="vh-card vh-card--soft">
              <h2 className="vh-card__title">On the day</h2>
              <ul className="vh-tips">
                <li>Closed-toe shoes and layers. The warehouse is chilly.</li>
                <li>Sign in at the front desk. Rosa, our coordinator, will show you around.</li>
                <li>Bring a water bottle. We have coffee and something sweet.</li>
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function Ring({ percent }: { percent: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="vh-ring" role="img" aria-label={`${percent}% complete`}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r={r} className="vh-ring__track" />
        <circle
          cx="40"
          cy="40"
          r={r}
          className="vh-ring__fill"
          strokeDasharray={c}
          strokeDashoffset={c - (c * percent) / 100}
        />
      </svg>
      <span className="vh-ring__num">{percent}%</span>
    </div>
  );
}

function ShiftCard({
  shiftId,
  ready,
  onPick,
}: {
  shiftId: string;
  ready: boolean;
  onPick: (id: string) => void;
}) {
  const chosen = SHIFTS.find((s) => s.id === shiftId);
  return (
    <section className="vh-card vh-shift" aria-labelledby="vh-shift-title">
      <div className="vh-card__icon" aria-hidden="true">
        <CalendarCheck size={22} weight="duotone" />
      </div>
      <h2 id="vh-shift-title" className="vh-card__title">
        Pick your first shift
      </h2>
      <p className="vh-card__sub">
        {chosen
          ? `You’re holding ${chosen.day} ${chosen.title.toLowerCase()}. ${ready ? "You’re all set." : "Finish your checklist before then."}`
          : "Choose one to hold a spot. You can change it any time."}
      </p>
      <div className="vh-shifts" role="radiogroup" aria-label="Available shifts">
        {SHIFTS.map((s) => {
          const on = s.id === shiftId;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={on}
              className={`vh-shift__opt${on ? " is-on" : ""}`}
              onClick={() => onPick(s.id)}
            >
              <span className="vh-shift__day">{s.day}</span>
              <span className="vh-shift__title">{s.title}</span>
              <span className="vh-shift__meta">
                <Clock size={13} aria-hidden="true" /> {s.time}
              </span>
              <span className="vh-shift__meta">
                <MapPin size={13} aria-hidden="true" /> {s.place}
              </span>
              <span className="vh-shift__spots">{on ? "Held for you" : `${s.spots} spots open`}</span>
            </button>
          );
        })}
      </div>
      <p className="vh-fine">Demo only: shifts are made up and nothing is booked.</p>
    </section>
  );
}
