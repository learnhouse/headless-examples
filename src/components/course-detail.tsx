"use client";

import { useState } from "react";
import Link from "next/link";
import {
  type CourseStructure,
  type Chapter,
  getThumbnailUrl,
  formatDate,
  getActivityTypeLabel,
  parseTags,
} from "@/lib/api";
import { useProgress } from "@/lib/progress";
import { useTheme, useThemeMeta } from "./theme-provider";
import QuestMap from "./themes/quest-map";
import IssueContents from "./themes/issue-contents";
import { PixelStageSelect } from "./themes/pixel-quest";

function ChapterBlock({
  chapter,
  index,
  courseUuid,
  themePrefix,
  isDone,
}: {
  chapter: Chapter;
  index: number;
  courseUuid: string;
  themePrefix: string;
  isDone: (uuid: string) => boolean;
}) {
  const [open, setOpen] = useState(index === 0);
  const total = chapter.activities.length;
  const done = chapter.activities.filter((a) => isDone(a.activity_uuid)).length;

  return (
    <div className="t-chapter">
      <button className="t-chapter__header" onClick={() => setOpen(!open)}>
        <div className="t-chapter__left">
          <div className="t-chapter__num">{index + 1}</div>
          <span className="t-chapter__title">{chapter.name}</span>
        </div>
        <div className="t-chapter__right">
          <span className="t-chapter__count">
            {done > 0 ? `${done}/${total}` : total} {total === 1 ? "lesson" : "lessons"}
          </span>
          <span className={`t-chevron ${open ? "is-open" : ""}`}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </div>
      </button>
      {open && (
        <div className="t-chapter__body">
          {chapter.activities.length > 0 ? (
            chapter.activities.map((a) => {
              const content = (
                <>
                  <span
                    className={`t-activity__dot ${isDone(a.activity_uuid) ? "is-done" : ""}`}
                    aria-label={isDone(a.activity_uuid) ? "Completed" : undefined}
                  />
                  <span className="t-activity__name">{a.name}</span>
                  <span className="t-activity__type">
                    {getActivityTypeLabel(a.activity_type)}
                  </span>
                  {a.published && (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ opacity: 0.5 }}
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  )}
                </>
              );
              return a.published ? (
                <Link
                  key={a.activity_uuid}
                  href={`${themePrefix}/courses/${courseUuid}/activity/${a.activity_uuid}`}
                  className="t-activity t-activity--link"
                >
                  {content}
                </Link>
              ) : (
                <div
                  key={a.activity_uuid}
                  className="t-activity t-activity--unpublished"
                >
                  {content}
                </div>
              );
            })
          ) : (
            <div className="t-activity t-activity--empty">
              No lessons in this chapter yet
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function CourseDetailView({
  course,
}: {
  course: CourseStructure;
}) {
  const meta = useThemeMeta();
  const { theme } = useTheme();
  const themePrefix = `/${theme}`;
  const thumbUrl = getThumbnailUrl(
    course.org_uuid || "",
    course.course_uuid,
    course.thumbnail_image
  );
  const totalActivities = course.chapters.reduce(
    (sum, ch) => sum + ch.activities.length,
    0
  );
  const tags = parseTags(course.tags);
  const { isDone, courseProgress, state } = useProgress(theme);
  const progress = courseProgress(
    course.chapters.flatMap((c) => c.activities.map((a) => a.activity_uuid))
  );
  const resumeUuid = state.lastActivity[course.course_uuid];
  // Second-wave themes draw their own meta markers in CSS, so skip the emoji.
  const plainMeta = ["zine", "blueprint", "pixel", "notebook", "swiss"].includes(theme);
  // `learnings` arrives from the API as a JSON-encoded array of
  // `{id, text, emoji}` objects (legacy installs may use a plain
  // comma-separated string — handle both shapes).
  type Learning = { id?: string; text: string; emoji?: string };
  const learnings: Learning[] = (() => {
    const raw = course.learnings?.trim();
    if (!raw) return [];
    if (raw.startsWith("[") || raw.startsWith("{")) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item): Learning | null => {
              if (typeof item === "string") {
                return item.trim() ? { text: item.trim() } : null;
              }
              if (item && typeof item === "object" && "text" in item) {
                const text = String(item.text ?? "").trim();
                if (!text) return null;
                // A checkmark emoji would double the list's own ✓ marker.
                const emoji =
                  typeof item.emoji === "string" && !/^(✅|✔️?|☑️?|✓)$/u.test(item.emoji.trim())
                    ? item.emoji
                    : undefined;
                return { text, emoji };
              }
              return null;
            })
            .filter((x): x is Learning => x !== null);
        }
      } catch {
        // fall through to CSV parsing below
      }
    }
    return raw
      .split(",")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text) => ({ text }));
  })();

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
          <Link href={themePrefix} className="t-pill">
            ← Catalog
          </Link>
        </div>
      </header>

      <section className="t-detail-hero">
        <Link href={themePrefix} className="t-back">
          ← Back to courses
        </Link>
        <div className="t-detail-hero__badges">
          <span className={`t-badge ${course.published ? "is-live" : ""}`}>
            {course.published ? "● Live" : "○ Draft"}
          </span>
          <span className="t-badge">
            {course.public ? "Public" : "Private"}
          </span>
        </div>
        <h1 className="t-detail-hero__title">{course.name}</h1>
        {course.description && (
          <p className="t-detail-hero__desc">{course.description}</p>
        )}
        <div className="t-detail-hero__meta">
          <span>{plainMeta ? "" : "📅 "}{formatDate(course.creation_date)}</span>
          <span>{plainMeta ? "" : "📚 "}{course.chapters.length} chapters</span>
          <span>{plainMeta ? "" : "▶ "}{totalActivities} lessons</span>
        </div>
      </section>

      <div className="t-detail-layout">
        <div>
          <div className="t-detail-thumb">
            {thumbUrl ? (
              <img
                src={thumbUrl}
                alt={course.name}
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = "none";
                  const fallback = target.nextElementSibling as HTMLElement;
                  if (fallback) fallback.style.display = "flex";
                }}
              />
            ) : null}
            <div
              className="t-detail-thumb__fallback t-gradient-0"
              style={{ display: thumbUrl ? "none" : "flex" }}
            >
              {course.name[0]}
            </div>
          </div>

          {theme === "kids" && <QuestMap course={course} />}
          {theme === "luxe" && <IssueContents course={course} />}
          {theme === "pixel" && <PixelStageSelect course={course} />}

          {course.chapters.length > 0 && theme !== "luxe" && (
            <div className="t-chapters">
              <div className="t-section-label">Course content</div>
              {course.chapters.map((ch, i) => (
                <ChapterBlock
                  key={ch.chapter_uuid}
                  chapter={ch}
                  index={i}
                  courseUuid={course.course_uuid}
                  themePrefix={themePrefix}
                  isDone={isDone}
                />
              ))}
            </div>
          )}

          {course.about && (
            <div className="t-about">
              <div className="t-section-label">About this course</div>
              <p>{course.about}</p>
            </div>
          )}
        </div>

        <aside className="t-sidebar">
          {course.authors.length > 0 && (
            <div className="t-side-card">
              <div className="t-side-card__label">
                {course.authors.length === 1 ? "Instructor" : "Instructors"}
              </div>
              {course.authors.map((author, i) => {
                const user = author.user;
                const name = user.first_name
                  ? `${user.first_name} ${user.last_name}`.trim()
                  : user.username;
                const initials = (
                  (user.first_name?.[0] || "") +
                  (user.last_name?.[0] || user.username[0])
                ).toUpperCase();
                return (
                  <div key={i} className="t-side-author">
                    <div className="t-avatar">{initials}</div>
                    <div>
                      <div className="t-side-author__name">{name}</div>
                      <div className="t-side-author__role">
                        {author.authorship.toLowerCase().replace("_", " ")}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {learnings.length > 0 && (
            <div className="t-side-card">
              <div className="t-side-card__label">What you&apos;ll learn</div>
              <ul className="t-learnings">
                {learnings.map((l, i) => (
                  <li key={l.id ?? i}>
                    {l.emoji && (
                      <span className="t-learnings__emoji" aria-hidden="true">
                        {l.emoji}
                      </span>
                    )}
                    <span>{l.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tags.length > 0 && (
            <div className="t-side-card">
              <div className="t-side-card__label">Tags</div>
              <div className="t-side-tags">
                {tags.map((tag) => (
                  <span key={tag} className="t-tag">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {totalActivities > 0 && (
            <div className="t-side-card">
              <div className="t-side-card__label">Your progress</div>
              <div
                className="t-meter"
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${progress.percent}%` }} />
              </div>
              <div className="t-meter__label">
                {progress.done} of {progress.total} lessons · {progress.percent}%
              </div>
            </div>
          )}

          {(() => {
            const firstActivity = course.chapters
              .flatMap((c) => c.activities)
              .find((a) => a.published);
            if (!firstActivity) {
              return (
                <button className="t-enroll" disabled>
                  No lessons yet
                </button>
              );
            }
            return (
              <Link
                href={`${themePrefix}/courses/${course.course_uuid}/activity/${resumeUuid || firstActivity.activity_uuid}`}
                className="t-enroll"
              >
                {progress.percent === 100
                  ? "Review course →"
                  : resumeUuid
                    ? "Continue learning →"
                    : "Start learning →"}
              </Link>
            );
          })()}
        </aside>
      </div>
    </>
  );
}
