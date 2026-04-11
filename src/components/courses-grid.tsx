"use client";

import { useState } from "react";
import Link from "next/link";
import { type Course, getThumbnailUrl, formatDate } from "@/lib/api";
import { useTheme, useThemeMeta } from "./theme-provider";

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
  const tags = course.tags
    ? course.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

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
        <div className="t-header__nav">
          <span className="t-pill">Catalog</span>
          <span className="t-pill t-pill--muted">My learning</span>
          <span className="t-pill t-pill--muted">Account</span>
        </div>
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
            <span className="t-stat__num">∞</span>
            <span className="t-stat__label">possibilities</span>
          </div>
        </div>
      </section>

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
          placeholder="Search courses…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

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
