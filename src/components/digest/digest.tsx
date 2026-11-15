"use client";

import {
  Archive,
  ArrowBendUpLeft,
  Check,
  Copy,
  DeviceMobile,
  Desktop,
  EnvelopeSimple,
  PaperPlaneTilt,
  Star,
  Trash,
  Tray,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import BackToDemos from "@/components/back-to-demos";
import { type ActivityDetail, type CourseStructure, getThumbnailUrl } from "@/lib/api";
import { fetchJson, useCourses } from "@/lib/client";
import { buildDigestHtml, digestCourse } from "./email";

type Bundle = { structure: CourseStructure; content: Record<string, ActivityDetail> } | { error: string };

/** Structure and lesson bodies for each picked course, fetched as they are picked. */
function useBundles(uuids: string[]) {
  const [map, setMap] = useState<Record<string, Bundle>>({});
  const key = uuids.join(",");
  useEffect(() => {
    let alive = true;
    for (const u of key ? key.split(",") : []) {
      Promise.all([
        fetchJson<CourseStructure>(`/api/courses/${u}`),
        fetchJson<Record<string, ActivityDetail>>(`/api/courses/${u}/content`),
      ])
        .then(([structure, content]) => alive && setMap((m) => ({ ...m, [u]: { structure, content } })))
        .catch((e: Error) => alive && setMap((m) => ({ ...m, [u]: { error: e.message } })));
    }
    return () => {
      alive = false;
    };
  }, [key]);
  return map;
}

const noop = () => () => {};
const useOrigin = () =>
  useSyncExternalStore(noop, () => window.location.origin, () => "https://academy.example");

function mondayLabel(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `Week of ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}
const useWeek = () => useSyncExternalStore(noop, mondayLabel, () => "This week");

const DEFAULT_INTRO =
  "Short lessons picked from the courses you follow. Each one takes a few minutes, and every course picks up where you left off.";

const INBOX = [
  { from: "Studio Pell", subject: "Invoice 2041 for October", snippet: "Thanks for your business. Your invoice is attached…", time: "8:12 AM" },
  { from: "Calendar", subject: "Team retro today at 3 PM", snippet: "Room: Juniper. Agenda: what we shipped, what slipped…", time: "Yesterday" },
  { from: "Ravi Menon", subject: "Re: Workshop slides", snippet: "Looks good. Can we swap slides 4 and 5 before…", time: "Mon" },
];

export default function Digest() {
  const courses = useCourses();
  const list = useMemo(() => courses.data?.courses ?? [], [courses.data]);
  const orgUuid = courses.data?.orgUuid ?? "";
  const [picked, setPicked] = useState<string[] | null>(null);
  const [perCourse, setPerCourse] = useState(2);
  const [intro, setIntro] = useState(DEFAULT_INTRO);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [copied, setCopied] = useState(false);
  const origin = useOrigin();
  const week = useWeek();

  // Default: the first three courses, until someone changes the selection.
  const selected = picked ?? list.slice(0, 3).map((c) => c.course_uuid);
  const bundles = useBundles(selected);

  const toggle = (uuid: string) => {
    const next = selected.includes(uuid)
      ? selected.filter((u) => u !== uuid)
      : list.map((c) => c.course_uuid).filter((u) => u === uuid || selected.includes(u));
    setPicked(next);
  };

  const selectedKey = selected.join(",");
  const failed = selected.filter((u) => bundles[u] && "error" in bundles[u]);
  const pending = selected.filter((u) => !bundles[u]).length;

  const digestCourses = useMemo(
    () =>
      (selectedKey ? selectedKey.split(",") : [])
        .map((u) => bundles[u])
        .filter((b): b is Extract<Bundle, { structure: unknown }> => !!b && "structure" in b)
        .map((b) => digestCourse(b.structure, b.content, perCourse)),
    [selectedKey, bundles, perCourse]
  );
  const lessonTotal = digestCourses.reduce((n, c) => n + c.featured.length, 0);
  const subject = `Your week at LearnHouse University: ${lessonTotal} ${lessonTotal === 1 ? "lesson" : "lessons"} to read`;

  const html = useMemo(
    () => buildDigestHtml({ origin, week, subject, intro, courses: digestCourses }),
    [origin, week, subject, intro, digestCourses]
  );
  // Links in the preview open a new tab instead of navigating the frame.
  const previewHtml = html.replace("<head>", '<head>\n<base target="_blank">');

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = () => navigator.clipboard?.writeText(html).then(() => setCopied(true), () => setCopied(false));

  return (
    <div className="dg-page">
      <aside className="dg-builder" aria-labelledby="dg-builder-title">
        <div className="dg-builder__head">
          <BackToDemos className="dg-back" />
          <h1 id="dg-builder-title">Weekly digest</h1>
          <p>Choose what goes in this week’s email. The preview on the right is the exact HTML you copy.</p>
        </div>

        <fieldset className="dg-group">
          <legend>Courses</legend>
          {courses.loading && <p className="dg-note">Loading courses…</p>}
          {courses.error && <p className="dg-note dg-note--error">Courses could not load: {courses.error}</p>}
          <ul className="dg-courses">
            {list.map((c) => {
              const on = selected.includes(c.course_uuid);
              const thumb = getThumbnailUrl(orgUuid, c.course_uuid, c.thumbnail_image);
              return (
                <li key={c.course_uuid}>
                  <label className={`dg-course${on ? " is-on" : ""}`}>
                    <input type="checkbox" checked={on} onChange={() => toggle(c.course_uuid)} />
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" loading="lazy" />
                    ) : (
                      <span className="dg-course__noimg" />
                    )}
                    <span className="dg-course__name">{c.name}</span>
                    <span className="dg-course__check" aria-hidden="true">
                      <Check size={12} weight="bold" />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <div className="dg-group">
          <span className="dg-label" id="dg-per">
            Lessons per course
          </span>
          <div className="dg-seg" role="group" aria-labelledby="dg-per">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={perCourse === n} onClick={() => setPerCourse(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="dg-group">
          <label className="dg-label" htmlFor="dg-intro">
            Opening note
          </label>
          <textarea id="dg-intro" rows={4} value={intro} onChange={(e) => setIntro(e.target.value)} />
        </div>

        <div className="dg-actions">
          <button type="button" className="dg-copy" onClick={copy} disabled={!digestCourses.length}>
            {copied ? <Check size={16} weight="bold" /> : <Copy size={16} />}
            <span aria-live="polite">{copied ? "Copied to clipboard" : "Copy HTML"}</span>
          </button>
          <p className="dg-note">
            {digestCourses.length} {digestCourses.length === 1 ? "course" : "courses"} · {lessonTotal}{" "}
            {lessonTotal === 1 ? "lesson" : "lessons"} · {(html.length / 1024).toFixed(1)} KB, inline-styled tables
          </p>
        </div>
      </aside>

      <section className="dg-client" aria-label="Email preview">
        <header className="dg-client__bar">
          <span className="dg-client__brand">
            <EnvelopeSimple size={18} weight="fill" aria-hidden="true" />
            Mailroom
          </span>
          <span className="dg-client__search" aria-hidden="true">
            Search mail
          </span>
          <div className="dg-device" role="group" aria-label="Preview width">
            <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} aria-label="Desktop width">
              <Desktop size={16} />
            </button>
            <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")} aria-label="Phone width">
              <DeviceMobile size={16} />
            </button>
          </div>
        </header>

        <div className="dg-client__body">
          <nav className="dg-inbox" aria-label="Inbox">
            <ul className="dg-folders">
              <li className="is-active">
                <Tray size={16} aria-hidden="true" /> Inbox <span>4</span>
              </li>
              <li>
                <Star size={16} aria-hidden="true" /> Starred
              </li>
              <li>
                <PaperPlaneTilt size={16} aria-hidden="true" /> Sent
              </li>
            </ul>
            <ul className="dg-threads">
              <li className="is-active is-unread">
                <strong>LearnHouse University</strong>
                <time>9:00 AM</time>
                <span className="dg-threads__subject">{subject}</span>
                <span className="dg-threads__snippet">{intro}</span>
              </li>
              {INBOX.map((m) => (
                <li key={m.subject}>
                  <strong>{m.from}</strong>
                  <time>{m.time}</time>
                  <span className="dg-threads__subject">{m.subject}</span>
                  <span className="dg-threads__snippet">{m.snippet}</span>
                </li>
              ))}
            </ul>
          </nav>

          <article className="dg-read">
            <div className="dg-read__tools" aria-hidden="true">
              <ArrowBendUpLeft size={17} />
              <Archive size={17} />
              <Trash size={17} />
            </div>
            <h2 className="dg-read__subject">{subject}</h2>
            <div className="dg-read__from">
              <span className="dg-read__avatar" aria-hidden="true">
                LU
              </span>
              <div>
                <strong>LearnHouse University</strong> <span>&lt;digest@learnhouse-university.example&gt;</span>
                <p>To: you@alder-finch.example · {week}</p>
              </div>
            </div>

            <div className={`dg-frame dg-frame--${device}`}>
              {failed.length > 0 && (
                <p className="dg-note dg-note--error" role="alert">
                  {failed.length} {failed.length === 1 ? "course" : "courses"} could not load and {failed.length === 1 ? "is" : "are"} left out.
                </p>
              )}
              {pending > 0 && (
                <p className="dg-note dg-loading" aria-live="polite">
                  Fetching lessons for {pending} {pending === 1 ? "course" : "courses"}…
                </p>
              )}
              {!selected.length && !courses.loading ? (
                <div className="dg-empty">
                  <EnvelopeSimple size={28} aria-hidden="true" />
                  <p>Pick at least one course to build the digest.</p>
                </div>
              ) : (
                <EmailFrame html={previewHtml} title={subject} />
              )}
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}

/** Renders the email in an iframe and grows it to the content's height. */
function EmailFrame({ html, title }: { html: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(900);

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    let ro: ResizeObserver | null = null;
    const attach = () => {
      const body = frame.contentDocument?.body;
      if (!body) return;
      ro?.disconnect();
      ro = new ResizeObserver(() => setHeight(body.scrollHeight));
      ro.observe(body);
    };
    frame.addEventListener("load", attach);
    attach();
    return () => {
      frame.removeEventListener("load", attach);
      ro?.disconnect();
    };
  }, []);

  return <iframe ref={ref} className="dg-iframe" srcDoc={html} title={`Email: ${title}`} style={{ height }} />;
}
