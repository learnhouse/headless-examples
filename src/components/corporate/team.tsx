"use client";

import { useState } from "react";
import { BellRinging, Check, Info, SortAscending, SortDescending, UsersThree } from "@phosphor-icons/react";
import { LEARNER, TEAM, addDays, fmtShort, useCatalog, useToday, type TrainingItem } from "./data";
import { useRows } from "./my-training";
import { Bar, ErrorState, Loading } from "./ui";

type Standing = "compliant" | "on_track" | "due_soon" | "overdue";

const STANDING_LABEL: Record<Standing, string> = {
  compliant: "Compliant",
  on_track: "On track",
  due_soon: "Due soon",
  overdue: "Overdue",
};

interface Person {
  name: string;
  role: string;
  initials: string;
  scores: number[];
  lastActive: string;
  isYou?: boolean;
}

function standingOf(scores: number[], required: TrainingItem[]): Standing {
  let worst: Standing = scores.every((s) => s >= 100) ? "compliant" : "on_track";
  required.forEach((item, i) => {
    if ((scores[i] ?? 0) >= 100 || item.dueOffset === null) return;
    if (item.dueOffset < 0) worst = "overdue";
    else if (item.dueOffset <= 7 && worst !== "overdue") worst = "due_soon";
  });
  return worst;
}

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

/** "Run and Grow Your Academy" → "Run and Grow" for narrow column headers. */
function shortName(name: string) {
  return name.replace(/\s+(Your Academy|in LearnHouse|Across LearnHouse)$/i, "").replace(/^LearnHouse /, "");
}

