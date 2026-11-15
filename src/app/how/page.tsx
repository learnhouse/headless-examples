import Image from "next/image";
import Link from "next/link";
import CopyButton from "@/components/copy-button";
import DemoIcon from "@/components/demo-icon";

/*
 * How: the practical side of LearnHouse Headless: the REST API, lesson JSON
 * and the renderer in this repo, embeds, the official SDK and React/Vue
 * packages, and a ready-made brief to hand to a coding assistant.
 */

const REPO_URL = "https://github.com/learnhouse/headless-examples";
const API_DOCS_URL = "https://docs.learnhouse.app/developers/api";
const SDK_DOCS_URL = "https://docs.learnhouse.app/developers/sdk";
const REACT_DOCS_URL = "https://docs.learnhouse.app/developers/react";
const VUE_DOCS_URL = "https://docs.learnhouse.app/developers/vue";
const SIGNUP_URL = "https://www.learnhouse.app/signup";

export const metadata = {
  title: "How to build on LearnHouse Headless",
  description:
    "Build your own learning platform on LearnHouse: the REST API, rendering lessons in React, embeds, the official SDK and React and Vue packages, and a prompt you can give Claude, Codex or any coding assistant.",
};

const FETCH_EXAMPLE = `// Server-side only: keep the token out of the browser.
const LH = process.env.LEARNHOUSE_API_URL;
const headers = { Authorization: \`Bearer \${process.env.LEARNHOUSE_API_TOKEN}\` };

// Every course in the organization
const courses = await fetch(\`\${LH}/api/v1/courses/org_slug/\${ORG}/page/1/limit/50\`, { headers })
  .then((r) => r.json());

// One course with its chapters and lessons, in a single call
const course = await fetch(\`\${LH}/api/v1/courses/\${courseUuid}/meta\`, { headers })
  .then((r) => r.json());

// A lesson, with its content as JSON
const lesson = await fetch(\`\${LH}/api/v1/activities/\${activityUuid}\`, { headers })
  .then((r) => r.json());`;

const RENDER_EXAMPLE = `import ActivityBody from "@/components/lesson/activity-body";

export function Lesson({ lesson, course }) {
  return (
    <ActivityBody
      activity={lesson}
      orgUuid={course.org_uuid}
      courseUuid={course.course_uuid}
      onQuiz={({ correct, total }) => saveScore(lesson.activity_uuid, correct, total)}
    />
  );
}

/* Style it your way: every element has an lh-* class,
   and the look comes from CSS variables. */
.my-app { --lh-font: "Inter"; --lh-accent: #4f46e5; --lh-radius: 12px; }`;

const SDK_EXAMPLE = `npm install @learnhouse/sdk @learnhouse/react

// On your server: typed API client, token stays out of the browser
import { createClient } from "@learnhouse/sdk";

const lh = createClient({
  baseUrl: process.env.LEARNHOUSE_API_URL,
  token: process.env.LEARNHOUSE_API_TOKEN,
});
const courses = await lh.courses.list(ORG, { limit: 12 });
const activity = await lh.activities.get("activity_...");

// In React: render any activity exactly as LearnHouse does
import { LearnHouseActivity } from "@learnhouse/react";
import "@learnhouse/react/styles.css";

<LearnHouseActivity activity={activity} courseId="course_..." />`;

const EMBED_EXAMPLE = `<iframe
  src="https://your-academy.learnhouse.app/embed/{orgslug}/course/{course_id}/activity/{activity_id}?bgcolor=FFFFFF&textcolor=111111&showlearnhouselogo=false"
  width="100%" height="640" style="border:0" allowfullscreen>
</iframe>`;

const ENDPOINTS: [string, string][] = [
  ["GET /api/v1/courses/org_slug/{slug}/page/{n}/limit/{n}", "Courses in the organization"],
  ["GET /api/v1/courses/{uuid}/meta", "A course with its chapter and lesson tree"],
  ["GET /api/v1/activities/{uuid}", "One lesson, content included"],
  ["GET /api/v1/search/org_slug/{slug}?query=", "Courses, lessons, discussions and podcasts"],
  ["GET /api/v1/certifications/course/{uuid}", "Certificates for a course"],
  ["GET /content/orgs/{org}/…", "Thumbnails, images, video, audio and PDFs"],
];

