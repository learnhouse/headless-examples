"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowSquareOut, Cloud, ListBullets, X } from "@phosphor-icons/react";
import { useCourses } from "@/lib/client";
import { courseIndex, useCorpus, type Corpus, type Term } from "@/components/cloze/kit/corpus";
import LessonSheet, { type SheetTarget } from "@/components/cloze/kit/lesson-sheet";
import { useQueryParam } from "@/components/cloze/kit/url";
import { highlight, layout, pickTerms, type Placed } from "./layout";

type View = "map" | "list";

export default function WordMap() {
  const { data: list, error: listError } = useCourses();
  const courses = useMemo(() => list?.courses ?? [], [list]);
  const [courseParam, setCourse] = useQueryParam("course");
  const [wordParam, setWord] = useQueryParam("word");
  const [viewParam, setView] = useQueryParam("view");
  const view: View = viewParam === "list" ? "list" : "map";
  const courseUuid = courseParam || courses[0]?.course_uuid || null;
  const { data: corpus, error, loading, retry } = useCorpus(courseUuid);
  const index = useMemo(() => (corpus ? courseIndex(corpus, { bigrams: true }) : null), [corpus]);
  const mapTerms = useMemo(() => (index ? pickTerms(index, 90) : []), [index]);
  const listTerms = useMemo(() => (index ? pickTerms(index, 150) : []), [index]);
  const selected = (wordParam && index?.terms.get(wordParam)) || null;
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  return (
    <div className="wc-app">
      <header className="wc-top">
        <div className="wc-brand">
          <Cloud size={22} weight="fill" aria-hidden />
          <span>Word map</span>
        </div>
        <nav className="wc-courses" aria-label="Courses">
          {!courses.length && !listError && <span className="wc-muted">Loading courses…</span>}
          {listError && <span className="wc-error">Couldn&apos;t load courses: {listError}</span>}
          {courses.map((c) => (
            <button
              key={c.course_uuid}
              type="button"
              className={`wc-course${c.course_uuid === courseUuid ? " is-on" : ""}`}
              aria-current={c.course_uuid === courseUuid ? "true" : undefined}
              onClick={() => {
                setWord(null);
                setCourse(c.course_uuid);
              }}
            >
              {c.name}
            </button>
          ))}
        </nav>
      </header>

      <main id="main" className="wc-main">
        <div className="wc-head">
          <div>
            <h1 className="wc-title">{corpus?.course.name ?? " "}</h1>
            <p className="wc-sub">
              {index
                ? `${index.terms.size.toLocaleString()} distinct words across ${index.lessons} lessons. Bigger and darker means more distinctive.`
                : "Reading every lesson in the course…"}
            </p>
          </div>
          <div className="wc-seg" role="radiogroup" aria-label="View">
            <button type="button" role="radio" aria-checked={view === "map"} className={view === "map" ? "is-on" : ""} onClick={() => setView(null)}>
              <Cloud size={16} aria-hidden /> Map
            </button>
            <button type="button" role="radio" aria-checked={view === "list"} className={view === "list" ? "is-on" : ""} onClick={() => setView("list")}>
              <ListBullets size={16} aria-hidden /> List
            </button>
          </div>
        </div>

        {error && (
          <p className="wc-error wc-box">
            Couldn&apos;t load this course: {error}{" "}
            <button type="button" className="wc-linkbtn" onClick={retry}>
              Try again
            </button>
          </p>
        )}

        <div className={`wc-body${selected ? " has-detail" : ""}`}>
          <div className="wc-stage">
            {loading || (!index && !error) ? (
              <div className="wc-loading" role="status">
                <span className="wc-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                Counting words in every lesson…
              </div>
            ) : index && view === "map" ? (
              <MapView key={courseUuid} terms={mapTerms} selected={selected} onSelect={(t) => setWord(t?.key ?? null)} />
            ) : index ? (
              <ListView terms={listTerms} selected={selected} onSelect={(t) => setWord(t.key)} lessons={index.lessons} />
            ) : null}
          </div>

          {selected && corpus && index && (
            <Detail
              term={selected}
              corpus={corpus}
              lessons={index.lessons}
              onClose={() => setWord(null)}
              onOpen={(lessonUuid, sentence) =>
                setSheet({
                  corpus,
                  lessonUuid,
                  highlight: sentence,
                  note: `The highlighted paragraph uses “${selected.display}”.`,
                })
              }
              sentenceOf={(id) => index.sentences.get(id)}
            />
          )}
        </div>

        <p className="wc-how">
          How the map is made: every lesson is split into words, common words (the, and, your…) are dropped, and each word
          gets a TF-IDF score per lesson: how often it appears there, discounted by how many lessons use it. A word&apos;s
          size is its total across the course, so terms that matter in a few lessons outrank words that are everywhere.
          Two-word phrases that come up three or more times are counted too. Words the author set in bold get a small
          boost.
        </p>
      </main>
      <LessonSheet target={sheet} onClose={() => setSheet(null)} />
    </div>
  );
}

