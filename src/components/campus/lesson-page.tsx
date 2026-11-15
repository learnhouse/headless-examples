"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, Circle, Clock, MapPin } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import { flattenCourse, isDoc, readingMinutes } from "@/lib/api";
import { useActivity } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { DAYS, KINDS, NS, SLOTS, addDays, findSession, getTerms, shortDate, toneOf, useCampus } from "./data";
import { Crumbs, Failure, Loading } from "./shell";

export default function LessonPage({ courseUuid, activityUuid }: { courseUuid: string; activityUuid: string }) {
  const { data, error, loading, retry } = useCampus();
  const lesson = useActivity(activityUuid);
  const { isDone, toggleDone, markDone, setLastActivity, recordQuiz } = useProgress(NS);
  const terms = useMemo(() => getTerms(), []);

  useEffect(() => {
    setLastActivity(courseUuid, activityUuid);
  }, [courseUuid, activityUuid, setLastActivity]);

  if (loading) return <Loading label="Loading lesson…" />;
  if (error || !data) return <Failure message={`This lesson couldn't be loaded. ${error ?? ""}`} onRetry={retry} />;

  const mod = data.modules.find((m) => m.course.course_uuid === courseUuid);
  const flat = mod ? flattenCourse(mod.course) : [];
  const pos = flat.findIndex((f) => f.activity.activity_uuid === activityUuid);
  if (!mod || pos < 0) {
    return (
      <div className="nb-wrap">
        <Failure message="We couldn't find that lesson in this module." />
        <p className="nb-center">
          <Link href={mod ? `/campus/${courseUuid}` : "/campus"} className="nb-btn">
            {mod ? "Back to module" : "Back to dashboard"}
          </Link>
        </p>
      </div>
    );
  }

  const here = flat[pos];
  const prev = flat[pos - 1];
  const next = flat[pos + 1];
  const week = here.chapterIndex;
  const lessonIdx = here.chapter.activities.findIndex((a) => a.activity_uuid === activityUuid);
  const kind = KINDS[lessonIdx % KINDS.length];
  const term = terms.find((t) => t.id === mod.termId)!;
  const session = findSession(data.modules, mod, activityUuid);
  const done = isDone(activityUuid);
  const minutes = lesson.data && isDoc(lesson.data.content) ? readingMinutes(lesson.data.content) : null;
  const href = (uuid: string) => `/campus/${courseUuid}/${uuid}`;

  return (
    <div className={`nb-wrap nb-lessonpage nb-tone-${toneOf(mod)}`}>
      <Crumbs
        items={[
          { href: "/campus", label: "Dashboard" },
          { href: `/campus/${courseUuid}`, label: mod.code },
          { label: `Week ${week + 1}` },
        ]}
      />
      <div className="nb-lessonpage__grid">
        <article className="nb-card nb-reader" aria-labelledby="nb-lesson-title">
          <header className="nb-reader__head">
            <p className="nb-reader__eyebrow">
              <span className="nb-reader__chip">{mod.code}</span>
              Week {week + 1} · {kind}
            </p>
            <h1 id="nb-lesson-title" className="nb-reader__title">
              {here.activity.name}
            </h1>
            <p className="nb-reader__meta">
              {session && (
                <span>
                  <Clock size={14} aria-hidden="true" /> {DAYS[session.day]}{" "}
                  {shortDate(addDays(term.start, week * 7 + session.day))}, {SLOTS[session.slot]}
                </span>
              )}
              {session && (
                <span>
                  <MapPin size={14} aria-hidden="true" /> {session.room}
                </span>
              )}
              {minutes && <span>{minutes} min read</span>}
            </p>
          </header>

          {lesson.loading && <Loading label="Loading lesson content…" />}
          {lesson.error && <Failure message={`The lesson content couldn't be loaded. ${lesson.error}`} />}
          {lesson.data && (
            <ActivityBody
              activity={lesson.data}
              orgUuid={data.orgUuid}
              courseUuid={courseUuid}
              className="nb-content"
              onQuiz={(q) => recordQuiz(`${activityUuid}:${q.quizId}`, q.correct, q.total)}
              embedColors={{ bgcolor: "FFFFFF", textcolor: "1C1917", accentcolor: "7F1D1D", bordercolor: "E7E2DC" }}
            />
          )}

          <footer className="nb-reader__foot">
            <button
              type="button"
              className={`nb-btn${done ? " nb-btn--done" : ""}`}
              onClick={() => toggleDone(activityUuid)}
              aria-pressed={done}
            >
              {done ? <CheckCircle size={18} weight="fill" aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
              {done ? "Completed" : "Mark as complete"}
            </button>
            <nav className="nb-pager" aria-label="Lesson navigation">
              {prev ? (
                <Link href={href(prev.activity.activity_uuid)} className="nb-pager__link">
                  <ArrowLeft size={16} aria-hidden="true" />
                  <span>
                    <small>Previous</small>
                    {prev.activity.name}
                  </span>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link
                  href={href(next.activity.activity_uuid)}
                  className="nb-pager__link nb-pager__link--next"
                  onClick={() => markDone(activityUuid)}
                >
                  <span>
                    <small>{next.chapterIndex !== week ? `Week ${next.chapterIndex + 1}` : "Next"}</small>
                    {next.activity.name}
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <Link href={`/campus/${courseUuid}`} className="nb-pager__link nb-pager__link--next">
                  <span>
                    <small>End of module</small>
                    Back to {mod.code}
                  </span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
            </nav>
          </footer>
        </article>

        <aside className="nb-lessonpage__side" aria-label={`Week ${week + 1} outline`}>
          <section className="nb-card">
            <p className="nb-eyebrow">Week {week + 1}</p>
            <h2 className="nb-h3">{here.chapter.name}</h2>
            <ul className="nb-outline">
              {here.chapter.activities.map((a, i) => {
                const d = isDone(a.activity_uuid);
                const current = a.activity_uuid === activityUuid;
                return (
                  <li key={a.activity_uuid}>
                    <Link
                      href={href(a.activity_uuid)}
                      className={`nb-outline__item${current ? " is-current" : ""}${d ? " is-done" : ""}`}
                      aria-current={current ? "page" : undefined}
                    >
                      {d ? (
                        <CheckCircle size={18} weight="fill" aria-label="Completed" />
                      ) : (
                        <Circle size={18} aria-hidden="true" />
                      )}
                      <span>
                        <small>{KINDS[i % KINDS.length]}</small>
                        {a.name}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link href={`/campus/${courseUuid}`} className="nb-textlink">
              All weeks in {mod.code}
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
