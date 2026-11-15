"use client";

import { ArrowSquareOut, Sliders } from "@phosphor-icons/react";
import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";
import { useCourse, useCourses } from "@/lib/client";
import CodeBlock from "./code-block";
import CourseCard, {
  type CardLayout,
  type CardLink,
  type CardOptions,
  type CardTheme,
  CourseCardSkeleton,
  DEFAULT_OPTIONS,
} from "./course-card";

const noop = () => () => {};
function useOrigin() {
  return useSyncExternalStore(noop, () => window.location.origin, () => "https://your-site.example");
}

/** Suggested iframe height per layout; the card itself is responsive. */
const FRAME_HEIGHT: Record<CardLayout, number> = { full: 500, compact: 190 };

export function embedPath(courseUuid: string, o: CardOptions) {
  const q = new URLSearchParams({ theme: o.theme, layout: o.layout, link: o.link });
  return `/widget/embed/${courseUuid}?${q}`;
}

function iframeSnippet(origin: string, courseUuid: string, courseName: string, o: CardOptions) {
  return `<iframe
  src="${origin}${embedPath(courseUuid, o)}"
  title="Course: ${courseName.replace(/"/g, "&quot;")}"
  width="100%"
  height="${FRAME_HEIGHT[o.layout]}"
  style="border:0; max-width:720px"
  loading="lazy"
></iframe>`;
}

function reactSnippet(courseUuid: string, o: CardOptions) {
  return `import CourseCard from "@/components/widget/course-card";
import { useCourse } from "@/lib/client";

export function CoursePromo() {
  const { data } = useCourse("${courseUuid}");
  if (!data) return null;
  return (
    <CourseCard
      course={data}
      options={{
        theme: "${o.theme}",
        layout: "${o.layout}",
        link: "${o.link}",
      }}
    />
  );
}`;
}

