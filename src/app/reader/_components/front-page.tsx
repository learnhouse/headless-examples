"use client";

import Link from "next/link";
import { useMemo } from "react";
import { type Course, authorName, flattenCourse, getThumbnailUrl } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { Cover, Skel, Thin, useSeen } from "./bits";
import { ArrowRight } from "./icons";
import { TopBar } from "./shell";
import { NS, formatMinutes, plural, useReadAt, useSeriesStats } from "./store";

export default function FrontPage() {
  const { data, error, loading } = useCourses();
  const courses = useMemo(() => data?.courses ?? [], [data]);
  const orgUuid = data?.orgUuid ?? "";

  // Lead with the first series that has artwork; everything else is listed below.
  const featured = courses.find((c) => c.thumbnail_image) ?? courses[0];
  const rest = courses.filter((c) => c !== featured);
  const authors = new Set(courses.flatMap((c) => c.authors.map((a) => a.user.user_uuid))).size;

  return (
    <div className="rd-page">
      <TopBar />
      <Masthead count={loading ? null : courses.length} authors={loading ? null : authors} />

      <main id="main" className="rd-front">
        {error ? (
          <div className="rd-empty" role="alert">
            <h2>The press is stopped</h2>
            <p>We couldn&rsquo;t reach LearnHouse to fetch this edition ({error}). Try again in a moment.</p>
          </div>
        ) : loading ? (
          <FrontSkeleton />
        ) : courses.length === 0 ? (
          <div className="rd-empty">
            <h2>Nothing in print yet</h2>
            <p>Publish a course in LearnHouse and it appears here as an essay series.</p>
          </div>
        ) : (
          <>
            <ContinueReading courses={courses} orgUuid={orgUuid} />
            {featured && <Featured course={featured} orgUuid={orgUuid} />}
            {rest.length > 0 && (
              <section className="rd-section" aria-labelledby="rd-all">
                <div className="rd-section__head">
                  <h2 id="rd-all" className="rd-kicker">
                    All series
                  </h2>
                  <span className="rd-section__count">{plural(courses.length, "series", "series")}</span>
                </div>
                <ol className="rd-list">
                  {rest.map((c, i) => (
                    <SeriesRow key={c.course_uuid} course={c} orgUuid={orgUuid} index={i + 2} />
                  ))}
                </ol>
              </section>
            )}
          </>
        )}
      </main>

      <Colophon />
    </div>
  );
}

function Masthead({ count, authors }: { count: number | null; authors: number | null }) {
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  return (
    <header className="rd-masthead">
      <div className="rd-masthead__meta">
        <span suppressHydrationWarning>{today}</span>
        <span>
          {count === null ? " " : `${plural(count, "series", "series")} · ${plural(authors ?? 0, "writer")}`}
        </span>
      </div>
      <h1 className="rd-masthead__title">
        <Link href="/reader">The Long Read</Link>
      </h1>
      <p className="rd-masthead__tag">Series worth reading slowly</p>
    </header>
  );
}

/* ───────────────────────── Continue reading ───────────────────────── */

function ContinueReading({ courses, orgUuid }: { courses: Course[]; orgUuid: string }) {
  const { state } = useProgress(NS);
  const { readAt } = useReadAt();
  const started = courses
    .filter((c) => state.lastActivity[c.course_uuid])
    .sort((a, b) => (readAt[b.course_uuid] || 0) - (readAt[a.course_uuid] || 0))
    .slice(0, 3);

  if (started.length === 0) return null;
  return (
    <section className="rd-continue" aria-labelledby="rd-continue">
      <h2 id="rd-continue" className="rd-kicker">
        Continue reading
      </h2>
      <ul className="rd-continue__list">
        {started.map((c) => (
          <ContinueCard
            key={c.course_uuid}
            course={c}
            orgUuid={orgUuid}
            activityUuid={state.lastActivity[c.course_uuid]}
          />
        ))}
      </ul>
    </section>
  );
}

function ContinueCard({
  course,
  orgUuid,
  activityUuid,
}: {
  course: Course;
  orgUuid: string;
  activityUuid: string;
}) {
  const { data } = useCourse(course.course_uuid);
  const { courseProgress } = useProgress(NS);
  const flat = data ? flattenCourse(data) : [];
  const at = flat.find((f) => f.activity.activity_uuid === activityUuid);
  const progress = courseProgress(flat.map((f) => f.activity.activity_uuid));

  return (
    <li>
      <Link href={`/reader/${course.course_uuid}/${activityUuid}`} className="rd-continue__card">
        <Cover
          src={getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image)}
          title={course.name}
          className="rd-continue__cover"
        />
        <span className="rd-continue__body">
          <span className="rd-continue__series">{course.name}</span>
          <span className="rd-continue__title">{at ? at.activity.name : <Skel w="70%" />}</span>
          <span className="rd-continue__meta">
            {data ? (
              <>
                Essay {at ? at.index + 1 : "–"} of {flat.length}
                <span aria-hidden="true"> · </span>
                {progress.percent}% read
              </>
            ) : (
              <Skel w="9em" />
            )}
          </span>
          <Thin value={progress.percent} label={`${course.name}: ${progress.percent}% read`} />
        </span>
      </Link>
    </li>
  );
}

