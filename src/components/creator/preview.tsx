"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle, Lock, PlayCircle, Sparkle } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { useActivity } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { CREATOR, DemoCheckout, NS, PRICE, Portrait, previewHref, useOffer } from "./shared";

export default function PreviewLesson({ activityUuid }: { activityUuid: string }) {
  const { course, lessons, previews, orgUuid, loading: offerLoading, error: offerError } = useOffer();
  const isPreview = previews.has(activityUuid);
  const known = lessons.find((l) => l.activity.activity_uuid === activityUuid);
  // Only fetch the body of lessons that are actually free.
  const { data: activity, error, loading } = useActivity(isPreview ? activityUuid : null);
  const { markDone, recordQuiz, isDone, setLastActivity } = useProgress(NS);
  const [checkout, setCheckout] = useState(false);

  useEffect(() => {
    if (!activity || !course) return;
    setLastActivity(course.course_uuid, activityUuid);
    markDone(activityUuid);
  }, [activity, course, activityUuid, markDone, setLastActivity]);

  const freeList = lessons.filter((l) => previews.has(l.activity.activity_uuid));

  return (
    <div className="st-page st-page--preview">
      <header className="st-nav">
        <Link href="/creator" className="st-wordmark">
          <Sparkle size={20} weight="fill" aria-hidden="true" />
          {CREATOR.studio}
        </Link>
        <Link href="/creator#curriculum" className="st-nav__back">
          <ArrowLeft size={16} weight="bold" aria-hidden="true" /> Course page
        </Link>
      </header>

      <main id="main" className="st-wrap st-preview">
        <div className="st-preview__main">
          {(offerError || error) && (
            <p className="st-state st-state--error" role="alert">
              This lesson couldn&apos;t load ({offerError || error}). Refresh to try again.
            </p>
          )}
          {(offerLoading || loading) && (
            <p className="st-state" role="status">
              <span className="st-spinner" aria-hidden="true" /> Loading the lesson…
            </p>
          )}

          {course && !isPreview && (
            <section className="st-locked" aria-labelledby="st-locked-title">
              <Lock size={36} weight="duotone" aria-hidden="true" />
              <h1 id="st-locked-title" className="st-h2">
                {known ? `“${known.activity.name}” is part of the full course` : "This lesson isn't in the preview"}
              </h1>
              <p>Get the course to unlock every lesson, or keep browsing the free previews.</p>
              <button type="button" className="st-btn st-btn--lg" onClick={() => setCheckout(true)}>
                Get the course · ${PRICE}
              </button>
            </section>
          )}

          {course && activity && isPreview && (
            <article>
              <p className="st-eyebrow">
                Free preview{known ? ` · Chapter ${known.chapterIndex + 1}: ${known.chapter.name}` : ""}
              </p>
              <h1 className="st-preview__title">{activity.name}</h1>
              <ActivityBody
                activity={activity}
                orgUuid={orgUuid}
                courseUuid={course.course_uuid}
                className="st-body"
                onQuiz={(o) => recordQuiz(activityUuid, o.correct, o.total)}
              />
            </article>
          )}
        </div>

        {course && (
          <aside className="st-preview__side">
            <div className="st-buybox">
              <div className="st-buybox__who">
                <Portrait size={44} />
                <span>
                  <strong>{course.name}</strong>
                  <small>by {CREATOR.name}</small>
                </span>
              </div>
              <p>
                The full course has {lessons.length} lessons across {course.chapters.length} chapters.
              </p>
              <button type="button" className="st-btn" onClick={() => setCheckout(true)}>
                Get the course · ${PRICE}
              </button>
            </div>
            <nav aria-labelledby="st-free-title" className="st-freelist">
              <h2 id="st-free-title">Free previews</h2>
              <ul>
                {freeList.map((l) => {
                  const here = l.activity.activity_uuid === activityUuid;
                  return (
                    <li key={l.activity.activity_uuid}>
                      <Link
                        href={previewHref(l.activity)}
                        aria-current={here ? "page" : undefined}
                        className={here ? "is-here" : undefined}
                      >
                        {isDone(l.activity.activity_uuid) ? (
                          <CheckCircle size={18} weight="fill" aria-label="Watched" />
                        ) : (
                          <PlayCircle size={18} aria-hidden="true" />
                        )}
                        {l.activity.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>
        )}
      </main>
      <DemoCheckout open={checkout} onClose={() => setCheckout(false)} />
    </div>
  );
}
