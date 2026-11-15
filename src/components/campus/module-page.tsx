"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, CheckCircle, Circle, Target } from "@phosphor-icons/react";
import { authorName, parseLearnings, parseTags } from "@/lib/api";
import { useProgress } from "@/lib/progress";
import { KINDS, NS, addDays, currentWeek, getTerms, shortDate, teachingWeeks, toneOf, useCampus } from "./data";
import { Crumbs, Failure, Loading, Meter } from "./shell";

export default function ModulePage({ courseUuid }: { courseUuid: string }) {
  const { data, error, loading, retry } = useCampus();
  const { isDone, toggleDone, courseProgress, state } = useProgress(NS);
  const terms = useMemo(() => getTerms(), []);

  if (loading) return <Loading label="Loading module…" />;
  if (error || !data) return <Failure message={`This module couldn't be loaded. ${error ?? ""}`} onRetry={retry} />;

  const mod = data.modules.find((m) => m.course.course_uuid === courseUuid);
  if (!mod) {
    return (
      <div className="nb-wrap">
        <Failure message="We couldn't find that module in the catalogue." />
        <p className="nb-center">
          <Link href="/campus" className="nb-btn">
            Back to dashboard
          </Link>
        </p>
      </div>
    );
  }

  const { course } = mod;
  const term = terms.find((t) => t.id === mod.termId)!;
  const all = course.chapters.flatMap((c) => c.activities);
  const p = courseProgress(all.map((a) => a.activity_uuid));
  const last = state.lastActivity[course.course_uuid];
  const resume = (last && all.find((a) => a.activity_uuid === last && !isDone(a.activity_uuid))) ||
    all.find((a) => !isDone(a.activity_uuid)) ||
    all[0];
  const learnings = parseLearnings(course.learnings);
  const tags = parseTags(course.tags);
  const convenors = course.authors.map(authorName);
  // Teaching week of the term right now; modules in an upcoming term have none yet.
  const termWeeks = teachingWeeks(data.modules.filter((m) => m.termId === mod.termId));
  const thisWeek = term.id === "current" ? currentWeek(term, termWeeks) : -1;

  return (
    <div className={`nb-module nb-tone-${toneOf(mod)}`}>
      <section className="nb-band">
        <div className="nb-wrap">
          <Crumbs items={[{ href: "/campus", label: "Dashboard" }, { label: mod.code }]} />
          <p className="nb-band__code">
            {mod.code} · {mod.credits} credits · {term.label}
          </p>
          <h1 className="nb-band__title">{course.name}</h1>
          {course.description && <p className="nb-band__desc">{course.description}</p>}
          <div className="nb-band__row">
            {resume && (
              <Link href={`/campus/${course.course_uuid}/${resume.activity_uuid}`} className="nb-btn nb-btn--light">
                {p.done === 0 ? "Start week 1" : p.done === p.total ? "Review module" : "Continue"}
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </Link>
            )}
            <div className="nb-band__progress">
              <span>
                {p.done} of {p.total} lessons · {p.percent}%
              </span>
              <Meter percent={p.percent} label="Module progress" />
            </div>
          </div>
        </div>
      </section>

      <div className="nb-wrap nb-module__grid">
        <section aria-labelledby="nb-weeks-title">
          <h2 id="nb-weeks-title" className="nb-h2">
            Teaching weeks
          </h2>
          {course.chapters.length === 0 ? (
            <p className="nb-empty">No weeks have been published for this module yet.</p>
          ) : (
            <ol className="nb-weeks">
              {course.chapters.map((ch, wi) => {
                const ids = ch.activities.map((a) => a.activity_uuid);
                const wp = courseProgress(ids);
                return (
                  <li key={ch.chapter_uuid} className={`nb-week${wi === thisWeek ? " is-current" : ""}`}>
                    <header className="nb-week__head">
                      <span className="nb-week__num">
                        Week {wi + 1}
                        <small>w/c {shortDate(addDays(term.start, wi * 7))}</small>
                      </span>
                      <h3 className="nb-week__title">{ch.name}</h3>
                      <span className="nb-week__aside">
                        {wi === thisWeek && <span className="nb-pill nb-pill--current">This week</span>}
                        <span className={`nb-week__count${wp.done === wp.total && wp.total ? " is-done" : ""}`}>
                          {wp.done}/{wp.total}
                        </span>
                      </span>
                    </header>
                    {ch.description && <p className="nb-week__desc">{ch.description}</p>}
                    {ch.activities.length === 0 ? (
                      <p className="nb-muted">No lessons this week.</p>
                    ) : (
                      <ul className="nb-lessons">
                        {ch.activities.map((a, li) => {
                          const done = isDone(a.activity_uuid);
                          return (
                            <li key={a.activity_uuid} className={`nb-lesson${done ? " is-done" : ""}`}>
                              <button
                                type="button"
                                className="nb-lesson__check"
                                onClick={() => toggleDone(a.activity_uuid)}
                                aria-pressed={done}
                                aria-label={done ? `Mark "${a.name}" as not complete` : `Mark "${a.name}" as complete`}
                              >
                                {done ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                              </button>
                              <Link href={`/campus/${course.course_uuid}/${a.activity_uuid}`} className="nb-lesson__link">
                                <span className="nb-lesson__kind">{KINDS[li % KINDS.length]}</span>
                                <span className="nb-lesson__name">{a.name}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <aside className="nb-module__side" aria-label="Module information">
          <section className="nb-card">
            <h2 className="nb-h3">Module information</h2>
            <dl className="nb-facts">
              <div>
                <dt>Code</dt>
                <dd>{mod.code}</dd>
              </div>
              <div>
                <dt>Credits</dt>
                <dd>{mod.credits}</dd>
              </div>
              <div>
                <dt>Term</dt>
                <dd>{term.label}</dd>
              </div>
              <div>
                <dt>Teaching</dt>
                <dd>
                  {course.chapters.length} weeks · {all.length} sessions
                </dd>
              </div>
              <div>
                <dt>{convenors.length > 1 ? "Convenors" : "Convenor"}</dt>
                <dd>{convenors.length ? convenors.join(", ") : "Module team"}</dd>
              </div>
            </dl>
          </section>
          {learnings.length > 0 && (
            <section className="nb-card">
              <h2 className="nb-h3">
                <Target size={18} weight="duotone" aria-hidden="true" /> Learning outcomes
              </h2>
              <ol className="nb-outcomes">
                {learnings.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
            </section>
          )}
          {tags.length > 0 && (
            <ul className="nb-tags" aria-label="Topics">
              {tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
