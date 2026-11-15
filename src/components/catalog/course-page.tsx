"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CaretDown,
  Cards,
  Check,
  CheckCircle,
  ClockCountdown,
  Exam,
  Eye,
  ListChecks,
  LockSimple,
  PlayCircle,
  Stack,
  X,
} from "@phosphor-icons/react";
import {
  type Activity,
  type ActivityDetail,
  type Chapter,
  authorName,
  formatDate,
  getThumbnailUrl,
  parseLearnings,
  parseTags,
} from "@/lib/api";
import { useCourse, useCourseContent } from "@/lib/client";
import ActivityBody from "@/components/lesson/activity-body";
import {
  KIND_LABEL,
  type LessonKind,
  formatMinutes,
  lessonKind,
  lessonMinutes,
  plural,
  statsOf,
} from "./data";
import { ShelfShell, useEnrollments } from "./shell";

const KIND_ICON: Record<LessonKind, typeof PlayCircle> = {
  video: PlayCircle,
  practice: ListChecks,
  reading: BookOpenText,
  document: BookOpenText,
  assignment: Exam,
  other: Stack,
};

interface Open {
  activity: Activity;
  chapter: Chapter;
}

export default function CoursePage({ courseUuid }: { courseUuid: string }) {
  const { data: course, error, loading } = useCourse(courseUuid);
  const { data: content } = useCourseContent(courseUuid);
  const { enrolled, enroll, leave, progress } = useEnrollments();
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>({});
  const [preview, setPreview] = useState<Open | null>(null);

  if (error) {
    return (
      <ShelfShell>
        <main id="main" className="sh-course">
          <div className="sh-empty" role="alert">
            <h1>We couldn&rsquo;t open this course</h1>
            <p>{error}. It may have been unpublished, or LearnHouse is busy. Try again in a moment.</p>
            <Link className="sh-btn" href="/catalog">
              Back to all courses
            </Link>
          </div>
        </main>
      </ShelfShell>
    );
  }

  if (loading || !course) {
    return (
      <ShelfShell>
        <main id="main" className="sh-course" aria-busy="true">
          <div className="sh-chero">
            <div className="sh-chero__text">
              <span className="sh-skel" style={{ width: "30%" }} />
              <span className="sh-skel sh-skel--xl" style={{ width: "85%" }} />
              <span className="sh-skel" style={{ width: "95%" }} />
              <span className="sh-skel" style={{ width: "60%" }} />
            </div>
            <div className="sh-chero__media sh-skel-box" />
          </div>
          <p className="sh-sr">Loading course…</p>
        </main>
      </ShelfShell>
    );
  }

  const orgUuid = course.org_uuid ?? "";
  const isEnrolled = !!enrolled[courseUuid];
  const stats = statsOf(course, content);
  const learnings = parseLearnings(course.learnings);
  const tags = parseTags(course.tags);
  const thumb = getThumbnailUrl(orgUuid, courseUuid, course.thumbnail_image);
  const all = course.chapters.flatMap((chapter) => chapter.activities.map((activity) => ({ activity, chapter })));
  const done = progress.courseProgress(all.map((x) => x.activity.activity_uuid));

  // Free previews: the first lesson of every chapter. Enrolling opens everything.
  const canOpen = (chapter: Chapter, activity: Activity) =>
    isEnrolled || chapter.activities[0]?.activity_uuid === activity.activity_uuid;
  const openable = all.filter((x) => canOpen(x.chapter, x.activity));
  const previewCount = course.chapters.filter((c) => c.activities.length).length;

  const allOpen = course.chapters.every((c) => openChapters[c.chapter_uuid]);
  const setAll = (v: boolean) =>
    setOpenChapters(Object.fromEntries(course.chapters.map((c) => [c.chapter_uuid, v])));

  const next = all.find((x) => !progress.isDone(x.activity.activity_uuid)) ?? all[0];

  return (
    <ShelfShell>
      <main id="main" className="sh-course">
        <nav className="sh-crumbs" aria-label="Breadcrumb">
          <Link href="/catalog">
            <ArrowLeft size={14} aria-hidden="true" /> All courses
          </Link>
        </nav>

        <section className="sh-chero">
          <div className="sh-chero__text">
            {tags.length > 0 && (
              <p className="sh-card__tags">
                {tags.slice(0, 5).map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </p>
            )}
            <h1 className="sh-chero__title">{course.name}</h1>
            {course.description && <p className="sh-chero__lede">{course.description}</p>}
            <p className="sh-chero__by">
              By {course.authors.map(authorName).join(", ") || "LearnHouse University"} · Updated{" "}
              {formatDate(course.update_date)}
            </p>
            <ul className="sh-stats">
              <li>
                <strong>{stats.chapters}</strong> chapters
              </li>
              <li>
                <strong>{stats.lessons}</strong> lessons
              </li>
              <li>
                <strong>{content ? formatMinutes(stats.minutes) : "…"}</strong> reading
              </li>
              <li>
                <strong>{content ? stats.videos : "…"}</strong> videos
              </li>
            </ul>
          </div>
          <div className="sh-chero__media">
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="" />
            ) : (
              <div className="sh-skel-box" />
            )}
          </div>
        </section>

        <div className="sh-cbody">
          <div className="sh-cmain">
            {learnings.length > 0 && (
              <section className="sh-panel" aria-labelledby="sh-learn">
                <h2 id="sh-learn" className="sh-h2">
                  What you&rsquo;ll learn
                </h2>
                <ul className="sh-learnings">
                  {learnings.map((l) => (
                    <li key={l}>
                      <Check size={16} weight="bold" aria-hidden="true" />
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {course.about && (
              <section className="sh-about" aria-labelledby="sh-about">
                <h2 id="sh-about" className="sh-h2">
                  About this course
                </h2>
                {course.about.split(/\n+/).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </section>
            )}

            <section className="sh-curriculum" aria-labelledby="sh-curr">
              <div className="sh-curriculum__head">
                <div>
                  <h2 id="sh-curr" className="sh-h2">
                    Curriculum
                  </h2>
                  <p className="sh-muted">
                    {plural(stats.chapters, "chapter")} · {plural(stats.lessons, "lesson")}
                    {content && ` · ${formatMinutes(stats.minutes)}`}
                    {!isEnrolled && ` · ${plural(previewCount, "free preview")}`}
                  </p>
                </div>
                <button type="button" className="sh-textbtn" onClick={() => setAll(!allOpen)}>
                  {allOpen ? "Collapse all" : "Expand all"}
                </button>
              </div>

              <ol className="sh-chapters">
                {course.chapters.map((chapter, ci) => {
                  const open = !!openChapters[chapter.chapter_uuid];
                  const mins = chapter.activities.reduce(
                    (n, a) => n + lessonMinutes(content?.[a.activity_uuid]),
                    0
                  );
                  const panelId = `sh-ch-${chapter.chapter_uuid}`;
                  return (
                    <li key={chapter.chapter_uuid} className={`sh-chapter${open ? " is-open" : ""}`}>
                      <h3 className="sh-chapter__h">
                        <button
                          type="button"
                          className="sh-chapter__toggle"
                          aria-expanded={open}
                          aria-controls={panelId}
                          onClick={() =>
                            setOpenChapters((o) => ({ ...o, [chapter.chapter_uuid]: !open }))
                          }
                        >
                          <span className="sh-chapter__n">{String(ci + 1).padStart(2, "0")}</span>
                          <span className="sh-chapter__name">
                            {chapter.name}
                            {chapter.description && (
                              <span className="sh-chapter__desc">{chapter.description}</span>
                            )}
                          </span>
                          <span className="sh-chapter__meta">
                            {plural(chapter.activities.length, "lesson")}
                            {content && ` · ${mins} min`}
                          </span>
                          <CaretDown size={16} className="sh-chapter__caret" aria-hidden="true" />
                        </button>
                      </h3>
                      <ul className="sh-lessons" id={panelId} hidden={!open}>
                        {chapter.activities.map((activity) => {
                          const detail = content?.[activity.activity_uuid];
                          const kind = lessonKind(activity, detail);
                          const Icon = KIND_ICON[kind];
                          const allowed = canOpen(chapter, activity);
                          const isDone = progress.isDone(activity.activity_uuid);
                          return (
                            <li key={activity.activity_uuid} className="sh-lesson">
                              <span className={`sh-lesson__icon sh-kind--${kind}`} aria-hidden="true">
                                {isDone ? <CheckCircle size={18} weight="fill" /> : <Icon size={18} />}
                              </span>
                              <span className="sh-lesson__name">
                                {activity.name}
                                <span className="sh-lesson__kind">
                                  {content ? KIND_LABEL[kind] : "Lesson"}
                                  {content && ` · ${lessonMinutes(detail)} min`}
                                  {isDone && " · Done"}
                                </span>
                              </span>
                              {allowed ? (
                                <button
                                  type="button"
                                  className="sh-lesson__open"
                                  onClick={() => setPreview({ activity, chapter })}
                                >
                                  <Eye size={15} aria-hidden="true" />
                                  {isEnrolled ? "Open" : "Preview"}
                                  <span className="sh-sr">: {activity.name}</span>
                                </button>
                              ) : (
                                <span className="sh-lesson__locked">
                                  <LockSimple size={14} aria-hidden="true" />
                                  <span className="sh-sr">Locked until you enroll</span>
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>

          <aside className="sh-buy" aria-label="Enrollment">
            <div className="sh-buy__card">
              {isEnrolled ? (
                <>
                  <p className="sh-buy__state">
                    <CheckCircle size={18} weight="fill" aria-hidden="true" /> You&rsquo;re enrolled
                  </p>
                  <div className="sh-meter" aria-label={`${done.percent}% complete`}>
                    <span style={{ width: `${done.percent}%` }} />
                  </div>
                  <p className="sh-muted">
                    {done.done} of {done.total} lessons done
                  </p>
                  <button
                    type="button"
                    className="sh-btn sh-btn--block"
                    onClick={() => next && setPreview(next)}
                  >
                    {done.done ? "Continue" : "Start the first lesson"}
                    <ArrowRight size={16} weight="bold" aria-hidden="true" />
                  </button>
                  <button type="button" className="sh-textbtn sh-buy__leave" onClick={() => leave(courseUuid)}>
                    Leave this course
                  </button>
                </>
              ) : (
                <>
                  <p className="sh-buy__price">
                    Free <span>public course</span>
                  </p>
                  <button type="button" className="sh-btn sh-btn--block" onClick={() => enroll(courseUuid)}>
                    Enroll
                  </button>
                  {openable[0] && (
                    <button
                      type="button"
                      className="sh-btn sh-btn--ghost sh-btn--block"
                      onClick={() => setPreview(openable[0])}
                    >
                      <Eye size={16} aria-hidden="true" /> Preview the first lesson
                    </button>
                  )}
                </>
              )}
              <h2 className="sh-buy__h">This course includes</h2>
              <ul className="sh-includes">
                <li>
                  <Stack size={17} aria-hidden="true" /> {plural(stats.lessons, "lesson")} in{" "}
                  {plural(stats.chapters, "chapter")}
                </li>
                <li>
                  <ClockCountdown size={17} aria-hidden="true" />{" "}
                  {content ? `${formatMinutes(stats.minutes)} of reading` : "Reading time…"}
                </li>
                {content && stats.videos > 0 && (
                  <li>
                    <PlayCircle size={17} aria-hidden="true" /> {plural(stats.videos, "narrated video")}
                  </li>
                )}
                {content && stats.quizQuestions > 0 && (
                  <li>
                    <ListChecks size={17} aria-hidden="true" /> {plural(stats.quizQuestions, "quiz question")}
                  </li>
                )}
                {content && stats.flipcards > 0 && (
                  <li>
                    <Cards size={17} aria-hidden="true" /> {plural(stats.flipcards, "flashcard")}
                  </li>
                )}
              </ul>
            </div>
          </aside>
        </div>
      </main>

      {preview && (
        <PreviewDialog
          key={preview.activity.activity_uuid}
          open={preview}
          detail={content?.[preview.activity.activity_uuid]}
          orgUuid={orgUuid}
          courseUuid={courseUuid}
          enrolled={isEnrolled}
          done={progress.isDone(preview.activity.activity_uuid)}
          onToggleDone={() => progress.toggleDone(preview.activity.activity_uuid)}
          onEnroll={() => enroll(courseUuid)}
          onClose={() => setPreview(null)}
          neighbours={{
            prev: openable[openable.findIndex((x) => x.activity.activity_uuid === preview.activity.activity_uuid) - 1],
            next: openable[openable.findIndex((x) => x.activity.activity_uuid === preview.activity.activity_uuid) + 1],
          }}
          onGo={setPreview}
        />
      )}
    </ShelfShell>
  );
}

function PreviewDialog({
  open,
  detail,
  orgUuid,
  courseUuid,
  enrolled,
  done,
  onToggleDone,
  onEnroll,
  onClose,
  neighbours,
  onGo,
}: {
  open: Open;
  detail?: ActivityDetail;
  orgUuid: string;
  courseUuid: string;
  enrolled: boolean;
  done: boolean;
  onToggleDone: () => void;
  onEnroll: () => void;
  onClose: () => void;
  neighbours: { prev?: Open; next?: Open };
  onGo: (o: Open) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    document.documentElement.classList.add("sh-lock");
    return () => document.documentElement.classList.remove("sh-lock");
  }, []);

  return (
    <dialog
      ref={ref}
      className="sh-modal"
      aria-labelledby="sh-modal-title"
      onClose={onClose}
      onClick={(e) => {
        // Clicking the backdrop (the dialog element itself) closes it.
        if (e.target === e.currentTarget) ref.current?.close();
      }}
    >
      <div className="sh-modal__panel">
        <header className="sh-modal__head">
          <div>
            <p className="sh-eyebrow">
              {enrolled ? open.chapter.name : `Free preview · ${open.chapter.name}`}
            </p>
            <h2 id="sh-modal-title" className="sh-modal__title">
              {open.activity.name}
            </h2>
          </div>
          <button type="button" className="sh-iconbtn" onClick={() => ref.current?.close()} aria-label="Close preview">
            <X size={18} weight="bold" />
          </button>
        </header>
        <div className="sh-modal__body">
          {detail ? (
            <ActivityBody activity={detail} orgUuid={orgUuid} courseUuid={courseUuid} className="sh-lesson-body" />
          ) : (
            <div className="sh-modal__loading" role="status">
              <span className="sh-skel sh-skel--lg" style={{ width: "70%" }} />
              <span className="sh-skel" style={{ width: "100%" }} />
              <span className="sh-skel" style={{ width: "92%" }} />
              <span className="sh-skel-box" style={{ height: 180 }} />
              <span className="sh-sr">Loading lesson…</span>
            </div>
          )}
        </div>
        <footer className="sh-modal__foot">
          {enrolled ? (
            <button type="button" className={`sh-btn${done ? " sh-btn--ghost" : ""}`} onClick={onToggleDone}>
              {done ? (
                <>
                  <CheckCircle size={16} weight="fill" aria-hidden="true" /> Done
                </>
              ) : (
                "Mark as done"
              )}
            </button>
          ) : (
            <button type="button" className="sh-btn" onClick={onEnroll}>
              Enroll to unlock every lesson
            </button>
          )}
          <div className="sh-modal__nav">
            <button
              type="button"
              className="sh-iconbtn"
              disabled={!neighbours.prev}
              onClick={() => neighbours.prev && onGo(neighbours.prev)}
              aria-label={neighbours.prev ? `Previous: ${neighbours.prev.activity.name}` : "No previous lesson"}
            >
              <ArrowLeft size={16} weight="bold" />
            </button>
            <button
              type="button"
              className="sh-iconbtn"
              disabled={!neighbours.next}
              onClick={() => neighbours.next && onGo(neighbours.next)}
              aria-label={neighbours.next ? `Next: ${neighbours.next.activity.name}` : "No next lesson"}
            >
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
