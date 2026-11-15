import { readdirSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import PortalRow from "@/components/portal-cards";
import DemoIcon from "@/components/demo-icon";
import { SECTIONS, THEMES } from "@/lib/themes";

/*
 * LearnHouse Headless: the marketing page for building your own learning
 * platform on LearnHouse. The demos are the proof: five sections, each a
 * sliding row of mini cards with a real screenshot
 * (scripts/capture-previews.mjs). Lingering on a card peeks at it.
 */

// Demos that already have a screenshot; the rest show their icon.
function capturedPreviews(): string[] {
  try {
    return readdirSync(path.join(process.cwd(), "public/previews"))
      .filter((f) => f.endsWith(".jpg"))
      .map((f) => f.replace(/\.jpg$/, ""));
  } catch {
    return [];
  }
}

const REPO_URL = "https://github.com/learnhouse/headless-examples";
const DOCS_URL = "https://docs.learnhouse.app/developers";

const SIGNUP_URL = "https://www.learnhouse.app/signup";

export const metadata = {
  title: "LearnHouse Headless: build your own learning platform",
  description:
    "LearnHouse runs courses, lessons, quizzes, progress and search. You build the learning experience on top, through the API. 50 open-source demos to start from.",
};

const STEPS = [
  {
    title: "Create in LearnHouse",
    body: "Write courses in the LearnHouse editor: chapters, video, quizzes, flashcards, assignments, certificates.",
    code: null,
  },
  {
    title: "Fetch through the API",
    body: "One call returns a whole course tree. Lessons arrive as structured JSON, ready to render anywhere.",
    code: "GET /api/v1/courses/{uuid}/meta",
  },
  {
    title: "Ship your own experience",
    body: "Render it in your web app, a mobile app, a kiosk, a chat bot or a headset. Your brand, your interface.",
    code: null,
  },
];

const PROOF = [
  { icon: "BracketsCurly", text: "REST API, JSON lessons" },
  { icon: "GitBranch", text: "Open source, MIT starters" },
  { icon: "CloudArrowUp", text: "LearnHouse Cloud or self-hosted" },
];

export default function LandingPage() {
  const previews = capturedPreviews();
  const count = THEMES.length;
  const sections = SECTIONS.map((sec) => ({ ...sec, demos: THEMES.filter((t) => t.section === sec.id) })).filter(
    (sec) => sec.demos.length > 0
  );

  return (
    <div className="pt">
      <header className="pt-nav">
        <a href="https://www.learnhouse.app" className="pt-nav__brand">
          <Image src="/learnhouse-dark.svg" alt="LearnHouse" width={118} height={21} priority />
          <span className="pt-nav__product">Headless</span>
        </a>
        <nav className="pt-nav__links" aria-label="Main">
          <a href="#demos">Demos</a>
          <Link href="/how">How</Link>
          <a href={DOCS_URL} target="_blank" rel="noopener noreferrer">
            Docs
          </a>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href={SIGNUP_URL} className="pt-nav__cta">
            Start building
          </a>
        </nav>
      </header>

      <main>
        <section className="pt-hero">
          <h1>
            Build your own
            <br />
            learning platform.
          </h1>
          <p className="pt-hero__lede">
            LearnHouse Headless gives you the engine: courses, lessons, quizzes, progress and search, served through an
            API. You design everything your learners see, for any audience, on any screen.
          </p>
          <div className="pt-hero__actions">
            <a href="#demos" className="pt-btn pt-btn--solid">
              Explore {count} demos
            </a>
            <Link href="/how" className="pt-btn">
              How it works
            </Link>
          </div>
          <ul className="pt-hero__proof">
            {PROOF.map((p) => (
              <li key={p.text}>
                <DemoIcon name={p.icon} color="#000" size={18} />
                {p.text}
              </li>
            ))}
          </ul>
        </section>

        <div id="demos" className="pt-demos">
          <p className="pt-demos__intro">
            Every demo below runs on the same LearnHouse organization and the same API. Point at one to look inside;
            click to use it.
          </p>
          {sections.map((sec, i) => (
            <section key={sec.id} className="pt-group" aria-labelledby={`pt-${sec.id}`}>
              <div className="pt-group__head">
                <h2 id={`pt-${sec.id}`}>{sec.title}</h2>
                <p>{sec.note}</p>
              </div>
              <PortalRow demos={sec.demos} previews={previews} reverse={i % 2 === 1} speed={60 + i * 6} />
            </section>
          ))}
        </div>

        <section className="pt-how" aria-labelledby="pt-how-title">
          <h2 id="pt-how-title">From course to custom platform</h2>
          <ol className="pt-how__flow">
            {STEPS.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                {step.code && <code className="pt-how__code">{step.code}</code>}
              </li>
            ))}
          </ol>
        </section>

        <section className="pt-cta">
          <h2>Your platform. Our engine.</h2>
          <p>Start from the demo closest to what you need, connect your LearnHouse organization and ship.</p>
          <div className="pt-hero__actions">
            <a href={SIGNUP_URL} className="pt-btn pt-btn--solid">
              Create a LearnHouse account
            </a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="pt-btn">
              Get the starter code
            </a>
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
