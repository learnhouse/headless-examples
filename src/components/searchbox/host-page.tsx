"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Copy, Feather, Lightning, Plant, UsersThree } from "@phosphor-icons/react";
import SearchWidget, { type SearchOptions } from "./search-widget";

const noSubscribe = () => () => {};
/** This page's origin, for links and snippets (a placeholder during SSR). */
function useOrigin(fallback = "") {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => fallback);
}

const ACCENTS = ["#2563EB", "#0F766E", "#C2410C", "#7C3AED", "#DB2777", "#111827"];

const DEFAULTS: SearchOptions = {
  placeholder: "Search the academy",
  maxResults: 5,
  accent: "#2563EB",
};

const FEATURES = [
  {
    icon: Feather,
    title: "Write once, teach everywhere",
    body: "Draft a lesson in the studio and publish it to your site, your app and your members’ inboxes.",
  },
  {
    icon: UsersThree,
    title: "Cohorts that run themselves",
    body: "Start dates, reminders and nudges go out on schedule, so you spend live time teaching.",
  },
  {
    icon: Lightning,
    title: "Payments in an afternoon",
    body: "Sell single courses, bundles or memberships with tax handled for you in 40 countries.",
  },
];

function Snippet({ options }: { options: SearchOptions }) {
  const [tab, setTab] = useState<"react" | "api">("react");
  const origin = useOrigin("https://academy.example.com");
  const [copied, setCopied] = useState(false);

  const code =
    tab === "react"
      ? `import SearchWidget from "@/components/searchbox/search-widget";

<SearchWidget
  options={{
    placeholder: ${JSON.stringify(options.placeholder)},
    maxResults: ${options.maxResults},
    accent: "${options.accent}",
  }}
/>`
      : `// Your server route proxies LearnHouse search, keeping the token private.
const res = await fetch(
  "${origin}/api/search?q=" + encodeURIComponent(query) + "&limit=${options.maxResults}"
);
const { courses, activities, discussions } = await res.json();`;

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
    <div className="sb-snippet">
      <div className="sb-snippet__bar">
        <div className="sb-tabs" role="tablist" aria-label="Snippet format">
          {(["react", "api"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className="sb-tab"
              onClick={() => setTab(t)}
            >
              {t === "react" ? "React" : "Search API"}
            </button>
          ))}
        </div>
        <button type="button" className="sb-copy" onClick={copy}>
          {copied ? <Check weight="bold" aria-hidden="true" /> : <Copy weight="bold" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre role="tabpanel" aria-label={tab === "react" ? "React snippet" : "Search API snippet"}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Panel({ options, onChange }: { options: SearchOptions; onChange: (o: SearchOptions) => void }) {
  const set = <K extends keyof SearchOptions>(k: K, v: SearchOptions[K]) => onChange({ ...options, [k]: v });
  return (
    <aside className="sb-panel" aria-labelledby="sb-panel-title">
      <p className="sb-panel__eyebrow">Embed</p>
      <h2 id="sb-panel-title" className="sb-panel__title">
        Add this search box to any site
      </h2>
      <p className="sb-panel__lead">
        One search across every course, lesson and discussion in your academy. Results come from the LearnHouse search
        API through your own server, so the token never reaches the browser.
      </p>

      <div className="sb-field">
        <label htmlFor="sb-placeholder">Placeholder text</label>
        <input
          id="sb-placeholder"
          type="text"
          value={options.placeholder}
          maxLength={48}
          onChange={(e) => set("placeholder", e.target.value)}
        />
      </div>

      <div className="sb-field">
        <label htmlFor="sb-max">
          Max results per group <output htmlFor="sb-max">{options.maxResults}</output>
        </label>
        <input
          id="sb-max"
          type="range"
          min={1}
          max={10}
          value={options.maxResults}
          onChange={(e) => set("maxResults", Number(e.target.value))}
        />
      </div>

      <fieldset className="sb-field sb-colors">
        <legend>Accent colour</legend>
        <div className="sb-swatches">
          {ACCENTS.map((c) => (
            <label key={c} className="sb-swatch" style={{ background: c }}>
              <input
                type="radio"
                name="sb-accent"
                value={c}
                checked={options.accent.toUpperCase() === c}
                onChange={() => set("accent", c)}
              />
              <span className="sb-sr">{c}</span>
            </label>
          ))}
          <label className="sb-custom">
            <input type="color" value={options.accent} onChange={(e) => set("accent", e.target.value.toUpperCase())} />
            <span>Custom</span>
          </label>
        </div>
      </fieldset>

      <button type="button" className="sb-reset" onClick={() => onChange(DEFAULTS)}>
        Reset options
      </button>

      <Snippet options={options} />
    </aside>
  );
}

export default function HostPage() {
  const [options, setOptions] = useState<SearchOptions>(DEFAULTS);

  return (
    <div className="sb-layout">
      <div className="sb-browser">
        <div className="sb-browser__bar" aria-hidden="true">
          <span className="sb-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="sb-url">brightloom.example</span>
        </div>

        <div className="sb-site">
          <header className="sb-header">
            <a className="sb-logo" href="#top">
              <span className="sb-logo__mark" aria-hidden="true">
                <Plant weight="fill" />
              </span>
              Brightloom
            </a>
            <nav className="sb-nav" aria-label="Brightloom">
              <a href="#features">Product</a>
              <a href="#features">Pricing</a>
              <a href="#features">Academy</a>
            </nav>
            <div className="sb-header__search">
              <SearchWidget options={options} />
            </div>
            <a className="sb-cta sb-cta--small" href="#top">
              Start free
            </a>
          </header>

          <main id="top">
            <section className="sb-hero">
              <p className="sb-hero__eyebrow">For independent teachers</p>
              <h1>Run your school online without the duct tape.</h1>
              <p className="sb-hero__lead">
                Brightloom keeps your lessons, students and payments in one calm place. New here? Our academy walks you
                through every part of it. Try the search box above.
              </p>
              <div className="sb-hero__actions">
                <a className="sb-cta" href="#top">
                  Start free <ArrowRight weight="bold" aria-hidden="true" />
                </a>
                <a className="sb-ghost" href="#features">
                  See how it works
                </a>
              </div>
            </section>

            <section id="features" className="sb-features" aria-label="Features">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <article key={title} className="sb-feature">
                  <span className="sb-feature__icon" aria-hidden="true">
                    <Icon weight="duotone" />
                  </span>
                  <h2>{title}</h2>
                  <p>{body}</p>
                </article>
              ))}
            </section>

            <figure className="sb-quote">
              <blockquote>
                &ldquo;I moved three courses over in a weekend and haven&rsquo;t opened a spreadsheet since.&rdquo;
              </blockquote>
              <figcaption>Priya Raman, runs a ceramics school in Leeds</figcaption>
            </figure>
          </main>
        </div>
      </div>

      <Panel options={options} onChange={setOptions} />
    </div>
  );
}
