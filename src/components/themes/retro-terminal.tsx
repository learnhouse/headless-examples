"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  type ActivityDetail,
  type Course,
  type CourseStructure,
  type QuizQuestion,
  type SearchResults,
  docQuizzes,
  docText,
  flattenCourse,
  getActivityTypeLabel,
  isDoc,
} from "@/lib/api";
import { fetchJson } from "@/lib/client";
import { useProgress } from "@/lib/progress";

type Line = { text: string; kind?: "cmd" | "err" | "dim" | "hi" };

interface QuizRun {
  activityUuid: string;
  name: string;
  questions: QuizQuestion[];
  index: number;
  correct: number;
}

const COMMANDS = ["help", "ls", "cd", "cat", "open", "grep", "quiz", "progress", "clear", "gui", "whoami"];
const LETTERS = "abcdefgh";

const HELP: Line[] = [
  { text: "COMMANDS", kind: "hi" },
  { text: "  ls              list courses, or lessons inside a course" },
  { text: "  cd <n|name>     enter a course      cd ..  go back" },
  { text: "  cat <n>         print a lesson as plain text" },
  { text: "  open <n>        open a lesson in the full viewer" },
  { text: "  quiz <n>        take a lesson's quiz right here" },
  { text: "  grep <words>    search every course and lesson" },
  { text: "  progress        your completion stats" },
  { text: "  gui             switch to the graphical catalog" },
  { text: "  clear           clear the screen" },
  { text: "TAB completes commands. UP/DOWN walks history.", kind: "dim" },
];

/**
 * Retro theme home: a working shell over the LearnHouse API. Every
 * command maps to a real call (courses, course tree, lesson content,
 * org search) through this app's /api routes.
 */
