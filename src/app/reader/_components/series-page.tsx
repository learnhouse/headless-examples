"use client";

import Link from "next/link";
import {
  type ActivityDetail,
  type CourseStructure,
  authorName,
  flattenCourse,
  formatDate,
  getThumbnailUrl,
  parseLearnings,
} from "@/lib/api";
import { useCourse, useCourseContent } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Cover, Skel, Thin } from "./bits";
import { ArrowRight, Check } from "./icons";
import { TopBar } from "./shell";
import { NS, essayMinutes, formatMinutes, kindLabel, plural, roman, totalMinutes } from "./store";

export default function SeriesPage({ courseUuid }: { courseUuid: string }) {
  const { data: course, error, loading } = useCourse(courseUuid);
  const { data: content, loading: contentLoading } = useCourseContent(courseUuid);

  return (
    <div className="rd-page">
      <TopBar crumb={{ href: "/reader", label: "The Long Read" }} />
      <main id="main" className="rd-series">
        {error ? (
          <div className="rd-empty" role="alert">
            <h1>This series isn&rsquo;t available</h1>
            <p>LearnHouse didn&rsquo;t return it ({error}). It may be unpublished, or the link may be out of date.</p>
            <Link href="/reader" className="rd-button">
              Back to the front page
            </Link>
          </div>
        ) : loading || !course ? (
          <SeriesSkeleton />
        ) : (
          <Series course={course} content={content} contentLoading={contentLoading} />
        )}
      </main>
    </div>
  );
}

function Series({
  course,
  content,
  contentLoading,
}: {
  course: CourseStructure;
  content: Record<string, ActivityDetail> | null;
  contentLoading: boolean;
}) {
  const { state, isDone, courseProgress } = useProgress(NS);
  const flat = flattenCourse(course);
  const progress = courseProgress(flat.map((f) => f.activity.activity_uuid));
  const learnings = parseLearnings(course.learnings);
  const byline = course.authors.map(authorName).join(" & ");
  const orgUuid = course.org_uuid ?? "";
  const minutes = content ? totalMinutes(content) : null;

  const last = state.lastActivity[course.course_uuid];
  const resume = flat.find((f) => f.activity.activity_uuid === last);
  const nextUnread = flat.find((f) => !isDone(f.activity.activity_uuid));
  const target = progress.done > 0 && progress.done < progress.total ? (resume ?? nextUnread) : flat[0];
  const about = course.about && course.about.trim() !== course.description?.trim() ? course.about : null;
  const parts = course.chapters.filter((c) => c.activities.length > 0).length;

  return (
    <>
      <header className="rd-cover-head">
        <p className="rd-kicker rd-kicker--accent">
          {parts > 1 ? `A series in ${parts} parts` : "A series"}
        </p>
        <h1 className="rd-cover-head__title">{course.name}</h1>
        {course.description && <p className="rd-cover-head__dek">{course.description}</p>}
        <p className="rd-byline">
          {byline && (
            <>
              By <span className="rd-byline__name">{byline}</span>
              <span aria-hidden="true"> · </span>
            </>
          )}
          Updated {formatDate(course.update_date)}
        </p>
        <p className="rd-stats" aria-busy={contentLoading}>
          <span>{plural(flat.length, "essay")}</span>
          <span aria-hidden="true">·</span>
          <span>{minutes === null ? "— min" : `${formatMinutes(minutes)} of reading`}</span>
          {progress.done > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="rd-stats__extra">
                {progress.done === progress.total ? "Finished" : `${progress.done} of ${progress.total} read`}
              </span>
            </>
          )}
        </p>
        {progress.done > 0 && <Thin value={progress.percent} label={`${progress.percent}% of the series read`} />}
        {target && (
          <Link href={`/reader/${course.course_uuid}/${target.activity.activity_uuid}`} className="rd-button">
            {progress.done === 0
              ? "Start with essay one"
              : progress.done === progress.total
                ? "Read it again"
                : `Continue: ${target.activity.name}`}
            <ArrowRight size={16} />
          </Link>
        )}
      </header>

      <Cover
        src={getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image)}
        title={course.name}
        className="rd-cover-head__art"
        eager
      />

      <div className="rd-series__cols">
        <div className="rd-series__intro">
          {about && (
            <section aria-labelledby="rd-about">
              <h2 id="rd-about" className="rd-kicker">
                About this series
              </h2>
              <div className="rd-about">
                {about
                  .split(/\n{2,}|\n/)
                  .filter((p) => p.trim())
                  .map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
              </div>
            </section>
          )}
          {learnings.length > 0 && (
            <section aria-labelledby="rd-takeaways">
              <h2 id="rd-takeaways" className="rd-kicker">
                What you&rsquo;ll take away
              </h2>
              <ol className="rd-takeaways">
                {learnings.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <nav className="rd-toc" aria-labelledby="rd-contents">
          <h2 id="rd-contents" className="rd-kicker">
            Contents
          </h2>
          {course.chapters.length === 0 && <p className="rd-toc__empty">No essays have been published yet.</p>}
          {course.chapters.map((chapter, ci) => (
            <section key={chapter.chapter_uuid} className="rd-toc__part">
              <h3 className="rd-toc__part-title">
                <span className="rd-toc__roman">Part {roman(ci + 1)}</span>
                <span aria-hidden="true"> · </span>
                {chapter.name}
              </h3>
              {chapter.activities.length === 0 ? (
                <p className="rd-toc__empty">Nothing in this part yet.</p>
              ) : (
                <ol className="rd-toc__list">
                  {chapter.activities.map((a) => {
                    const n = flat.findIndex((f) => f.activity.activity_uuid === a.activity_uuid) + 1;
                    const done = isDone(a.activity_uuid);
                    const kind = kindLabel(a.activity_type);
                    const mins = essayMinutes(content?.[a.activity_uuid]);
                    return (
                      <li key={a.activity_uuid}>
                        <Link
                          href={`/reader/${course.course_uuid}/${a.activity_uuid}`}
                          className={`rd-toc__item${done ? " is-read" : ""}`}
                        >
                          <span className="rd-toc__num">{n}</span>
                          <span className="rd-toc__name">{a.name}</span>
                          <span className="rd-toc__time">
                            {kind ?? (mins !== null ? `${mins} min` : contentLoading ? <Skel w="2.6em" /> : "—")}
                          </span>
                          <span className="rd-toc__state">
                            {done ? (
                              <>
                                <Check size={15} />
                                <span className="rd-sr">Read</span>
                              </>
                            ) : (
                              <span className="rd-sr">Unread</span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          ))}
        </nav>
      </div>
    </>
  );
}

function SeriesSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading series">
      <div className="rd-cover-head">
        <Skel w="8em" h="0.75em" />
        <Skel w="80%" h="3em" className="rd-skel--gap" />
        <Skel w="60%" h="1.3em" className="rd-skel--gap" />
        <Skel w="14em" h="0.85em" className="rd-skel--gap" />
      </div>
      <div className="rd-cover rd-cover-head__art rd-skel" />
    </div>
  );
}
