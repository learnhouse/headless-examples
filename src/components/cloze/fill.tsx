"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  BookOpenText,
  BracketsSquare,
  Check,
  Info,
  Keyboard,
  Shuffle,
  SquaresFour,
  X,
} from "@phosphor-icons/react";
import { useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import { courseIndex, useCorpus, type Corpus } from "./kit/corpus";
import LessonSheet, { type SheetTarget } from "./kit/lesson-sheet";
import { useQueryParam } from "./kit/url";
import { buildSet, distractors, grade, type Grade } from "./items";

const SET_SIZE = 10;
type Mode = "bank" | "type";

export default function FillTheGap() {
  const { data: list, error: listError } = useCourses();
  const courses = useMemo(() => list?.courses ?? [], [list]);
  const [courseParam, setCourse] = useQueryParam("course");
  const [lessonParam, setLesson] = useQueryParam("lesson");
  const courseUuid = courseParam || courses[0]?.course_uuid || null;
  const { data: corpus, error, loading, retry } = useCorpus(courseUuid);
  const progress = useProgress("cloze");
  const mode: Mode = progress.state.extra.mode === "type" ? "type" : "bank";
  const [seed, setSeed] = useState(1);

  const lessons = useMemo(
    () => (corpus ? corpus.lessons.filter((l) => corpus.sentences.some((s) => s.lesson.uuid === l.uuid)) : []),
    [corpus]
  );
  const lessonUuid = lessons.some((l) => l.uuid === lessonParam) ? lessonParam : null;

  return (
    <div className="cz-app">
      <header className="cz-top">
        <div className="cz-brand">
          <span className="cz-brand__mark" aria-hidden>
            <BracketsSquare size={20} weight="bold" />
          </span>
          <span>Fill the gap</span>
        </div>
        <div className="cz-controls">
          <label className="cz-field">
            <span>Course</span>
            <select
              value={courseUuid ?? ""}
              onChange={(e) => {
                setLesson(null);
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
          <label className="cz-field">
            <span>Sentences from</span>
            <select value={lessonUuid ?? ""} onChange={(e) => setLesson(e.target.value || null)} disabled={!lessons.length}>
              <option value="">Every lesson</option>
              {lessons.map((l) => (
                <option key={l.uuid} value={l.uuid}>
                  {l.chapterIndex + 1}.{l.index + 1} {l.name}
                </option>
              ))}
            </select>
          </label>
          <div className="cz-field">
            <span id="cz-mode-label">Answer with</span>
            <div className="cz-seg" role="radiogroup" aria-labelledby="cz-mode-label">
              <button
                type="button"
                role="radio"
                aria-checked={mode === "bank"}
                className={mode === "bank" ? "is-on" : ""}
                onClick={() => progress.setExtra("mode", "bank")}
              >
                <SquaresFour size={16} aria-hidden /> Word bank
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "type"}
                className={mode === "type" ? "is-on" : ""}
                onClick={() => progress.setExtra("mode", "type")}
              >
                <Keyboard size={16} aria-hidden /> Typing
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="main" className="cz-main">
        {listError && <p className="cz-msg cz-msg--error">Couldn&apos;t load courses: {listError}</p>}
        {error && (
          <p className="cz-msg cz-msg--error">
            Couldn&apos;t load this course: {error}{" "}
            <button type="button" className="cz-linkbtn" onClick={retry}>
              Try again
            </button>
          </p>
        )}
        {(loading || (!corpus && !error && !listError)) && (
          <div className="cz-loading" role="status">
            <span className="cz-sr">Reading the course and picking blanks…</span>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="cz-loading__row">
                <i />
                <i />
              </div>
            ))}
          </div>
        )}
        {corpus && (
          <ClozeSet
            key={`${corpus.course.course_uuid}:${lessonUuid}:${seed}:${mode}`}
            corpus={corpus}
            lessonUuid={lessonUuid}
            seed={seed}
            mode={mode}
            onNewSet={() => setSeed((s) => s + 1)}
          />
        )}
      </main>
    </div>
  );
}

/* ───────────────────────── One set ───────────────────────── */