/* ───────────────────────── Map ───────────────────────── */

function MapView({
  terms,
  selected,
  onSelect,
}: {
  terms: Term[];
  selected: Term | null;
  onSelect: (t: Term | null) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [placed, setPlaced] = useState<Placed[]>([]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      const h = w < 520 ? Math.round(w * 1.35) : Math.round(Math.min(640, Math.max(420, w * 0.62)));
      setSize((s) => (s && Math.abs(s.w - w) < 8 ? s : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Lay out once the size is known; text is measured on a canvas with
  // the map's own font so boxes fit the rendered words.
  useEffect(() => {
    if (!size || !svgRef.current) return;
    const ctx = document.createElement("canvas").getContext("2d");
    const family = getComputedStyle(svgRef.current).fontFamily;
    const measure = (text: string, px: number) => {
      if (!ctx) return text.length * px * 0.6;
      ctx.font = `600 ${px}px ${family}`;
      return ctx.measureText(text).width;
    };
    const limit = size.w < 520 ? 45 : 90;
    let alive = true;
    // Fonts may still be loading on first paint.
    document.fonts.ready.then(() => alive && setPlaced(layout(terms.slice(0, limit), size.w, size.h, measure)));
    return () => {
      alive = false;
    };
  }, [size, terms]);

  return (
    <div ref={boxRef} className="wc-mapbox">
      <svg
        ref={svgRef}
        className={`wc-map${selected ? " has-selection" : ""}`}
        width={size?.w ?? "100%"}
        height={size?.h ?? 420}
        viewBox={size ? `0 0 ${size.w} ${size.h}` : undefined}
        role="group"
        aria-label={`Word map of ${placed.length} words. Each word is a button; the list view has the same words in order.`}
        onClick={(e) => {
          if (e.target === e.currentTarget) onSelect(null);
        }}
      >
        {placed.map((p, i) => {
          const on = selected?.key === p.term.key;
          return (
            <text
              key={p.term.key}
              className={`wc-word wc-tier-${p.tier}${on ? " is-on" : ""}${p.term.bigram ? " is-phrase" : ""}`}
              x={p.x + p.w / 2}
              y={p.y + p.h / 2}
              fontSize={p.size}
              textAnchor="middle"
              dominantBaseline="central"
              style={{ animationDelay: `${Math.min(i * 14, 900)}ms` }}
              tabIndex={0}
              role="button"
              aria-pressed={on}
              aria-label={`${p.term.display}: ${p.term.count} mentions in ${p.term.df} lessons`}
              onClick={() => onSelect(on ? null : p.term)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(on ? null : p.term);
                }
              }}
            >
              {p.term.display}
            </text>
          );
        })}
      </svg>
      {size && !placed.length && <p className="wc-muted wc-mapbox__empty">Placing words…</p>}
    </div>
  );
}

/* ───────────────────────── List (accessible fallback) ───────────────────────── */

function ListView({
  terms,
  selected,
  onSelect,
  lessons,
}: {
  terms: Term[];
  selected: Term | null;
  onSelect: (t: Term) => void;
  lessons: number;
}) {
  const max = terms[0]?.weight || 1;
  return (
    <table className="wc-table">
      <caption className="wc-sr">Words ranked by TF-IDF weight</caption>
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">Word</th>
          <th scope="col">Mentions</th>
          <th scope="col">Lessons</th>
          <th scope="col">Weight</th>
        </tr>
      </thead>
      <tbody>
        {terms.map((t, i) => (
          <tr key={t.key} className={selected?.key === t.key ? "is-on" : ""}>
            <td className="wc-table__n">{i + 1}</td>
            <td>
              <button type="button" className="wc-table__word" onClick={() => onSelect(t)} aria-pressed={selected?.key === t.key}>
                {t.display}
              </button>
            </td>
            <td>{t.count}</td>
            <td>
              {t.df}/{lessons}
            </td>
            <td>
              <span className="wc-bar" aria-hidden>
                <span style={{ width: `${(t.weight / max) * 100}%` }} />
              </span>
              <span className="wc-sr">{t.weight.toFixed(1)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ───────────────────────── Detail ───────────────────────── */

function Detail({
  term,
  corpus,
  lessons,
  onClose,
  onOpen,
  sentenceOf,
}: {
  term: Term;
  corpus: Corpus;
  lessons: number;
  onClose: () => void;
  onOpen: (lessonUuid: string, sentence: string) => void;
  sentenceOf: (id: string) => { text: string; lesson: { uuid: string } } | undefined;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    if (window.innerWidth < 1000) ref.current?.scrollIntoView({ block: "start" });
  }, [term]);

  const byLesson = corpus.lessons
    .filter((l) => term.perLesson.has(l.uuid))
    .map((l) => ({
      lesson: l,
      count: term.perLesson.get(l.uuid)!,
      sentences: term.sentenceIds.map(sentenceOf).filter((s) => s && s.lesson.uuid === l.uuid) as { text: string }[],
    }))
    .sort((a, b) => b.count - a.count || a.lesson.index - b.lesson.index);

  return (
    <aside className="wc-detail" ref={ref} tabIndex={-1} aria-labelledby="wc-detail-title">
      <div className="wc-detail__head">
        <div>
          <span className="wc-detail__kicker">{term.bigram ? "Phrase" : "Word"}</span>
          <h2 id="wc-detail-title" className="wc-detail__title">
            {term.display}
          </h2>
        </div>
        <button type="button" className="wc-close" onClick={onClose} aria-label="Close word details">
          <X size={16} weight="bold" aria-hidden />
        </button>
      </div>
      <dl className="wc-facts">
        <div>
          <dt>Mentions</dt>
          <dd>{term.count}</dd>
        </div>
        <div>
          <dt>Lessons</dt>
          <dd>
            {term.df}/{lessons}
          </dd>
        </div>
        <div>
          <dt>Weight</dt>
          <dd>{term.weight.toFixed(1)}</dd>
        </div>
      </dl>
      <ol className="wc-lessons">
        {byLesson.map(({ lesson, count, sentences }) => (
          <li key={lesson.uuid} className="wc-lesson">
            <div className="wc-lesson__head">
              <span className="wc-lesson__name">{lesson.name}</span>
              <span className="wc-lesson__count">{count}×</span>
            </div>
            <span className="wc-lesson__chap">
              Chapter {lesson.chapterIndex + 1} · {lesson.chapter}
            </span>
            <ul className="wc-snips">
              {sentences.slice(0, 3).map((s, i) => (
                <li key={i}>
                  <button type="button" className="wc-snip" onClick={() => onOpen(lesson.uuid, s.text)}>
                    <span className="wc-snip__text">
                      {highlight(s.text, term).map((part, j) => (part.hit ? <mark key={j}>{part.text}</mark> : <span key={j}>{part.text}</span>))}
                    </span>
                    <ArrowSquareOut size={14} className="wc-snip__go" aria-label="Open in lesson" />
                  </button>
                </li>
              ))}
            </ul>
            {sentences.length > 3 && <span className="wc-more">and {sentences.length - 3} more in this lesson</span>}
          </li>
        ))}
      </ol>
    </aside>
  );
}