const PROMPT = `You are building a custom learning platform frontend on top of LearnHouse, used headless through its REST API.

## What to build
<Describe your product here: who it is for, the main screens, the look and feel. Example: "A mobile-first microlearning app for retail staff: today's lesson, a 3-question quiz, a streak.">

## Stack
- Next.js (App Router) + TypeScript. Plain CSS or Tailwind, your choice.
- Environment variables (server only): LEARNHOUSE_API_URL, LEARNHOUSE_API_TOKEN (optional for public courses), LEARNHOUSE_ORG_SLUG.
- Use @learnhouse/sdk (typed API client, createClient({ baseUrl, token })) for API calls and @learnhouse/react (<LearnHouseActivity />) to render lessons. Docs: https://docs.learnhouse.app/developers/sdk and https://docs.learnhouse.app/developers/react

## LearnHouse API (all GET, JSON)
- Courses: {LEARNHOUSE_API_URL}/api/v1/courses/org_slug/{slug}/page/1/limit/50
- Course tree (chapters → activities): /api/v1/courses/{course_uuid}/meta?with_unpublished_activities=false&slim=true
- Lesson with content: /api/v1/activities/{activity_uuid}
- Org-wide search: /api/v1/search/org_slug/{slug}?query={q}&page=1&limit=10
- Files (thumbnails, lesson media): {LEARNHOUSE_API_URL}/content/orgs/{org_uuid}/courses/{course_uuid}/thumbnails/{file}
  Lesson block media: /content/orgs/{org_uuid}/courses/{course_uuid}/activities/{activity_uuid}/dynamic/blocks/{imageBlock|videoBlock|audioBlock}/{block_uuid}/{file_id}.{file_format}
- Auth: send "Authorization: Bearer <token>" from the server only. Never expose the token to the browser: proxy through your own API routes and cache responses (60s is fine).

## Lesson content
- Activities have activity_type: TYPE_DYNAMIC (rich lesson), TYPE_VIDEO, TYPE_DOCUMENT (PDF), TYPE_ASSIGNMENT.
- TYPE_DYNAMIC content is a TipTap/ProseMirror JSON doc: { type: "doc", content: [...] }. Node types include paragraph, heading, bulletList, orderedList, table, codeBlock, blockquote, callout, blockImage, blockVideo, blockAudio, blockQuiz (attrs.questions[] with answers[] and correct flags), flipcard / flipcardGrid, blockMathEquation.
- Render it natively with React components (one per node type) rather than an iframe, so it matches the product's design. Quizzes should be interactive.
- Reference implementation to copy from: ${REPO_URL} (src/components/lesson, src/lib/learnhouse.ts, src/lib/api.ts).

## Learner state
API tokens act for the organization, not a learner. Keep progress, quiz scores and streaks in the app (localStorage for a prototype, your own database for production).

## Quality bar
Responsive down to 375px, keyboard accessible, real loading/empty/error states, no placeholder text: use the real courses from the API.`;

const STARTER = `git clone ${REPO_URL}
cd headless-examples && bun install
cp .env.example .env.local   # set LEARNHOUSE_API_URL and LEARNHOUSE_ORG_SLUG
bun dev --port 3100`;

