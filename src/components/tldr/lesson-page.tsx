"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { useCourses } from "@/lib/client";
import { useDigests } from "./digest";
import { Loading, Shell, TermChips } from "./ui";

type View = "summary" | "full";

export default function TldrLesson({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const ids = useMemo(() => [courseUuid], [courseUuid]);
  const { digests, error } = useDigests(ids);
  const { data: catalog } = useCourses();
  const digest = digests[0];
  const [view, setView] = useState<View>("summary");
  const [jumpTo, setJumpTo] = useState<string | null>(null);

  // After switching to the full lesson from a summary line, scroll to it.
  useEffect(() => {
    if (view !== "full" || !jumpTo) return;
    const el = document.getElementById(jumpTo);
    if (el) el.scrollIntoView({ block: "start" });
  }, [view, jumpTo]);

  const crumb = { href: `/tldr/${courseUuid}`, label: digest?.course.course.name ?? "Course" };
  if (error)
    return (
      <Shell crumb={crumb}>
        <p className="tl-state">Couldn&apos;t load this lesson: {error}</p>
      </Shell>
    );
  if (!digest)
    return (
      <Shell crumb={crumb}>
        <Loading label="Reading the lesson…" />
      </Shell>
    );

  const i = digest.lessons.findIndex((l) => l.lesson.activityUuid === activityUuid);
  const d = digest.lessons[i];
  if (!d)
    return (
      <Shell crumb={crumb}>
        <p className="tl-state">This lesson isn&apos;t part of the course.</p>
      </Shell>
    );
  const prev = digest.lessons[i - 1];
  const next = digest.lessons[i + 1];
  const pct = d.words ? Math.round((d.summaryWords / d.words) * 100) : 0;

  return (
    <Shell crumb={crumb}>
      <main id="main" className="tl-main tl-main--lesson">
        <p className="tl-kicker">
          {d.lesson.chapterName} · lesson {i + 1} of {digest.lessons.length}
        </p>
        <h1 className="tl-title">{d.lesson.name}</h1>

        <div className="tl-toggle" role="tablist" aria-label="View">
          {(["summary", "full"] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              id={`tl-tab-${v}`}
              aria-selected={view === v}
              aria-controls="tl-panel"
              className={view === v ? "is-on" : ""}
              onClick={() => {
                setJumpTo(null);
                setView(v);
              }}
            >
              {v === "summary" ? "TL;DR" : "Full lesson"}
            </button>
          ))}
        </div>

        <div id="tl-panel" role="tabpanel" aria-labelledby={`tl-tab-${view}`}>
          {view === "summary" ? (
            <section className="tl-card">
              {d.summary.length ? (
                <>
                  <p className="tl-label">
                    {d.summaryWords} of {d.words} words ({pct}%), quoted from the lesson
                  </p>
                  <ol className="tl-points">
                    {d.summary.map((s) => (
                      <li key={s.position}>
                        <p>
                          <span className="tl-hl">{s.text}</span>
                        </p>
                        <button
                          type="button"
                          className="tl-from"
                          onClick={() => {
                            setJumpTo(s.sectionId || null);
                            setView("full");
                          }}
                        >
                          From {s.section ? <q>{s.section}</q> : "the introduction"} · show in lesson
                        </button>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="tl-quizonly">
                  This lesson is practice only ({d.lesson.text.quizzes.length} quiz questions,{" "}
                  {d.lesson.text.cards.length} flashcards), so there&apos;s nothing to summarize. Open the full lesson to
                  try it.
                </p>
              )}
              {d.terms.length > 0 && (
                <div className="tl-card__terms">
                  <p className="tl-label">Key terms</p>
                  <TermChips terms={d.terms} />
                </div>
              )}
            </section>
          ) : d.lesson.detail && catalog ? (
            <ActivityBody
              activity={d.lesson.detail}
              orgUuid={catalog.orgUuid}
              courseUuid={courseUuid}
              className="tl-full"
            />
          ) : (
            <Loading label="Loading the lesson…" />
          )}
        </div>

        <nav className="tl-pager" aria-label="Lessons">
          {prev ? (
            <Link href={`/tldr/${courseUuid}/${prev.lesson.activityUuid}`} className="tl-pager__link">
              <ArrowLeft aria-hidden="true" />
              <span>
                <small>Previous</small>
                {prev.lesson.name}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/tldr/${courseUuid}/${next.lesson.activityUuid}`} className="tl-pager__link tl-pager__link--next">
              <span>
                <small>Next</small>
                {next.lesson.name}
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          ) : (
            <Link href={`/tldr/${courseUuid}`} className="tl-pager__link tl-pager__link--next">
              <span>
                <small>Done</small>
                Back to the course summary
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </nav>
      </main>
    </Shell>
  );
}
