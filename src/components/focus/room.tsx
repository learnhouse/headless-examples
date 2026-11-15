"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  CheckCircle,
  Circle,
  Coffee,
  CornersIn,
  CornersOut,
  Leaf,
  Minus,
  Pause,
  Play,
  Plus,
  SkipForward,
  SpeakerHigh,
  SpeakerSlash,
  Timer,
} from "@phosphor-icons/react";
import { getActivityTypeLabel, isDoc, readingMinutes } from "@/lib/api";
import { useCourses } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import ActivityBody from "@/components/lesson/activity-body";
import { useCorpus } from "@/components/cloze/kit/corpus";
import { useQueryParam } from "@/components/cloze/kit/url";

type Mode = "focus" | "break";

interface Settings {
  focus: number;
  break: number;
  sound: boolean;
  ambience: Ambience;
}

interface LogEntry {
  at: number;
  minutes: number;
  lesson: string;
  lessonName: string;
  course: string;
}

const AMBIENCES = [
  { id: "forest", label: "Forest" },
  { id: "dusk", label: "Dusk" },
  { id: "paper", label: "Paper" },
] as const;
type Ambience = (typeof AMBIENCES)[number]["id"];

const DEFAULTS: Settings = { focus: 25, break: 5, sound: true, ambience: "forest" };

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.22;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.5);
    });
    window.setTimeout(() => ctx.close(), 2400);
  } catch {
    // No audio: the visual change is enough.
  }
}

