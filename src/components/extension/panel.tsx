"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle,
  Circle,
  MagnifyingGlass,
  PushPin,
  PushPinSlash,
  X,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import ActivityBody from "@/components/lesson/activity-body";
import { flattenCourse } from "@/lib/api";
import { useActivity, useCourse, useCourses, useSearch } from "@/lib/client";
import { useProgress } from "@/lib/progress";

export interface LessonRef {
  courseUuid: string;
  activityUuid?: string;
}

interface Pin {
  courseUuid: string;
  activityUuid: string;
  name: string;
  courseName: string;
}

/** Topics the host page is about; offered as one-tap searches. */
const PAGE_TOPICS = ["learners", "members", "team", "analytics"];

export default function SidekickPanel({ onClose }: { onClose: () => void }) {
  const progress = useProgress("extension");
  const extra = progress.state.extra as { current?: LessonRef; pins?: Pin[] };
  const pins = extra.pins ?? [];
  const [query, setQuery] = useState("");
  const search = useSearch(query);

  const courses = useCourses();
  const orgUuid = courses.data?.orgUuid ?? "";
  const courseUuid = extra.current?.courseUuid ?? courses.data?.courses[0]?.course_uuid ?? null;
  const structure = useCourse(courseUuid);
  const flat = useMemo(() => (structure.data ? flattenCourse(structure.data) : []), [structure.data]);
  const activityUuid = extra.current?.activityUuid ?? flat[0]?.activity.activity_uuid ?? null;
  const activity = useActivity(activityUuid);

  const pos = flat.findIndex((f) => f.activity.activity_uuid === activityUuid);
  const here = pos >= 0 ? flat[pos] : null;
  const prev = pos > 0 ? flat[pos - 1] : null;
  const next = pos >= 0 && pos < flat.length - 1 ? flat[pos + 1] : null;
  const pinned = pins.some((p) => p.activityUuid === activityUuid);
  const done = activityUuid ? progress.isDone(activityUuid) : false;

  const open = (ref: LessonRef) => {
    progress.setExtra("current", ref);
    if (ref.activityUuid) progress.setLastActivity(ref.courseUuid, ref.activityUuid);
    setQuery("");
  };

  const togglePin = () => {
    if (!courseUuid || !activityUuid || !here || !structure.data) return;
    progress.setExtra(
      "pins",
      pinned
        ? pins.filter((p) => p.activityUuid !== activityUuid)
        : [...pins, { courseUuid, activityUuid, name: here.activity.name, courseName: structure.data.name }]
    );
  };

  const searching = query.trim().length >= 2;
  const results = search.data;

  return (
    <aside className="sk-panel" aria-label="Sidekick">
      <header className="sk-panel__head">
        <span className="sk-logo" aria-hidden="true">
          <BookOpenText size={16} weight="fill" />
        </span>
        <div className="sk-panel__title">
          <strong>Sidekick</strong>
          <span>LearnHouse University</span>
        </div>
        <button type="button" className="sk-icon" onClick={onClose} aria-label="Close Sidekick">
          <X size={16} />
        </button>
      </header>

      <div className="sk-search">
        <MagnifyingGlass size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search lessons and courses"
          aria-label="Search lessons and courses"
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
        />
      </div>

      <div className="sk-panel__scroll" key={searching ? "search" : activityUuid ?? "none"}>
        {searching ? (
          <section className="sk-results" aria-live="polite" aria-busy={search.pending}>
            {search.error && <p className="sk-note sk-note--error">Search failed: {search.error}</p>}
            {search.pending && !results && <p className="sk-note">Searching…</p>}
            {results && !search.pending && !results.activities.length && !results.courses.length && (
              <p className="sk-note">Nothing matches “{search.query}”. Try a shorter word.</p>
            )}
            {results && results.activities.length > 0 && (
              <>
                <h3 className="sk-label">Lessons</h3>
                <ul className="sk-list">
                  {results.activities.map((a) => (
                    <li key={a.activity_uuid}>
                      <button type="button" onClick={() => open({ courseUuid: a.course_uuid, activityUuid: a.activity_uuid })}>
                        <strong>{a.name}</strong>
                        <span>
                          {a.course_name} · {a.chapter_name}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {results && results.courses.length > 0 && (
              <>
                <h3 className="sk-label">Courses</h3>
                <ul className="sk-list">
                  {results.courses.map((c) => (
                    <li key={c.course_uuid}>
                      <button type="button" onClick={() => open({ courseUuid: c.course_uuid })}>
                        <strong>{c.name}</strong>
                        <span>Opens the first lesson</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        ) : (
          <>
            <div className="sk-topics">
              <span className="sk-label">Related to this page</span>
              <div>
                {PAGE_TOPICS.map((t) => (
                  <button key={t} type="button" className="sk-chip" onClick={() => setQuery(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {pins.length > 0 && (
              <section className="sk-pins" aria-label="Pinned lessons">
                <span className="sk-label">Pinned</span>
                <ul>
                  {pins.map((p) => (
                    <li key={p.activityUuid} className={p.activityUuid === activityUuid ? "is-current" : ""}>
                      <button
                        type="button"
                        className="sk-pin"
                        onClick={() => open({ courseUuid: p.courseUuid, activityUuid: p.activityUuid })}
                        aria-current={p.activityUuid === activityUuid ? "true" : undefined}
                      >
                        <PushPin size={13} weight="fill" aria-hidden="true" />
                        <span>{p.name}</span>
                        <small>{p.courseName}</small>
                      </button>
                      <button
                        type="button"
                        className="sk-unpin"
                        onClick={() => progress.setExtra("pins", pins.filter((x) => x.activityUuid !== p.activityUuid))}
                        aria-label={`Unpin ${p.name}`}
                      >
                        <X size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="sk-lesson" aria-label="Current lesson">
              {courses.error || structure.error || activity.error ? (
                <p className="sk-note sk-note--error">
                  The lesson could not load: {courses.error || structure.error || activity.error}
                </p>
              ) : !activity.data || !structure.data ? (
                <div className="sk-skel" aria-busy="true" aria-label="Loading lesson">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              ) : (
                <>
                  <div className="sk-lesson__head">
                    <p className="sk-crumb">
                      {structure.data.name}
                      {here && <> · {here.chapter.name}</>}
                    </p>
                    <h2>{activity.data.name}</h2>
                    <div className="sk-lesson__tools">
                      <button
                        type="button"
                        className={`sk-tool${pinned ? " is-on" : ""}`}
                        onClick={togglePin}
                        aria-pressed={pinned}
                      >
                        {pinned ? <PushPinSlash size={14} /> : <PushPin size={14} />}
                        {pinned ? "Unpin" : "Pin lesson"}
                      </button>
                      <button
                        type="button"
                        className={`sk-tool${done ? " is-done" : ""}`}
                        onClick={() => activityUuid && progress.toggleDone(activityUuid)}
                        aria-pressed={done}
                      >
                        {done ? <CheckCircle size={14} weight="fill" /> : <Circle size={14} />}
                        {done ? "Done" : "Mark done"}
                      </button>
                      <span className="sk-pos">
                        {pos + 1} / {flat.length}
                      </span>
                    </div>
                  </div>
                  <ActivityBody
                    activity={activity.data}
                    orgUuid={orgUuid}
                    courseUuid={structure.data.course_uuid}
                    className="sk-body"
                    onQuiz={(o) => activityUuid && progress.recordQuiz(activityUuid, o.correct, o.total)}
                  />
                  <nav className="sk-nav" aria-label="Lesson navigation">
                    <button
                      type="button"
                      disabled={!prev}
                      onClick={() => prev && open({ courseUuid: structure.data!.course_uuid, activityUuid: prev.activity.activity_uuid })}
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>{prev ? prev.activity.name : "Start of course"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!next}
                      onClick={() => next && open({ courseUuid: structure.data!.course_uuid, activityUuid: next.activity.activity_uuid })}
                    >
                      <span>{next ? next.activity.name : "End of course"}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </nav>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
