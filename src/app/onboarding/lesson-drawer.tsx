"use client";

import { useEffect, useRef, useState } from "react";
import { type Activity, type ActivityDetail, type Chapter, docText, isDoc } from "@/lib/api";
import { useActivity } from "@/lib/client";
import ActivityBody from "@/components/lesson/activity-body";
import type { QuizOutcome } from "@/components/lesson/lesson-content";
import { IconCheck, IconClose, IconNext } from "./icons";
import { stepMeta } from "./guide-panel";
import { useFocusTrap } from "./use-guide";

const EMBED_COLORS = { bgcolor: "FFFFFF", textcolor: "0F172A", accentcolor: "0284C7", bordercolor: "E2E8F0" };

export interface Step {
  activity: Activity;
  chapter: Chapter;
  index: number;
}

export default function LessonDrawer({
  steps,
  uuid,
  orgUuid,
  courseUuid,
  preloaded,
  isDone,
  onToggleDone,
  onMarkDone,
  onQuiz,
  onGo,
  onClose,
}: {
  steps: Step[];
  uuid: string;
  orgUuid: string;
  courseUuid: string;
  preloaded: ActivityDetail | undefined;
  isDone: (uuid: string) => boolean;
  onToggleDone: (uuid: string) => void;
  onMarkDone: (uuid: string) => void;
  onQuiz: (uuid: string, outcome: QuizOutcome) => void;
  onGo: (uuid: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true, onClose);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const step = steps.find((s) => s.activity.activity_uuid === uuid);

  // Next = the first unfinished step after this one, wrapping around;
  // when everything else is done, the next step in order.
  const after = step ? [...steps.slice(step.index + 1), ...steps.slice(0, step.index)] : steps;
  const next =
    after.find((s) => !isDone(s.activity.activity_uuid)) ?? (step ? steps[step.index + 1] : undefined);

  return (
    <>
      <div className="ob-scrim ob-scrim--drawer" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        className="ob-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ob-drawer-title"
        tabIndex={-1}
      >
        <DrawerContent
          key={uuid}
          uuid={uuid}
          step={step}
          total={steps.length}
          next={next}
          orgUuid={orgUuid}
          courseUuid={courseUuid}
          preloaded={preloaded}
          done={isDone(uuid)}
          onToggleDone={onToggleDone}
          onMarkDone={onMarkDone}
          onQuiz={onQuiz}
          onGo={onGo}
          onClose={onClose}
        />
      </div>
    </>
  );
}

function DrawerContent({
  uuid,
  step,
  total,
  next,
  orgUuid,
  courseUuid,
  preloaded,
  done,
  onToggleDone,
  onMarkDone,
  onQuiz,
  onGo,
  onClose,
}: {
  uuid: string;
  step: Step | undefined;
  total: number;
  next: Step | undefined;
  orgUuid: string;
  courseUuid: string;
  preloaded: ActivityDetail | undefined;
  done: boolean;
  onToggleDone: (uuid: string) => void;
  onMarkDone: (uuid: string) => void;
  onQuiz: (uuid: string, outcome: QuizOutcome) => void;
  onGo: (uuid: string) => void;
  onClose: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [quizNote, setQuizNote] = useState<{ ok: boolean; text: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // Moving between steps swaps this subtree and drops focus on <body>;
    // put it on the new step's title so keyboard users stay in the drawer.
    const active = document.activeElement;
    if (!active || active === document.body) headingRef.current?.focus({ preventScroll: true });
  }, []);

  const handleQuiz = (o: QuizOutcome) => {
    onQuiz(uuid, o);
    if (o.total > 0 && o.correct === o.total) {
      onMarkDone(uuid);
      setQuizNote({ ok: true, text: "All answers correct. This step is marked as done." });
    } else {
      setQuizNote({
        ok: false,
        text: `${o.correct} of ${o.total} correct. Get every answer right to complete this step.`,
      });
    }
  };

  const name = step?.activity.name ?? preloaded?.name ?? "Lesson";

  return (
    <>
      <header className="ob-drawer__head">
        <div className="ob-drawer__titles">
          <p className="ob-drawer__crumb">
            {step ? (
              <>
                <span>
                  Step {step.index + 1} of {total}
                </span>
                <span aria-hidden="true">/</span>
                <span>{step.chapter.name}</span>
              </>
            ) : (
              <span>Setup guide</span>
            )}
          </p>
          <h2 id="ob-drawer-title" ref={headingRef} tabIndex={-1} className="ob-drawer__title">
            {name}
          </h2>
          {step && <p className="ob-drawer__meta">{stepMeta(step.activity.activity_type, preloaded)}</p>}
        </div>
        <button type="button" className="ob-iconbtn" onClick={onClose} aria-label="Close lesson" data-autofocus>
          <IconClose />
        </button>
      </header>

      <div className="ob-drawer__body">
        <LessonBody
          key={attempt}
          uuid={uuid}
          preloaded={preloaded}
          orgUuid={orgUuid}
          courseUuid={courseUuid}
          onQuiz={handleQuiz}
          onRetry={() => setAttempt((n) => n + 1)}
        />
        {quizNote && (
          <p className={`ob-drawer__note${quizNote.ok ? " is-ok" : ""}`} role="status">
            {quizNote.ok && <IconCheck size={14} />}
            {quizNote.text}
          </p>
        )}
      </div>

      <footer className="ob-drawer__foot">
        <button
          type="button"
          className={`ob-btn ob-done-toggle${done ? " is-done" : ""}`}
          aria-pressed={done}
          onClick={() => onToggleDone(uuid)}
        >
          <span className="ob-done-toggle__box" aria-hidden="true">
            <IconCheck size={12} />
          </span>
          {done ? "Done" : "Mark as done"}
        </button>
        {next ? (
          <button
            type="button"
            className="ob-btn ob-btn--primary"
            onClick={() => onGo(next.activity.activity_uuid)}
            aria-label={`Next step: ${next.activity.name}`}
          >
            Next step
            <IconNext size={16} />
          </button>
        ) : (
          <button type="button" className="ob-btn ob-btn--primary" onClick={onClose}>
            Back to checklist
          </button>
        )}
      </footer>
    </>
  );
}

function LessonBody({
  uuid,
  preloaded,
  orgUuid,
  courseUuid,
  onQuiz,
  onRetry,
}: {
  uuid: string;
  preloaded: ActivityDetail | undefined;
  orgUuid: string;
  courseUuid: string;
  onQuiz: (o: QuizOutcome) => void;
  onRetry: () => void;
}) {
  const fetched = useActivity(preloaded ? null : uuid);
  const activity = preloaded ?? fetched.data;

  if (!activity && fetched.error) {
    return (
      <div className="ob-drawer__state">
        <p>This lesson didn&apos;t load. The course service took too long to answer.</p>
        <button type="button" className="ob-btn ob-btn--ghost ob-btn--sm" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="ob-skel ob-skel--lesson" aria-busy="true" aria-label="Loading lesson">
        <span className="ob-skel__line" style={{ width: "88%" }} />
        <span className="ob-skel__line" style={{ width: "94%" }} />
        <span className="ob-skel__line" style={{ width: "72%" }} />
        <span className="ob-skel__block" />
        <span className="ob-skel__line" style={{ width: "90%" }} />
        <span className="ob-skel__line" style={{ width: "64%" }} />
      </div>
    );
  }

  const emptyDoc =
    activity.activity_type === "TYPE_DYNAMIC" &&
    (!isDoc(activity.content) || !(activity.content.content || []).length);
  if (emptyDoc) {
    return (
      <div className="ob-drawer__state">
        <p>This step has no written content yet. Mark it as done once you&apos;ve tried it in Orbit.</p>
      </div>
    );
  }

  // Many lessons open with a heading that repeats their title, which the
  // drawer header already shows.
  let shown = activity;
  if (isDoc(activity.content)) {
    const [first, ...rest] = activity.content.content || [];
    if (first?.type === "heading" && docText(first).trim() === activity.name.trim() && rest.length)
      shown = { ...activity, content: { ...activity.content, content: rest } };
  }

  return (
    <ActivityBody
      activity={shown}
      orgUuid={orgUuid}
      courseUuid={courseUuid}
      embedColors={EMBED_COLORS}
      onQuiz={onQuiz}
      className="ob-lesson"
    />
  );
}
