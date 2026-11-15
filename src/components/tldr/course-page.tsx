"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, ListChecks } from "@phosphor-icons/react";
import { type LessonDigest, markTerm, useDigests } from "./digest";
import { HowItWorks, Loading, Shell, TermChips } from "./ui";

export default function TldrCourse({ courseUuid }: { courseUuid: string }) {
  const ids = useMemo(() => [courseUuid], [courseUuid]);
  const { digests, error } = useDigests(ids);
  const digest = digests[0];
  const [term, setTerm] = useState<string | null>(null);

  if (error)
    return (
      <Shell crumb={{ href: "/tldr", label: "All courses" }}>
        <p className="tl-state">Couldn&apos;t load this course: {error}</p>
      </Shell>
    );
  if (!digest)
    return (
      <Shell crumb={{ href: "/tldr", label: "All courses" }}>
        <Loading label="Reading every lesson…" />
      </Shell>
    );

  const c = digest.course.course;
  const activeTerm = digest.terms.find((t) => t.key === term) ?? null;
  const matches = (l: LessonDigest) => !activeTerm || l.keys.has(activeTerm.key);
  const total = digest.lessons.reduce((a, l) => a + l.words, 0);
  const short = digest.lessons.reduce((a, l) => a + l.summaryWords, 0);

  const chapters = c.chapters.map((ch, ci) => ({
    name: ch.name,
    lessons: digest.lessons.filter((l) => l.lesson.chapterIndex === ci),
  }));

  return (
    <Shell crumb={{ href: "/tldr", label: "All courses" }}>
      <main id="main" className="tl-main tl-main--course">
        <header className="tl-course-head">
          <p className="tl-kicker">Course summary</p>
          <h1 className="tl-title">{c.name}</h1>
          {c.description && <p className="tl-desc">{c.description}</p>}
          <p className="tl-stats">
            <strong>{digest.lessons.length}</strong> lessons · <strong>{total.toLocaleString()}</strong> words, summarized
            in <strong>{short.toLocaleString()}</strong>
          </p>
          <div className="tl-course-terms">
            <h2 className="tl-label">Key terms in this course</h2>
            <TermChips terms={digest.terms} active={term} onPick={setTerm} counts={digest.termLessons} />
            {activeTerm && (
              <p className="tl-filter" role="status">
                Showing the {digest.termLessons.get(activeTerm.key)} lessons that mention <mark>{activeTerm.label}</mark>.{" "}
                <button type="button" onClick={() => setTerm(null)}>
                  Show all
                </button>
              </p>
            )}
          </div>
          <HowItWorks />
        </header>

        {chapters.map((ch, ci) => {
          const visible = ch.lessons.filter(matches);
          if (!visible.length) return null;
          return (
            <section key={ci} className="tl-chapter" aria-labelledby={`tl-ch-${ci}`}>
              <h2 id={`tl-ch-${ci}`} className="tl-chapter__name">
                <span>{String(ci + 1).padStart(2, "0")}</span> {ch.name}
              </h2>
              <ol className="tl-lessons">
                {visible.map((l) => (
                  <li key={l.lesson.activityUuid} className="tl-lesson">
                    <h3 className="tl-lesson__name">
                      <Link href={`/tldr/${courseUuid}/${l.lesson.activityUuid}`}>{l.lesson.name}</Link>
                    </h3>
                    {l.summary.length ? (
                      <ul className="tl-summary">
                        {l.summary.map((s) => (
                          <li key={s.position}>
                            <span className="tl-hl">
                              {markTerm(s.text, activeTerm?.label ?? null).map((r, i) =>
                                r.hit ? <strong key={i}>{r.text}</strong> : <span key={i}>{r.text}</span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="tl-quizonly">
                        <ListChecks aria-hidden="true" />
                        Practice only: {l.lesson.text.quizzes.length} quiz{" "}
                        {l.lesson.text.quizzes.length === 1 ? "question" : "questions"} and {l.lesson.text.cards.length}{" "}
                        flashcards.
                      </p>
                    )}
                    <div className="tl-lesson__foot">
                      <TermChips terms={l.terms.slice(0, 4)} />
                      <Link href={`/tldr/${courseUuid}/${l.lesson.activityUuid}`} className="tl-open">
                        {l.summary.length ? `${l.summaryWords} of ${l.words} words · Open` : "Open"}{" "}
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </main>
    </Shell>
  );
}
