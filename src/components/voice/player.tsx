"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  CaretLeft,
  CheckCircle,
  Microphone,
  MicrophoneSlash,
  Pause,
  Play,
  Question,
  SkipBack,
  SkipForward,
  SpeakerSimpleSlash,
  X,
} from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { type CorpusLesson, useCorpus } from "@/components/ask/kit/corpus";
import {
  findVoice,
  recognitionCtor,
  speak,
  stopSpeaking,
  useSttSupported,
  useTtsSupported,
  useVoices,
  voiceLabel,
} from "@/components/ask/kit/speech";
import { useProgress } from "@/lib/progress";
import type { QuizQuestion } from "@/lib/api";
import { type Command, buildScript, parseAnswer, parseCommand, sectionOf } from "./script";

interface QuizState {
  question: QuizQuestion;
  from: string;
  picked: number | null;
}

const RATES = [0.75, 0.9, 1, 1.15, 1.3, 1.5];
const LETTERS = "ABCDEFGH";

export default function VoicePlayer({ courseUuid }: { courseUuid: string }) {
  const ids = useMemo(() => [courseUuid], [courseUuid]);
  const corpus = useCorpus(ids);
  const course = corpus.courses[0];
  const lessons = useMemo(
    () => (course?.lessons ?? []).filter((l) => l.text.blocks.length > 0),
    [course]
  );

  const tts = useTtsSupported();
  const stt = useSttSupported();
  const voices = useVoices();
  const progress = useProgress("voice");
  const { markDone, setLastActivity, isDone } = progress;

  const [lessonIdx, setLessonIdx] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [word, setWord] = useState<{ line: number; start: number; len: number } | null>(null);
  const [voiceUri, setVoiceUri] = useState<string | null>(null);
  const [rateIdx, setRateIdx] = useState(2);
  const [say, setSay] = useState<{ text: string; id: number } | null>(null);
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [finished, setFinished] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState<{ text: string; command: string | null } | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [startedFrom, setStartedFrom] = useState<string | null>(null);

  // Open the lesson from ?lesson= or the last one listened to, once.
  if (lessons.length && startedFrom !== courseUuid) {
    setStartedFrom(courseUuid);
    const want =
      (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("lesson")) ||
      progress.state.lastActivity[courseUuid];
    const i = lessons.findIndex((l) => l.activityUuid === want);
    if (i > 0) setLessonIdx(i);
  }

  const lesson: CorpusLesson | null = lessons[lessonIdx] ?? null;
  const script = useMemo(() => buildScript(lesson), [lesson]);
  const voice = findVoice(voices, voiceUri);
  const rate = RATES[rateIdx];
  const section = sectionOf(script, cursor);

  // Quiz questions: the lesson's own, else its chapter's check lesson.
  const quizPool = useMemo(() => {
    if (!lesson || !course) return [] as { q: QuizQuestion; from: string }[];
    const own = lesson.text.quizzes.map((q) => ({ q, from: lesson.name }));
    if (own.length) return own;
    return course.lessons
      .filter((l) => l.chapterUuid === lesson.chapterUuid)
      .flatMap((l) => l.text.quizzes.map((q) => ({ q, from: l.name })));
  }, [lesson, course]);

  /* ── Reading ── */

  useEffect(() => {
    if (!playing || !tts) return;
    const line = script.lines[cursor];
    if (!line) return;
    return speak(line.spoken, {
      voice,
      rate,
      onWord: (start, len) => setWord({ line: cursor, start, len }),
      onEnd: () => {
        setWord(null);
        if (cursor + 1 < script.lines.length) setCursor(cursor + 1);
        else {
          setPlaying(false);
          setFinished(true);
          if (lesson) markDone(lesson.activityUuid);
        }
      },
    });
  }, [playing, tts, cursor, nonce, script, voice, rate, lesson, markDone]);

  // One-off lines: quiz questions, feedback, status.
  useEffect(() => {
    if (!say || !tts) return;
    return speak(say.text, { voice, rate, onEnd: () => setSay(null) });
  }, [say, tts, voice, rate]);

  useEffect(() => {
    const el = document.querySelector(`[data-line="${cursor}"]`);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [cursor, lessonIdx]);

  useEffect(() => () => stopSpeaking(), []);

  const announce = useCallback((text: string) => setSay((s) => ({ text, id: (s?.id ?? 0) + 1 })), []);

  const openLesson = useCallback(
    (i: number, autoplay: boolean) => {
      const next = lessons[i];
      if (!next) return;
      setLessonIdx(i);
      setCursor(0);
      setWord(null);
      setQuiz(null);
      setFinished(false);
      setSay(null);
      setPlaying(autoplay);
      setLastActivity(courseUuid, next.activityUuid);
      window.history.replaceState(null, "", `/voice/${courseUuid}?lesson=${next.activityUuid}`);
    },
    [lessons, courseUuid, setLastActivity]
  );

  const jumpSection = useCallback(
    (delta: number) => {
      const target = Math.min(Math.max(section + delta, 0), script.sectionStarts.length - 1);
      // "Previous" from the middle of a section goes back to its start.
      const start = script.sectionStarts[delta < 0 && cursor > script.sectionStarts[section] ? section : target];
      setCursor(start ?? 0);
      setFinished(false);
      setQuiz(null);
      setSay(null);
      setNonce((n) => n + 1);
    },
    [section, script, cursor]
  );

  const startQuiz = useCallback(() => {
    setPlaying(false);
    if (!quizPool.length) {
      setQuiz(null);
      announce("This chapter has no quiz questions.");
      return;
    }
    const pick = quizPool[(nonce + cursor) % quizPool.length];
    setQuiz({ question: pick.q, from: pick.from, picked: null });
    announce(
      `${pick.q.question} ${pick.q.answers.map((a, i) => `${LETTERS[i]}: ${a.answer}.`).join(" ")}`
    );
  }, [quizPool, nonce, cursor, announce]);

  const answerQuiz = useCallback(
    (i: number) => {
      if (!quiz || quiz.picked !== null) return;
      const answers = quiz.question.answers;
      setQuiz({ ...quiz, picked: i });
      const right = answers.map((a, k) => (a.correct ? k : -1)).filter((k) => k >= 0);
      const list = right.map((k) => `${LETTERS[k]}: ${answers[k].answer}`).join(", and ");
      const others = right.filter((k) => k !== i);
      announce(
        answers[i]?.correct
          ? others.length
            ? `Correct. Also right: ${others.map((k) => answers[k].answer).join(", and ")}.`
            : "Correct."
          : `Not quite. ${right.length > 1 ? "The right answers are" : "The answer is"} ${list}.`
      );
    },
    [quiz, announce]
  );

  const togglePlay = useCallback(() => {
    setSay(null);
    setQuiz(null);
    if (finished) {
      setFinished(false);
      setCursor(0);
    }
    setPlaying((p) => !p);
  }, [finished]);

  const run = useCallback(
    (cmd: Command) => {
      switch (cmd) {
        case "play":
          setSay(null);
          setQuiz(null);
          setPlaying(true);
          break;
        case "pause":
          setPlaying(false);
          setSay(null);
          break;
        case "next":
          jumpSection(1);
          break;
        case "previous":
          jumpSection(-1);
          break;
        case "repeat":
          setSay(null);
          setQuiz(null);
          setNonce((n) => n + 1);
          setPlaying(true);
          break;
        case "quiz":
          startQuiz();
          break;
        case "next-lesson":
          openLesson(lessonIdx + 1, true);
          break;
        case "previous-lesson":
          openLesson(lessonIdx - 1, true);
          break;
        case "slower":
          setRateIdx((r) => Math.max(0, r - 1));
          break;
        case "faster":
          setRateIdx((r) => Math.min(RATES.length - 1, r + 1));
          break;
      }
    },
    [jumpSection, startQuiz, openLesson, lessonIdx]
  );

  /* ── Listening ── */

  const onHeard = useRef<(text: string) => void>(() => {});
  useEffect(() => {
    onHeard.current = (text: string) => {
      if (quiz && quiz.picked === null) {
        const i = parseAnswer(text, quiz.question.answers.map((a) => a.answer));
        if (i !== null) {
          setHeard({ text, command: `answer ${LETTERS[i]}` });
          answerQuiz(i);
          return;
        }
      }
      const cmd = parseCommand(text);
      setHeard({ text, command: cmd });
      if (cmd) run(cmd);
    };
  });

  useEffect(() => {
    if (!listening) return;
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    let wanted = true;
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = navigator.language || "en-US";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      const r = e.results[e.results.length - 1];
      if (r?.isFinal) onHeard.current(String(r[0].transcript || ""));
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wanted = false;
        setMicError("Microphone access was blocked. Allow it in your browser to use voice commands.");
        setListening(false);
      } else if (e.error === "audio-capture") {
        wanted = false;
        setMicError("No microphone was found.");
        setListening(false);
      }
    };
    // Recognition stops after a stretch of silence; start it again.
    rec.onend = () => {
      if (wanted) {
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }
    };
    try {
      rec.start();
    } catch {
      /* ignore */
    }
    return () => {
      wanted = false;
      rec.abort();
    };
  }, [listening]);

  /* ── Keyboard ── */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t.closest("input, select, textarea, button, a, [contenteditable]")) return;
      const map: Record<string, Command> = {
        " ": "play",
        ArrowRight: "next",
        ArrowLeft: "previous",
        r: "repeat",
        q: "quiz",
      };
      const cmd = map[e.key];
      if (!cmd) return;
      e.preventDefault();
      if (cmd === "play") togglePlay();
      else run(cmd);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, togglePlay]);

  /* ── Render ── */

  if (corpus.error) {
    return (
      <Shell title="Voice tutor">
        <div className="vt-state">
          <p>Couldn&apos;t load this course: {corpus.error}</p>
          <Link href="/voice" className="vt-btn">
            Back to courses
          </Link>
        </div>
      </Shell>
    );
  }
  if (!course) {
    return (
      <Shell title="Voice tutor">
        <div className="vt-state" role="status">
          <span className="vt-loader" aria-hidden="true" />
          <p>Loading the lessons…</p>
        </div>
      </Shell>
    );
  }

  const chapters = groupByChapter(lessons);

  return (
    <Shell title={course.course.name}>
      <div className="vt-layout">
        <aside className="vt-side" aria-label="Lessons">
          <Link href="/voice" className="vt-side__back">
            <CaretLeft aria-hidden="true" /> All courses
          </Link>
          <h2 className="vt-side__course">{course.course.name}</h2>
          <nav className="vt-lessons">
            {chapters.map((ch) => (
              <div key={ch.name} className="vt-chapter">
                <p className="vt-chapter__name">{ch.name}</p>
                <ol>
                  {ch.items.map(({ lesson: l, i }) => (
                    <li key={l.activityUuid}>
                      <button
                        type="button"
                        className={`vt-lesson${i === lessonIdx ? " is-current" : ""}`}
                        aria-current={i === lessonIdx ? "true" : undefined}
                        onClick={() => openLesson(i, false)}
                      >
                        <span className="vt-lesson__dot" aria-hidden="true">
                          {isDone(l.activityUuid) ? <CheckCircle weight="fill" /> : null}
                        </span>
                        <span>{l.name}</span>
                        {isDone(l.activityUuid) && <span className="vt-sr"> (listened)</span>}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </nav>
          <label className="vt-mobile-lesson">
            <span className="vt-sr">Lesson</span>
            <select value={lessonIdx} onChange={(e) => openLesson(Number(e.target.value), false)}>
              {lessons.map((l, i) => (
                <option key={l.activityUuid} value={i}>
                  {l.chapterName === l.name ? l.name : `${l.chapterName}: ${l.name}`}
                </option>
              ))}
            </select>
          </label>
        </aside>

        <main className="vt-stage" id="main">
          {!tts && (
            <p className="vt-banner" role="note">
              <SpeakerSimpleSlash aria-hidden="true" />
              Your browser can&apos;t read aloud. You can still step through the lesson with the buttons and keys.
            </p>
          )}
          <p className="vt-kicker">
            {lesson?.chapterName} · section {section + 1} of {script.sectionStarts.length}:{" "}
            {script.sectionNames[section]}
          </p>
          <article className="vt-read" aria-label={lesson?.name}>
            {script.blocks.map((b, bi) => {
              const spans = b.lines.map((id) => (
                <Fragment key={id}>
                  <Sentence
                    id={id}
                    text={script.lines[id].text}
                    current={id === cursor}
                    past={id < cursor}
                    word={word && word.line === id ? word : null}
                    spokenOffset={script.lines[id].spoken.length - script.lines[id].text.length}
                    onPick={() => {
                      setCursor(id);
                      setFinished(false);
                      setQuiz(null);
                      setSay(null);
                      setNonce((n) => n + 1);
                    }}
                  />{" "}
                </Fragment>
              ));
              if (b.kind === "title") return <h1 key={bi} className="vt-title">{spans}</h1>;
              if (b.kind === "heading") return <h2 key={bi} className="vt-h">{spans}</h2>;
              if (b.kind === "list")
                return (
                  <ul key={bi} className="vt-list">
                    {b.lines.map((id) => (
                      <li key={id}>{spans[b.lines.indexOf(id)]}</li>
                    ))}
                  </ul>
                );
              if (b.kind === "callout")
                return (
                  <aside key={bi} className="vt-callout">
                    {spans}
                  </aside>
                );
              return (
                <p key={bi} className="vt-p">
                  {spans}
                </p>
              );
            })}
          </article>
          {lesson && (
            <p className="vt-skipped">
              Screenshots and videos are skipped when reading.{" "}
              <Link href={`/docs/${courseUuid}/${lesson.activityUuid}`}>Open the full lesson</Link>
            </p>
          )}
          {finished && (
            <div className="vt-finished" role="status">
              <CheckCircle weight="fill" aria-hidden="true" />
              <span>End of lesson.</span>
              {lessonIdx + 1 < lessons.length ? (
                <button type="button" className="vt-btn" onClick={() => openLesson(lessonIdx + 1, true)}>
                  Next lesson: {lessons[lessonIdx + 1].name}
                </button>
              ) : (
                <span>That was the last lesson of the course.</span>
              )}
            </div>
          )}
        </main>
      </div>

      {quiz && (
        <section className="vt-quiz" aria-labelledby="vt-quiz-q">
          <div className="vt-quiz__head">
            <span className="vt-quiz__from">Quiz · from {quiz.from}</span>
            <button type="button" className="vt-icon" onClick={() => setQuiz(null)} aria-label="Close quiz">
              <X />
            </button>
          </div>
          <p id="vt-quiz-q" className="vt-quiz__q">
            {quiz.question.question}
          </p>
          <ol className="vt-quiz__answers">
            {quiz.question.answers.map((a, i) => {
              const state =
                quiz.picked === null ? "" : a.correct ? " is-right" : quiz.picked === i ? " is-wrong" : "";
              return (
                <li key={a.answer_id || i}>
                  <button
                    type="button"
                    className={`vt-answer${state}`}
                    disabled={quiz.picked !== null}
                    onClick={() => answerQuiz(i)}
                  >
                    <span className="vt-answer__letter">{LETTERS[i]}</span>
                    {a.answer}
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="vt-quiz__hint">
            {quiz.picked === null
              ? stt
                ? "Say the letter, “the second one”, or the answer itself."
                : "Pick an answer."
              : quiz.question.answers[quiz.picked]?.correct
                ? quiz.question.answers.filter((a) => a.correct).length > 1
                  ? "Correct. Every right answer is highlighted."
                  : "Correct."
                : "Not quite. The right answers are highlighted in green."}
          </p>
          {quiz.picked !== null && (
            <div className="vt-quiz__next">
              <button type="button" className="vt-btn" onClick={startQuiz}>
                Another question
              </button>
              <button type="button" className="vt-btn vt-btn--ghost" onClick={() => run("play")}>
                Back to reading
              </button>
            </div>
          )}
        </section>
      )}

      <div className="vt-dock" role="region" aria-label="Playback">
        <div className="vt-transport">
          <button type="button" className="vt-icon" onClick={() => jumpSection(-1)} aria-label="Previous section">
            <SkipBack weight="fill" />
          </button>
          <button
            type="button"
            className="vt-play"
            onClick={togglePlay}
            disabled={!tts}
            aria-label={playing ? "Pause" : "Read aloud"}
          >
            {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
          </button>
          <button type="button" className="vt-icon" onClick={() => jumpSection(1)} aria-label="Next section">
            <SkipForward weight="fill" />
          </button>
          <button type="button" className="vt-icon" onClick={() => run("repeat")} aria-label="Repeat sentence" disabled={!tts}>
            <ArrowCounterClockwise weight="bold" />
          </button>
          <button type="button" className="vt-icon" onClick={startQuiz} aria-label="Quiz me">
            <Question weight="bold" />
          </button>
        </div>

        <div className="vt-mic">
          {stt ? (
            <>
              <button
                type="button"
                className={`vt-mic__btn${listening ? " is-on" : ""}`}
                aria-pressed={listening}
                onClick={() => {
                  setMicError(null);
                  setListening((v) => !v);
                }}
              >
                {listening ? <Microphone weight="fill" /> : <MicrophoneSlash weight="bold" />}
                <span>{listening ? "Listening" : "Voice commands"}</span>
              </button>
              <p className="vt-mic__status" aria-live="polite">
                {micError ??
                  (heard
                    ? heard.command
                      ? `Heard “${heard.text}” → ${heard.command.replace("-", " ")}`
                      : `Heard “${heard.text}”, not a command`
                    : listening
                      ? "Say “next”, “repeat”, “pause” or “quiz”."
                      : "Uses your browser's speech recognition. Headphones help.")}
              </p>
            </>
          ) : (
            <p className="vt-mic__status vt-mic__status--off">
              <MicrophoneSlash aria-hidden="true" /> Your browser doesn&apos;t support voice commands. Use the buttons, or
              the keys space, ← →, R and Q.
            </p>
          )}
        </div>

        <div className="vt-settings">
          <label>
            <span className="vt-settings__label">Voice</span>
            <select
              value={voice?.voiceURI ?? ""}
              onChange={(e) => setVoiceUri(e.target.value)}
              disabled={!voices.length}
            >
              {!voices.length && <option value="">Browser default</option>}
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {voiceLabel(v)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vt-settings__label">Speed {rate}×</span>
            <input
              type="range"
              min={0}
              max={RATES.length - 1}
              step={1}
              value={rateIdx}
              onChange={(e) => setRateIdx(Number(e.target.value))}
              aria-valuetext={`${rate} times`}
            />
          </label>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="vt">
      <header className="vt-top">
        <BackToDemos className="vt-back" />
        <span className="vt-brand">
          <span className="vt-brand__mark" aria-hidden="true">
            <Microphone weight="fill" />
          </span>
          Voice tutor
        </span>
        <span className="vt-top__title">{title}</span>
      </header>
      {children}
    </div>
  );
}

function Sentence({
  id,
  text,
  current,
  past,
  word,
  spokenOffset,
  onPick,
}: {
  id: number;
  text: string;
  current: boolean;
  past: boolean;
  word: { start: number; len: number } | null;
  spokenOffset: number;
  onPick: () => void;
}) {
  let inner: React.ReactNode = text;
  if (current && word) {
    // Boundary offsets are into the spoken text, which may have a lead-in.
    const start = word.start - spokenOffset;
    if (start >= 0 && start < text.length) {
      const len = word.len || (text.slice(start).match(/^\S+/)?.[0].length ?? 0);
      inner = (
        <>
          {text.slice(0, start)}
          <span className="vt-word">{text.slice(start, start + len)}</span>
          {text.slice(start + len)}
        </>
      );
    }
  }
  return (
    <span
      data-line={id}
      className={`vt-s${current ? " is-current" : ""}${past ? " is-past" : ""}`}
      onClick={onPick}
      aria-current={current ? "true" : undefined}
    >
      {inner}
    </span>
  );
}

function groupByChapter(lessons: CorpusLesson[]) {
  const out: { name: string; items: { lesson: CorpusLesson; i: number }[] }[] = [];
  lessons.forEach((lesson, i) => {
    const last = out[out.length - 1];
    if (last && last.name === lesson.chapterName) last.items.push({ lesson, i });
    else out.push({ name: lesson.chapterName, items: [{ lesson, i }] });
  });
  return out;
}

