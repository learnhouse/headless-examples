"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowUp,
  BookOpenText,
  CaretDown,
  ChatTeardropText,
  Info,
  MagnifyingGlass,
  Quotes,
} from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { useCourses, useSearch } from "@/lib/client";
import { useCorpus } from "./kit/corpus";
import { highlightRuns } from "./kit/text";
import { type Answer, type AskIndex, type Quote, answer, buildIndex, pickStarters } from "./engine";

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "answer"; answer: Answer; scope: string };

const ALL = "all";

export default function AskApp() {
  const { data: catalog, error: catalogError } = useCourses();
  const [scope, setScope] = useState<string>(ALL);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [seed, setSeed] = useState(0);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const courses = useMemo(() => catalog?.courses ?? [], [catalog]);
  const uuids = useMemo(() => {
    if (!courses.length) return null;
    return scope === ALL ? courses.map((c) => c.course_uuid) : [scope];
  }, [courses, scope]);
  const corpus = useCorpus(uuids);
  const index = useMemo<AskIndex | null>(
    () => (corpus.done ? buildIndex(corpus.lessons) : null),
    [corpus.done, corpus.lessons]
  );
  const scopeName =
    scope === ALL ? "all courses" : courses.find((c) => c.course_uuid === scope)?.name ?? "this course";
  const starters = useMemo(() => (index ? pickStarters(index, seed) : []), [index, seed]);

  useEffect(() => {
    if (!messages.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "end" });
  }, [messages.length]);

  const ask = (text: string) => {
    const q = text.trim();
    if (!q || !index) return;
    const a = answer(index, q);
    setMessages((m) => [
      ...m,
      { id: nextId.current++, role: "user", text: q },
      { id: nextId.current++, role: "answer", answer: a, scope: scopeName },
    ]);
    setDraft("");
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(draft);
  };

  const loadingLabel = catalogError
    ? "Couldn't load the course list."
    : corpus.error
      ? `Couldn't read every lesson: ${corpus.error}`
      : !index
        ? corpus.total
          ? `Reading lessons… ${corpus.loaded} of ${corpus.total} ${corpus.total === 1 ? "course" : "courses"}`
          : "Loading courses…"
        : null;

  return (
    <div className="ak">
      <header className="ak-top">
        <BackToDemos className="ak-back" />
        <div className="ak-brand">
          <span className="ak-brand__mark" aria-hidden="true">
            <ChatTeardropText weight="fill" />
          </span>
          <span className="ak-brand__name">Ask the course</span>
        </div>
        <label className="ak-scope">
          <span className="ak-sr">Search in</span>
          <select value={scope} onChange={(e) => setScope(e.target.value)} disabled={!courses.length}>
            <option value={ALL}>All courses</option>
            {courses.map((c) => (
              <option key={c.course_uuid} value={c.course_uuid}>
                {c.name}
              </option>
            ))}
          </select>
          <CaretDown className="ak-scope__caret" aria-hidden="true" />
        </label>
      </header>

      <main className="ak-main" id="main">
        <div className="ak-thread">
          {messages.length === 0 && (
            <section className="ak-intro" aria-labelledby="ak-intro-title">
              <h1 id="ak-intro-title" className="ak-intro__title">
                What do you want to know about {scope === ALL ? "LearnHouse" : scopeName}?
              </h1>
              <p className="ak-intro__lede">
                Answers are sentences quoted word for word from the lessons, each linked to where it came from.
              </p>
              {index ? (
                <>
                  <div className="ak-starters" role="list" aria-label="Suggested questions">
                    {starters.map((s) => (
                      <button
                        key={s.question + s.lesson.activityUuid}
                        type="button"
                        role="listitem"
                        className="ak-starter"
                        onClick={() => ask(s.question)}
                      >
                        <span className="ak-starter__q">{s.question}</span>
                        <span className="ak-starter__src">{s.lesson.name}</span>
                      </button>
                    ))}
                  </div>
                  <button type="button" className="ak-ghost" onClick={() => setSeed((n) => n + 1)}>
                    <ArrowClockwise aria-hidden="true" /> Other suggestions
                  </button>
                </>
              ) : (
                <StarterSkeleton />
              )}
            </section>
          )}

          <ol className="ak-messages" aria-live="polite">
            {messages.map((m) =>
              m.role === "user" ? (
                <li key={m.id} className="ak-msg ak-msg--user">
                  <p className="ak-bubble ak-bubble--user">{m.text}</p>
                </li>
              ) : (
                <li key={m.id} className="ak-msg ak-msg--answer">
                  <AnswerBubble answer={m.answer} scope={m.scope} onAsk={ask} />
                </li>
              )
            )}
          </ol>
          <div ref={endRef} className="ak-end" />
        </div>
      </main>

      <form className="ak-composer" onSubmit={onSubmit}>
        <div className="ak-composer__box">
          <label htmlFor="ak-input" className="ak-sr">
            Your question
          </label>
          <textarea
            id="ak-input"
            ref={inputRef}
            rows={1}
            value={draft}
            placeholder={index ? `Ask about ${scopeName}…` : "Reading the lessons…"}
            disabled={!index}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(draft);
              }
            }}
          />
          <button type="submit" className="ak-send" disabled={!index || !draft.trim()} aria-label="Ask">
            <ArrowUp weight="bold" />
          </button>
        </div>
        <p className="ak-status" role="status">
          {loadingLabel ? (
            <span className={catalogError || corpus.error ? "ak-status--error" : "ak-status--busy"}>{loadingLabel}</span>
          ) : (
            <>
              <Info aria-hidden="true" /> Searching {index!.passages.length.toLocaleString()} passages from{" "}
              {index!.lessonCount} lessons in your browser. Nothing is generated: every answer is quoted.
            </>
          )}
        </p>
      </form>
    </div>
  );
}

