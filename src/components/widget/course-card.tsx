"use client";

import { ArrowRight, BookOpenText, GraduationCap, Stack } from "@phosphor-icons/react";
import { type CourseStructure, authorName, getThumbnailUrl } from "@/lib/api";

export type CardTheme = "light" | "dark";
export type CardLayout = "full" | "compact";
export type CardLink = "reader" | "docs";

export interface CardOptions {
  theme: CardTheme;
  layout: CardLayout;
  link: CardLink;
}

export const DEFAULT_OPTIONS: CardOptions = { theme: "light", layout: "full", link: "reader" };

/** Where "Start course" goes: one of this app's own course frontends. */
export function courseHref(courseUuid: string, link: CardLink): string {
  return `/${link}/${courseUuid}`;
}

export function lessonCount(course: CourseStructure): number {
  return course.chapters.reduce((n, ch) => n + ch.activities.length, 0);
}

const MAX_CHAPTERS = 4;

/**
 * The embeddable course card. Pure presentation: give it a course tree and
 * options. Used inline on the sample article and by the /widget/embed route
 * that the iframe snippet points to.
 */
export default function CourseCard({
  course,
  options,
  target,
}: {
  course: CourseStructure;
  options: CardOptions;
  /** "_top" inside an iframe so the link leaves the embed. */
  target?: string;
}) {
  const { theme, layout, link } = options;
  const thumb = getThumbnailUrl(course.org_uuid || "", course.course_uuid, course.thumbnail_image);
  const lessons = lessonCount(course);
  const chapters = course.chapters;
  const author = course.authors?.[0];
  const full = layout === "full";
  const extra = chapters.length - MAX_CHAPTERS;

  return (
    <article
      className={`wg-card wg-card--${theme} wg-card--${layout}`}
      aria-label={`Course: ${course.name}`}
    >
      <div className="wg-card__media">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" loading="lazy" />
        ) : (
          <span className="wg-card__noimg" aria-hidden="true">
            <BookOpenText size={32} />
          </span>
        )}
      </div>

      <div className="wg-card__body">
        <p className="wg-card__eyebrow">
          <GraduationCap size={14} weight="bold" aria-hidden="true" />
          Online course
        </p>
        <h3 className="wg-card__title">{course.name}</h3>
        {full && course.description && <p className="wg-card__desc">{course.description}</p>}

        <ul className="wg-card__meta">
          <li>
            <Stack size={14} aria-hidden="true" />
            {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"}
          </li>
          <li>
            <BookOpenText size={14} aria-hidden="true" />
            {lessons} {lessons === 1 ? "lesson" : "lessons"}
          </li>
        </ul>

        <div className="wg-card__foot">
          {full && author && <span className="wg-card__by">By {authorName(author)}</span>}
          <a
            className="wg-card__cta"
            href={courseHref(course.course_uuid, link)}
            target={target}
          >
            Start course
            <ArrowRight size={15} weight="bold" aria-hidden="true" />
          </a>
        </div>
      </div>
      {full && chapters.length > 0 && (
        <ol className="wg-card__chapters" aria-label="Chapters">
          {chapters.slice(0, MAX_CHAPTERS).map((ch, i) => (
            <li key={ch.chapter_uuid}>
              <span className="wg-card__num" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="wg-card__chname">{ch.name}</span>
              <span className="wg-card__chcount">
                {ch.activities.length} {ch.activities.length === 1 ? "lesson" : "lessons"}
              </span>
            </li>
          ))}
          {extra > 0 && (
            <li className="wg-card__more">
              + {extra} more {extra === 1 ? "chapter" : "chapters"}
            </li>
          )}
        </ol>
      )}

      <span className="wg-card__powered">Powered by LearnHouse</span>
    </article>
  );
}

export function CourseCardSkeleton({ options }: { options: CardOptions }) {
  return (
    <div
      className={`wg-card wg-card--${options.theme} wg-card--${options.layout} wg-card--loading`}
      aria-busy="true"
      aria-label="Loading course"
    >
      <div className="wg-card__media" />
      <div className="wg-card__body">
        <span className="wg-skel wg-skel--sm" />
        <span className="wg-skel wg-skel--lg" />
        <span className="wg-skel" />
        <span className="wg-skel wg-skel--md" />
      </div>
    </div>
  );
}
