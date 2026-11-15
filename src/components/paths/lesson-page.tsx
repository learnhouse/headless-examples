"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowLeft, ArrowRight, CheckCircle } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { useActivity } from "@/lib/client";
import { PathsShell } from "./shell";
import { pathLessons, useLibrary, usePaths } from "./data";

export default function PathLesson({ pathId, activityUuid }: { pathId: string; activityUuid: string }) {
  const router = useRouter();
  const lib = useLibrary();
  const paths = usePaths(lib.courses.map((c) => c.course));
  const { data: activity, error } = useActivity(activityUuid);
  const path = paths.find(pathId);
  const { isDone, markDone, toggleDone, setLastActivity } = paths.progress;

  const lessons = path ? pathLessons(path, lib.byUuid) : [];
  const idx = lessons.findIndex((l) => l.activity.activity_uuid === activityUuid);
  const here = idx >= 0 ? lessons[idx] : null;
  const prev = idx > 0 ? lessons[idx - 1] : null;
  const next = idx >= 0 ? lessons[idx + 1] ?? null : null;
  const done = lessons.filter((l) => isDone(l.activity.activity_uuid)).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const courseUuid = here?.course.course_uuid;

  useEffect(() => {
    if (courseUuid) setLastActivity(courseUuid, activityUuid);
  }, [courseUuid, activityUuid, setLastActivity]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activityUuid]);

  const loading = lib.loading || (!!path && lessons.length === 0 && !lib.error);

  return (
    <PathsShell>
      <div className="pa-readbar" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <main id="main" className="pa-page pa-reader">
        <Link href={`/paths/${pathId}`} className="pa-back">
          <ArrowLeft size={14} aria-hidden="true" /> {path?.name ?? "Path"}
        </Link>

        {error || lib.error ? (
          <div className="pa-empty" role="alert">
            <h1>This lesson didn&rsquo;t load</h1>
            <p>{error || lib.error}. Try again in a moment.</p>
          </div>
        ) : !lib.loading && !path ? (
          <div className="pa-empty">
            <h1>Path not found</h1>
            <p>It may have been deleted, or it was saved in another browser.</p>
            <Link href="/paths" className="pa-btn">
              Back to paths
            </Link>
          </div>
        ) : !loading && !here ? (
          <div className="pa-empty">
            <h1>This lesson isn&rsquo;t on the path</h1>
            <p>The path may have changed since you opened this link.</p>
            <Link href={`/paths/${pathId}`} className="pa-btn">
              Back to the path
            </Link>
          </div>
        ) : (
          <>
            <header className="pa-reader__head">
              <p className="pa-eyebrow">
                {here ? `${here.course.name} · ${here.chapter.name}` : "Loading…"}
              </p>
              <h1 className="pa-reader__title">{activity?.name ?? here?.activity.name ?? " "}</h1>
              {here && (
                <p className="pa-muted">
                  Lesson {idx + 1} of {lessons.length} on this path · {pct}% done
                </p>
              )}
            </header>
            {activity && here ? (
              <ActivityBody
                activity={activity}
                orgUuid={here.course.org_uuid ?? lib.orgUuid}
                courseUuid={here.course.course_uuid}
                className="pa-lesson-body"
              />
            ) : (
              <div className="pa-reader__skel" aria-busy="true">
                <span />
                <span />
                <span />
                <span className="pa-reader__skel-img" />
              </div>
            )}

            {here && (
              <footer className="pa-reader__foot">
                {isDone(activityUuid) ? (
                  <button type="button" className="pa-btn pa-btn--ghost" onClick={() => toggleDone(activityUuid)}>
                    <CheckCircle size={16} weight="fill" aria-hidden="true" /> Completed
                  </button>
                ) : null}
                <div className="pa-reader__nav">
                  {prev && (
                    <Link href={`/paths/${pathId}/${prev.activity.activity_uuid}`} className="pa-btn pa-btn--ghost">
                      <ArrowLeft size={16} weight="bold" aria-hidden="true" /> Previous
                    </Link>
                  )}
                  <button
                    type="button"
                    className="pa-btn"
                    onClick={() => {
                      markDone(activityUuid);
                      router.push(next ? `/paths/${pathId}/${next.activity.activity_uuid}` : `/paths/${pathId}`);
                    }}
                  >
                    {next ? "Complete and continue" : "Complete the path"}
                    <ArrowRight size={16} weight="bold" aria-hidden="true" />
                  </button>
                </div>
                {next && (
                  <p className="pa-reader__upnext">
                    Up next: {next.activity.name}
                    {next.course.course_uuid !== here.course.course_uuid && ` (starts ${next.course.name})`}
                  </p>
                )}
              </footer>
            )}
          </>
        )}
      </main>
    </PathsShell>
  );
}
