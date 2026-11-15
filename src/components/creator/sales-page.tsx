"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CaretDown,
  CheckCircle,
  Lock,
  PlayCircle,
  Quotes,
  Sparkle,
  Star,
} from "@phosphor-icons/react";
import {
  docFlipcards,
  docQuizzes,
  getThumbnailUrl,
  isDoc,
  parseLearnings,
  readingMinutes,
  type DocNode,
} from "@/lib/api";
import { useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { CREATOR, DemoCheckout, NS, PRICE, Portrait, previewHref, useOffer } from "./shared";

/** Made-up testimonials, clearly labelled as samples on the page. */
const SAMPLE_REVIEWS = [
  {
    name: "Hana B.",
    role: "Yoga teacher",
    quote: "I'd put off building my course for a year. Two weekends with this and my first module was live.",
  },
  {
    name: "Tomás R.",
    role: "Runs a coding club",
    quote: "The part on activity types changed how I plan lessons. Fewer walls of text, more things to do.",
  },
  {
    name: "Ama O.",
    role: "Bakery owner, teaches online",
    quote: "Short lessons, real screenshots, no fluff. I kept it open in a second tab while I built mine.",
  },
];

function countBlocks(node: DocNode | undefined, type: string): number {
  if (!node) return 0;
  return (node.type === type ? 1 : 0) + (node.content || []).reduce((n, c) => n + countBlocks(c, type), 0);
}

export default function SalesPage() {
  const { course, lessons, previews, orgUuid, loading, error } = useOffer();
  const { data: content } = useCourseContent(course?.course_uuid ?? null);
  const { isDone } = useProgress(NS);
  const [checkout, setCheckout] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const stats = useMemo(() => {
    if (!content) return null;
    const docs = Object.values(content)
      .map((a) => a.content)
      .filter(isDoc);
    return {
      minutes: docs.reduce((n, d) => n + readingMinutes(d), 0),
      videos: docs.reduce((n, d) => n + countBlocks(d, "blockVideo"), 0),
      quizzes: docs.reduce((n, d) => n + docQuizzes(d).length, 0),
      cards: docs.reduce((n, d) => n + docFlipcards(d).length, 0),
    };
  }, [content]);

  const minutesOf = (uuid: string) => {
    const a = content?.[uuid];
    return a && isDoc(a.content) ? readingMinutes(a.content) : null;
  };

  const learnings = parseLearnings(course?.learnings);
  const thumb = course ? getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image) : null;
  const firstPreview = course?.chapters[0]?.activities[0];
  const watched = [...previews].filter((u) => isDone(u)).length;

  const buy = (
    <button type="button" className="st-btn st-btn--lg" onClick={() => setCheckout(true)}>
      Get the course · ${PRICE}
    </button>
  );

  return (
    <div className="st-page">
      <header className="st-nav">
        <Link href="/creator" className="st-wordmark">
          <Sparkle size={20} weight="fill" aria-hidden="true" />
          {CREATOR.studio}
        </Link>
        <nav aria-label="Page sections" className="st-nav__links">
          <a href="#curriculum">Curriculum</a>
          <a href="#reviews">Reviews</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <button type="button" className="st-btn st-btn--sm" onClick={() => setCheckout(true)}>
          Enrol
        </button>
      </header>

      <main id="main">
        {error && (
          <div className="st-wrap">
            <p className="st-state st-state--error" role="alert">
              The course couldn&apos;t load ({error}). Refresh to try again.
            </p>
          </div>
        )}
        {loading && (
          <div className="st-wrap">
            <p className="st-state" role="status">
              <span className="st-spinner" aria-hidden="true" /> Loading the course…
            </p>
          </div>
        )}

        {course && (
          <>
            <section className="st-hero st-wrap" aria-labelledby="st-title">
              <div className="st-hero__copy">
                <p className="st-eyebrow">A self-paced course by {CREATOR.name}</p>
                <h1 id="st-title" className="st-hero__title">
                  {course.name}
                </h1>
                {course.description && <p className="st-hero__lead">{course.description}</p>}
                <div className="st-hero__ctas">
                  {buy}
                  {firstPreview && (
                    <Link className="st-btn st-btn--ghost st-btn--lg" href={previewHref(firstPreview)}>
                      <PlayCircle size={22} weight="fill" aria-hidden="true" /> Watch a free lesson
                    </Link>
                  )}
                </div>
                <dl className="st-stats">
                  <div>
                    <dt>Chapters</dt>
                    <dd>{course.chapters.length}</dd>
                  </div>
                  <div>
                    <dt>Lessons</dt>
                    <dd>{lessons.length}</dd>
                  </div>
                  <div>
                    <dt>Videos</dt>
                    <dd>{stats ? stats.videos : "…"}</dd>
                  </div>
                  <div>
                    <dt>Reading</dt>
                    <dd>{stats ? `${stats.minutes} min` : "…"}</dd>
                  </div>
                </dl>
              </div>

              <div className="st-hero__art">
                <div className="st-cover">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" />
                  ) : (
                    <div className="st-cover__blank" />
                  )}
                </div>
                <figure className="st-creator-card">
                  <Portrait size={56} />
                  <figcaption>
                    <strong>{CREATOR.name}</strong>
                    <span>{CREATOR.role}</span>
                  </figcaption>
                </figure>
              </div>
            </section>

            {learnings.length > 0 && (
              <section className="st-learn" aria-labelledby="st-learn-title">
                <div className="st-wrap">
                  <h2 id="st-learn-title" className="st-h2">
                    What you&apos;ll be able to do
                  </h2>
                  <ul className="st-learn__list">
                    {learnings.map((l) => (
                      <li key={l}>
                        <CheckCircle size={22} weight="fill" aria-hidden="true" />
                        {l}
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            <section id="curriculum" className="st-curriculum st-wrap" aria-labelledby="st-cur-title">
              <div className="st-section-head">
                <h2 id="st-cur-title" className="st-h2">
                  Curriculum
                </h2>
                <p>
                  {course.chapters.length} chapters, {lessons.length} lessons. The first lesson of every chapter is a
                  free preview{watched ? `, and you've watched ${watched} of ${previews.size}` : ""}.
                </p>
              </div>
              <ol className="st-chapters">
                {course.chapters.map((ch, ci) => {
                  const isOpen = open[ch.chapter_uuid] ?? ci === 0;
                  const panel = `st-ch-${ch.chapter_uuid}`;
                  return (
                    <li key={ch.chapter_uuid} className={`st-chapter${isOpen ? " is-open" : ""}`}>
                      <h3 className="st-chapter__h">
                        <button
                          type="button"
                          className="st-chapter__toggle"
                          aria-expanded={isOpen}
                          aria-controls={panel}
                          onClick={() => setOpen((o) => ({ ...o, [ch.chapter_uuid]: !isOpen }))}
                        >
                          <span className="st-chapter__num">{String(ci + 1).padStart(2, "0")}</span>
                          <span className="st-chapter__name">{ch.name}</span>
                          <span className="st-chapter__count">{ch.activities.length} lessons</span>
                          <CaretDown size={18} weight="bold" className="st-chapter__caret" aria-hidden="true" />
                        </button>
                      </h3>
                      <ul id={panel} className="st-lessons" hidden={!isOpen}>
                        {ch.activities.map((a) => {
                          const free = previews.has(a.activity_uuid);
                          const m = minutesOf(a.activity_uuid);
                          return (
                            <li key={a.activity_uuid} className={`st-lesson${free ? " is-free" : ""}`}>
                              {free ? (
                                <Link href={previewHref(a)} className="st-lesson__row">
                                  <PlayCircle size={20} weight="fill" aria-hidden="true" />
                                  <span className="st-lesson__name">{a.name}</span>
                                  <span className="st-pill">{isDone(a.activity_uuid) ? "Watched" : "Free preview"}</span>
                                  {m && <span className="st-lesson__min">{m} min</span>}
                                </Link>
                              ) : (
                                <div className="st-lesson__row">
                                  <Lock size={18} aria-hidden="true" />
                                  <span className="st-lesson__name">{a.name}</span>
                                  <span className="st-sr">Included with the course</span>
                                  {m && <span className="st-lesson__min">{m} min</span>}
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section className="st-about" aria-labelledby="st-about-title">
              <div className="st-wrap st-about__inner">
                <Portrait size={132} />
                <div>
                  <p className="st-eyebrow">Your teacher</p>
                  <h2 id="st-about-title" className="st-h2">
                    Hi, I&apos;m {CREATOR.first}.
                  </h2>
                  <p className="st-about__bio">{CREATOR.bio}</p>
                  <p className="st-fine">{CREATOR.name} is a fictional creator for this demo. The course content is real.</p>
                </div>
              </div>
            </section>

            <section id="reviews" className="st-reviews st-wrap" aria-labelledby="st-rev-title">
              <div className="st-section-head">
                <h2 id="st-rev-title" className="st-h2">
                  What students say
                </h2>
                <p className="st-sample">Sample testimonials, written for this demo</p>
              </div>
              <ul className="st-quotes">
                {SAMPLE_REVIEWS.map((r) => (
                  <li key={r.name} className="st-quote">
                    <span className="st-quote__tag">Sample</span>
                    <Quotes size={28} weight="fill" aria-hidden="true" className="st-quote__mark" />
                    <blockquote>{r.quote}</blockquote>
                    <div className="st-quote__stars" aria-hidden="true">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star key={i} size={14} weight="fill" />
                      ))}
                    </div>
                    <p className="st-quote__who">
                      <strong>{r.name}</strong> {r.role}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section id="pricing" className="st-pricing st-wrap" aria-labelledby="st-price-title">
              <div className="st-price">
                <p className="st-eyebrow">One price, lifetime access</p>
                <h2 id="st-price-title" className="st-price__title">
                  {course.name}
                </h2>
                <p className="st-price__amount">
                  <span className="st-price__currency">$</span>
                  {PRICE}
                  <span className="st-price__note">one-time</span>
                </p>
                <ul className="st-price__list">
                  <li>
                    <CheckCircle size={20} weight="fill" aria-hidden="true" /> {lessons.length} lessons in{" "}
                    {course.chapters.length} chapters
                  </li>
                  {stats && (
                    <>
                      <li>
                        <CheckCircle size={20} weight="fill" aria-hidden="true" /> {stats.videos} video walkthroughs
                      </li>
                      <li>
                        <CheckCircle size={20} weight="fill" aria-hidden="true" /> {stats.quizzes} quiz questions and{" "}
                        {stats.cards} flashcards
                      </li>
                    </>
                  )}
                  <li>
                    <CheckCircle size={20} weight="fill" aria-hidden="true" /> Every future update to the course
                  </li>
                </ul>
                {buy}
                <p className="st-fine">Demo: the button shows a notice. No payment is taken.</p>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="st-footer st-wrap">
        <span>
          © {CREATOR.studio}. Course content from LearnHouse University, served through the LearnHouse API.
        </span>
      </footer>

      <DemoCheckout open={checkout} onClose={() => setCheckout(false)} />
    </div>
  );
}