export default function FocusRoom() {
  const { data: list, error: listError } = useCourses();
  const courses = useMemo(() => list?.courses ?? [], [list]);
  const [courseParam, setCourse] = useQueryParam("course");
  const [lessonParam, setLesson] = useQueryParam("lesson");
  const courseUuid = courseParam || courses[0]?.course_uuid || null;
  const { data: corpus, error, loading, retry } = useCorpus(courseUuid);

  const progress = useProgress("focus");
  const savedSettings = progress.state.extra.settings as Partial<Settings> | undefined;
  const settings: Settings = useMemo(() => ({ ...DEFAULTS, ...savedSettings }), [savedSettings]);
  const setSettings = (patch: Partial<Settings>) => progress.setExtra("settings", { ...settings, ...patch });
  const log = useMemo(() => (progress.state.extra.log as LogEntry[] | undefined) ?? [], [progress.state.extra.log]);

  const lessons = corpus?.lessons ?? [];
  const current =
    lessons.find((l) => l.uuid === lessonParam) ??
    lessons.find((l) => l.uuid === progress.state.lastActivity[courseUuid ?? ""]) ??
    lessons.find((l) => !progress.isDone(l.uuid)) ??
    lessons[0];
  const activity = current && corpus ? corpus.content[current.uuid] : null;

  const minutesOf = useCallback(
    (uuid: string) => {
      const c = corpus?.content[uuid]?.content;
      return isDoc(c) ? readingMinutes(c) : null;
    },
    [corpus]
  );

  const open = (uuid: string) => {
    setLesson(uuid);
    if (courseUuid) progress.setLastActivity(courseUuid, uuid);
    document.getElementById("fo-reading")?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };

  /* ── Timer ── */
  const [mode, setMode] = useState<Mode>("focus");
  const [endAt, setEndAt] = useState<number | null>(null);
  // null = a fresh, untouched timer (shows the full length).
  const [remaining, setRemaining] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const running = endAt != null;
  const total = (mode === "focus" ? settings.focus : settings.break) * 60000;
  const left = running ? endAt - now : (remaining ?? total);

  /** End the current session; `elapsed` is how long was actually spent. */
  const complete = (elapsed: number, at: number) => {
    if (settings.sound) chime();
    setRemaining(null);
    if (mode === "focus") {
      const minutes = Math.round(elapsed / 60000);
      if (minutes >= 1) {
        const l = current;
        const entry: LogEntry = {
          at,
          minutes,
          lesson: l?.uuid ?? "",
          lessonName: l?.name ?? "",
          course: corpus?.course.name ?? "",
        };
        progress.setExtra("log", [...log, entry].slice(-200));
      }
      setMode("break");
      setEndAt(at + settings.break * 60000);
      setToast(
        minutes >= 1
          ? `${minutes}-minute focus session logged. ${settings.break}-minute break started.`
          : `Under a minute, so nothing was logged. ${settings.break}-minute break started.`
      );
    } else {
      setMode("focus");
      setEndAt(null);
      setToast("Break's over. Start the next focus session when you're ready.");
    }
  };
  // The ticking interval calls the latest version of complete().
  const completeRef = useRef<(elapsed: number, at: number) => void>(() => {});
  useEffect(() => {
    completeRef.current = complete;
  });

  useEffect(() => {
    if (endAt == null) return;
    const t = window.setInterval(() => {
      const n = Date.now();
      if (n >= endAt) {
        window.clearInterval(t);
        completeRef.current(total, n);
      } else setNow(n);
    }, 250);
    return () => window.clearInterval(t);
  }, [endAt, total]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Countdown in the tab title while the timer runs.
  useEffect(() => {
    if (!running) return;
    const prev = document.title;
    document.title = `${fmt(left)} · ${mode === "focus" ? "Focus" : "Break"} · Focus room`;
    return () => {
      document.title = prev;
    };
  }, [running, left, mode]);

  const startPause = useCallback(() => {
    if (running) {
      setRemaining(Math.max(0, endAt - Date.now()));
      setEndAt(null);
    } else {
      const n = Date.now();
      setNow(n);
      setEndAt(n + (remaining ?? total));
    }
  }, [running, endAt, remaining, total]);

  const reset = () => {
    setEndAt(null);
    setRemaining(null);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setEndAt(null);
    setRemaining(null);
  };

  const adjust = (key: "focus" | "break", delta: number) => {
    const limits = key === "focus" ? [5, 90] : [1, 30];
    const v = Math.min(limits[1], Math.max(limits[0], settings[key] + delta));
    setSettings({ [key]: v });
    if (key === mode && !running) setRemaining(null);
  };

  // Space starts/pauses when nothing in particular has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || e.metaKey || e.ctrlKey) return;
      const el = document.activeElement;
      if (el && el !== document.body) return;
      e.preventDefault();
      startPause();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [startPause]);

  /* ── Do not disturb ── */
  const roomRef = useRef<HTMLDivElement>(null);
  const [dnd, setDnd] = useState(false);
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setDnd(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const toggleDnd = async () => {
    if (dnd) {
      setDnd(false);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    } else {
      setDnd(true);
      await roomRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  /* ── Log ── */
  const todayKey = new Date().toDateString();
  const today = log.filter((e) => new Date(e.at).toDateString() === todayKey);
  const todayMinutes = today.reduce((s, e) => s + e.minutes, 0);
  const queueLeft = lessons.filter((l) => !progress.isDone(l.uuid));
  const readLeft = queueLeft.reduce((s, l) => s + (minutesOf(l.uuid) ?? 0), 0);
  const doneCount = lessons.length - queueLeft.length;

  const R = 92;
  const C = 2 * Math.PI * R;
  const frac = total ? Math.min(1, Math.max(0, left / total)) : 0;
  const currentIndex = current ? lessons.findIndex((l) => l.uuid === current.uuid) : -1;
  const nextLesson = lessons.slice(currentIndex + 1).find((l) => !progress.isDone(l.uuid));

  return (
    <div ref={roomRef} className={`fo-room fo-amb--${settings.ambience}${dnd ? " is-dnd" : ""}`}>
      <div className="fo-ambient" aria-hidden />

      <header className="fo-top">
        <div className="fo-brand">
          <Leaf size={20} weight="duotone" aria-hidden />
          <span>Focus room</span>
        </div>
        <div className="fo-top__controls">
          <label className="fo-select">
            <span className="fo-sr">Course</span>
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
          <div className="fo-amb" role="radiogroup" aria-label="Background">
            {AMBIENCES.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={settings.ambience === a.id}
                className={`fo-amb__dot fo-amb__dot--${a.id}${settings.ambience === a.id ? " is-on" : ""}`}
                onClick={() => setSettings({ ambience: a.id })}
                title={a.label}
              >
                <span className="fo-sr">{a.label}</span>
              </button>
            ))}
          </div>
          <button type="button" className="fo-iconbtn" onClick={() => setSettings({ sound: !settings.sound })} aria-pressed={settings.sound}>
            {settings.sound ? <SpeakerHigh size={18} aria-hidden /> : <SpeakerSlash size={18} aria-hidden />}
            <span className="fo-sr">Chime when a session ends</span>
          </button>
          <button type="button" className="fo-pill" onClick={toggleDnd} aria-pressed={dnd}>
            {dnd ? <CornersIn size={16} aria-hidden /> : <CornersOut size={16} aria-hidden />}
            {dnd ? "Leave do not disturb" : "Do not disturb"}
          </button>
        </div>
      </header>

      <div className="fo-layout">
        <aside className="fo-side">
          <section className={`fo-timer fo-timer--${mode}${running ? " is-running" : ""}`} aria-label="Timer">
            <div className="fo-modes" role="tablist" aria-label="Timer mode">
              <button type="button" role="tab" aria-selected={mode === "focus"} onClick={() => switchMode("focus")}>
                <Timer size={15} aria-hidden /> Focus
              </button>
              <button type="button" role="tab" aria-selected={mode === "break"} onClick={() => switchMode("break")}>
                <Coffee size={15} aria-hidden /> Break
              </button>
            </div>
            <div className="fo-dial" role="timer" aria-label={`${mode === "focus" ? "Focus" : "Break"}: ${fmt(left)} left`}>
              <svg viewBox="0 0 200 200" aria-hidden>
                <circle className="fo-dial__track" cx="100" cy="100" r={R} />
                <circle
                  className="fo-dial__fill"
                  cx="100"
                  cy="100"
                  r={R}
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - frac)}
                />
              </svg>
              <div className="fo-dial__center">
                <span className="fo-dial__time">{fmt(left)}</span>
                <span className="fo-dial__label">{running ? (mode === "focus" ? "Focusing" : "On a break") : "Paused"}</span>
              </div>
            </div>
            <div className="fo-timer__actions">
              <button type="button" className="fo-iconbtn" onClick={reset} disabled={!running && remaining == null}>
                <ArrowCounterClockwise size={18} aria-hidden />
                <span className="fo-sr">Reset timer</span>
              </button>
              <button type="button" className="fo-play" onClick={startPause}>
                {running ? <Pause size={22} weight="fill" aria-hidden /> : <Play size={22} weight="fill" aria-hidden />}
                {running ? "Pause" : remaining != null ? "Resume" : mode === "focus" ? "Start focus" : "Start break"}
              </button>
              <button type="button" className="fo-iconbtn" onClick={() => complete(total - left, Date.now())} title="End this session now">
                <SkipForward size={18} aria-hidden />
                <span className="fo-sr">{mode === "focus" ? "Finish focus session now" : "End break now"}</span>
              </button>
            </div>
            <div className="fo-lengths">
              <Stepper label="Focus" value={settings.focus} onMinus={() => adjust("focus", -5)} onPlus={() => adjust("focus", 5)} />
              <Stepper label="Break" value={settings.break} onMinus={() => adjust("break", -1)} onPlus={() => adjust("break", 1)} />
            </div>
            <p className="fo-hint">Space starts or pauses.</p>
          </section>

          <section className="fo-card fo-queue" aria-labelledby="fo-queue-title">
            <div className="fo-card__head">
              <h2 id="fo-queue-title">Lesson queue</h2>
              <span>
                {doneCount}/{lessons.length} done
              </span>
            </div>
            {corpus && (
              <p className="fo-queue__est">
                {queueLeft.length
                  ? `About ${readLeft} min of reading left, roughly ${Math.max(1, Math.ceil(readLeft / settings.focus))} focus session${Math.ceil(readLeft / settings.focus) > 1 ? "s" : ""}.`
                  : "Every lesson in this course is done."}
              </p>
            )}
            {loading && <p className="fo-muted">Loading lessons…</p>}
            <ol className="fo-lessons">
              {lessons.map((l, i) => {
                const done = progress.isDone(l.uuid);
                const first = i === 0 || lessons[i - 1].chapterIndex !== l.chapterIndex;
                const mins = minutesOf(l.uuid);
                return (
                  <li key={l.uuid}>
                    {first && <span className="fo-lessons__chap">{l.chapter}</span>}
                    <div className={`fo-lesson${current?.uuid === l.uuid ? " is-current" : ""}${done ? " is-done" : ""}`}>
                      <button
                        type="button"
                        className="fo-lesson__check"
                        onClick={() => progress.toggleDone(l.uuid)}
                        aria-pressed={done}
                        aria-label={`${done ? "Mark not done" : "Mark done"}: ${l.name}`}
                      >
                        {done ? <CheckCircle size={18} weight="fill" aria-hidden /> : <Circle size={18} aria-hidden />}
                      </button>
                      <button
                        type="button"
                        className="fo-lesson__open"
                        onClick={() => open(l.uuid)}
                        aria-current={current?.uuid === l.uuid ? "true" : undefined}
                      >
                        <span className="fo-lesson__name">{l.name}</span>
                        <span className="fo-lesson__min">{mins ? `${mins} min` : getActivityTypeLabel(l.type)}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="fo-card fo-log" aria-labelledby="fo-log-title">
            <div className="fo-card__head">
              <h2 id="fo-log-title">Session log</h2>
              <span>
                Today: {today.length} session{today.length === 1 ? "" : "s"}, {todayMinutes} min
              </span>
            </div>
            {log.length === 0 ? (
              <p className="fo-muted">Finished focus sessions are logged here with the lesson you had open.</p>
            ) : (
              <ul className="fo-log__list">
                {log
                  .slice(-6)
                  .reverse()
                  .map((e) => (
                    <li key={e.at}>
                      <time dateTime={new Date(e.at).toISOString()}>
                        {new Date(e.at).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                      </time>
                      <span className="fo-log__min">{e.minutes} min</span>
                      <span className="fo-log__lesson">{e.lessonName || "No lesson open"}</span>
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </aside>

        <main id="main" className="fo-reading" aria-label="Reading pane">
          <div id="fo-reading" className="fo-paper">
            {(listError || error) && (
              <p className="fo-error">
                Couldn&apos;t load {error ? "this course" : "courses"}: {error || listError}{" "}
                {error && (
                  <button type="button" className="fo-link" onClick={retry}>
                    Try again
                  </button>
                )}
              </p>
            )}
            {!corpus && !error && !listError && (
              <div className="fo-skeleton" role="status">
                <span className="fo-sr">Loading the lesson…</span>
                <i />
                <i />
                <i />
                <i />
              </div>
            )}
            {corpus && current && (
              <>
                <header className="fo-paper__head">
                  <span className="fo-paper__chap">
                    {corpus.course.name} · Chapter {current.chapterIndex + 1}
                  </span>
                  <h1 className="fo-paper__title">{current.name}</h1>
                  <span className="fo-paper__meta">
                    {minutesOf(current.uuid) ? `${minutesOf(current.uuid)} min read` : getActivityTypeLabel(current.type)}
                  </span>
                </header>
                {activity ? (
                  <ActivityBody
                    activity={activity}
                    orgUuid={corpus.orgUuid}
                    courseUuid={corpus.course.course_uuid}
                    className="fo-lesson-body"
                  />
                ) : (
                  <p className="fo-muted">This lesson couldn&apos;t be loaded.</p>
                )}
                <footer className="fo-paper__foot">
                  <button
                    type="button"
                    className="fo-done"
                    onClick={() => {
                      progress.markDone(current.uuid);
                      if (nextLesson) open(nextLesson.uuid);
                    }}
                  >
                    <CheckCircle size={18} weight="fill" aria-hidden />
                    {progress.isDone(current.uuid)
                      ? nextLesson
                        ? `Next: ${nextLesson.name}`
                        : "Done"
                      : nextLesson
                        ? "Mark done and open the next lesson"
                        : "Mark done"}
                  </button>
                </footer>
              </>
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div className="fo-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: number; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className="fo-stepper">
      <span className="fo-stepper__label">{label}</span>
      <button type="button" onClick={onMinus} aria-label={`Shorter ${label.toLowerCase()}`}>
        <Minus size={14} weight="bold" aria-hidden />
      </button>
      <span className="fo-stepper__value" aria-live="polite">
        {value} min
      </span>
      <button type="button" onClick={onPlus} aria-label={`Longer ${label.toLowerCase()}`}>
        <Plus size={14} weight="bold" aria-hidden />
      </button>
    </div>
  );
}
