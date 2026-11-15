"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  ArrowRight,
  BookOpenText,
  CheckCircle,
  Circle,
  Keyboard,
  Trophy,
} from "@phosphor-icons/react";
import { useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { useCorpus, type Corpus } from "@/components/cloze/kit/corpus";
import LessonSheet, { type SheetTarget } from "@/components/cloze/kit/lesson-sheet";
import { useQueryParam } from "@/components/cloze/kit/url";
import { lessonPassages, stats, typeableLessons, type Passage, type RunStats } from "./passages";

interface Run extends RunStats {
  at: number;
  lesson: string;
  lessonName: string;
  passage: number;
}

export default function Typist() {
  const { data: list, error: listError } = useCourses();
  const courses = useMemo(() => list?.courses ?? [], [list]);
  const [courseParam, setCourse] = useQueryParam("course");
  const [lessonParam, setLesson] = useQueryParam("lesson");
  const [pParam, setP] = useQueryParam("p");
  const courseUuid = courseParam || courses[0]?.course_uuid || null;
  const { data: corpus, error, loading, retry } = useCorpus(courseUuid);

  const lessons = useMemo(() => (corpus ? typeableLessons(corpus) : []), [corpus]);
  const lesson = lessons.find((l) => l.uuid === lessonParam) ?? lessons[0];
  const passages = useMemo(() => (corpus && lesson ? lessonPassages(corpus, lesson.uuid) : []), [corpus, lesson]);
  const pIndex = Math.min(Math.max(0, Number(pParam) || 0), Math.max(0, passages.length - 1));
  const passage = passages[pIndex];

  const progress = useProgress("typing");
  const runs = useMemo(() => (progress.state.extra.runs as Run[] | undefined) ?? [], [progress.state.extra.runs]);
  const doneList = (lesson && (progress.state.extra[`done:${lesson.uuid}`] as number[] | undefined)) || [];
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  const goPassage = useCallback((n: number) => setP(n ? String(n) : null), [setP]);

  const onFinish = useCallback(
    (p: Passage, s: RunStats) => {
      const run: Run = { ...s, at: Date.now(), lesson: p.lesson.uuid, lessonName: p.lesson.name, passage: p.index };
      progress.setExtra("runs", [...runs, run].slice(-40));
      const key = `done:${p.lesson.uuid}`;
      const done = new Set((progress.state.extra[key] as number[] | undefined) ?? []);
      done.add(p.index);
      progress.setExtra(key, [...done]);
      if (done.size >= passages.length) progress.markDone(p.lesson.uuid);
    },
    [progress, runs, passages.length]
  );

  const lessonBest = lesson ? Math.max(0, ...runs.filter((r) => r.lesson === lesson.uuid).map((r) => r.wpm)) : 0;
  const overallBest = Math.max(0, ...runs.map((r) => r.wpm));

  return (
    <div className="ty-app">
      <header className="ty-top">
        <div className="ty-brand">
          <Keyboard size={22} weight="duotone" aria-hidden />
          <span>Typist</span>
        </div>
        <div className="ty-pickers">
          <label className="ty-field">
            <span>Course</span>
            <select
              value={courseUuid ?? ""}
              onChange={(e) => {
                setLesson(null);
                setP(null);
                setCourse(e.target.value);
              }}
              disabled={!courses.length}
            >
              {!courses.length && <option value="">Loading courses…</option>}
              {courses.map((c) => (
                <option key={c.course_uuid} value={c.course_uuid}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="ty-field ty-field--wide">
            <span>Lesson</span>
            <select
              value={lesson?.uuid ?? ""}
              onChange={(e) => {
                setP(null);
                setLesson(e.target.value);
              }}
              disabled={!lessons.length}
            >
              {!lessons.length && <option value="">{loading ? "Loading lessons…" : "No lessons"}</option>}
              {lessons.map((l) => (
                <option key={l.uuid} value={l.uuid}>
                  {l.chapterIndex + 1}.{l.index + 1} {l.name}
                  {progress.isDone(l.uuid) ? " ✓" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <main id="main" className="ty-main">
        {listError && <p className="ty-msg ty-msg--error">Couldn&apos;t load courses: {listError}</p>}
        {error && (
          <div className="ty-msg ty-msg--error">
            Couldn&apos;t load this course: {error}{" "}
            <button type="button" className="ty-linkbtn" onClick={retry}>
              Try again
            </button>
          </div>
        )}
        {(loading || (!corpus && !error && !listError)) && (
          <div className="ty-skeleton" role="status">
            <span className="ty-sr">Loading lesson text…</span>
            <i />
            <i />
            <i />
          </div>
        )}
        {corpus && !lesson && <p className="ty-msg">This course has no lesson text to type.</p>}

        {corpus && lesson && passage && (
          <div className="ty-grid">
            <div className="ty-col">
              <div className="ty-where">
                <span className="ty-where__chap">
                  Chapter {lesson.chapterIndex + 1} · {lesson.chapter}
                </span>
                <h1 className="ty-where__title">{lesson.name}</h1>
                <span className="ty-where__count">
                  Passage {pIndex + 1} of {passages.length}
                </span>
              </div>
              <Drill
                key={passage.id}
                passage={passage}
                corpus={corpus}
                best={lessonBest}
                hasNext={pIndex + 1 < passages.length}
                onNext={() => goPassage(pIndex + 1)}
                onFinish={onFinish}
                onSource={setSheet}
                sheetOpen={!!sheet}
              />
            </div>

            <aside className="ty-side" aria-label="Passages and history">
              <section className="ty-panel">
                <h2 className="ty-panel__title">Passages in this lesson</h2>
                <ol className="ty-passages">
                  {passages.map((p) => {
                    const done = doneList.includes(p.index);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          className={`ty-passage${p.index === pIndex ? " is-current" : ""}`}
                          aria-current={p.index === pIndex ? "step" : undefined}
                          onClick={() => goPassage(p.index)}
                        >
                          {done ? (
                            <CheckCircle size={16} weight="fill" className="ty-passage__ok" aria-label="Typed" />
                          ) : (
                            <Circle size={16} aria-hidden />
                          )}
                          <span className="ty-passage__text">{p.text}</span>
                          <span className="ty-passage__len">{p.text.length}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>

              <section className="ty-panel">
                <h2 className="ty-panel__title">Your runs</h2>
                {runs.length === 0 ? (
                  <p className="ty-panel__empty">Finish a passage and your speed shows up here.</p>
                ) : (
                  <>
                    <p className="ty-best">
                      <Trophy size={16} weight="fill" aria-hidden /> Best {overallBest} wpm
                      {lessonBest > 0 && <span> · {lessonBest} in this lesson</span>}
                    </p>
                    <Spark runs={runs.slice(-20)} />
                    <ul className="ty-runs">
                      {runs
                        .slice(-5)
                        .reverse()
                        .map((r) => (
                          <li key={r.at}>
                            <span className="ty-runs__wpm">{r.wpm}</span>
                            <span className="ty-runs__unit">wpm</span>
                            <span className="ty-runs__acc">{r.accuracy}%</span>
                            <span className="ty-runs__name">{r.lessonName}</span>
                          </li>
                        ))}
                    </ul>
                  </>
                )}
              </section>
            </aside>
          </div>
        )}
      </main>
      <LessonSheet target={sheet} onClose={() => setSheet(null)} />
    </div>
  );
}

/* ───────────────────────── The drill ───────────────────────── */

function Drill({
  passage,
  corpus,
  best,
  hasNext,
  onNext,
  onFinish,
  onSource,
  sheetOpen,
}: {
  passage: Passage;
  corpus: Corpus;
  best: number;
  hasNext: boolean;
  onNext: () => void;
  onFinish: (p: Passage, s: RunStats) => void;
  onSource: (t: SheetTarget) => void;
  sheetOpen: boolean;
}) {
  const text = passage.text;
  const [typed, setTyped] = useState("");
  const [keys, setKeys] = useState(0);
  const [errors, setErrors] = useState(0);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<(RunStats & { prevBest: number }) | null>(null);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const restart = useCallback(() => {
    setTyped("");
    setKeys(0);
    setErrors(0);
    setStartAt(null);
    setResult(null);
    inputRef.current?.focus();
  }, []);

  // Ticking clock for live WPM while a run is going.
  useEffect(() => {
    if (startAt == null || result) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [startAt, result]);

  useEffect(() => {
    if (result) nextRef.current?.focus();
  }, [result]);

  // Any printable key while nothing else has focus starts typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheetOpen || result || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      if (el && el !== document.body) return;
      if (e.key.length === 1) inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen, result]);

  const onChange = (value: string) => {
    if (result) return;
    const v = value.replace(/\n/g, " ").slice(0, text.length);
    const t0 = startAt ?? Date.now();
    if (startAt == null) setStartAt(t0);
    // Count new keystrokes and mistakes as they're made.
    let k = keys;
    let err = errors;
    if (v.length > typed.length) {
      for (let i = typed.length; i < v.length; i++) {
        k++;
        if (v[i] !== text[i]) err++;
      }
    }
    setKeys(k);
    setErrors(err);
    setTyped(v);
    setNow(Date.now());
    if (v.length === text.length) {
      const s = stats(text, v, k, err, Date.now() - t0);
      setResult({ ...s, prevBest: best });
      onFinish(passage, s);
    }
  };

  const live = stats(text, typed, keys, errors, startAt ? now - startAt : 0);
  const pct = Math.round((typed.length / text.length) * 100);

  return (
    <section className="ty-drill" aria-label="Typing drill">
      <div
        className={`ty-sheet${focused ? " is-focused" : ""}${result ? " is-done" : ""}`}
        onClick={() => inputRef.current?.focus()}
      >
        <p className="ty-text" aria-hidden>
          {[...text].map((ch, i) => {
            let cls = "ty-ch";
            if (i < typed.length) cls += typed[i] === ch ? " is-ok" : " is-bad";
            if (ch === " ") cls += " is-space";
            if (i === typed.length && focused && !result) cls += " is-caret";
            return (
              <span key={i} className={cls}>
                {ch}
              </span>
            );
          })}
        </p>
        <textarea
          ref={inputRef}
          className="ty-input"
          value={typed}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              restart();
            }
            if (e.key === "Enter") e.preventDefault();
          }}
          aria-label={`Type this passage: ${text}`}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          readOnly={!!result}
          rows={1}
        />
        {!focused && !result && (
          <span className="ty-hint" aria-hidden>
            {typed.length ? "Click to keep typing" : "Click here or press any key to start"}
          </span>
        )}
      </div>

      <div className="ty-bar" aria-hidden={!!result}>
        <div className="ty-bar__fill" style={{ width: `${pct}%` }} />
      </div>

      {!result ? (
        <dl className="ty-live" aria-live="off">
          <div>
            <dt>Speed</dt>
            <dd>
              {live.wpm} <small>wpm</small>
            </dd>
          </div>
          <div>
            <dt>Accuracy</dt>
            <dd>
              {live.accuracy}
              <small>%</small>
            </dd>
          </div>
          <div>
            <dt>Time</dt>
            <dd>
              {live.seconds.toFixed(0)}
              <small>s</small>
            </dd>
          </div>
          <div>
            <dt>Mistakes</dt>
            <dd>{errors}</dd>
          </div>
          <button type="button" className="ty-ghost" onClick={restart} disabled={!typed.length}>
            <ArrowCounterClockwise size={15} aria-hidden /> Restart <kbd>Esc</kbd>
          </button>
        </dl>
      ) : (
        <div className="ty-result" role="status">
          <div className="ty-result__head">
            <p className="ty-result__wpm">
              {result.wpm}
              <span>words per minute</span>
            </p>
            {result.wpm > result.prevBest && result.prevBest > 0 && (
              <span className="ty-badge">
                <Trophy size={14} weight="fill" aria-hidden /> New best for this lesson (was {result.prevBest})
              </span>
            )}
          </div>
          <dl className="ty-result__stats">
            <div>
              <dt>Accuracy</dt>
              <dd>{result.accuracy}%</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{result.seconds.toFixed(1)}s</dd>
            </div>
            <div>
              <dt>Mistakes</dt>
              <dd>{result.errors}</dd>
            </div>
            <div>
              <dt>Characters</dt>
              <dd>{result.chars}</dd>
            </div>
          </dl>
          <div className="ty-result__actions">
            {hasNext ? (
              <button ref={nextRef} type="button" className="ty-btn ty-btn--primary" onClick={onNext}>
                Next passage <ArrowRight size={16} weight="bold" aria-hidden />
              </button>
            ) : (
              <span className="ty-result__end">Last passage of this lesson.</span>
            )}
            <button ref={hasNext ? undefined : nextRef} type="button" className="ty-btn" onClick={restart}>
              <ArrowCounterClockwise size={16} aria-hidden /> Type it again
            </button>
            <button
              type="button"
              className="ty-btn"
              onClick={() =>
                onSource({
                  corpus,
                  lessonUuid: passage.lesson.uuid,
                  highlight: passage.anchor,
                  note: "The highlighted paragraph is where this passage starts.",
                })
              }
            >
              <BookOpenText size={16} aria-hidden /> Read it in the lesson
            </button>
          </div>
        </div>
      )}
      <p className="ty-foot">
        Passages are sentences from the lesson, in order, with curly quotes and dashes swapped for keys you can type.
      </p>
    </section>
  );
}

function Spark({ runs }: { runs: Run[] }) {
  if (runs.length < 2) return null;
  const max = Math.max(...runs.map((r) => r.wpm), 10);
  const w = 240;
  const h = 48;
  const pts = runs.map((r, i) => `${(i / (runs.length - 1)) * w},${h - (r.wpm / max) * (h - 6) - 3}`).join(" ");
  return (
    <svg className="ty-spark" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Speed over your last ${runs.length} runs`}>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
