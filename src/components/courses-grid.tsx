"use client";

import { useState } from "react";
import Link from "next/link";
import { type Course, getThumbnailUrl, formatDate, parseTags } from "@/lib/api";
import { useSearch } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { useTheme, useThemeMeta } from "./theme-provider";
import ThemeNav from "./theme-nav";

function AuthorAvatar({ author }: { author: Course["authors"][0] }) {
  const user = author.user;
  const initials = (
    (user.first_name?.[0] || "") + (user.last_name?.[0] || user.username[0])
  ).toUpperCase();
  return (
    <div
      className="t-avatar"
      title={
        user.first_name ? `${user.first_name} ${user.last_name}` : user.username
      }
    >
      {initials}
    </div>
  );
}

function CourseCard({
  course,
  index,
  orgUuid,
  themePrefix,
}: {
  course: Course;
  index: number;
  orgUuid: string;
  themePrefix: string;
}) {
  const thumbUrl = getThumbnailUrl(
    orgUuid,
    course.course_uuid,
    course.thumbnail_image
  );
  const tags = parseTags(course.tags).slice(0, 3);

  const gradient = `t-gradient-${index % 6}`;

  return (
    <Link href={`${themePrefix}/courses/${course.course_uuid}`} className="t-card-link">
      <article className={`t-card t-card--i${index % 4}`}>
        <div className="t-card__thumb">
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt=""
              loading="lazy"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = "none";
                const fallback = target.nextElementSibling as HTMLElement;
                if (fallback) fallback.style.display = "flex";
              }}
            />
          ) : null}
          <div
            className={`t-card__fallback ${gradient}`}
            style={{ display: thumbUrl ? "none" : "flex" }}
          >
            <span>{course.name[0]}</span>
          </div>
          <div className="t-card__badge">
            {course.published ? "LIVE" : "DRAFT"}
          </div>
        </div>

        <div className="t-card__body">
          <h3 className="t-card__title">{course.name}</h3>
          {course.description && (
            <p className="t-card__desc">{course.description}</p>
          )}
          <div className="t-card__footer">
            <div className="t-card__tags">
              {tags.length > 0 ? (
                tags.map((tag) => (
                  <span key={tag} className="t-tag">
                    {tag}
                  </span>
                ))
              ) : (
                <span className="t-card__date">
                  {formatDate(course.creation_date)}
                </span>
              )}
            </div>
            {course.authors.length > 0 && (
              <div className="t-card__authors">
                {course.authors.slice(0, 3).map((a, i) => (
                  <AuthorAvatar key={i} author={a} />
                ))}
              </div>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}

export default function CoursesGrid({
  courses,
  orgUuid,
}: {
  courses: Course[];
  orgUuid: string;
}) {
  const [search, setSearch] = useState("");
  const meta = useThemeMeta();
  const { theme } = useTheme();
  const themePrefix = `/${theme}`;
  const { state, streak } = useProgress(theme);
  const lessons = useSearch(search);
  const resume = courses.filter((c) => state.lastActivity[c.course_uuid]).slice(0, 3);
  const doneCount = Object.keys(state.completed).length;

  const filtered = courses.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.description || "").toLowerCase().includes(search.toLowerCase()) ||
      (c.tags || "").toLowerCase().includes(search.toLowerCase())
  );

  const publishedCount = courses.filter((c) => c.published).length;

  return (
    <>
      <header className="t-header">
        <div className="t-header__brand">
          <span className="t-header__logo">{meta.emoji}</span>
          <div>
            <div className="t-header__name">{meta.brandName}</div>
            <div className="t-header__tag">{meta.tagline}</div>
          </div>
        </div>
        <ThemeNav active="catalog" />
      </header>

      <section className="t-hero">
        <span className="t-hero__eyebrow">Course Catalog</span>
        <h1 className="t-hero__title">{meta.heroTitle}</h1>
        <p className="t-hero__subtitle">{meta.heroSubtitle}</p>
        <div className="t-hero__stats">
          <div className="t-stat">
            <span className="t-stat__num">{courses.length}</span>
            <span className="t-stat__label">courses</span>
          </div>
          <div className="t-stat">
            <span className="t-stat__num">{publishedCount}</span>
            <span className="t-stat__label">live</span>
          </div>
          <div className="t-stat">
            <span className="t-stat__num">{doneCount}</span>
            <span className="t-stat__label">lessons done</span>
          </div>
          {streak > 0 && (
            <div className="t-stat">
              <span className="t-stat__num">{streak}</span>
              <span className="t-stat__label">day streak</span>
            </div>
          )}
        </div>
      </section>

      {resume.length > 0 && !search && (
        <section className="t-resume" aria-label="Continue learning">
          <div className="t-section-label">Continue learning</div>
          <div className="t-resume__list">
            {resume.map((c) => (
              <Link
                key={c.course_uuid}
                href={`${themePrefix}/courses/${c.course_uuid}/activity/${state.lastActivity[c.course_uuid]}`}
                className="t-resume__item"
              >
                <span className="t-resume__name">{c.name}</span>
                <span className="t-resume__cta">Resume →</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="t-search">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          placeholder="Search courses and lessons…"
          aria-label="Search courses and lessons"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {search.trim().length >= 3 && (lessons.data?.activities.length ?? 0) > 0 && (
        <section className="t-lesson-hits" aria-label="Matching lessons">
          <div className="t-section-label">
            Lessons matching “{lessons.query}”
          </div>
          <ul className="t-lesson-hits__list">
            {lessons.data!.activities.map((a) => (
              <li key={a.activity_uuid}>
                <Link
                  href={`${themePrefix}/courses/${a.course_uuid}/activity/${a.activity_uuid}`}
                  className="t-lesson-hit"
                >
                  <span className="t-lesson-hit__name">{a.name}</span>
                  <span className="t-lesson-hit__ctx">
                    {a.course_name} · {a.chapter_name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="t-grid">
        {filtered.length > 0 ? (
          filtered.map((course, i) => (
            <CourseCard
              key={course.course_uuid}
              course={course}
              index={i}
              orgUuid={orgUuid}
              themePrefix={themePrefix}
            />
          ))
        ) : (
          <div className="t-empty">
            <div className="t-empty__icon">{meta.emoji}</div>
            <h3>{search ? "Nothing found" : "No courses yet"}</h3>
            <p>
              {search
                ? `Nothing matches "${search}".`
                : "Courses will appear once they are created."}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