export default function Studio() {
  const courses = useCourses();
  const [picked, setPicked] = useState<string | null>(null);
  const [options, setOptions] = useState<CardOptions>(DEFAULT_OPTIONS);
  const [tab, setTab] = useState<"iframe" | "react">("iframe");
  const origin = useOrigin();

  const list = courses.data?.courses ?? [];
  const courseUuid = picked ?? list[0]?.course_uuid ?? null;
  const course = useCourse(courseUuid);
  const set = <K extends keyof CardOptions>(k: K, v: CardOptions[K]) =>
    setOptions((o) => ({ ...o, [k]: v }));

  let embed: ReactNode;
  if (courses.error || course.error) {
    embed = (
      <div className="wg-embed-error" role="alert">
        The course card could not load: {courses.error || course.error}
      </div>
    );
  } else if (course.data) {
    embed = <CourseCard course={course.data} options={options} />;
  } else {
    embed = <CourseCardSkeleton options={options} />;
  }

  const name = course.data?.name ?? list.find((c) => c.course_uuid === courseUuid)?.name ?? "";

  return (
    <div className="wg-page">
      <BackToDemos className="wg-back" />

      <div className="wg-host">
        <header className="wg-blog-nav">
          <a className="wg-blog-mark" href="#wg-article">
            <span className="wg-blog-mark__dot" aria-hidden="true" />
            The Teaching Desk
          </a>
          <nav aria-label="Blog sections" className="wg-blog-links">
            <span>Essays</span>
            <span>Guides</span>
            <span>Newsletter</span>
          </nav>
        </header>

        <article className="wg-article" id="wg-article">
          <p className="wg-article__kicker">Course design</p>
          <h1 className="wg-article__title">Your first course should be smaller than you think</h1>
          <p className="wg-article__dek">
            The courses that get finished are short, chaptered and checked. Here is what that looks
            like in practice.
          </p>
          <div className="wg-article__byline">
            <span className="wg-avatar" aria-hidden="true">
              MI
            </span>
            <span>
              <strong>Mara Ilves</strong>
              <span className="wg-article__date">Nov 2, 2026 · 5 min read</span>
            </span>
          </div>

          <div className="wg-prose">
            <p>
              Every team that sets out to teach its customers starts with the same plan: one big
              course that covers everything. Six months later the outline is forty lessons long and
              nothing has shipped.
            </p>
            <p>
              The courses that actually get finished look different. They are short, they are split
              into chapters you can complete in one sitting, and each chapter ends with a quick
              check so learners know they got it before moving on.
            </p>
            <p>
              The course below is a good example. It walks through a whole platform in a handful of
              chapters, and most lessons take about a minute to read.
            </p>

            <figure className="wg-embed" aria-label="Embedded course card">
              {embed}
              <figcaption className="wg-embed__cap">
                Embedded with the LearnHouse course card.{" "}
                <a href="#wg-config">Customize this card</a>
              </figcaption>
            </figure>

            <h2>Start with the first hour</h2>
            <p>
              Before you outline anything, write down what a new learner needs to do in their first
              hour. That list is your first chapter. Everything else can wait for version two.
            </p>
            <p>
              Short lessons also age better. When the product changes, you rewrite one screen of
              text instead of re-recording a twenty-minute video.
            </p>
            <h2>End every chapter with a check</h2>
            <p>
              A three-question quiz at the end of a chapter does more than grade. It tells the
              learner what mattered, and it tells you which lesson to rewrite when everybody misses
              the same question.
            </p>
            <p>
              Open the course above and skim one chapter. Then look at your own outline and cut it
              in half.
            </p>
          </div>

          <footer className="wg-article__foot">
            <span className="wg-avatar wg-avatar--lg" aria-hidden="true">
              MI
            </span>
            <p>
              <strong>Mara Ilves</strong> writes about customer education and runs training for a
              small software team. The Teaching Desk is her weekly letter.
            </p>
          </footer>
        </article>
      </div>

      <aside className="wg-config" id="wg-config" aria-labelledby="wg-config-title">
        <div className="wg-config__head">
          <Sliders size={18} aria-hidden="true" />
          <div>
            <h2 id="wg-config-title">Course card</h2>
            <p>Pick a course and a look, then paste the snippet into any page.</p>
          </div>
        </div>

        <div className="wg-field">
          <label htmlFor="wg-course">Course</label>
          <select
            id="wg-course"
            value={courseUuid ?? ""}
            onChange={(e) => setPicked(e.target.value)}
            disabled={!list.length}
          >
            {!list.length && <option value="">{courses.loading ? "Loading courses…" : "No courses"}</option>}
            {list.map((c) => (
              <option key={c.course_uuid} value={c.course_uuid}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <Segmented<CardTheme>
          label="Theme"
          value={options.theme}
          onChange={(v) => set("theme", v)}
          items={[
            ["light", "Light"],
            ["dark", "Dark"],
          ]}
        />
        <Segmented<CardLayout>
          label="Layout"
          value={options.layout}
          onChange={(v) => set("layout", v)}
          items={[
            ["full", "Full"],
            ["compact", "Compact"],
          ]}
        />
        <Segmented<CardLink>
          label="Start course opens"
          value={options.link}
          onChange={(v) => set("link", v)}
          items={[
            ["reader", "Reader"],
            ["docs", "Docs"],
          ]}
        />

        <div className="wg-snippet">
          <div className="wg-tabs" role="tablist" aria-label="Snippet format">
            {(["iframe", "react"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`wg-tab-${t}`}
                aria-selected={tab === t}
                aria-controls="wg-tabpanel"
                className="wg-tab"
                onClick={() => setTab(t)}
              >
                {t === "iframe" ? "Any website" : "React"}
              </button>
            ))}
          </div>
          <div id="wg-tabpanel" role="tabpanel" aria-labelledby={`wg-tab-${tab}`}>
            {courseUuid ? (
              tab === "iframe" ? (
                <CodeBlock wrap label="HTML" code={iframeSnippet(origin, courseUuid, name, options)} />
              ) : (
                <CodeBlock label="TSX" code={reactSnippet(courseUuid, options)} />
              )
            ) : (
              <p className="wg-muted">The snippet appears once the courses load.</p>
            )}
          </div>
          {courseUuid && (
            <a
              className="wg-open"
              href={embedPath(courseUuid, options)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open the embed on its own
              <ArrowSquareOut size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </aside>
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  items: [T, string][];
}) {
  const id = useId();
  return (
    <div className="wg-field">
      <span className="wg-field__label" id={id}>
        {label}
      </span>
      <div className="wg-seg" role="group" aria-labelledby={id}>
        {items.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            className="wg-seg__btn"
            onClick={() => onChange(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