/* ───────────────────────── Featured ───────────────────────── */

function Featured({ course, orgUuid }: { course: Course; orgUuid: string }) {
  const stats = useSeriesStats(course.course_uuid, true);
  const byline = course.authors.map(authorName).join(" & ");
  const href = `/reader/${course.course_uuid}`;

  return (
    <article className="rd-featured" aria-labelledby="rd-featured-title">
      <Link href={href} className="rd-featured__art" tabIndex={-1} aria-hidden="true">
        <Cover src={getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image)} title={course.name} eager />
      </Link>
      <div className="rd-featured__text">
        <p className="rd-kicker rd-kicker--accent">Featured series</p>
        <h2 id="rd-featured-title" className="rd-featured__title">
          <Link href={href}>{course.name}</Link>
        </h2>
        {course.description && <p className="rd-featured__dek">{course.description}</p>}
        <p className="rd-byline">
          {byline && (
            <>
              By <span className="rd-byline__name">{byline}</span>
            </>
          )}
        </p>
        <StatsLine stats={stats} />
        <Link href={href} className="rd-button">
          Read the series <ArrowRight size={16} />
        </Link>
      </div>
    </article>
  );
}

function StatsLine({ stats, extra }: { stats: ReturnType<typeof useSeriesStats>; extra?: string }) {
  const ready = stats.essays !== null && (stats.minutes !== null || stats.failed);
  return (
    <p className="rd-stats" aria-busy={!ready}>
      <span>{stats.essays === null ? "— essays" : plural(stats.essays, "essay")}</span>
      <span aria-hidden="true">·</span>
      <span>{stats.minutes === null ? "— min" : `${formatMinutes(stats.minutes)} total`}</span>
      {extra && (
        <>
          <span aria-hidden="true">·</span>
          <span className="rd-stats__extra">{extra}</span>
        </>
      )}
    </p>
  );
}

/* ───────────────────────── Series list ───────────────────────── */

function SeriesRow({ course, orgUuid, index }: { course: Course; orgUuid: string; index: number }) {
  const [ref, seen] = useSeen<HTMLLIElement>();
  const stats = useSeriesStats(course.course_uuid, seen);
  const { courseProgress } = useProgress(NS);
  const uuids = stats.course ? flattenCourse(stats.course).map((f) => f.activity.activity_uuid) : [];
  const progress = courseProgress(uuids);
  const extra =
    progress.done === 0
      ? undefined
      : progress.done === progress.total
        ? "Finished"
        : `${progress.done} of ${progress.total} read`;
  const byline = course.authors.map(authorName).join(" & ");

  return (
    <li ref={ref} className="rd-row">
      <span className="rd-row__num" aria-hidden="true">
        {String(index).padStart(2, "0")}
      </span>
      <div className="rd-row__text">
        <h3 className="rd-row__title">
          <Link href={`/reader/${course.course_uuid}`} className="rd-row__link">
            {course.name}
          </Link>
        </h3>
        {course.description && <p className="rd-row__dek">{course.description}</p>}
        <div className="rd-row__meta">
          {byline && <span className="rd-row__by">By {byline}</span>}
          <StatsLine stats={stats} extra={extra} />
        </div>
      </div>
      <Cover
        src={getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image)}
        title={course.name}
        className="rd-row__cover"
      />
    </li>
  );
}

/* ───────────────────────── Loading / footer ───────────────────────── */

function FrontSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading this edition">
      <div className="rd-featured">
        <div className="rd-featured__art">
          <div className="rd-cover rd-skel" />
        </div>
        <div className="rd-featured__text">
          <Skel w="7em" h="0.75em" />
          <Skel w="90%" h="2.4em" className="rd-skel--gap" />
          <Skel w="65%" h="2.4em" />
          <Skel w="100%" className="rd-skel--gap" />
          <Skel w="80%" />
        </div>
      </div>
      <ol className="rd-list">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="rd-row">
            <span className="rd-row__num" />
            <div className="rd-row__text">
              <Skel w="60%" h="1.4em" />
              <Skel w="90%" className="rd-skel--gap" />
              <Skel w="10em" h="0.8em" className="rd-skel--gap" />
            </div>
            <div className="rd-cover rd-row__cover rd-skel" />
          </li>
        ))}
      </ol>
    </div>
  );
}

function Colophon() {
  const { reset, setExtra, state } = useProgress(NS);
  const read = Object.keys(state.completed).length;
  // Forget what was read, but keep the reader's type and color settings.
  const clear = () => {
    const prefs = state.extra.prefs;
    reset();
    if (prefs) setExtra("prefs", prefs);
  };
  return (
    <footer className="rd-colophon">
      <p>
        <strong>The Long Read</strong> is a reading app built on the LearnHouse API. Every series is a
        LearnHouse course, every essay one of its lessons.
      </p>
      <p>
        Your reading history stays in this browser
        {read > 0 && (
          <>
            {" "}
            ({plural(read, "essay")} read).{" "}
            <button type="button" className="rd-textbtn" onClick={clear}>
              Clear history
            </button>
          </>
        )}
        {read === 0 && "."}
      </p>
    </footer>
  );
}
