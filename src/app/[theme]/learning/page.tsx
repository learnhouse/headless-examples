"use client";

import Link from "next/link";
import { type Course, flattenCourse, getThumbnailUrl } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import ThemeShell from "@/components/theme-shell";
import ThemeNav from "@/components/theme-nav";
import { useTheme, useThemeMeta } from "@/components/theme-provider";

function CourseProgress({ course, orgUuid }: { course: Course; orgUuid: string }) {
  const { theme } = useTheme();
  const tree = useCourse(course.course_uuid);
  const { courseProgress, state } = useProgress(theme);
  const lessons = tree.data ? flattenCourse(tree.data) : [];
  const p = courseProgress(lessons.map((l) => l.activity.activity_uuid));
  const quizzes = lessons
    .map((l) => state.quizzes[l.activity.activity_uuid])
    .filter(Boolean);
  const resume = state.lastActivity[course.course_uuid];
  const thumb = getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image);

  return (
    <article className="t-learning__card">
      {thumb ? <img src={thumb} alt="" className="t-learning__thumb" /> : <span className="t-learning__thumb" />}
      <div>
        <div className="t-learning__name">{course.name}</div>
        <div className="t-learning__meta">
          {tree.loading
            ? "Loading progress…"
            : `${p.done} of ${p.total} lessons · ${quizzes.length} quiz${quizzes.length === 1 ? "" : "zes"} taken`}
        </div>
        <div className="t-meter" role="progressbar" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${p.percent}%` }} />
        </div>
        <div className="t-learning__actions">
          {resume && (
            <Link href={`/${theme}/courses/${course.course_uuid}/activity/${resume}`} className="t-pill">
              {p.percent === 100 ? "Review" : "Resume"}
            </Link>
          )}
          <Link href={`/${theme}/courses/${course.course_uuid}`} className="t-pill t-pill--muted">
            Course page
          </Link>
        </div>
      </div>
    </article>
  );
}

// Learner dashboard. Progress lives in the browser (lib/progress.ts):
// API tokens act for the organization, so the headless app owns learner state.
export default function LearningPage() {
  const { theme } = useTheme();
  const meta = useThemeMeta();
  const { data, loading, error } = useCourses();
  const { state, streak, reset } = useProgress(theme);
  const started = (data?.courses || []).filter((c) => state.lastActivity[c.course_uuid]);
  const quizzes = Object.values(state.quizzes);
  const perfect = quizzes.filter((q) => q.correct === q.total).length;

  return (
    <ThemeShell>
      <main className="t-page">
        <header className="t-header">
          <div className="t-header__brand">
            <span className="t-header__logo">{meta.emoji}</span>
            <div>
              <div className="t-header__name">{meta.brandName}</div>
              <div className="t-header__tag">{meta.tagline}</div>
            </div>
          </div>
          <ThemeNav active="learning" />
        </header>

        <section className="t-hero">
          <span className="t-hero__eyebrow">My learning</span>
          <h1 className="t-hero__title">Pick up where you left off</h1>
          <div className="t-hero__stats">
            <div className="t-stat">
              <span className="t-stat__num">{Object.keys(state.completed).length}</span>
              <span className="t-stat__label">lessons done</span>
            </div>
            <div className="t-stat">
              <span className="t-stat__num">{perfect}/{quizzes.length}</span>
              <span className="t-stat__label">perfect quizzes</span>
            </div>
            <div className="t-stat">
              <span className="t-stat__num">{streak}</span>
              <span className="t-stat__label">day streak</span>
            </div>
          </div>
        </section>

        {error && (
          <div className="t-error">
            <strong>Unable to load courses.</strong>
            <span>{error}</span>
          </div>
        )}
        {loading && <div className="t-skeleton" style={{ height: 120, minHeight: 0 }} />}

        {!loading && started.length === 0 && (
          <div className="t-empty">
            <div className="t-empty__icon">{meta.emoji}</div>
            <h3>Nothing started yet</h3>
            <p>Open any course from the catalog and your progress shows up here.</p>
            <Link href={`/${theme}`} className="t-pill">Browse the catalog</Link>
          </div>
        )}

        {started.length > 0 && (
          <>
            <div className="t-learning">
              {started.map((c) => (
                <CourseProgress key={c.course_uuid} course={c} orgUuid={data?.orgUuid || ""} />
              ))}
            </div>
            <p style={{ marginTop: 24, fontSize: 13, opacity: 0.6 }}>
              Progress is stored in this browser.{" "}
              <button type="button" onClick={reset} className="t-linkbtn">
                Reset progress
              </button>
            </p>
          </>
        )}
      </main>
    </ThemeShell>
  );
}
