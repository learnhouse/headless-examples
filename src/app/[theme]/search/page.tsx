"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getThumbnailUrl } from "@/lib/api";
import { useCourses, useSearch } from "@/lib/client";
import ThemeShell from "@/components/theme-shell";
import ThemeNav from "@/components/theme-nav";
import { useTheme, useThemeMeta } from "@/components/theme-provider";

// Org-wide search: one LearnHouse call returns courses, lessons,
// community discussions and podcasts.
export default function SearchPage() {
  return (
    <Suspense>
      <Search />
    </Suspense>
  );
}

function Search() {
  const { theme } = useTheme();
  const meta = useThemeMeta();
  const initial = useSearchParams().get("q") || "";
  const [query, setQuery] = useState(initial);
  const results = useSearch(query, 250, 20);
  const { data: catalog } = useCourses();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const url = results.query ? `?q=${encodeURIComponent(results.query)}` : "";
    window.history.replaceState(null, "", `/${theme}/search${url}`);
  }, [results.query, theme]);

  const r = results.data;
  const total = r
    ? r.courses.length + r.activities.length + r.discussions.length + r.podcasts.length
    : 0;

  return (
    <ThemeShell>
      <main className="t-page">
        <header className="t-header">
          <div className="t-header__brand">
            <span className="t-header__logo">{meta.emoji}</span>
            <div>
              <div className="t-header__name">{meta.brandName}</div>
              <div className="t-header__tag">{meta.tagline}</div>
            </div>
          </div>
          <ThemeNav active="search" />
        </header>

        <section className="t-hero">
          <span className="t-hero__eyebrow">Search</span>
          <h1 className="t-hero__title">Find anything</h1>
          <p className="t-hero__subtitle">
            Courses, lessons, discussions and podcasts, all from one API call.
          </p>
        </section>

        <div className="t-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            placeholder="Try “quiz”, “certificate” or “podcast”…"
            aria-label="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {results.pending && query.trim().length >= 3 && (
          <div className="t-lesson-hits__list">
            {[1, 2, 3].map((i) => (
              <div key={i} className="t-skeleton" style={{ height: 56, minHeight: 0 }} />
            ))}
          </div>
        )}

        {!results.pending && r && total === 0 && (
          <div className="t-empty">
            <div className="t-empty__icon">{meta.emoji}</div>
            <h3>Nothing found</h3>
            <p>No course, lesson or discussion matches “{results.query}”.</p>
          </div>
        )}

        {results.error && (
          <div className="t-error">
            <strong>Search failed.</strong>
            <span>{results.error}</span>
          </div>
        )}

        {!results.pending && r && total > 0 && (
          <div className="t-learning">
            {r.courses.length > 0 && (
              <section className="t-lesson-hits">
                <div className="t-section-label">Courses · {r.total_courses}</div>
                <ul className="t-lesson-hits__list">
                  {r.courses.map((c) => {
                    const thumb = getThumbnailUrl(catalog?.orgUuid || "", c.course_uuid, c.thumbnail_image);
                    return (
                      <li key={c.course_uuid}>
                        <Link href={`/${theme}/courses/${c.course_uuid}`} className="t-learning__card">
                          {thumb ? <img src={thumb} alt="" className="t-learning__thumb" /> : <span className="t-learning__thumb" />}
                          <span>
                            <span className="t-learning__name">{c.name}</span>
                            {c.description && <span className="t-lesson-hit__ctx" style={{ display: "block" }}>{c.description}</span>}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {r.activities.length > 0 && (
              <section className="t-lesson-hits">
                <div className="t-section-label">Lessons · {r.total_activities}</div>
                <ul className="t-lesson-hits__list">
                  {r.activities.map((a) => (
                    <li key={a.activity_uuid}>
                      <Link href={`/${theme}/courses/${a.course_uuid}/activity/${a.activity_uuid}`} className="t-lesson-hit">
                        <span className="t-lesson-hit__name">{a.name}</span>
                        <span className="t-lesson-hit__ctx">{a.course_name} · {a.chapter_name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {r.discussions.length > 0 && (
              <section className="t-lesson-hits">
                <div className="t-section-label">Community discussions · {r.total_discussions}</div>
                <ul className="t-lesson-hits__list">
                  {r.discussions.map((d) => (
                    <li key={d.discussion_uuid} className="t-lesson-hit">
                      <span className="t-lesson-hit__name">{d.title}</span>
                      <span className="t-lesson-hit__ctx">
                        {d.upvote_count} upvotes{d.label ? ` · ${d.label}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {r.podcasts.length > 0 && (
              <section className="t-lesson-hits">
                <div className="t-section-label">Podcasts · {r.total_podcasts}</div>
                <ul className="t-lesson-hits__list">
                  {r.podcasts.map((p) => (
                    <li key={p.podcast_uuid} className="t-lesson-hit">
                      <span className="t-lesson-hit__name">{p.name}</span>
                      {p.description && <span className="t-lesson-hit__ctx">{p.description}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </main>
    </ThemeShell>
  );
}
