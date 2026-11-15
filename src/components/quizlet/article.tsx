"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Check, Copy, ListChecks } from "@phosphor-icons/react";
import { flattenCourse, isDoc } from "@/lib/api";
import { useCourse, useCourseContent, useCourses } from "@/lib/client";
import QuizEmbed, { type QuizBlock, lessonQuizzes } from "./quiz-embed";

const noSubscribe = () => () => {};
/** This page's origin, for links and snippets (a placeholder during SSR). */
function useOrigin(fallback = "") {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => fallback);
}


interface Selection {
  courseUuid: string;
  activityUuid: string;
  quizIndex: number;
}

interface QuizOption {
  activityUuid: string;
  activityName: string;
  chapterName: string;
  quizIndex: number;
  quiz: QuizBlock;
}

const DEFAULT_COURSE = "Assess, Grade and Certify";

/** Quizzes found in one course, via its lesson bodies. */
function useCourseQuizzes(courseUuid: string | null) {
  const course = useCourse(courseUuid);
  const content = useCourseContent(courseUuid);
  const options = useMemo<QuizOption[]>(() => {
    if (!course.data || !content.data) return [];
    const out: QuizOption[] = [];
    for (const { activity, chapter } of flattenCourse(course.data)) {
      const detail = content.data[activity.activity_uuid];
      if (!detail || !isDoc(detail.content)) continue;
      lessonQuizzes(detail.content).forEach((quiz, quizIndex) =>
        out.push({
          activityUuid: activity.activity_uuid,
          activityName: activity.name,
          chapterName: chapter.name,
          quizIndex,
          quiz,
        })
      );
    }
    return out;
  }, [course.data, content.data]);
  return { options, loading: course.loading || content.loading, error: course.error || content.error };
}