function ClozeSet({
  corpus,
  lessonUuid,
  seed,
  mode,
  onNewSet,
}: {
  corpus: Corpus;
  lessonUuid: string | null;
  seed: number;
  mode: Mode;
  onNewSet: () => void;
}) {
  const items = useMemo(() => buildSet(corpus, lessonUuid, SET_SIZE, seed), [corpus, lessonUuid, seed]);
  const bank = useMemo(() => {
    const extra = distractors(corpus, items, Math.min(5, Math.max(3, Math.round(items.length / 2))), seed);
    // A word capitalised only because it opens the sentence is shown in
    // its usual case, so the bank doesn't give away which blank is first.
    const shown = (i: (typeof items)[number]) =>
      i.answer.toLowerCase() === i.term.display.toLowerCase() ? i.term.display : i.answer;
    return [...items.map((i) => ({ id: i.id, word: shown(i) })), ...extra.map((w, n) => ({ id: `x${n}`, word: w }))].sort(
      (a, b) => a.word.localeCompare(b.word, undefined, { sensitivity: "base" })
    );
  }, [corpus, items, seed]);
  const lessonCount = courseIndex(corpus).lessons;

  const [values, setValues] = useState<Record<string, string>>({});
  // Word bank: which chip filled which blank.
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);
  const [checked, setChecked] = useState(false);
  const [sheet, setSheet] = useState<SheetTarget | null>(null);
  const progress = useProgress("cloze");
  const scoreKey = `${corpus.course.course_uuid}:${lessonUuid ?? "all"}`;
  const previous = progress.state.quizzes[scoreKey];
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const summaryRef = useRef<HTMLDivElement>(null);

  const grades = useMemo(() => {
    const g: Record<string, Grade> = {};
    for (const it of items) g[it.id] = grade(values[it.id] ?? "", it.answer);
    return g;
  }, [items, values]);
  const right = items.filter((it) => grades[it.id] !== "wrong").length;
  const filled = items.filter((it) => (values[it.id] ?? "").trim()).length;
  const [prevAtCheck, setPrevAtCheck] = useState(previous);

  useEffect(() => {
    if (checked) summaryRef.current?.focus();
  }, [checked]);

  if (!items.length) {
    return (
      <p className="cz-msg">
        Not enough sentences here to make blanks. Try {lessonUuid ? "the whole course" : "another course"}.
      </p>
    );
  }

  const nextEmpty = (after: string | null, vals: Record<string, string>) => {
    const start = after ? items.findIndex((i) => i.id === after) + 1 : 0;
    const order = [...items.slice(start), ...items.slice(0, start)];
    return order.find((i) => !(vals[i.id] ?? "").trim())?.id ?? null;
  };

  const placeChip = (chipId: string, word: string) => {
    const target = active && !(values[active] ?? "").trim() ? active : nextEmpty(active, values);
    if (!target || checked) return;
    const vals = { ...values, [target]: word };
    setValues(vals);
    setPlaced({ ...placed, [target]: chipId });
    setActive(nextEmpty(target, vals));
  };

  const clearBlank = (id: string) => {
    const vals = { ...values };
    delete vals[id];
    const p = { ...placed };
    delete p[id];
    setValues(vals);
    setPlaced(p);
    setActive(id);
  };

  const check = () => {
    setChecked(true);
    setPrevAtCheck(previous);
    progress.recordQuiz(scoreKey, right, items.length);
  };

  const reset = () => {
    setValues({});
    setPlaced({});
    setChecked(false);
    setActive(items[0].id);
  };

  const usedChips = new Set(Object.values(placed));

  return (
    <div className={`cz-layout${mode === "bank" ? " cz-layout--bank" : ""}`}>
      <section className="cz-sheet" aria-labelledby="cz-title">
        <div className="cz-sheet__head">
          <div>
            <h1 id="cz-title" className="cz-title">
              {lessonUuid ? corpus.lessons.find((l) => l.uuid === lessonUuid)?.name : corpus.course.name}
            </h1>
            <p className="cz-sub">
              {items.length} sentences, one key term missing from each.
              {previous && !checked && (
                <>
                  {" "}
                  Last time: {previous.correct}/{previous.total}.
                </>
              )}
            </p>
          </div>
          <button type="button" className="cz-btn cz-btn--ghost" onClick={onNewSet}>
            <Shuffle size={16} aria-hidden /> New set
          </button>
        </div>

        {checked && (
          <div className="cz-summary" ref={summaryRef} tabIndex={-1} role="status">
            <div className="cz-summary__score">
              <strong>{right}</strong>/{items.length}
            </div>
            <div className="cz-summary__text">
              <p>
                {right === items.length
                  ? "Every gap filled correctly."
                  : right >= items.length * 0.7
                    ? "Solid. Open the ones you missed to see them in context."
                    : "Worth another read. Each sentence links back to its lesson."}
              </p>
              {prevAtCheck && (
                <p className="cz-summary__prev">
                  Previous try on this selection: {prevAtCheck.correct}/{prevAtCheck.total}
                </p>
              )}
            </div>
            <div className="cz-summary__actions">
              <button type="button" className="cz-btn" onClick={reset}>
                <ArrowCounterClockwise size={16} aria-hidden /> Try these again
              </button>
              <button type="button" className="cz-btn cz-btn--primary" onClick={onNewSet}>
                <ArrowClockwise size={16} aria-hidden /> New set
              </button>
            </div>
          </div>
        )}

        <ol className="cz-items">
          {items.map((it, n) => {
            const g = grades[it.id];
            const value = values[it.id] ?? "";
            const text = it.sentence.text;
            // Every blank starts the same width so its size doesn't hint
            // at the answer; a typed answer widens its own blank.
            const width = `${Math.max(9, value.length + 2)}ch`;
            let blank;
            if (mode === "type") {
              blank = (
                <input
                  ref={(el) => {
                    inputs.current[it.id] = el;
                  }}
                  className={`cz-blank cz-blank--input${checked ? ` is-${g}` : ""}`}
                  style={{ width }}
                  value={value}
                  readOnly={checked}
                  aria-label={`Blank ${n + 1}`}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setValues({ ...values, [it.id]: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    const next = items[n + 1];
                    if (next) inputs.current[next.id]?.focus();
                    else if (!checked) check();
                  }}
                />
              );
            } else {
              blank = (
                <button
                  type="button"
                  className={`cz-blank cz-blank--slot${checked ? ` is-${g}` : ""}${active === it.id && !checked ? " is-active" : ""}${value ? " is-filled" : ""}`}
                  style={{ minWidth: width }}
                  disabled={checked}
                  aria-label={value ? `Blank ${n + 1}: ${value}. Press to remove.` : `Blank ${n + 1}, empty. Press to select.`}
                  onClick={() => (value ? clearBlank(it.id) : setActive(it.id))}
                >
                  {value || <span className="cz-blank__num">{n + 1}</span>}
                </button>
              );
            }
            return (
              <li key={it.id} className={`cz-item${checked ? ` is-${g}` : ""}`}>
                <span className="cz-item__n" aria-hidden>
                  {n + 1}
                </span>
                <div className="cz-item__body">
                  <p className="cz-sentence">
                    {text.slice(0, it.start)}
                    {blank}
                    {text.slice(it.end)}
                  </p>
                  {checked && (
                    <div className="cz-feedback">
                      <span className={`cz-verdict is-${g}`}>
                        {g === "wrong" ? <X size={14} weight="bold" aria-hidden /> : <Check size={14} weight="bold" aria-hidden />}
                        {g === "right" && "Right"}
                        {g === "close" && (
                          <>
                            Close enough: it&apos;s spelled <strong>{it.answer}</strong>
                          </>
                        )}
                        {g === "wrong" && (
                          <>
                            Answer: <strong>{it.answer}</strong>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        className="cz-ctx"
                        onClick={() =>
                          setSheet({
                            corpus,
                            lessonUuid: it.sentence.lesson.uuid,
                            highlight: it.sentence.text,
                            note: "The highlighted paragraph holds this sentence.",
                          })
                        }
                      >
                        <BookOpenText size={15} aria-hidden /> Show in context
                        <span className="cz-ctx__lesson">{it.sentence.lesson.name}</span>
                      </button>
                      <p className="cz-why">
                        <Info size={13} aria-hidden /> Why this word: &ldquo;{it.answer}&rdquo; shows up {it.inLesson}× in this lesson
                        and in {it.term.df} of the course&apos;s {lessonCount} lessons with prose{it.bold ? "; the author set it in bold" : ""}.
                      </p>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {!checked && (
          <div className="cz-checkbar">
            <span className="cz-checkbar__count">
              {filled}/{items.length} filled
            </span>
            <button type="button" className="cz-btn cz-btn--primary" onClick={check} disabled={!filled}>
              <Check size={16} weight="bold" aria-hidden /> Check answers
            </button>
          </div>
        )}

        <p className="cz-how">
          How blanks are picked: each sentence loses the word with the highest TF-IDF score, meaning it appears often in
          that lesson and in few other lessons of the course. Answers ignore case and accents, accept singular or plural,
          and allow one typo in longer words.
        </p>
      </section>

      {mode === "bank" && (
        <aside className="cz-bank" aria-label="Word bank">
          <h2 className="cz-bank__title">Word bank</h2>
          <p className="cz-bank__hint">
            {checked
              ? "Checked. Start a new set to play again."
              : active
                ? `Pick a word for blank ${items.findIndex((i) => i.id === active) + 1}.`
                : "All blanks filled. Press a blank to change it."}
          </p>
          <ul className="cz-chips">
            {bank.map((c) => {
              const used = usedChips.has(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    className={`cz-chip${used ? " is-used" : ""}`}
                    disabled={used || checked || !active}
                    onClick={() => placeChip(c.id, c.word)}
                  >
                    {c.word}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="cz-bank__fine">Includes {bank.length - items.length} extra words from the same lessons.</p>
        </aside>
      )}
      <LessonSheet target={sheet} onClose={() => setSheet(null)} label="In context" />
    </div>
  );
}