export default function TeamView() {
  const { data, error, loading, retry } = useCatalog();
  const today = useToday();
  const rows = useRows(data?.items);
  const [desc, setDesc] = useState(false);
  const [reminded, setReminded] = useState<Set<string>>(() => new Set());
  const [announce, setAnnounce] = useState("");

  if (loading || !today) return <Loading label="Loading team compliance" />;
  if (error || !data) return <ErrorState message={error || "No data returned."} onRetry={retry} />;

  const requiredRows = rows.filter((r) => r.item.kind === "required");
  const required = requiredRows.map((r) => r.item);

  const people: Person[] = [
    {
      name: `${LEARNER.name} (you)`,
      role: "Customer success manager",
      initials: LEARNER.initials,
      scores: requiredRows.map((r) => r.percent),
      lastActive: "Live progress",
      isYou: true,
    },
    ...TEAM.map((m) => ({
      name: m.name,
      role: m.role,
      initials: m.initials,
      scores: required.map((_, i) => m.scores[i] ?? 0),
      lastActive: m.lastActive === 0 ? "Today" : m.lastActive === 1 ? "Yesterday" : `${m.lastActive} days ago`,
    })),
  ];

  const enriched = people
    .map((p) => ({ ...p, overall: avg(p.scores), standing: standingOf(p.scores, required) }))
    .sort((a, b) => (desc ? b.overall - a.overall : a.overall - b.overall));

  const compliantCount = enriched.filter((p) => p.standing === "compliant").length;
  const overdueCount = enriched.filter((p) => p.standing === "overdue").length;
  const courseAverages = required.map((_, i) => avg(enriched.map((p) => p.scores[i] ?? 0)));

  const remind = (name: string) => {
    setReminded((prev) => new Set(prev).add(name));
    setAnnounce(`Reminder queued for ${name}.`);
  };

  return (
    <div className="ac-wrap">
      <section className="ac-hero ac-hero--team" aria-labelledby="ac-team-title">
        <div>
          <p className="ac-eyebrow">Manager view · {LEARNER.team}, EMEA</p>
          <h1 id="ac-team-title" className="ac-h1">
            Team compliance
          </h1>
          <p className="ac-lede">
            Who has finished the {required.length} required courses, and who needs a nudge before the next deadline.
          </p>
        </div>
      </section>

      <p className="ac-note">
        <Info size={16} weight="fill" aria-hidden="true" />
        <span>
          Teammates are sample people with fixed numbers. Your row and the course columns are real: they come from
          the LearnHouse catalog and your progress in this browser. Reminders aren&apos;t actually sent.
        </span>
      </p>

      <dl className="ac-stats">
        <div className="ac-stat">
          <dt>Team compliance</dt>
          <dd>
            {Math.round((compliantCount / enriched.length) * 100)}%
            <span>
              {compliantCount} of {enriched.length}
            </span>
          </dd>
        </div>
        <div className={`ac-stat${overdueCount ? " ac-stat--bad" : ""}`}>
          <dt>People overdue</dt>
          <dd>{overdueCount}</dd>
        </div>
        <div className="ac-stat">
          <dt>Average completion</dt>
          <dd>{avg(enriched.map((p) => p.overall))}%</dd>
        </div>
        <div className="ac-stat">
          <dt>Team size</dt>
          <dd>
            {enriched.length}
            <span>people</span>
          </dd>
        </div>
      </dl>

      <div className="ac-toolbar">
        <h2 className="ac-h2">
          <UsersThree size={20} weight="duotone" aria-hidden="true" /> Required course completion
        </h2>
        <button type="button" className="ac-btn ac-btn--ghost" onClick={() => setDesc((d) => !d)}>
          {desc ? <SortDescending size={16} aria-hidden="true" /> : <SortAscending size={16} aria-hidden="true" />}
          {desc ? "Most complete first" : "Most behind first"}
        </button>
      </div>

      <div className="ac-scroll" tabIndex={0} role="region" aria-label="Team completion table">
        <table className="ac-grid">
          <thead>
            <tr>
              <th scope="col">Person</th>
              {required.map((item) => (
                <th scope="col" key={item.course.course_uuid} className="ac-grid__course">
                  <span>{shortName(item.course.name)}</span>
                  <small>Due {fmtShort(addDays(today, item.dueOffset ?? 0))}</small>
                </th>
              ))}
              <th scope="col">Overall</th>
              <th scope="col">Standing</th>
              <th scope="col">
                <span className="ac-sr">Reminder</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {enriched.map((p) => (
              <tr key={p.name} className={p.isYou ? "is-you" : undefined}>
                <th scope="row">
                  <span className="ac-person">
                    <span className="ac-avatar ac-avatar--sm" aria-hidden="true">
                      {p.initials}
                    </span>
                    <span>
                      <span className="ac-person__name">{p.name}</span>
                      <span className="ac-person__meta">
                        {p.role} · {p.lastActive}
                      </span>
                    </span>
                  </span>
                </th>
                {p.scores.map((s, i) => (
                  <td key={i} className="ac-grid__cell">
                    <span className={`ac-pct${s >= 100 ? " is-full" : s === 0 ? " is-zero" : ""}`}>{s}%</span>
                    <Bar
                      percent={s}
                      status={s >= 100 ? "complete" : (required[i].dueOffset ?? 1) < 0 ? "overdue" : "in_progress"}
                      label={`${p.name}, ${required[i].course.name}`}
                    />
                  </td>
                ))}
                <td className="ac-grid__overall">{p.overall}%</td>
                <td>
                  <span className={`ac-standing ac-standing--${p.standing}`}>{STANDING_LABEL[p.standing]}</span>
                </td>
                <td className="ac-grid__action">
                  {p.isYou || p.standing === "compliant" ? null : reminded.has(p.name) ? (
                    <span className="ac-reminded">
                      <Check size={14} weight="bold" aria-hidden="true" /> Queued
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="ac-btn ac-btn--small"
                      onClick={() => remind(p.name)}
                      aria-label={`Send a reminder to ${p.name}`}
                    >
                      <BellRinging size={14} aria-hidden="true" /> Remind
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Team average</th>
              {courseAverages.map((a, i) => (
                <td key={i} className="ac-grid__cell">
                  <span className="ac-pct">{a}%</span>
                </td>
              ))}
              <td className="ac-grid__overall">{avg(courseAverages)}%</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="ac-sr" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
