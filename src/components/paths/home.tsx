"use client";

import Link from "next/link";
import { ArrowRight, Plus, Sparkle } from "@phosphor-icons/react";
import { getThumbnailUrl } from "@/lib/api";
import { PathsShell } from "./shell";
import { type LearningPath, type LibCourse, formatMinutes, pathLessons, plural, useLibrary, usePaths } from "./data";

export default function PathsHome() {
  const lib = useLibrary();
  const paths = usePaths(lib.courses.map((c) => c.course));

  return (
    <PathsShell>
      <main id="main" className="pa-page">
        <section className="pa-intro">
          <p className="pa-eyebrow">Learning paths</p>
          <h1 className="pa-title">String courses into a route worth following</h1>
          <p className="pa-lede">
            A path puts several courses in order, adds up the lessons and reading time, and tracks
            progress across all of them. Start from a preset or build your own.
          </p>
          <Link href="/paths/new" className="pa-btn">
            <Plus size={16} weight="bold" aria-hidden="true" /> Build a path
          </Link>
        </section>

        {lib.error ? (
          <div className="pa-empty" role="alert">
            <h2>Courses didn&rsquo;t load</h2>
            <p>We couldn&rsquo;t reach LearnHouse ({lib.error}). Reload to try again.</p>
          </div>
        ) : lib.loading ? (
          <div className="pa-cards" aria-busy="true">
            <div className="pa-card pa-card--skel" />
            <div className="pa-card pa-card--skel" />
          </div>
        ) : (
          <>
            <section aria-labelledby="pa-presets">
              <h2 id="pa-presets" className="pa-h2">
                <Sparkle size={18} weight="fill" aria-hidden="true" /> Presets
              </h2>
              <div className="pa-cards">
                {paths.presets.map((p) => (
                  <PathCard key={p.id} path={p} byUuid={lib.byUuid} orgUuid={lib.orgUuid} done={paths.progress.isDone} />
                ))}
              </div>
            </section>

            <section aria-labelledby="pa-mine" className="pa-mine">
              <h2 id="pa-mine" className="pa-h2">
                Your paths
              </h2>
              {paths.mine.length === 0 ? (
                <div className="pa-empty pa-empty--inline">
                  <p>
                    You haven&rsquo;t built a path yet. Pick courses, put them in order, and Paths
                    works out the total time.
                  </p>
                  <Link href="/paths/new" className="pa-btn pa-btn--ghost">
                    Build your first path
                  </Link>
                </div>
              ) : (
                <div className="pa-cards">
                  {paths.mine
                    .sort((a, b) => b.updatedAt - a.updatedAt)
                    .map((p) => (
                      <PathCard key={p.id} path={p} byUuid={lib.byUuid} orgUuid={lib.orgUuid} done={paths.progress.isDone} />
                    ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </PathsShell>
  );
}

function PathCard({
  path,
  byUuid,
  orgUuid,
  done,
}: {
  path: LearningPath;
  byUuid: Map<string, LibCourse>;
  orgUuid: string;
  done: (uuid: string) => boolean;
}) {
  const courses = path.courses.map((u) => byUuid.get(u)).filter((c): c is LibCourse => !!c);
  const lessons = pathLessons(path, byUuid);
  const ready = courses.every((c) => c.structure);
  const timed = courses.every((c) => c.totalMinutes !== null);
  const minutes = courses.reduce((n, c) => n + (c.totalMinutes ?? 0), 0);
  const finished = lessons.filter((l) => done(l.activity.activity_uuid)).length;
  const pct = lessons.length ? Math.round((finished / lessons.length) * 100) : 0;

  return (
    <article className="pa-card">
      <div className="pa-card__thumbs" aria-hidden="true">
        {courses.slice(0, 4).map((c) => {
          const t = getThumbnailUrl(orgUuid, c.course.course_uuid, c.course.thumbnail_image);
          return t ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={c.course.course_uuid} src={t} alt="" loading="lazy" />
          ) : (
            <span key={c.course.course_uuid} />
          );
        })}
      </div>
      <div className="pa-card__body">
        <h3 className="pa-card__title">
          <Link href={`/paths/${path.id}`}>{path.name}</Link>
        </h3>
        {path.description && <p className="pa-card__desc">{path.description}</p>}
        <ol className="pa-card__route">
          {courses.map((c) => (
            <li key={c.course.course_uuid}>{c.course.name}</li>
          ))}
        </ol>
        <p className="pa-card__meta">
          <span>{plural(courses.length, "course")}</span>
          <span>{ready ? plural(lessons.length, "lesson") : "…"}</span>
          <span>{timed ? formatMinutes(minutes) : "…"}</span>
        </p>
        <div className="pa-meter" aria-label={`${pct}% complete`}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="pa-card__foot">
          <span>{finished ? `${pct}% done` : "Not started"}</span>
          <span className="pa-card__go">
            Open <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </span>
        </p>
      </div>
    </article>
  );
}