function Code({ code, label }: { code: string; label: string }) {
  return (
    <div className="hw-code">
      <div className="hw-code__bar">
        <span>{label}</span>
        <CopyButton text={code} className="hw-code__copy" />
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function HowPage() {
  return (
    <div className="pt">
      <header className="pt-nav">
        <Link href="/" className="pt-nav__brand">
          <Image src="/learnhouse-dark.svg" alt="LearnHouse" width={118} height={21} priority />
          <span className="pt-nav__product">Headless</span>
        </Link>
        <nav className="pt-nav__links" aria-label="Main">
          <Link href="/#demos">Demos</Link>
          <Link href="/how" aria-current="page">
            How
          </Link>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href={SIGNUP_URL} className="pt-nav__cta">
            Start building
          </a>
        </nav>
      </header>

      <main>
        <section className="pt-hero hw-hero">
          <h1>How to build it.</h1>
          <p className="pt-hero__lede">
            Write your courses in LearnHouse, pull them through the API and build any interface you want around them.
            Or describe what you want to a coding assistant and let it do the typing.
          </p>
          <nav className="hw-toc" aria-label="On this page">
            <a href="#api">The API</a>
            <a href="#render">Render lessons</a>
            <a href="#embed">Embeds</a>
            <a href="#sdk">SDK</a>
            <a href="#ai">Build it with AI</a>
          </nav>
        </section>

        <section id="api" className="hw-block">
          <div className="hw-block__head">
            <DemoIcon name="BracketsCurly" color="#2563EB" size={26} />
            <h2>The API</h2>
            <span className="hw-badge hw-badge--live">Available</span>
          </div>
          <p className="hw-lede">
            Everything the 50 demos show comes from a handful of read endpoints. Public courses need no token. For
            private content, create an API token in your organization settings (Pro plan) and send it from your
            server.
          </p>
          <div className="hw-table" role="table" aria-label="Endpoints">
            {ENDPOINTS.map(([path, what]) => (
              <div key={path} role="row" className="hw-table__row">
                <code role="cell">{path}</code>
                <span role="cell">{what}</span>
              </div>
            ))}
          </div>
          <Code code={FETCH_EXAMPLE} label="Fetching courses and lessons" />
          <p className="hw-note">
            Full reference: <a href={API_DOCS_URL}>docs.learnhouse.app</a>. Every endpoint, parameter and response is
            also listed in the interactive docs at <code>/docs</code> on a development instance.
          </p>
        </section>

        <section id="render" className="hw-block">
          <div className="hw-block__head">
            <DemoIcon name="Cards" color="#16A34A" size={26} />
            <h2>Render lessons in React</h2>
            <span className="hw-badge hw-badge--live">In this repo</span>
          </div>
          <p className="hw-lede">
            Lessons arrive as structured JSON: headings, text, images, video, quizzes, flashcards. The lesson renderer
            in this repo turns that into plain React with working quizzes, and every demo restyles it with a few CSS
            variables. Copy <code>src/components/lesson</code> into your app, or use the official{" "}
            <a href={REACT_DOCS_URL}>@learnhouse/react</a> package to render activities exactly as LearnHouse does.
          </p>
          <Code code={RENDER_EXAMPLE} label="Rendering a lesson" />
        </section>

        <section id="embed" className="hw-block">
          <div className="hw-block__head">
            <DemoIcon name="Code" color="#0891B2" size={26} />
            <h2>Embeds</h2>
            <span className="hw-badge hw-badge--live">Available</span>
          </div>
          <p className="hw-lede">
            Need a lesson inside a page you don&apos;t control, like a blog post or a help center? Every LearnHouse
            activity has an embed URL. Set the background with <code>bgcolor</code>, the text with <code>textcolor</code>{" "}
            and hide the logo with <code>showlearnhouselogo=false</code>. Course and activity IDs go in without their{" "}
            <code>course_</code> and <code>activity_</code> prefixes.
          </p>
          <Code code={EMBED_EXAMPLE} label="Embedding an activity" />
        </section>

        <section id="sdk" className="hw-block">
          <div className="hw-block__head">
            <DemoIcon name="PuzzlePiece" color="#9333EA" size={26} />
            <h2>The SDK</h2>
            <span className="hw-badge hw-badge--live">Available</span>
          </div>
          <p className="hw-lede">
            <code>@learnhouse/sdk</code> is a typed client for the whole API that runs in browsers, Node, Bun, edge
            workers and React Native. <code>@learnhouse/react</code> and <code>@learnhouse/vue</code> render any
            activity (pages, quizzes, flipcards, code, video) exactly as LearnHouse does. Their versions match the
            LearnHouse release they were built from.
          </p>
          <Code code={SDK_EXAMPLE} label="SDK and React" />
          <p className="hw-note">
            Guides: <a href={SDK_DOCS_URL}>SDK</a>, <a href={REACT_DOCS_URL}>React</a> and{" "}
            <a href={VUE_DOCS_URL}>Vue</a> on docs.learnhouse.app.
          </p>
        </section>

        <section id="ai" className="hw-ai">
          <div className="hw-ai__copy">
            <div className="hw-block__head">
              <DemoIcon name="Sparkle" color="#CA8A04" size={26} />
              <h2>Or let AI build it for you</h2>
            </div>
            <p className="hw-lede">
              You can build anything on top of LearnHouse: a product, a widget, a game, a kiosk. You don&apos;t have to
              write it by hand. Copy this brief into Claude, Codex or any coding assistant, describe your product in the
              first section and let it build the app against your organization.
            </p>
            <ol className="hw-steps">
              <li>Copy the brief.</li>
              <li>Replace the first section with what you want to build.</li>
              <li>Paste it into your assistant, in a new or existing project.</li>
              <li>Add your LearnHouse URL and organization slug to the env file it creates.</li>
            </ol>
            <CopyButton text={PROMPT} label="Copy the brief" className="pt-btn pt-btn--solid hw-ai__copybtn" />
          </div>
          <div className="hw-prompt">
            <div className="hw-code__bar">
              <span>Brief for your coding assistant</span>
              <CopyButton text={PROMPT} className="hw-code__copy" />
            </div>
            <pre>{PROMPT}</pre>
          </div>
        </section>

        <section className="hw-block">
          <div className="hw-block__head">
            <DemoIcon name="GitBranch" color="#000" size={26} />
            <h2>Start from a demo</h2>
          </div>
          <p className="hw-lede">
            All 50 demos are open source. Pick the one closest to your idea, point it at your organization and change
            what you need.
          </p>
          <Code code={STARTER} label="Run the demos locally" />
        </section>

        <section className="pt-cta">
          <h2>Your platform. Our engine.</h2>
          <p>Create a LearnHouse organization, write a course and start building on top of it today.</p>
          <div className="pt-hero__actions">
            <a href={SIGNUP_URL} className="pt-btn pt-btn--solid">
              Create a LearnHouse account
            </a>
            <Link href="/#demos" className="pt-btn">
              Browse the demos
            </Link>
          </div>
        </section>
      </main>

      <footer className="pt-footer">
        <span>LearnHouse Headless is part of LearnHouse, the open-source learning platform.</span>
        <a href="https://www.learnhouse.app">learnhouse.app</a>
      </footer>
    </div>
  );
}