export default function RetroTerminal({
  courses,
  onGui,
}: {
  courses: Course[];
  onGui: () => void;
}) {
  const router = useRouter();
  const progress = useProgress("retro");
  const [lines, setLines] = useState<Line[]>(() => [
    { text: "LEARN.EXE v2.0  (c) LearnHouse headless API", kind: "hi" },
    { text: `CONNECTED. ${courses.length} COURSES INDEXED.`, kind: "dim" },
    { text: "Type 'help' to list commands, or 'ls' to begin." },
  ]);
  const [input, setInput] = useState("");
  const [course, setCourse] = useState<CourseStructure | null>(null);
  const [busy, setBusy] = useState(false);
  const [quiz, setQuiz] = useState<QuizRun | null>(null);
  const history = useRef<string[]>([]);
  const cursor = useRef(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const print = useCallback((...l: Line[]) => setLines((prev) => [...prev, ...l]), []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lines]);

  const prompt = quiz ? "answer>" : `C:\\${course ? course.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 18) : "COURSES"}>`;

  const lessons = course ? flattenCourse(course) : [];

  const pickCourse = (arg: string) => {
    const n = Number(arg);
    if (n >= 1 && n <= courses.length) return courses[n - 1];
    const q = arg.toLowerCase();
    return courses.find((c) => c.name.toLowerCase().includes(q));
  };

  const pickLesson = (arg: string) => {
    const n = Number(arg);
    return n >= 1 && n <= lessons.length ? lessons[n - 1] : undefined;
  };

  const askQuestion = (run: QuizRun) => {
    const q = run.questions[run.index];
    print(
      { text: `Q${run.index + 1}/${run.questions.length}  ${q.question}`, kind: "hi" },
      ...q.answers.map((a, i) => ({ text: `   (${LETTERS[i]}) ${a.answer}` }))
    );
  };

  const run = async (raw: string) => {
    const [cmd, ...rest] = raw.trim().split(/\s+/);
    const arg = rest.join(" ");
    const c = (cmd || "").toLowerCase();

    if (quiz) {
      const q = quiz.questions[quiz.index];
      const i = LETTERS.indexOf(c);
      if (i < 0 || i >= q.answers.length) {
        print({ text: `Type a letter a-${LETTERS[q.answers.length - 1]}, or 'exit'.`, kind: "err" });
        if (c === "exit") setQuiz(null);
        return;
      }
      const right = q.answers[i].correct;
      const answer = q.answers.find((a) => a.correct);
      print(right ? { text: "CORRECT.", kind: "hi" } : { text: `WRONG. Answer: ${answer?.answer}`, kind: "err" });
      const next = { ...quiz, index: quiz.index + 1, correct: quiz.correct + (right ? 1 : 0) };
      if (next.index >= next.questions.length) {
        progress.recordQuiz(next.activityUuid, next.correct, next.questions.length);
        if (next.correct === next.questions.length) progress.markDone(next.activityUuid);
        print({ text: `SCORE ${next.correct}/${next.questions.length}. ${next.correct === next.questions.length ? "LESSON COMPLETE." : "Try again with 'quiz'."}`, kind: "hi" });
        setQuiz(null);
      } else {
        setQuiz(next);
        askQuestion(next);
      }
      return;
    }

    switch (c) {
      case "":
        return;
      case "help":
      case "?":
        return print(...HELP);
      case "clear":
      case "cls":
        return setLines([]);
      case "whoami":
        return print({ text: "guest@learnhouse (progress stored locally)" });
      case "gui":
        return onGui();
      case "ls":
      case "dir": {
        if (!course) {
          return print(
            ...courses.map((co, i) => ({
              text: `  ${String(i + 1).padStart(2, " ")}  ${co.name}${co.published ? "" : "  [DRAFT]"}`,
            })),
            { text: "cd <n> to enter a course.", kind: "dim" }
          );
        }
        if (lessons.length === 0) return print({ text: "  (no lessons yet)", kind: "dim" });
        const out: Line[] = [];
        let chapter = "";
        lessons.forEach((l, i) => {
          if (l.chapter.name !== chapter) {
            chapter = l.chapter.name;
            out.push({ text: `[${chapter.toUpperCase()}]`, kind: "hi" });
          }
          const mark = progress.isDone(l.activity.activity_uuid) ? "x" : " ";
          out.push({
            text: `  [${mark}] ${String(i + 1).padStart(2, " ")}  ${l.activity.name}  <${getActivityTypeLabel(l.activity.activity_type).toUpperCase()}>`,
          });
        });
        out.push({ text: "cat <n> to read, open <n> for the viewer, quiz <n> for its quiz.", kind: "dim" });
        return print(...out);
      }
      case "cd": {
        if (!arg || arg === "/" || arg === "..") {
          setCourse(null);
          return;
        }
        const target = pickCourse(arg);
        if (!target) return print({ text: `cd: no such course: ${arg}`, kind: "err" });
        setBusy(true);
        try {
          const tree = await fetchJson<CourseStructure>(`/api/courses/${target.course_uuid}`);
          setCourse(tree);
          print({ text: `${tree.chapters.length} chapters, ${flattenCourse(tree).length} lessons. Type 'ls'.`, kind: "dim" });
        } catch (e) {
          print({ text: `cd: ${(e as Error).message}`, kind: "err" });
        } finally {
          setBusy(false);
        }
        return;
      }
      case "cat":
      case "type":
      case "quiz":
      case "open": {
        if (!course) return print({ text: `${c}: cd into a course first.`, kind: "err" });
        const l = pickLesson(arg);
        if (!l) return print({ text: `${c}: pick a lesson number 1-${lessons.length}.`, kind: "err" });
        if (c === "open") {
          router.push(`/retro/courses/${course.course_uuid}/activity/${l.activity.activity_uuid}`);
          return;
        }
        setBusy(true);
        try {
          const act = await fetchJson<ActivityDetail>(`/api/activities/${l.activity.activity_uuid}`);
          if (c === "quiz") {
            const questions = isDoc(act.content) ? docQuizzes(act.content) : [];
            if (questions.length === 0) return print({ text: "quiz: this lesson has no quiz.", kind: "err" });
            const runState = { activityUuid: act.activity_uuid, name: act.name, questions, index: 0, correct: 0 };
            print({ text: `QUIZ: ${act.name}. Answer with a letter. 'exit' to stop.`, kind: "hi" });
            setQuiz(runState);
            askQuestion(runState);
            return;
          }
          if (!isDoc(act.content)) {
            return print({ text: `${getActivityTypeLabel(act.activity_type)} lesson. Use 'open ${arg}' to view it.`, kind: "dim" });
          }
          const text = docText(act.content);
          print(
            { text: `==== ${act.name.toUpperCase()} ====`, kind: "hi" },
            ...text.split("\n").filter(Boolean).map((t) => ({ text: t })),
            { text: "==== EOF ====", kind: "dim" }
          );
          progress.markDone(act.activity_uuid);
          progress.setLastActivity(course.course_uuid, act.activity_uuid);
        } catch (e) {
          print({ text: `${c}: ${(e as Error).message}`, kind: "err" });
        } finally {
          setBusy(false);
        }
        return;
      }
      case "grep":
      case "find":
      case "search": {
        if (arg.length < 3) return print({ text: "grep: give at least 3 characters.", kind: "err" });
        setBusy(true);
        try {
          const r = await fetchJson<SearchResults>(`/api/search?q=${encodeURIComponent(arg)}&limit=20`);
          const out: Line[] = [];
          r.courses.forEach((co) => {
            const n = courses.findIndex((x) => x.course_uuid === co.course_uuid) + 1;
            out.push({ text: `  COURSE  ${co.name}${n ? `   (cd ${n})` : ""}` });
          });
          r.activities.forEach((a) => out.push({ text: `  LESSON  ${a.name}   in ${a.course_name}` }));
          r.discussions.forEach((d) => out.push({ text: `  THREAD  ${d.title}` }));
          print(...(out.length ? out : [{ text: "no matches.", kind: "dim" as const }]));
        } catch (e) {
          print({ text: `grep: ${(e as Error).message}`, kind: "err" });
        } finally {
          setBusy(false);
        }
        return;
      }
      case "progress": {
        const done = Object.keys(progress.state.completed).length;
        const quizzes = Object.values(progress.state.quizzes);
        const bar = (pct: number) => "#".repeat(Math.round(pct / 5)).padEnd(20, ".");
        const out: Line[] = [
          { text: `LESSONS COMPLETED  ${done}` },
          { text: `QUIZZES TAKEN      ${quizzes.length}  (${quizzes.filter((q) => q.correct === q.total).length} perfect)` },
          { text: `STREAK             ${progress.streak} day(s)` },
        ];
        if (course) {
          const p = progress.courseProgress(lessons.map((l) => l.activity.activity_uuid));
          out.push({ text: `THIS COURSE        [${bar(p.percent)}] ${p.percent}%`, kind: "hi" });
        }
        return print(...out);
      }
      default:
        return print({ text: `'${cmd}' is not recognized. Type 'help'.`, kind: "err" });
    }
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const value = input;
      setInput("");
      print({ text: `${prompt} ${value}`, kind: "cmd" });
      if (value.trim()) history.current.push(value);
      cursor.current = -1;
      void run(value);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const h = history.current;
      if (!h.length) return;
      cursor.current = cursor.current < 0 ? h.length - 1 : Math.max(0, cursor.current - 1);
      setInput(h[cursor.current]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const h = history.current;
      if (cursor.current < 0) return;
      cursor.current = cursor.current + 1;
      if (cursor.current >= h.length) {
        cursor.current = -1;
        setInput("");
      } else setInput(h[cursor.current]);
    } else if (e.key === "Tab") {
      e.preventDefault();
      const match = COMMANDS.filter((c) => c.startsWith(input.trim().toLowerCase()));
      if (match.length === 1) setInput(match[0] + " ");
      else if (match.length > 1) print({ text: match.join("  "), kind: "dim" });
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <section className="term" onClick={() => inputRef.current?.focus()} aria-label="LEARN.EXE terminal">
      <div className="term__bar">
        <span>LEARN.EXE</span>
        <span>{busy ? "WORKING…" : "READY"}</span>
      </div>
      <div className="term__screen" role="log" aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className={`term__line ${l.kind ? `term__line--${l.kind}` : ""}`}>
            {l.text || "\u00a0"}
          </div>
        ))}
        <div className="term__input-row" ref={endRef}>
          <label htmlFor="term-input" className="term__prompt">
            {prompt}
          </label>
          <input
            id="term-input"
            ref={inputRef}
            className="term__input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={busy}
          />
        </div>
      </div>
      <div className="term__hints">
        {["help", "ls", "cd 1", "grep quiz", "progress", "gui"].map((h) => (
          <button
            key={h}
            type="button"
            className="term__hint"
            onClick={(e) => {
              e.stopPropagation();
              print({ text: `${prompt} ${h}`, kind: "cmd" });
              void run(h);
            }}
          >
            {h}
          </button>
        ))}
      </div>
    </section>
  );
}