function StarterSkeleton() {
  return (
    <div className="ak-starters" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="ak-starter ak-starter--skeleton" />
      ))}
    </div>
  );
}

function AnswerBubble({ answer: a, scope, onAsk }: { answer: Answer; scope: string; onAsk: (q: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const stems = useMemo(() => new Set(a.matched), [a.matched]);

  if (a.status !== "ok") {
    return (
      <div className="ak-bubble ak-bubble--answer ak-bubble--none">
        <p className="ak-answer__lead">
          <MagnifyingGlass aria-hidden="true" />
          {a.status === "empty"
            ? "Try a question with a few more words in it."
            : `No passage in ${scope} answers that closely.`}
        </p>
        {a.missing.length > 0 && (
          <p className="ak-answer__note">
            The lessons never use {a.missing.length === 1 ? "the word" : "the words"}{" "}
            {a.missing.map((w, i) => (
              <span key={w}>
                {i > 0 && (i === a.missing.length - 1 ? " or " : ", ")}
                <q>{w}</q>
              </span>
            ))}
            . Try the wording a lesson would use, or widen the search to all courses.
          </p>
        )}
        {a.searchWord && <TitleMatches word={a.searchWord} exclude={[]} />}
      </div>
    );
  }

  const shown = expanded ? a.quotes : a.quotes.slice(0, 3);
  const lessons = new Set(a.quotes.map((q) => q.passage.lesson.activityUuid)).size;

  return (
    <div className="ak-bubble ak-bubble--answer">
      <p className="ak-answer__lead">
        <Quotes weight="fill" aria-hidden="true" />
        From {lessons} {lessons === 1 ? "lesson" : "lessons"} in {scope}
      </p>
      <ol className="ak-quotes">
        {shown.map((q, i) => (
          <QuoteItem key={i} quote={q} stems={stems} />
        ))}
      </ol>
      {a.quotes.length > 3 && (
        <button type="button" className="ak-ghost ak-ghost--small" onClick={() => setExpanded((v) => !v)}>
          {expanded ? "Show fewer passages" : `Show ${a.quotes.length - 3} more ${a.quotes.length - 3 === 1 ? "passage" : "passages"}`}
        </button>
      )}
      {a.missing.length > 0 && (
        <p className="ak-answer__note">
          Not found in the lessons: {a.missing.map((w) => `“${w}”`).join(", ")}.
        </p>
      )}
      {a.followUps.length > 0 && (
        <div className="ak-follow">
          <span className="ak-follow__label">Same lessons also cover</span>
          <div className="ak-follow__list">
            {a.followUps.map((f) => (
              <button key={f} type="button" className="ak-chip" onClick={() => onAsk(f)}>
                {f}
              </button>
            ))}
          </div>
        </div>
      )}
      {a.searchWord && (
        <TitleMatches word={a.searchWord} exclude={a.quotes.map((q) => q.passage.lesson.activityUuid)} />
      )}
    </div>
  );
}

function QuoteItem({ quote, stems }: { quote: Quote; stems: Set<string> }) {
  const { lesson, block } = quote.passage;
  const href = `/docs/${lesson.courseUuid}/${lesson.activityUuid}${block.sectionId ? `#${block.sectionId}` : ""}`;
  const isList = block.kind === "list";
  return (
    <li className={`ak-quote ak-quote--${block.kind}`}>
      {block.kind === "card" && <p className="ak-quote__card">{block.section}</p>}
      <blockquote cite={href} className="ak-quote__text">
        {isList ? (
          <ul>
            {quote.sentences.map((s, i) => (
              <li key={i}>
                <Runs text={s} stems={stems} />
              </li>
            ))}
          </ul>
        ) : (
          <p>
            {quote.cutBefore && <span className="ak-ellipsis">…</span>}
            {quote.sentences.map((s, i) => (
              <span key={i}>
                {i > 0 && " "}
                <Runs text={s} stems={stems} />
              </span>
            ))}
            {quote.cutAfter && <span className="ak-ellipsis">…</span>}
          </p>
        )}
      </blockquote>
      <Link href={href} className="ak-source">
        <BookOpenText aria-hidden="true" />
        <span className="ak-source__lesson">{lesson.name}</span>
        <span className="ak-source__meta">
          {block.kind === "card"
            ? "flashcard"
            : block.kind === "caption"
              ? "screenshot caption"
              : block.section || "introduction"}
          {" · "}
          {lesson.chapterName}
        </span>
      </Link>
    </li>
  );
}

function Runs({ text, stems }: { text: string; stems: Set<string> }) {
  return (
    <>
      {highlightRuns(text, stems).map((r, i) => (r.hit ? <mark key={i}>{r.text}</mark> : <span key={i}>{r.text}</span>))}
    </>
  );
}

/** Lesson titles from the academy-wide search endpoint. */
function TitleMatches({ word, exclude }: { word: string; exclude: string[] }) {
  const { data, loading } = useSearch(word, 0, 8);
  const items = (data?.activities ?? []).filter((a) => !exclude.includes(a.activity_uuid)).slice(0, 4);
  if (loading || !items.length) return null;
  return (
    <div className="ak-titles">
      <span className="ak-follow__label">
        Lesson titles with <q>{word}</q> across the academy
      </span>
      <ul>
        {items.map((a) => (
          <li key={a.activity_uuid}>
            <Link href={`/docs/${a.course_uuid}/${a.activity_uuid}`} className="ak-title-link">
              {a.name}
              <span>{a.course_name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
