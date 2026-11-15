"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconBell,
  IconChevronDown,
  IconClose,
  IconCompass,
  IconCustomers,
  IconDatabase,
  IconHelp,
  IconLogo,
  IconMenu,
  IconNext,
  IconOverview,
  IconReports,
  IconSearch,
  IconSettings,
} from "./icons";
import ProgressRing from "./progress-ring";

/* ───────────── Host product data (Orbit's own, not LearnHouse) ───────────── */

type Range = "7d" | "30d" | "90d";

const END = new Date(2026, 10, 4);
const fmtDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function series(points: number, stepDays: number, base: number, seed: number) {
  const labels: string[] = [];
  const current: number[] = [];
  const previous: number[] = [];
  for (let i = 0; i < points; i++) {
    const d = new Date(END);
    d.setDate(d.getDate() - (points - 1 - i) * stepDays);
    labels.push(fmtDay.format(d));
    const t = i / Math.max(1, points - 1);
    const weekly = stepDays === 1 ? Math.sin((i + seed) * 0.9) * 0.05 - (d.getDay() % 6 === 0 ? 0.09 : 0) : 0;
    const noise = Math.sin(i * 2.3 + seed) * 0.025 + Math.cos(i * 1.7 + seed * 2) * 0.02;
    current.push(Math.round(base * (0.88 + t * 0.16 + weekly + noise)));
    previous.push(Math.round(base * (0.84 + t * 0.07 + weekly * 0.8 + noise * 0.6)));
  }
  return { labels, current, previous };
}

const SERIES: Record<Range, ReturnType<typeof series>> = {
  "7d": series(7, 1, 12400, 1),
  "30d": series(30, 1, 12100, 3),
  "90d": series(13, 7, 11600, 5),
};

const RANGE_LABEL: Record<Range, string> = { "7d": "7 days", "30d": "30 days", "90d": "90 days" };

const KPIS = [
  { label: "Active learners", value: "12,408", delta: 8.2, spark: [5, 6, 5.5, 7, 6.8, 7.6, 8.1, 8.4] },
  { label: "Lessons completed", value: "48.2K", delta: 12.6, spark: [4, 4.4, 5, 4.8, 5.6, 6.1, 6.4, 7] },
  { label: "Course completion", value: "61.4%", delta: 3.1, spark: [4.1, 4.3, 4.2, 4.4, 4.3, 4.5, 4.4, 4.6] },
  { label: "Median time to finish", value: "4d 6h", delta: -9.1, good: "down", spark: [8, 7.8, 7.6, 7.1, 7.2, 6.8, 6.4, 6.2] },
];

const REPORTS = [
  { name: "New hire onboarding", owner: "Priya Shah", views: "2,418", delta: 12 },
  { name: "Product certification", owner: "Marcus Lee", views: "1,906", delta: 4 },
  { name: "Security awareness 2026", owner: "Ana Duarte", views: "1,377", delta: -3 },
  { name: "Customer success playbook", owner: "Priya Shah", views: "984", delta: 21 },
  { name: "Leading remote teams", owner: "Jordan Ellis", views: "612", delta: 7 },
];

const SOURCES = [
  { name: "Google Workspace SSO", detail: "1,204 learners signed in this week", status: "ok", label: "Connected" },
  { name: "HRIS sync", detail: "Importing new hires, 62%", status: "busy", label: "Syncing" },
  { name: "Stripe", detail: "Payouts sent 18 minutes ago", status: "ok", label: "Connected" },
  { name: "Slack", detail: "Token expired on Nov 2", status: "warn", label: "Reconnect" },
];

const NAV = [
  { id: "overview", label: "Overview", icon: IconOverview },
  { id: "reports", label: "Courses", icon: IconReports },
  { id: "customers", label: "Learners", icon: IconCustomers },
  { id: "settings", label: "Settings", icon: IconSettings },
];

const nf = new Intl.NumberFormat("en-US");

/* ───────────────────────────── Shell ───────────────────────────── */

export interface HelpLesson {
  uuid: string;
  name: string;
}

