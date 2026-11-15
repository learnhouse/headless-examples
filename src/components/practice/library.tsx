"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Course, getThumbnailUrl } from "@/lib/api";
import { useCourses } from "@/lib/client";
import { useDeck } from "./data";
import { countKinds, plural } from "./items";
import {
  type DeckSummary,
  boxCounts,
  dueCount,
  planReview,
  stateCounts,
  useNow,
  usePractice,
} from "./leitner";
import { BoxMeter, Icon, TopBar } from "./ui";

const STALE_MS = 60 * 60 * 1000;

export default function Library() {
  const { data, error, loading } = useCourses();
  const practice = usePractice();
  const { boxes, decks } = practice;
  const now = useNow();

  const mastered = useMemo(() => Object.values(boxes).filter((b) => b.b >= 4).length, [boxes]);
  const review = useMemo(() => planReview(boxes, decks, now), [boxes, decks, now]);

  const courses = data?.courses ?? [];
  const isEmpty = (c: Course) => {
    const d = decks[c.course_uuid];
    return !!d && d.ids.length === 0;
  };
  const withItems = courses.filter((c) => !isEmpty(c));
  const empty = courses.filter(isEmpty);
  const scanned = courses.filter((c) => decks[c.course_uuid]).length;

  return (
    <div className="pr-page">
      <TopBar />
      <main className="pr-main" id="main">
        <section className="pr-hero" aria-labelledby="pr-hero-title">
          <div className="pr-hero__text">
            <p className="pr-eyebrow">Your decks</p>
            <h1 id="pr-hero-title" className="pr-hero__title">
              Practice what you learned.
            </h1>
            <p className="pr-hero__sub">
              Every quiz, flashcard and key section from your courses, turned into decks that
              bring back what you are about to forget.
            </p>
          </div>

          <div className="pr-today">
            <dl className="pr-stats">
              <div className="pr-stat">
                <dt>
                  <Icon.Flame size={15} /> Streak
                </dt>
                <dd>
                  <span className="pr-stat__n">{practice.streak}</span>
                  <span className="pr-stat__unit">{practice.streak === 1 ? "day" : "days"}</span>
                </dd>
              </div>
              <div className="pr-stat">
                <dt>
                  <Icon.Check size={15} /> Mastered
                </dt>
                <dd>
                  <span className="pr-stat__n">{mastered}</span>
                  <span className="pr-stat__unit">{mastered === 1 ? "item" : "items"}</span>
                </dd>
              </div>
              <div className="pr-stat">
                <dt>
                  <Icon.Clock size={15} /> Due
                </dt>
                <dd>
                  <span className="pr-stat__n">{review.due}</span>
                  <span className="pr-stat__unit">now</span>
                </dd>
              </div>
            </dl>
            {review.ids.length > 0 ? (
              <Link href="/practice/review" className="pr-btn pr-btn--primary pr-btn--block">
                <span>Daily review</span>
                <span className="pr-btn__meta">
                  {[review.due && `${review.due} due`, review.fresh && `${review.fresh} new`]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <Icon.Arrow size={16} />
              </Link>
            ) : (
              <button type="button" className="pr-btn pr-btn--block" disabled>
                {scanned === 0 ? "Daily review: scanning decks…" : "All caught up for today"}
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="pr-alert" role="alert">
            <p>
              <strong>Couldn&apos;t reach your courses.</strong> The LearnHouse API didn&apos;t
              answer: {error}
            </p>
            <button type="button" className="pr-btn" onClick={() => window.location.reload()}>
              <Icon.Retry size={15} /> Try again
            </button>
          </div>
        )}

        <section aria-labelledby="pr-decks-title" className="pr-decks">
          <div className="pr-section-head">
            <h2 id="pr-decks-title" className="pr-h2">
              Decks
            </h2>
            {courses.length > 0 && (
              <p className="pr-muted pr-small" aria-live="polite">
                {scanned < courses.length
                  ? `Scanning lessons… ${scanned} of ${courses.length} courses`
                  : `${plural(courses.length, "course")} scanned`}
              </p>
            )}
          </div>

          <ul className="pr-grid">
            {loading &&
              Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="pr-deck is-skeleton" aria-hidden="true">
                  <div className="pr-deck__head">
                    <span className="pr-deck__thumb pr-skel" />
                    <span className="pr-skel pr-skel--title" />
                  </div>
                  <span className="pr-skel pr-skel--line" />
                  <span className="pr-skel pr-skel--meter" />
                </li>
              ))}
            {withItems.map((c) => (
              <DeckCard
                key={c.course_uuid}
                course={c}
                orgUuid={data?.orgUuid || ""}
                summary={decks[c.course_uuid]}
              />
            ))}
          </ul>
        </section>

        {empty.length > 0 && (
          <section className="pr-empty-decks" aria-labelledby="pr-empty-title">
            <h2 id="pr-empty-title" className="pr-h3">
              Nothing to practice yet
            </h2>
            <p className="pr-muted pr-small">
              These courses have no quizzes, flashcards or headed sections to learn from. Add a
              quiz block in the LearnHouse editor and it shows up here.
            </p>
            <ul className="pr-empty-list">
              {empty.map((c) => (
                <li key={c.course_uuid}>{c.name}</li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

function DeckCard({
  course,
  orgUuid,
  summary,
}: {
  course: Course;
  orgUuid: string;
  summary: DeckSummary | undefined;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const { boxes, saveDeck } = usePractice();
  const now = useNow();

  // Only refresh decks we have never scanned, or scanned a while ago.
  const needsLoad = !summary || now - summary.at > STALE_MS;

  useEffect(() => {
    const el = ref.current;
    if (!el || !needsLoad) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [needsLoad]);

  const deck = useDeck(visible && needsLoad ? course.course_uuid : null, { queue: true });

  useEffect(() => {
    if (!deck.data) return;
    saveDeck(course.course_uuid, {
      counts: countKinds(deck.data.items),
      ids: deck.data.items.map((i) => i.id),
      at: Date.now(),
    });
  }, [deck.data, course.course_uuid, saveDeck]);

  const thumb = getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image);
  const counts = summary?.counts;
  const ids = summary?.ids ?? [];
  const states = stateCounts(ids, boxes);
  const due = dueCount(ids, boxes, now);

  return (
    <li ref={ref} className="pr-deck">
      <div className="pr-deck__head">
        {thumb && !thumbFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="pr-deck__thumb"
            src={thumb}
            alt=""
            loading="lazy"
            onError={() => setThumbFailed(true)}
          />
        ) : (
          <span className="pr-deck__thumb pr-deck__thumb--blank" aria-hidden="true">
            {course.name.slice(0, 1)}
          </span>
        )}
        <h3 className="pr-deck__title">
          <Link href={`/practice/${course.course_uuid}`} className="pr-deck__link">
            {course.name}
          </Link>
        </h3>
        {due > 0 && <span className="pr-pill pr-pill--due">{due} due</span>}
      </div>

      {counts ? (
        <p className="pr-deck__counts">
          <span>
            <b>{counts.quiz}</b> {counts.quiz === 1 ? "question" : "questions"}
          </span>
          <span>
            <b>{counts.card}</b> {counts.card === 1 ? "card" : "cards"}
          </span>
          <span>
            <b>{counts.recall}</b> recall
          </span>
        </p>
      ) : deck.error ? (
        <p className="pr-deck__counts pr-deck__counts--error">
          <span>Couldn&apos;t read the lessons.</span>
          <button type="button" className="pr-linkbtn" onClick={deck.retry}>
            Retry
          </button>
        </p>
      ) : (
        <p className="pr-deck__counts" aria-label="Counting items">
          <span className="pr-skel pr-skel--count" />
          <span className="pr-skel pr-skel--count" />
          <span className="pr-skel pr-skel--count" />
        </p>
      )}

      <div className="pr-deck__foot">
        <BoxMeter counts={boxCounts(ids, boxes)} total={ids.length} />
        <span className="pr-deck__mastery">
          {counts ? (
            <>
              <b>{states.mastered}</b>/{ids.length} mastered
            </>
          ) : (
            "Scanning…"
          )}
        </span>
      </div>
    </li>
  );
}
