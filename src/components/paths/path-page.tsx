"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CaretDown,
  CheckCircle,
  Circle,
  Copy,
  PencilSimple,
  Trash,
} from "@phosphor-icons/react";
import { getThumbnailUrl } from "@/lib/api";
import { PathsShell } from "./shell";
import { type LibCourse, formatMinutes, pathLessons, plural, useLibrary, usePaths } from "./data";

export default function PathPage({ pathId }: { pathId: string }) {
  const router = useRouter();
  const lib = useLibrary();
  const paths = usePaths(lib.courses.map((c) => c.course));
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const path = paths.find(pathId);
  const { isDone } = paths.progress;

  if (lib.error) {
    return (
      <PathsShell>
        <main id="main" className="pa-page">
          <div className="pa-empty" role="alert">
            <h1>This path didn&rsquo;t load</h1>
            <p>We couldn&rsquo;t reach LearnHouse ({lib.error}). Reload to try again.</p>
          </div>
        </main>
      </PathsShell>
    );
  }
  if (lib.loading) {
    return (
      <PathsShell>
        <main id="main" className="pa-page" aria-busy="true">
          <div className="pa-card pa-card--skel" style={{ marginTop: 40 }} />
        </main>
      </PathsShell>
    );
  }
  if (!path) {
    return (
      <PathsShell>
        <main id="main" className="pa-page">
          <div className="pa-empty">
            <h1>Path not found</h1>
            <p>It may have been deleted, or it was saved in another browser.</p>
            <Link href="/paths" className="pa-btn">
              Back to paths
            </Link>
          </div>
        </main>
      </PathsShell>
    );
  }

  const courses = path.courses.map((u) => lib.byUuid.get(u)).filter((c): c is LibCourse => !!c);
  const lessons = pathLessons(path, lib.byUuid);
  const ready = courses.every((c) => c.structure);
  const timed = courses.every((c) => c.totalMinutes !== null);
  const minutes = courses.reduce((n, c) => n + (c.totalMinutes ?? 0), 0);
  const done = lessons.filter((l) => isDone(l.activity.activity_uuid)).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const next = lessons.find((l) => !isDone(l.activity.activity_uuid));
  const minutesLeft = lessons
    .filter((l) => !isDone(l.activity.activity_uuid))
    .reduce((n, l) => n + (lib.byUuid.get(l.course.course_uuid)?.minutes?.[l.activity.activity_uuid] ?? 1), 0);
  const nextCourseIdx = next ? path.courses.indexOf(next.course.course_uuid) : -1;

  return (
    <PathsShell>
      <main id="main" className="pa-page">
        <Link href="/paths" className="pa-back">
          <ArrowLeft size={14} aria-hidden="true" /> All paths
        </Link>

        <section className="pa-hero">
          <div className="pa-hero__text">
            <p className="pa-eyebrow">{path.preset ? "Preset path" : "Your path"}</p>
            <h1 className="pa-title">{path.name}</h1>
            {path.description && <p className="pa-lede">{path.description}</p>}
            <div className="pa-hero__actions">
              {path.preset ? (
                <Link href={`/paths/${path.id}/edit`} className="pa-btn pa-btn--ghost">
                  <Copy size={16} aria-hidden="true" /> Copy and edit
                </Link>
              ) : (
                <>
                  <Link href={`/paths/${path.id}/edit`} className="pa-btn pa-btn--ghost">
                    <PencilSimple size={16} aria-hidden="true" /> Edit path
                  </Link>
                  {confirmDelete ? (
                    <span className="pa-confirm" role="group" aria-label="Confirm delete">
                      Delete this path?
                      <button
                        type="button"
                        className="pa-btn pa-btn--danger pa-btn--small"
                        onClick={() => {
                          paths.remove(path.id);
                          router.push("/paths");
                        }}
                      >
                        Delete
                      </button>
                      <button type="button" className="pa-btn pa-btn--ghost pa-btn--small" onClick={() => setConfirmDelete(false)}>
                        Keep it
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="pa-btn pa-btn--ghost" onClick={() => setConfirmDelete(true)}>
                      <Trash size={16} aria-hidden="true" /> Delete
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="pa-progress">
            <div className="pa-progress__top">
              <span className="pa-progress__pct">{pct}%</span>
              <span className="pa-muted">
                {done} of {ready ? lessons.length : "…"} lessons
              </span>
            </div>
            <div className="pa-meter pa-meter--lg" aria-label={`${pct}% of the path complete`}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <dl className="pa-progress__facts">
              <div>
                <dt>Courses</dt>
                <dd>{courses.length}</dd>
              </div>
              <div>
                <dt>Total time</dt>
                <dd>{timed ? formatMinutes(minutes) : "…"}</dd>
              </div>
              <div>
                <dt>Left</dt>
                <dd>{timed ? formatMinutes(minutesLeft) : "…"}</dd>
              </div>
            </dl>
            {next ? (
              <Link href={`/paths/${path.id}/${next.activity.activity_uuid}`} className="pa-next">
                <span className="pa-next__k">{done ? "Next lesson" : "Start with"}</span>
                <span className="pa-next__v">{next.activity.name}</span>
                <span className="pa-next__s">
                  {next.course.name} · {next.chapter.name}
                </span>
                <ArrowRight size={20} weight="bold" className="pa-next__arrow" aria-hidden="true" />
              </Link>
            ) : ready && lessons.length > 0 ? (
              <p className="pa-finished">
                <CheckCircle size={20} weight="fill" aria-hidden="true" /> Path complete. Every lesson is done.
              </p>
            ) : null}
          </div>
        </section>

        <section aria-labelledby="pa-route-h" className="pa-route">
          <h2 id="pa-route-h" className="pa-h2">
            The route
          </h2>
          <ol className="pa-stations">
            {courses.map((c, i) => {
              const uuid = c.course.course_uuid;
              const acts = c.structure?.chapters.flatMap((ch) => ch.activities) ?? [];
              const d = acts.filter((a) => isDone(a.activity_uuid)).length;
              const p = acts.length ? Math.round((d / acts.length) * 100) : 0;
              const status =
                acts.length && d === acts.length ? "done" : i === nextCourseIdx ? "now" : d > 0 ? "started" : "later";
              const label = { done: "Done", now: "Up next", started: "In progress", later: "Later" }[status];
              const isOpen = open[uuid] ?? status === "now";
              const thumb = getThumbnailUrl(lib.orgUuid, uuid, c.course.thumbnail_image);
              const panel = `pa-st-${uuid}`;
              return (
                <li key={uuid} className={`pa-station is-${status}`}>
                  <span className="pa-station__dot" aria-hidden="true">
                    {status === "done" ? <CheckCircle size={26} weight="fill" /> : <span>{i + 1}</span>}
                  </span>
                  <div className="pa-station__card">
                    <div className="pa-station__head">
                      {thumb && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" loading="lazy" />
                      )}
                      <div className="pa-station__text">
                        <span className={`pa-tag pa-tag--${status}`}>{label}</span>
                        <h3>{c.course.name}</h3>
                        <p className="pa-muted">
                          {c.structure ? plural(c.lessons, "lesson") : "…"}
                          {c.totalMinutes != null && ` · ${formatMinutes(c.totalMinutes)}`} · {d}/{acts.length} done
                        </p>
                        <div className="pa-meter" aria-hidden="true">
                          <span style={{ width: `${p}%` }} />
                        </div>
                      </div>
                    </div>
                    {c.structure && (
                      <>
                        <button
                          type="button"
                          className="pa-station__toggle"
                          aria-expanded={isOpen}
                          aria-controls={panel}
                          onClick={() => setOpen((o) => ({ ...o, [uuid]: !isOpen }))}
                        >
                          {isOpen ? "Hide lessons" : "Show lessons"}
                          <CaretDown size={14} weight="bold" aria-hidden="true" />
                        </button>
                        <div id={panel} hidden={!isOpen} className="pa-station__lessons">
                          {c.structure.chapters.map((ch) => (
                            <div key={ch.chapter_uuid} className="pa-chap">
                              <p className="pa-chap__name">{ch.name}</p>
                              <ul>
                                {ch.activities.map((a) => {
                                  const isD = isDone(a.activity_uuid);
                                  const isNext = next?.activity.activity_uuid === a.activity_uuid;
                                  return (
                                    <li key={a.activity_uuid}>
                                      <Link
                                        href={`/paths/${path.id}/${a.activity_uuid}`}
                                        className={`pa-lesson${isD ? " is-done" : ""}${isNext ? " is-next" : ""}`}
                                      >
                                        {isD ? (
                                          <CheckCircle size={18} weight="fill" aria-hidden="true" />
                                        ) : (
                                          <Circle size={18} aria-hidden="true" />
                                        )}
                                        <span>{a.name}</span>
                                        <span className="pa-sr">{isD ? "(done)" : ""}</span>
                                        {isNext && <span className="pa-lesson__next">Next</span>}
                                        <span className="pa-lesson__min">
                                          {c.minutes?.[a.activity_uuid] ?? 1} min
                                        </span>
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </main>
    </PathsShell>
  );
}