function Picker({ value, onChange }: { value: Selection | null; onChange: (s: Selection) => void }) {
  const { data, loading: coursesLoading } = useCourses();
  const courses = data?.courses ?? [];
  const [courseUuid, setCourseUuid] = useState<string | null>(null);
  const activeCourse = courseUuid ?? value?.courseUuid ?? null;
  const { options, loading, error } = useCourseQuizzes(activeCourse);

  return (
    <div className="qz-picker">
      <label className="qz-label" htmlFor="qz-course">
        Course
      </label>
      <select
        id="qz-course"
        className="qz-select"
        value={activeCourse ?? ""}
        disabled={coursesLoading}
        onChange={(e) => setCourseUuid(e.target.value)}
      >
        {coursesLoading && <option value="">Loading courses…</option>}
        {courses.map((c) => (
          <option key={c.course_uuid} value={c.course_uuid}>
            {c.name}
          </option>
        ))}
      </select>

      <p className="qz-label" id="qz-quiz-label">
        Quiz {options.length > 0 && <span>{options.length} found</span>}
      </p>
      {loading && <p className="qz-picker__msg">Reading lessons for quizzes…</p>}
      {error && <p className="qz-picker__msg qz-picker__msg--error">Couldn&rsquo;t read this course. {error}</p>}
      {!loading && !error && options.length === 0 && activeCourse && (
        <p className="qz-picker__msg">No quizzes in this course.</p>
      )}
      <div className="qz-options" role="radiogroup" aria-labelledby="qz-quiz-label">
        {options.map((o) => {
          const on =
            value?.activityUuid === o.activityUuid && value.quizIndex === o.quizIndex && value.courseUuid === activeCourse;
          return (
            <button
              key={`${o.activityUuid}-${o.quizIndex}`}
              type="button"
              role="radio"
              aria-checked={on}
              className="qz-option"
              onClick={() =>
                activeCourse && onChange({ courseUuid: activeCourse, activityUuid: o.activityUuid, quizIndex: o.quizIndex })
              }
            >
              <span className="qz-option__chapter">{o.chapterName}</span>
              <span className="qz-option__q">{o.quiz.questions[0].question}</span>
              <span className="qz-option__meta">
                {o.quiz.questions.length} question{o.quiz.questions.length === 1 ? "" : "s"} · {o.activityName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Snippet({ sel }: { sel: Selection }) {
  const origin = useOrigin("https://academy.example.com");
  const [copied, setCopied] = useState(false);
  const code = `<iframe
  src="${origin}/quizlet/embed?course=${sel.courseUuid}&lesson=${sel.activityUuid}&quiz=${sel.quizIndex}"
  title="Quick check"
  width="100%" height="480"
  style="border:0" loading="lazy"></iframe>`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the code is still selectable.
    }
  };

  return (
    <div className="qz-snippet">
      <div className="qz-snippet__bar">
        <span>Embed code</span>
        <button type="button" onClick={copy}>
          {copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function Article() {
  const { data } = useCourses();
  const [sel, setSel] = useState<Selection | null>(null);

  // Start on the first quiz of a course about assessment.
  const defaultCourse =
    data?.courses.find((c) => c.name === DEFAULT_COURSE)?.course_uuid ?? data?.courses[0]?.course_uuid ?? null;
  const { options: defaultOptions } = useCourseQuizzes(sel ? null : defaultCourse);
  const current: Selection | null =
    sel ??
    (defaultCourse && defaultOptions[0]
      ? { courseUuid: defaultCourse, activityUuid: defaultOptions[0].activityUuid, quizIndex: defaultOptions[0].quizIndex }
      : null);

  const quizSlot = current ? (
    <QuizEmbed courseUuid={current.courseUuid} activityUuid={current.activityUuid} quizIndex={current.quizIndex} />
  ) : (
    <div className="qz-card qz-card--placeholder" aria-label="Loading quiz">
      <div className="qz-loading">
        <span />
        <span />
        <span />
      </div>
    </div>
  );

  return (
    <div className="qz-page">
      <header className="qz-mast">
        <a href="#top" className="qz-mast__name">
          The Long Margin
        </a>
        <nav aria-label="Sections">
          <a href="#top">Teaching</a>
          <a href="#top">Workplaces</a>
          <a href="#top">Essays</a>
        </nav>
      </header>

      <div className="qz-layout">
        <article id="top" className="qz-article">
          <p className="qz-kicker">Teaching</p>
          <h1>The three-question habit</h1>
          <p className="qz-dek">
            End-of-course exams tell you who passed. A short check in the middle of the reading tells the reader what
            they actually took in, while there is still time to do something about it.
          </p>
          <p className="qz-byline">
            By Anouk Visser <span aria-hidden="true">·</span> 6 minute read
          </p>

          <div className="qz-body">
            <p>
              Most training teams still put the test at the end. Learners read a module, click through to a final quiz,
              and either pass or go back to the start. It is tidy for reporting, but it arrives too late to help anyone
              learn: by the time the score comes back, the reading is a week old.
            </p>
            <p>
              The alternative is almost embarrassingly small. Put two or three questions right after the idea they test,
              let the reader answer, show the right answer straight away, and move on. No gate, no grade book, no
              certificate. Just a moment where the reader has to pull the idea back out of their head.
            </p>
            <p>
              That act of recalling is the point. Re-reading feels productive, but it mostly builds familiarity. Being
              asked, and getting it slightly wrong, is what makes the second reading stick. Try it yourself on the check
              below, taken straight from a real course.
            </p>

            <div className="qz-embed-slot">{quizSlot}</div>

            <h2>Keep it beside the content</h2>
            <p>
              The checks that work best sit next to what they test. A question about grading belongs under the paragraph
              about grading, not on a separate page three clicks away. That is why the block above lives inside this
              article rather than behind a link: the course owns the questions, the article owns the moment.
            </p>
            <p>
              It also means the questions stay current. When the course author fixes a wrong answer or adds a better
              distractor, every page that embeds the check picks up the change. Nobody has to copy and paste a quiz into
              a CMS again.
            </p>
            <blockquote className="qz-pull">Being asked, and getting it slightly wrong, is what makes the second reading stick.</blockquote>
            <h2>Let people retry</h2>
            <p>
              A check that can be retaken is a learning tool. A check that cannot is an exam. Give readers the retry
              button, show them which answers they missed, and point them to the lesson that covers the gap. The score
              is for them, not for you.
            </p>
            <p>
              None of this replaces a proper assessment when you need one. But for the everyday work of helping people
              remember what they read, three honest questions in the right place do more than a fifty-question final
              ever will.
            </p>
          </div>
        </article>

        <aside className="qz-side" aria-labelledby="qz-side-title">
          <div className="qz-side__inner">
            <h2 id="qz-side-title" className="qz-side__title">
              <ListChecks weight="bold" aria-hidden="true" /> Embedded quiz
            </h2>
            <p className="qz-side__lead">
              Pick any quiz from any course. The article updates in place, and the code below embeds the same block on
              your own pages.
            </p>
            <Picker value={current} onChange={setSel} />
            {current && <Snippet sel={current} />}
          </div>
        </aside>
      </div>
    </div>
  );
}
