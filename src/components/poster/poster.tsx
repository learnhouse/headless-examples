"use client";

import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { DeviceMobile, Printer } from "@phosphor-icons/react";
import { type CourseStructure } from "@/lib/api";
import { useCourse, useCourses } from "@/lib/client";
import { encodeQr, qrPath } from "./qr";

const PALETTES = [
  { id: "ink", label: "Ink", accent: "#1F2937", soft: "#EEF0F3" },
  { id: "signal", label: "Signal", accent: "#D9480F", soft: "#FDEDE4" },
  { id: "forest", label: "Forest", accent: "#1F6F50", soft: "#E5F2EC" },
  { id: "cobalt", label: "Cobalt", accent: "#1D4ED8", soft: "#E6EDFD" },
];

/** QR code as an SVG, with the standard four-module quiet zone. */
export function QrSvg({ text, label }: { text: string; label: string }) {
  const { path, size, error } = useMemo(() => {
    try {
      const qr = encodeQr(text);
      return { path: qrPath(qr), size: qr.size + 8, error: null };
    } catch (e) {
      return { path: "", size: 29, error: (e as Error).message };
    }
  }, [text]);
  if (error) return <span className="ps-qr ps-qr--error">{error}</span>;
  return (
    <svg className="ps-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

const noSubscribe = () => () => {};
/** This page's origin, for the QR links (empty during SSR). */
function useOrigin() {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
}

function PosterSheet({ course, origin, palette }: { course: CourseStructure; origin: string; palette: (typeof PALETTES)[number] }) {
  const chapters = course.chapters.filter((c) => c.activities.length > 0);
  const cells = chapters.length + 1; // + the whole-course card
  const dense = cells > 6;
  const host = origin.replace(/^https?:\/\//, "");
  const style = { "--ps-accent": palette.accent, "--ps-soft": palette.soft, } as CSSProperties;

  return (
    <article className={`ps-sheet${dense ? " ps-sheet--dense" : ""}`} style={style} aria-label={`Poster for ${course.name}`}>
      <header className="ps-sheet__head">
        <p className="ps-sheet__org">LearnHouse University</p>
        <h1 className="ps-sheet__title">{course.name}</h1>
        {course.description && <p className="ps-sheet__desc">{course.description}</p>}
        <p className="ps-sheet__stats">
          {chapters.length} chapters <span aria-hidden="true">·</span>{" "}
          {chapters.reduce((n, c) => n + c.activities.length, 0)} lessons
        </p>
      </header>

      <ol className={`ps-grid${dense ? " ps-grid--dense" : ""}`}>
        {chapters.map((ch, i) => {
          const first = ch.activities[0];
          const url = `${origin}/docs/${course.course_uuid}/${first.activity_uuid}`;
          return (
            <li key={ch.chapter_uuid} className="ps-cell">
              <QrSvg text={url} label={`QR code: open “${first.name}”`} />
              <div className="ps-cell__text">
                <span className="ps-cell__num">Chapter {i + 1}</span>
                <h2 className="ps-cell__name">{ch.name}</h2>
                <ul className="ps-cell__lessons">
                  {ch.activities.slice(0, 4).map((a) => (
                    <li key={a.activity_uuid}>{a.name}</li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
        <li className="ps-cell ps-cell--all">
          <QrSvg text={`${origin}/docs/${course.course_uuid}`} label="QR code: open the course overview" />
          <div className="ps-cell__text">
            <span className="ps-cell__num">Whole course</span>
            <h2 className="ps-cell__name">Start from the overview</h2>
            <p className="ps-cell__note">Every chapter, in order, with your place saved on this device.</p>
          </div>
        </li>
      </ol>

      <footer className="ps-sheet__foot">
        <span className="ps-sheet__scan">
          <DeviceMobile weight="bold" aria-hidden="true" />
          Point your phone camera at a code to open the first lesson of that chapter.
        </span>
        <span className="ps-sheet__host">{host}</span>
      </footer>
    </article>
  );
}

export default function PosterStudio() {
  const { data, loading, error } = useCourses();
  const courses = data?.courses ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  const [paletteId, setPaletteId] = useState("ink");
  const courseUuid = picked ?? courses[0]?.course_uuid ?? null;
  const course = useCourse(courseUuid);
  const origin = useOrigin();
  const palette = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0];

  return (
    <div className="ps-page">
      <div className="ps-controls" role="region" aria-label="Poster settings">
        <div className="ps-controls__group">
          <label htmlFor="ps-course">Course</label>
          <select
            id="ps-course"
            value={courseUuid ?? ""}
            disabled={loading}
            onChange={(e) => setPicked(e.target.value)}
          >
            {loading && <option value="">Loading…</option>}
            {courses.map((c) => (
              <option key={c.course_uuid} value={c.course_uuid}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="ps-controls__group ps-palette">
          <legend>Colour</legend>
          {PALETTES.map((p) => (
            <label key={p.id} className="ps-swatch" title={p.label} style={{ background: p.accent }}>
              <input
                type="radio"
                name="ps-palette"
                value={p.id}
                checked={paletteId === p.id}
                onChange={() => setPaletteId(p.id)}
              />
              <span className="ps-sr">{p.label}</span>
            </label>
          ))}
        </fieldset>
        <button type="button" className="ps-print" onClick={() => window.print()} disabled={!course.data}>
          <Printer weight="bold" aria-hidden="true" /> Print A4 poster
        </button>
      </div>

      <div className="ps-desk">
        {error && <p className="ps-msg">Courses couldn&rsquo;t load. {error}</p>}
        {course.error && <p className="ps-msg">This course couldn&rsquo;t load. {course.error}</p>}
        {(course.loading || loading || !origin) && !error && (
          <div className="ps-sheet ps-sheet--loading" aria-label="Loading poster">
            <span />
            <span />
            <span />
          </div>
        )}
        {course.data && origin && <PosterSheet course={course.data} origin={origin} palette={palette} />}
      </div>
    </div>
  );
}
