"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Bell,
  BookOpen,
  CalendarBlank,
  Code,
  Copy,
  CurrencyCircleDollar,
  Headset,
  House,
  MagnifyingGlass,
  Megaphone,
  SunHorizon,
  UsersThree,
  Check,
} from "@phosphor-icons/react";
import { type CourseStructure, flattenCourse } from "@/lib/api";
import { fetchJson } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import ProgressWidget, { NS, type WidgetSize, useAssigned } from "./widget";

const noSubscribe = () => () => {};
/** This page's origin, for links and snippets (a placeholder during SSR). */
function useOrigin(fallback = "") {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => fallback);
}


const SIZES: { id: WidgetSize; label: string; hint: string }[] = [
  { id: "small", label: "Small", hint: "One ring, one link" },
  { id: "medium", label: "Medium", hint: "A row per course" },
  { id: "large", label: "Large", hint: "Rows plus chapters" },
];

const NEWS = [
  {
    tag: "Operations",
    title: "The Ostrava depot now runs on its own solar roof",
    body: "Panels went live last week and already cover most of the daytime load. Facilities will share monthly numbers on this page.",
    when: 1,
  },
  {
    tag: "Company",
    title: "Autumn all-hands moves to Thursday afternoon",
    body: "Same agenda, new slot so the warehouse shifts can join. Questions for the leadership panel go in the form linked from the invite.",
    when: 2,
  },
  {
    tag: "Tools",
    title: "Expense claims switch to the new form on Monday",
    body: "Receipts are scanned straight from your phone. Claims already submitted will finish in the old system.",
    when: 4,
  },
];

const PEOPLE = [
  { name: "Mira Kovacs", role: "Route planner, Ostrava", initials: "MK", hue: 18 },
  { name: "Tomás Ferreira", role: "Customer support", initials: "TF", hue: 200 },
  { name: "Ines Albrecht", role: "Finance analyst", initials: "IA", hue: 280 },
];

const LINKS = [
  { label: "Payslips", icon: CurrencyCircleDollar },
  { label: "IT help desk", icon: Headset },
  { label: "Book a room", icon: CalendarBlank },
  { label: "Handbook", icon: BookOpen },
];

