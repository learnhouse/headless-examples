"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  type ActivityDetail,
  type Certification,
  type Course,
  type CourseStructure,
  docQuizzes,
  formatDate,
  getActivityTypeLabel,
  isDoc,
  readingMinutes,
} from "@/lib/api";
import { useCertifications } from "@/lib/client";
import {
  IconAward,
  IconCheck,
  IconChevronRight,
  IconLesson,
  IconMinimize,
  IconPlay,
  IconRestart,
  IconTask,
} from "./icons";
import ProgressRing from "./progress-ring";
import { useFocusTrap } from "./use-guide";

export interface GuideStats {
  done: number;
  total: number;
  percent: number;
}

/** Short meta line for a step: "4 min read", "Video", "Quiz"… */
export function stepMeta(type: string, detail: ActivityDetail | undefined) {
  if (type === "TYPE_DYNAMIC" && detail && isDoc(detail.content)) {
    const quizzes = docQuizzes(detail.content).length;
    const mins = readingMinutes(detail.content);
    return quizzes ? `${mins} min, includes a quiz` : `${mins} min read`;
  }
  if (type === "TYPE_VIDEO") return "Video";
  if (type === "TYPE_DOCUMENT") return "PDF guide";
  return getActivityTypeLabel(type);
}

function StepIcon({ type }: { type: string }) {
  if (type === "TYPE_VIDEO") return <IconPlay size={15} />;
  if (type === "TYPE_ASSIGNMENT") return <IconTask size={15} />;
  return <IconLesson size={15} />;
}