export default function Dashboard({
  guide,
  helpLesson,
  onOpenGuide,
  onOpenLesson,
}: {
  guide: { done: number; total: number; percent: number } | null;
  helpLesson: HelpLesson | null;
  onOpenGuide: () => void;
  onOpenLesson: (uuid: string) => void;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setNavOpen(false);
    document.addEventListener("keydown", onKey);
    navRef.current?.querySelector<HTMLElement>("button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [navOpen]);

  return (
    <div className="ob-shell">
      <aside
        ref={navRef}
        id="ob-nav"
        className={`ob-side${navOpen ? " is-open" : ""}`}
        aria-label="Orbit"
      >
        <div className="ob-side__brand">
          <IconLogo />
          <span className="ob-side__name">Orbit</span>
          <button
            type="button"
            className="ob-iconbtn ob-side__close"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
          >
            <IconClose />
          </button>
        </div>
        <nav className="ob-nav" aria-label="Main">
          <ul>
            {NAV.map(({ id, label, icon: Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  className={`ob-nav__item${id === "overview" ? " is-active" : ""}`}
                  aria-current={id === "overview" ? "page" : undefined}
                  onClick={() => setNavOpen(false)}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <button
          type="button"
          className="ob-side__guide"
          onClick={() => {
            setNavOpen(false);
            onOpenGuide();
          }}
        >
          <ProgressRing percent={guide?.percent ?? 0} size={30} stroke={3} />
          <span className="ob-side__guide-text">
            <strong>Getting started</strong>
            <span>
              {guide ? (guide.total ? `${guide.done} of ${guide.total} steps done` : "No steps yet") : "Loading guide"}
            </span>
          </span>
        </button>
        <div className="ob-side__plan">
          <p>
            <strong>Growth trial</strong>
            <span>12 days left</span>
          </p>
          <div className="ob-side__plan-bar" aria-hidden="true">
            <span style={{ width: "60%" }} />
          </div>
          <button type="button" className="ob-btn ob-btn--ghost ob-btn--sm">
            Choose a plan
          </button>
        </div>
      </aside>
      {navOpen && <div className="ob-scrim ob-scrim--nav" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      <div className="ob-main">
        <header className="ob-top">
          <button
            type="button"
            className="ob-iconbtn ob-top__menu"
            onClick={() => setNavOpen(true)}
            aria-label="Open navigation"
            aria-expanded={navOpen}
            aria-controls="ob-nav"
          >
            <IconMenu />
          </button>
          <button type="button" className="ob-workspace" aria-label="Switch workspace, current: Northwind Labs">
            <span className="ob-workspace__mark" aria-hidden="true">N</span>
            <span className="ob-workspace__name">Northwind Labs</span>
            <IconChevronDown size={16} />
          </button>
          <label className="ob-search">
            <IconSearch size={16} />
            <span className="ob-visually-hidden">Search</span>
            <input type="search" placeholder="Search courses, learners, reports" />
            <kbd>/</kbd>
          </label>
          <div className="ob-top__right">
            <button type="button" className="ob-iconbtn" aria-label="Notifications">
              <IconBell />
              <span className="ob-iconbtn__dot" aria-hidden="true" />
            </button>
            <button type="button" className="ob-avatar" aria-label="Account: Jordan Ellis">
              JE
            </button>
          </div>
        </header>

        <main className="ob-page">
          <div className="ob-page__head">
            <div>
              <h1 className="ob-page__title">Overview</h1>
              <p className="ob-page__sub">How learners are moving through the Northwind academy this month.</p>
            </div>
            <div className="ob-page__actions">
              <button type="button" className="ob-btn ob-btn--ghost">
                Export
              </button>
              <button type="button" className="ob-btn ob-btn--primary">
                New course
              </button>
            </div>
          </div>

          <section className="ob-kpis" aria-label="Key metrics, last 30 days">
            {KPIS.map((k) => {
              const up = k.delta >= 0;
              const good = k.good === "down" ? !up : up;
              return (
                <div className="ob-kpi" key={k.label}>
                  <p className="ob-kpi__label">{k.label}</p>
                  <p className="ob-kpi__value">{k.value}</p>
                  <p className={`ob-kpi__delta ${good ? "is-good" : "is-bad"}`}>
                    {up ? <IconArrowUpRight size={14} /> : <IconArrowDownRight size={14} />}
                    <span>
                      {up ? "+" : ""}
                      {k.delta}%
                    </span>
                    <span className="ob-kpi__vs">vs last month</span>
                  </p>
                  <Sparkline values={k.spark} />
                </div>
              );
            })}
          </section>

          <ChartCard helpLesson={helpLesson} onOpenLesson={onOpenLesson} />

          <div className="ob-grid">
            <section className="ob-card" aria-labelledby="ob-reports-title">
              <div className="ob-card__head">
                <h2 id="ob-reports-title" className="ob-card__title">
                  Top courses
                </h2>
                <button type="button" className="ob-link">
                  All courses
                </button>
              </div>
              <div className="ob-table-wrap">
                <table className="ob-table">
                  <thead>
                    <tr>
                      <th scope="col">Course</th>
                      <th scope="col" className="ob-table__owner">
                        Instructor
                      </th>
                      <th scope="col" className="ob-num">
                        Learners
                      </th>
                      <th scope="col" className="ob-num">
                        Change
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {REPORTS.map((r) => (
                      <tr key={r.name}>
                        <td className="ob-table__name">{r.name}</td>
                        <td className="ob-table__owner">{r.owner}</td>
                        <td className="ob-num">{r.views}</td>
                        <td className={`ob-num ${r.delta >= 0 ? "is-good" : "is-bad"}`}>
                          {r.delta >= 0 ? "+" : ""}
                          {r.delta}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="ob-card" aria-labelledby="ob-sources-title">
              <div className="ob-card__head">
                <h2 id="ob-sources-title" className="ob-card__title">
                  Integrations
                </h2>
                <button type="button" className="ob-link">
                  Add source
                </button>
              </div>
              <ul className="ob-sources">
                {SOURCES.map((s) => (
                  <li key={s.name} className="ob-source">
                    <span className="ob-source__icon" aria-hidden="true">
                      <IconDatabase size={16} />
                    </span>
                    <span className="ob-source__text">
                      <strong>{s.name}</strong>
                      <span>{s.detail}</span>
                    </span>
                    <span className={`ob-status ob-status--${s.status}`}>{s.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

/* ───────────────────────────── Pieces ───────────────────────────── */

function Sparkline({ values }: { values: number[] }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / (max - min || 1)) * 24}`)
    .join(" ");
  return (
    <svg className="ob-kpi__spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function ChartCard({
  helpLesson,
  onOpenLesson,
}: {
  helpLesson: HelpLesson | null;
  onOpenLesson: (uuid: string) => void;
}) {
  const [range, setRange] = useState<Range>("30d");
  const data = SERIES[range];
  const total = data.current[data.current.length - 1];
  const first = data.current[0];
  const change = ((total - first) / first) * 100;

  return (
    <section className="ob-card ob-chart" aria-labelledby="ob-chart-title">
      <div className="ob-card__head ob-chart__head">
        <div className="ob-chart__titles">
          <div className="ob-chart__title-row">
            <h2 id="ob-chart-title" className="ob-card__title">
              Active learners
            </h2>
            <HelpBeacon lesson={helpLesson} onOpenLesson={onOpenLesson} />
          </div>
          <p className="ob-chart__summary">
            <span className="ob-chart__big">{nf.format(total)}</span>
            <span className={change >= 0 ? "is-good" : "is-bad"}>
              {change >= 0 ? "+" : ""}
              {change.toFixed(1)}% over {RANGE_LABEL[range]}
            </span>
          </p>
        </div>
        <div className="ob-seg" role="radiogroup" aria-label="Date range">
          {(Object.keys(SERIES) as Range[]).map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={range === r}
              className={`ob-seg__btn${range === r ? " is-on" : ""}`}
              onClick={() => setRange(r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <LineChart data={data} />
      <div className="ob-chart__legend" aria-hidden="true">
        <span className="ob-chart__key ob-chart__key--now">This period</span>
        <span className="ob-chart__key ob-chart__key--prev">Previous period</span>
      </div>
    </section>
  );
}

function LineChart({ data }: { data: ReturnType<typeof series> }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = data.current.length;
  const all = [...data.current, ...data.previous];
  const step = 2000;
  const yMin = Math.floor((Math.min(...all) * 0.96) / step) * step;
  const yMax = Math.ceil((Math.max(...all) * 1.02) / step) * step;
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax; v += step) ticks.push(v);

  const x = (i: number) => (i / (n - 1)) * 100;
  const y = (v: number) => 100 - ((v - yMin) / (yMax - yMin)) * 100;
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  const area = `${line(data.current)} L100,100 L0,100 Z`;
  const labelEvery = Math.ceil(n / 6);

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const t = (e.clientX - rect.left) / rect.width;
    setHover(Math.max(0, Math.min(n - 1, Math.round(t * (n - 1)))));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const d = e.key === "ArrowRight" ? 1 : -1;
      setHover((h) => Math.max(0, Math.min(n - 1, (h ?? (d > 0 ? -1 : n)) + d)));
    } else if (e.key === "Escape") setHover(null);
  };

  const h = hover;
  const tipRight = h !== null && x(h) > 62;

  return (
    <div className="ob-plot">
      <div className="ob-plot__y" aria-hidden="true">
        {ticks
          .slice()
          .reverse()
          .map((t) => (
            <span key={t}>{t >= 1000 ? `${t / 1000}k` : t}</span>
          ))}
      </div>
      <div className="ob-plot__body">
        <div
          className="ob-plot__area"
          tabIndex={0}
          role="group"
          aria-label={`Active users chart, ${data.labels[0]} to ${data.labels[n - 1]}. Use left and right arrow keys to read values.`}
          onPointerMove={pick}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="ob-area-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--ob-accent)" stopOpacity="0.16" />
                <stop offset="100%" stopColor="var(--ob-accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <line key={t} className="ob-plot__grid" x1="0" x2="100" y1={y(t)} y2={y(t)} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={area} fill="url(#ob-area-fill)" />
            <path className="ob-plot__prev" d={line(data.previous)} vectorEffect="non-scaling-stroke" />
            <path className="ob-plot__now" d={line(data.current)} vectorEffect="non-scaling-stroke" />
            {h !== null && (
              <line className="ob-plot__cursor" x1={x(h)} x2={x(h)} y1="0" y2="100" vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          {h !== null && (
            <>
              <span className="ob-plot__dot" style={{ left: `${x(h)}%`, top: `${y(data.current[h])}%` }} />
              <div
                className={`ob-plot__tip${tipRight ? " is-right" : ""}`}
                style={{ left: `${x(h)}%`, top: `${Math.min(y(data.current[h]), 60)}%` }}
              >
                <strong>{data.labels[h]}</strong>
                <span>
                  <i className="ob-chart__key--now" aria-hidden="true" />
                  {nf.format(data.current[h])}
                </span>
                <span className="ob-plot__tip-prev">
                  <i className="ob-chart__key--prev" aria-hidden="true" />
                  {nf.format(data.previous[h])}
                </span>
              </div>
            </>
          )}
        </div>
        <div className="ob-plot__x" aria-hidden="true">
          {data.labels.map((l, i) => {
            const last = i === n - 1;
            // Every `labelEvery`th date, skipping one that would crowd the last label.
            if (!last && (i % labelEvery !== 0 || n - 1 - i < labelEvery * 0.6)) return null;
            const k = i / labelEvery;
            const cls = [last ? "is-last" : i === 0 ? "is-first" : "", !last && k % 2 === 1 ? "is-minor" : ""];
            return (
              <span key={i} style={{ left: `${x(i)}%` }} className={cls.join(" ").trim() || undefined}>
                {l}
              </span>
            );
          })}
        </div>
        <p className="ob-visually-hidden" aria-live="polite">
          {h !== null
            ? `${data.labels[h]}: ${nf.format(data.current[h])} active users, previous period ${nf.format(data.previous[h])}`
            : ""}
        </p>
      </div>
    </div>
  );
}

/** A pulsing "?" next to a dashboard element that opens the matching lesson. */
function HelpBeacon({
  lesson,
  onOpenLesson,
}: {
  lesson: HelpLesson | null;
  onOpenLesson: (uuid: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className="ob-beacon" ref={wrap}>
      <button
        ref={btn}
        type="button"
        className={`ob-beacon__btn${seen ? " is-seen" : ""}`}
        aria-expanded={open}
        aria-controls={id}
        aria-label="Help with this chart"
        onClick={() => {
          setOpen((o) => !o);
          setSeen(true);
        }}
      >
        <IconHelp size={16} />
      </button>
      {open && (
        <div className="ob-beacon__pop" id={id} role="dialog" aria-label="Help with this chart">
          <p className="ob-beacon__title">Reading the active learners chart</p>
          <p className="ob-beacon__text">
            The solid line is this period, the dashed line the one before it. Hover or use the arrow keys to compare
            any day.
          </p>
          {lesson ? (
            <button
              type="button"
              className="ob-beacon__lesson"
              onClick={() => {
                setOpen(false);
                onOpenLesson(lesson.uuid);
              }}
            >
              <span className="ob-beacon__lesson-icon" aria-hidden="true">
                <IconCompass size={16} />
              </span>
              <span className="ob-beacon__lesson-text">
                <span>From your setup guide</span>
                <strong>{lesson.name}</strong>
              </span>
              <IconNext size={16} />
            </button>
          ) : (
            <p className="ob-beacon__loading">Loading your setup guide…</p>
          )}
        </div>
      )}
    </span>
  );
}
