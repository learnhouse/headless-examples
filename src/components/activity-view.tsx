"use client";

import { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  type CourseStructure,
  type Activity,
  type Chapter,
  getEmbedUrl,
  getActivityTypeLabel,
} from "@/lib/api";
import { useTheme, useThemeMeta } from "./theme-provider";

interface Flat {
  activity: Activity;
  chapter: Chapter;
  chapterIndex: number;
  globalIndex: number;
}

function flatten(course: CourseStructure): Flat[] {
  const out: Flat[] = [];
  let g = 0;
  course.chapters.forEach((chapter, chapterIndex) => {
    chapter.activities.forEach((activity) => {
      out.push({ activity, chapter, chapterIndex, globalIndex: g });
      g++;
    });
  });
  return out;
}

export default function ActivityView({
  course,
  initialActivityUuid,
}: {
  course: CourseStructure;
  initialActivityUuid: string;
}) {
  const meta = useThemeMeta();
  const { theme } = useTheme();
  const themePrefix = `/${theme}`;
  const [currentUuid, setCurrentUuid] = useState(initialActivityUuid);
  const all = useMemo(() => flatten(course), [course]);

  const idx = all.findIndex((a) => a.activity.activity_uuid === currentUuid);
  const current = all[idx];
  const prev = idx > 0 ? all[idx - 1] : null;
  const next = idx < all.length - 1 ? all[idx + 1] : null;

  const navigateTo = useCallback(
    (uuid: string) => {
      setCurrentUuid(uuid);
      window.history.replaceState(
        null,
        "",
        `${themePrefix}/courses/${course.course_uuid}/activity/${uuid}`
      );
    },
    [course.course_uuid, themePrefix]
  );

  if (!current) {
    return (
      <div className="t-error">
        <strong>Activity not found.</strong>
        <Link href={`${themePrefix}/courses/${course.course_uuid}`} className="t-pill">
          ← Back to course
        </Link>
      </div>
    );
  }

  const embedUrl = getEmbedUrl(
    course.course_uuid,
    current.activity.activity_uuid,
    meta.embedColors
  );

  return (
    <div className="av">
      <nav className="av-breadcrumb">
        <Link href={themePrefix} className="av-breadcrumb__item">
          Courses
        </Link>
        <span className="av-breadcrumb__sep">/</span>
        <Link
          href={`${themePrefix}/courses/${course.course_uuid}`}
          className="av-breadcrumb__item"
        >
          {course.name.length > 28
            ? course.name.slice(0, 28) + "…"
            : course.name}
        </Link>
        <span className="av-breadcrumb__sep">/</span>
        <span className="av-breadcrumb__current">{current.activity.name}</span>
      </nav>

      <div className="av-progress">
        <button
          className="av-progress__arrow"
          disabled={!prev}
          onClick={() => prev && navigateTo(prev.activity.activity_uuid)}
          aria-label="Previous lesson"
        >
          ←
        </button>
        <div className="av-progress__track">
          {all.map((a, i) => {
            const active = i === idx;
            const done = i < idx;
            return (
              <button
                key={a.activity.activity_uuid}
                className={`av-progress__seg ${active ? "is-active" : ""} ${
                  done ? "is-done" : ""
                }`}
                title={a.activity.name}
                onClick={() => navigateTo(a.activity.activity_uuid)}
              />
            );
          })}
        </div>
        <button
          className="av-progress__arrow"
          disabled={!next}
          onClick={() => next && navigateTo(next.activity.activity_uuid)}
          aria-label="Next lesson"
        >
          →
        </button>
      </div>

      <div className="av-header">
        <div className="av-header__label">
          Chapter {current.chapterIndex + 1} · {current.chapter.name} ·{" "}
          {getActivityTypeLabel(current.activity.activity_type)}
        </div>
        <h1 className="av-header__title">{current.activity.name}</h1>
      </div>

      <div className="av-content">
        <aside className="av-sidebar">
          <div className="av-sidebar__label">Contents</div>
          {course.chapters.map((ch, ci) => (
            <div key={ch.chapter_uuid} className="av-sidebar__group">
              <div className="av-sidebar__group-title">
                {ci + 1}. {ch.name}
              </div>
              {ch.activities.map((a) => {
                const active = a.activity_uuid === currentUuid;
                const aIdx = all.findIndex(
                  (x) => x.activity.activity_uuid === a.activity_uuid
                );
                const done = aIdx < idx;
                if (!a.published) {
                  return (
                    <div
                      key={a.activity_uuid}
                      className="av-sidebar__item av-sidebar__item--disabled"
                    >
                      <span className="av-sidebar__check" />
                      <span className="av-sidebar__name">{a.name}</span>
                    </div>
                  );
                }
                return (
                  <button
                    key={a.activity_uuid}
                    className={`av-sidebar__item ${
                      active ? "is-active" : ""
                    } ${done ? "is-done" : ""}`}
                    onClick={() => navigateTo(a.activity_uuid)}
                  >
                    <span className="av-sidebar__check">
                      {done ? "✓" : active ? "●" : "○"}
                    </span>
                    <span className="av-sidebar__name">{a.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <div className="av-embed">
          <iframe
            key={currentUuid}
            src={embedUrl}
            title={current.activity.name}
            width="100%"
            height="100%"
            allowFullScreen
          />
        </div>
      </div>

      <div className="av-bottomnav">
        {prev ? (
          <button
            className="av-bottomnav__btn"
            onClick={() => navigateTo(prev.activity.activity_uuid)}
          >
            <span className="av-bottomnav__label">← Previous</span>
            <span className="av-bottomnav__name">{prev.activity.name}</span>
          </button>
        ) : (
          <span />
        )}
        {next ? (
          <button
            className="av-bottomnav__btn av-bottomnav__btn--next"
            onClick={() => navigateTo(next.activity.activity_uuid)}
          >
            <span className="av-bottomnav__label">Next →</span>
            <span className="av-bottomnav__name">{next.activity.name}</span>
          </button>
        ) : (
          <Link
            href={`${themePrefix}/courses/${course.course_uuid}`}
            className="av-bottomnav__btn av-bottomnav__btn--next"
          >
            <span className="av-bottomnav__label">Finished</span>
            <span className="av-bottomnav__name">Back to course</span>
          </Link>
        )}
      </div>
    </div>
  );
}