export default function GuidePanel({
  open,
  sheet,
  onOpen,
  onClose,
  courses,
  guides,
  courseUuid,
  course,
  loading,
  error,
  onRetry,
  content,
  stats,
  nextUuid,
  activeUuid,
  isDone,
  completedAt,
  onToggleDone,
  onOpenLesson,
  onChangeGuide,
  onRestart,
}: {
  open: boolean;
  /** Mobile: render as a modal bottom sheet. */
  sheet: boolean;
  onOpen: () => void;
  onClose: () => void;
  courses: Course[];
  guides: { course: Course; steps: number }[];
  courseUuid: string | null;
  course: CourseStructure | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  content: Record<string, ActivityDetail> | null;
  stats: GuideStats;
  nextUuid: string | null;
  activeUuid: string | null;
  isDone: (uuid: string) => boolean;
  completedAt: number | null;
  onToggleDone: (uuid: string) => void;
  onOpenLesson: (uuid: string) => void;
  onChangeGuide: (uuid: string) => void;
  onRestart: () => void;
}) {
  const titleId = useId();
  const selectId = useId();
  const panelRef = useRef<HTMLElement>(null);
  useFocusTrap(panelRef, open && sheet, onClose);

  const complete = stats.total > 0 && stats.done === stats.total;

  const minutesLeft = useMemo(() => {
    if (!course || !content) return null;
    let mins = 0;
    for (const ch of course.chapters)
      for (const a of ch.activities) {
        if (isDone(a.activity_uuid)) continue;
        const d = content[a.activity_uuid];
        mins += d && isDoc(d.content) ? readingMinutes(d.content) : a.activity_type === "TYPE_VIDEO" ? 4 : 2;
      }
    return mins;
  }, [course, content, isDone]);

  // The picker lists courses with steps; keep the current one even before the catalog arrives.
  const options = guides.some((g) => g.course.course_uuid === courseUuid)
    ? guides.map((g) => g.course)
    : [...courses.filter((c) => c.course_uuid === courseUuid), ...guides.map((g) => g.course)];

  if (!open) {
    return (
      <button type="button" className="ob-launcher" onClick={onOpen} aria-expanded={false} aria-controls="ob-guide">
        <ProgressRing percent={stats.percent} size={36} stroke={3.5} />
        <span className="ob-launcher__text">
          <strong>{complete ? "Setup complete" : "Getting started"}</strong>
          <span>{stats.total ? `${stats.done} of ${stats.total} done` : "Your setup guide"}</span>
        </span>
      </button>
    );
  }

  return (
    <>
      {sheet && <div className="ob-scrim ob-scrim--sheet" onClick={onClose} aria-hidden="true" />}
      <section
        ref={panelRef}
        id="ob-guide"
        className={`ob-guide${sheet ? " is-sheet" : ""}`}
        aria-labelledby={titleId}
        role={sheet ? "dialog" : "region"}
        aria-modal={sheet ? true : undefined}
        tabIndex={-1}
      >
        <header className="ob-guide__head">
          <ProgressRing percent={stats.percent} size={44} stroke={4} />
          <div className="ob-guide__titles">
            <h2 id={titleId} className="ob-guide__title">
              {complete ? "You're set up" : "Getting started"}
            </h2>
            <p className="ob-guide__sub">
              {stats.total
                ? `${stats.done} of ${stats.total} steps done${minutesLeft && !complete ? `, about ${minutesLeft} min left` : ""}`
                : error
                  ? "Guide unavailable"
                  : loading
                    ? "Loading your guide"
                    : "No steps yet"}
            </p>
          </div>
          <button type="button" className="ob-iconbtn" onClick={onClose} aria-label="Minimize setup guide" data-autofocus>
            <IconMinimize />
          </button>
        </header>

        <div className="ob-guide__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent} aria-label="Setup progress">
          <span style={{ width: `${stats.percent}%` }} />
        </div>

        <div className="ob-guide__picker">
          <label htmlFor={selectId}>Guide</label>
          <div className="ob-select">
            <select
              id={selectId}
              value={courseUuid ?? ""}
              onChange={(e) => onChangeGuide(e.target.value)}
              disabled={!options.length}
            >
              {!options.length && <option value="">Loading guides…</option>}
              {options.map((c) => (
                <option key={c.course_uuid} value={c.course_uuid}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ob-guide__body">
          {error ? (
            <div className="ob-guide__empty">
              <p>This guide didn&apos;t load. The course service took too long to answer.</p>
              <button type="button" className="ob-btn ob-btn--ghost ob-btn--sm" onClick={onRetry}>
                Try again
              </button>
            </div>
          ) : loading || !course ? (
            <ChecklistSkeleton />
          ) : (
            <>
              {complete && course && (
                <Celebration course={course} completedAt={completedAt} onRestart={onRestart} />
              )}
              {course.chapters.map((ch, ci) => {
                const done = ch.activities.filter((a) => isDone(a.activity_uuid)).length;
                return (
                  <section className="ob-chapter" key={ch.chapter_uuid} aria-labelledby={`ob-ch-${ci}`}>
                    <div className="ob-chapter__head">
                      <h3 id={`ob-ch-${ci}`} className="ob-chapter__title">
                        {ch.name}
                      </h3>
                      {ch.activities.length > 0 && (
                        <span className={`ob-chapter__count${done === ch.activities.length ? " is-done" : ""}`}>
                          {done}/{ch.activities.length}
                        </span>
                      )}
                    </div>
                    {ch.activities.length === 0 ? (
                      <p className="ob-chapter__empty">Nothing to do in this section yet.</p>
                    ) : (
                      <ul className="ob-steps">
                        {ch.activities.map((a) => {
                          const isNext = a.activity_uuid === nextUuid;
                          const doneHere = isDone(a.activity_uuid);
                          return (
                            <li
                              key={a.activity_uuid}
                              className={`ob-step${doneHere ? " is-done" : ""}${isNext ? " is-next" : ""}${
                                a.activity_uuid === activeUuid ? " is-active" : ""
                              }`}
                            >
                              <button
                                type="button"
                                className="ob-step__check"
                                aria-pressed={doneHere}
                                aria-label={`Mark "${a.name}" as done`}
                                onClick={() => onToggleDone(a.activity_uuid)}
                              >
                                <IconCheck size={12} />
                              </button>
                              <button type="button" className="ob-step__open" onClick={() => onOpenLesson(a.activity_uuid)}>
                                <span className="ob-step__name">{a.name}</span>
                                <span className="ob-step__meta">
                                  <StepIcon type={a.activity_type} />
                                  {stepMeta(a.activity_type, content?.[a.activity_uuid])}
                                </span>
                                {isNext && <span className="ob-step__badge">Up next</span>}
                                <IconChevronRight size={16} className="ob-step__chev" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </>
          )}
        </div>

        <footer className="ob-guide__foot">
          {nextUuid && !complete ? (
            <button type="button" className="ob-btn ob-btn--primary ob-btn--block" onClick={() => onOpenLesson(nextUuid)}>
              {stats.done ? "Continue setup" : "Start setup"}
            </button>
          ) : (
            <p className="ob-guide__credit">Guides are LearnHouse courses, rendered inside Orbit.</p>
          )}
        </footer>
      </section>
    </>
  );
}

function ChecklistSkeleton() {
  return (
    <div className="ob-skel" aria-busy="true" aria-label="Loading steps">
      {[3, 2, 2].map((rows, i) => (
        <div key={i} className="ob-skel__group">
          <span className="ob-skel__line ob-skel__line--head" />
          {Array.from({ length: rows }, (_, j) => (
            <span key={j} className="ob-skel__row">
              <span className="ob-skel__dot" />
              <span className="ob-skel__line" style={{ width: `${70 - j * 12}%` }} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  x: (i * 37) % 100,
  delay: (i % 7) * 0.08,
  drift: ((i * 53) % 40) - 20,
  spin: ((i * 71) % 360) - 180,
  tone: i % 4,
}));

function Celebration({
  course,
  completedAt,
  onRestart,
}: {
  course: CourseStructure;
  completedAt: number | null;
  onRestart: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="ob-done" role="status">
      <div className="ob-done__confetti" aria-hidden="true">
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className={`ob-done__bit ob-done__bit--${c.tone}`}
            style={
              {
                left: `${c.x}%`,
                animationDelay: `${c.delay}s`,
                "--drift": `${c.drift}px`,
                "--spin": `${c.spin}deg`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <p className="ob-done__title">Every step is done</p>
      <p className="ob-done__text">
        You finished <strong>{course.name}</strong>. Your workspace is ready for real data.
      </p>

      {/* Remounting refetches: failed requests are dropped from the client cache. */}
      <CertificateSection
        key={attempt}
        course={course}
        completedAt={completedAt}
        attempt={attempt}
        onRetry={() => setAttempt((n) => n + 1)}
      />

      <button type="button" className="ob-btn ob-btn--ghost ob-btn--sm" onClick={onRestart}>
        <IconRestart size={15} />
        Restart guide
      </button>
    </div>
  );
}

function CertificateSection({
  course,
  completedAt,
  attempt,
  onRetry,
}: {
  course: CourseStructure;
  completedAt: number | null;
  attempt: number;
  onRetry: () => void;
}) {
  const certs = useCertifications(course.course_uuid);
  const failed = !!certs.error;

  // One quiet retry before showing the error; the API can be slow when cold.
  useEffect(() => {
    if (!failed || attempt > 0) return;
    const t = setTimeout(onRetry, 1200);
    return () => clearTimeout(t);
  }, [failed, attempt, onRetry]);

  if (certs.loading || (failed && attempt === 0)) {
    return <div className="ob-cert ob-cert--loading" aria-label="Checking for a certificate" />;
  }

  if (failed) {
    return (
      <p className="ob-done__nocert">
        Couldn&apos;t check for a certificate right now.{" "}
        <button type="button" className="ob-link" onClick={onRetry}>
          Check again
        </button>
      </p>
    );
  }

  const cert: Certification | undefined = certs.data?.[0];
  if (!cert) {
    return (
      <p className="ob-done__nocert">
        This guide has no certificate yet. Your progress is saved in this browser.
      </p>
    );
  }

  const cfg = (cert.config || {}) as Record<string, string | undefined>;
  const date = completedAt ? formatDate(new Date(completedAt).toISOString()) : null;
  return (
    <figure className="ob-cert">
      <span className="ob-cert__seal" aria-hidden="true">
        <IconAward size={20} />
      </span>
      <figcaption>
        <span className="ob-cert__kind">Certificate of completion</span>
        <strong className="ob-cert__name">{cfg.certification_name || course.name}</strong>
        <span className="ob-cert__to">Awarded to You</span>
        <span className="ob-cert__meta">
          {date && <span>{date}</span>}
          {cfg.certificate_instructor && <span>Signed by {cfg.certificate_instructor}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
