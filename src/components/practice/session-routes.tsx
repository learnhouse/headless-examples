"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { type Deck, useDeck, useDecks } from "./data";
import { type Mode, type PracticeItem, MODES, inMode } from "./items";
import { planReview, planSession, useNow, usePractice } from "./leitner";
import SessionRunner, { type SourceRef } from "./session";
import { Icon, TopBar } from "./ui";

function sourceLookup(decks: Deck[]) {
  return (activityUuid: string): SourceRef | null => {
    for (const d of decks) {
      const activity = d.content[activityUuid];
      if (!activity) continue;
      const chapter = d.course.chapters.find((c) =>
        c.activities.some((a) => a.activity_uuid === activityUuid)
      );
      return {
        activity,
        orgUuid: d.orgUuid,
        courseUuid: d.course.course_uuid,
        chapterName: chapter?.name ?? d.course.name,
      };
    }
    return null;
  };
}

/* ───────────────────────── One deck ───────────────────────── */

export function CourseSession({ courseUuid, mode }: { courseUuid: string; mode: Mode }) {
  const { data, error, retry } = useDeck(courseUuid);
  const { boxes } = usePractice();
  const now = useNow();
  const [round, setRound] = useState(0);
  const modeLabel = MODES.find((m) => m.id === mode)?.label ?? "Mixed";
  const deckHref = `/practice/${courseUuid}`;

  const pool = useMemo(() => (data ? data.items.filter((i) => inMode(i, mode)) : []), [data, mode]);
  // The runner freezes its queue on mount; "Another round" remounts it.
  const queue = useMemo(() => planSession(pool, boxes, now), [pool, boxes, now]);
  const sourceFor = useMemo(() => sourceLookup(data ? [data] : []), [data]);
  const again = useCallback(() => setRound((r) => r + 1), []);

  if (error && !data) {
    return (
      <SessionShell exitHref={deckHref}>
        <div className="pr-alert" role="alert">
          <p>
            <strong>Couldn&apos;t load this deck.</strong> {error}
          </p>
          <button type="button" className="pr-btn" onClick={retry}>
            <Icon.Retry size={15} /> Try again
          </button>
        </div>
      </SessionShell>
    );
  }

  if (!data) return <SessionSkeleton exitHref={deckHref} />;

  if (queue.length === 0) {
    return (
      <SessionShell exitHref={deckHref}>
        <div className="pr-blank">
          <h1 className="pr-h2">No {modeLabel.toLowerCase()} items in this deck</h1>
          <p className="pr-muted">
            {mode === "quiz"
              ? "This course has no quiz blocks yet. Try flashcards: Drill builds recall cards from the lessons' sections."
              : "Nothing in this course can be practiced in this mode yet."}
          </p>
          <Link href={deckHref} className="pr-btn">
            Back to deck
          </Link>
        </div>
      </SessionShell>
    );
  }

  return (
    <SessionRunner
      key={round}
      items={queue}
      title={data.course.name}
      modeLabel={modeLabel}
      exitHref={deckHref}
      exitLabel="End session"
      courseUuid={courseUuid}
      sourceFor={sourceFor}
      onAnotherRound={again}
    />
  );
}

/* ───────────────────────── Daily review ───────────────────────── */

const noop = () => () => {};

export function ReviewSession() {
  const { boxes, decks: summaries } = usePractice();
  const now = useNow();
  // The progress store only has real data after hydration.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [round, setRound] = useState(0);
  const [plan, setPlan] = useState<ReturnType<typeof planReview> | null>(null);

  if (hydrated && !plan) setPlan(planReview(boxes, summaries, now));

  const { decks, loading } = useDecks(plan && plan.courses.length ? plan.courses : null);

  const queue = useMemo(() => {
    if (!plan || !decks) return [];
    const byId = new Map<string, PracticeItem>();
    for (const d of decks) for (const it of d.items) byId.set(it.id, it);
    return plan.ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  }, [plan, decks]);
  const sourceFor = useMemo(() => sourceLookup(decks ?? []), [decks]);

  const again = useCallback(() => {
    setPlan(planReview(boxes, summaries, Date.now()));
    setRound((r) => r + 1);
  }, [boxes, summaries]);

  if (!plan || loading) return <SessionSkeleton exitHref="/practice" />;

  if (queue.length === 0) {
    return (
      <SessionShell exitHref="/practice">
        <div className="pr-blank">
          <h1 className="pr-h2">All caught up</h1>
          <p className="pr-muted">
            Nothing is due right now. Open a deck to add new items to your rotation, and they
            will start coming back here on schedule.
          </p>
          <Link href="/practice" className="pr-btn pr-btn--primary">
            Browse decks
          </Link>
        </div>
      </SessionShell>
    );
  }

  return (
    <SessionRunner
      key={round}
      items={queue}
      title="Daily review"
      modeLabel="Mixed"
      exitHref="/practice"
      exitLabel="End review"
      sourceFor={sourceFor}
      onAnotherRound={again}
    />
  );
}

/* ───────────────────────── Shells ───────────────────────── */

function SessionShell({ exitHref, children }: { exitHref: string; children: React.ReactNode }) {
  return (
    <div className="pr-page pr-page--session">
      <TopBar>
        <Link href={exitHref} className="pr-back">
          <Icon.ArrowLeft size={15} /> Back
        </Link>
      </TopBar>
      <main className="pr-session" id="main">
        {children}
      </main>
    </div>
  );
}

function SessionSkeleton({ exitHref }: { exitHref: string }) {
  return (
    <SessionShell exitHref={exitHref}>
      <div className="pr-session__bar" aria-hidden="true">
        <div className="pr-progress" />
        <p className="pr-session__count">
          <span className="pr-skel pr-skel--line" style={{ width: 160 }} />
        </p>
      </div>
      <div className="pr-card is-skeleton" aria-busy="true" aria-label="Preparing your session">
        <span className="pr-skel pr-skel--tag" />
        <span className="pr-skel pr-skel--h1" />
        <span className="pr-skel pr-skel--h1" style={{ width: "60%" }} />
        <div className="pr-answers">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className="pr-skel pr-skel--answer" />
          ))}
        </div>
        <p className="pr-muted pr-small pr-loading-note">Pulling questions from the lessons…</p>
      </div>
    </SessionShell>
  );
}