function daysAgo(n: number) {
  if (n === 1) return "Yesterday";
  return `${n} days ago`;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/** Floating demo controls: size switcher, sample data and the embed snippet. */
function DemoBar({
  size,
  onSize,
  showCode,
  onToggleCode,
}: {
  size: WidgetSize;
  onSize: (s: WidgetSize) => void;
  showCode: boolean;
  onToggleCode: () => void;
}) {
  const { items } = useAssigned();
  const { markDone, reset } = useProgress(NS);
  const [busy, setBusy] = useState(false);

  const fillSample = async () => {
    setBusy(true);
    try {
      const share = [0.6, 0.27, 0];
      const structures = await Promise.all(
        items.map((i) => fetchJson<CourseStructure>(`/api/courses/${i.course.course_uuid}`))
      );
      structures.forEach((s, i) => {
        const flat = flattenCourse(s);
        flat.slice(0, Math.round(flat.length * share[i])).forEach((f) => markDone(f.activity.activity_uuid));
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pg-demobar" role="region" aria-label="Demo controls">
      <span className="pg-demobar__label">Widget size</span>
      <div className="pg-seg" role="radiogroup" aria-label="Widget size">
        {SIZES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={size === s.id}
            className="pg-seg__btn"
            onClick={() => onSize(s.id)}
            title={s.hint}
          >
            {s.label}
          </button>
        ))}
      </div>
      <span className="pg-demobar__sep" aria-hidden="true" />
      <button type="button" className="pg-demobar__btn" onClick={fillSample} disabled={busy || items.length === 0}>
        {busy ? "Filling…" : "Fill sample progress"}
      </button>
      <button type="button" className="pg-demobar__btn" onClick={reset}>
        Reset
      </button>
      <button type="button" className="pg-demobar__btn pg-demobar__btn--code" aria-expanded={showCode} onClick={onToggleCode}>
        <Code weight="bold" aria-hidden="true" /> Embed code
      </button>
    </div>
  );
}

function Snippet({ size }: { size: WidgetSize }) {
  const origin = useOrigin("https://learn.example.com");
  const [copied, setCopied] = useState(false);
  const height = size === "small" ? 190 : size === "medium" ? 520 : 860;
  const code = `<iframe
  src="${origin}/progress/embed?size=${size}"
  title="My learning"
  width="100%" height="${height}"
  style="border:0"
  loading="lazy"></iframe>`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked: the code is selectable.
    }
  };

  return (
    <div className="pg-snippet">
      <div className="pg-snippet__head">
        <p>
          Paste this into any intranet page or CMS block. The widget reads the signed-in employee&rsquo;s progress from
          your learning store and course data from LearnHouse.
        </p>
        <button type="button" className="pg-demobar__btn" onClick={copy}>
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

export default function Intranet() {
  const [size, setSize] = useState<WidgetSize>("medium");
  const [showCode, setShowCode] = useState(false);
  const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date());

  const widget = <ProgressWidget size={size} />;

  return (
    <div className="pg-page">
      <DemoBar size={size} onSize={setSize} showCode={showCode} onToggleCode={() => setShowCode((v) => !v)} />
      {showCode && <Snippet size={size} />}

      <div className="pg-frame">
        <header className="pg-top">
          <div className="pg-brand">
            <span className="pg-brand__mark" aria-hidden="true">
              <SunHorizon weight="fill" />
            </span>
            <span className="pg-brand__name">
              Halden <span>Hub</span>
            </span>
          </div>
          <nav className="pg-nav" aria-label="Intranet">
            <a href="#home" aria-current="page">
              <House aria-hidden="true" /> Home
            </a>
            <a href="#news">
              <Megaphone aria-hidden="true" /> News
            </a>
            <a href="#people">
              <UsersThree aria-hidden="true" /> People
            </a>
          </nav>
          <label className="pg-search">
            <MagnifyingGlass aria-hidden="true" />
            <span className="pg-sr">Search the intranet</span>
            <input type="search" placeholder="Search people, pages, policies" />
          </label>
          <button type="button" className="pg-bell" aria-label="Notifications">
            <Bell aria-hidden="true" />
          </button>
          <span className="pg-avatar" aria-label="Signed in as Dana Okafor">
            DO
          </span>
        </header>

        <main id="home" className={`pg-grid pg-grid--${size}`}>
          <section className="pg-hello">
            <p className="pg-hello__date">{today}</p>
            <h1>{greeting()}, Dana</h1>
            <p className="pg-hello__sub">Here&rsquo;s what&rsquo;s happening at Halden this week.</p>
          </section>

          {size === "large" && <div className="pg-slot pg-slot--main">{widget}</div>}

          <section id="news" className="pg-news" aria-labelledby="pg-news-title">
            <h2 id="pg-news-title" className="pg-h2">
              Company news
            </h2>
            <ul>
              {NEWS.map((n) => (
                <li key={n.title} className="pg-post">
                  <p className="pg-post__meta">
                    <span className="pg-post__tag">{n.tag}</span> {daysAgo(n.when)}
                  </p>
                  <h3>{n.title}</h3>
                  <p>{n.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <aside className="pg-rail" aria-label="Sidebar">
            {size !== "large" && <div className="pg-slot">{widget}</div>}

            <section id="people" className="pg-card" aria-labelledby="pg-people-title">
              <h2 id="pg-people-title" className="pg-h2">
                New joiners
              </h2>
              <ul className="pg-people">
                {PEOPLE.map((p) => (
                  <li key={p.name}>
                    <span className="pg-face" style={{ background: `hsl(${p.hue} 55% 88%)`, color: `hsl(${p.hue} 50% 28%)` }}>
                      {p.initials}
                    </span>
                    <span>
                      <strong>{p.name}</strong>
                      <small>{p.role}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="pg-card" aria-labelledby="pg-links-title">
              <h2 id="pg-links-title" className="pg-h2">
                Quick links
              </h2>
              <ul className="pg-links">
                {LINKS.map(({ label, icon: Icon }) => (
                  <li key={label}>
                    <a href="#home">
                      <Icon weight="duotone" aria-hidden="true" />
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </main>
      </div>
    </div>
  );
}
