"use client";

import {
  ArrowBendUpLeft,
  Bell,
  CaretDown,
  Hash,
  List,
  PaperPlaneRight,
  Users,
  X,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import BackToDemos from "@/components/back-to-demos";
import type { SearchResults } from "@/lib/api";
import { fetchJson, useCourse, useCourseContent, useCourses } from "@/lib/client";
import { type QuizPick, dayNumber, lessonPool, quizPool } from "./data";
import {
  AUTHORS,
  type AuthorId,
  Avatar,
  HelpReply,
  LessonCard,
  type Msg,
  type Payload,
  QuizCard,
  SearchReply,
  Verdict,
} from "./posts";

const CHANNELS = ["general", "learning", "design-crit", "support", "random"];
const DMS: AuthorId[] = ["huddle", "priya", "tomas", "jo"];

const COMMANDS = [
  { cmd: "/learn", args: "<topic>", desc: "Search lessons across the academy" },
  { cmd: "/lesson", args: "", desc: "Post another lesson from today’s course" },
  { cmd: "/quiz", args: "", desc: "Post another quiz question" },
  { cmd: "/help", args: "", desc: "Show what Huddle can do" },
];

const SEED_BEFORE: Msg[] = [
  {
    id: "s1",
    author: "priya",
    time: "9:02 AM",
    payload: {
      kind: "text",
      text: "Morning! The help center refresh goes out Thursday, so every screenshot in the setup guide needs a second look.",
    },
  },
  {
    id: "s2",
    author: "tomas",
    time: "9:05 AM",
    payload: { kind: "text", text: "On it. I’ll use today’s lesson as my checklist." },
  },
];

const SEED_AFTER: Msg[] = [
  {
    id: "s3",
    author: "jo",
    time: "9:41 AM",
    payload: {
      kind: "text",
      text: "Took me two tries on the quiz. Anyone else want to try /learn on something we keep getting asked about?",
    },
  },
];

function clock() {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function Huddle() {
  const courses = useCourses();
  const [day] = useState(dayNumber);
  const list = courses.data?.courses ?? [];
  const orgUuid = courses.data?.orgUuid ?? "";
  const course = list.length ? list[day % list.length] : null;
  const structure = useCourse(course?.course_uuid ?? null);
  const content = useCourseContent(course?.course_uuid ?? null);

  const pools = useMemo(() => {
    if (!structure.data || !content.data || !orgUuid) return null;
    return {
      lessons: lessonPool(structure.data, content.data, orgUuid),
      quizzes: quizPool(structure.data, content.data),
    };
  }, [structure.data, content.data, orgUuid]);

  // The two morning posts follow from the day and the data.
  const daily = useMemo<Msg[]>(() => {
    if (!pools) return [];
    const out: Msg[] = [];
    if (pools.lessons.length)
      out.push({
        id: "daily-lesson",
        author: "huddle",
        time: "9:30 AM",
        payload: { kind: "lesson", label: "Lesson of the day", lesson: pools.lessons[day % pools.lessons.length] },
      });
    if (pools.quizzes.length)
      out.push({
        id: "daily-quiz",
        author: "huddle",
        time: "9:31 AM",
        payload: { kind: "quiz", quiz: pools.quizzes[day % pools.quizzes.length] },
      });
    return out;
  }, [pools, day]);

  const [posted, setPosted] = useState<Msg[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [threads, setThreads] = useState<Record<string, Msg[]>>({});
  const [openThread, setOpenThread] = useState<string | null>(null);
  const [typing, setTyping] = useState<null | "main" | "thread">(null);
  const [drawer, setDrawer] = useState(false);
  const seq = useRef({ id: 0, lesson: 1, quiz: 1 });
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  }, []);

  const make = (author: AuthorId, payload: Payload): Msg => ({
    id: `m${++seq.current.id}`,
    author,
    time: clock(),
    payload,
  });
  const push = (author: AuthorId, payload: Payload) => setPosted((p) => [...p, make(author, payload)]);
  const botSay = (payload: Payload, ms = 650) => {
    setTyping("main");
    later(() => {
      setTyping(null);
      push("huddle", payload);
    }, ms);
  };

  const feed = [...SEED_BEFORE, ...daily, ...(daily.length ? SEED_AFTER : []), ...posted];
  const loadingDaily = !daily.length && !courses.error && !structure.error && !content.error;
  const loadError = courses.error || structure.error || content.error;

  /* ── Quiz answers post into the message's thread ── */
  const answer = (msgId: string, quiz: QuizPick, answerId: string) => {
    if (answers[msgId]) return;
    const pickedAns = quiz.question.answers.find((a) => a.answer_id === answerId);
    const right = quiz.question.answers.find((a) => a.correct);
    setAnswers((a) => ({ ...a, [msgId]: answerId }));
    setThreads((t) => ({
      ...t,
      [msgId]: [...(t[msgId] || []), make("you", { kind: "text", text: pickedAns?.answer ?? "" })],
    }));
    setOpenThread(msgId);
    setTyping("thread");
    later(() => {
      setTyping(null);
      setThreads((t) => ({
        ...t,
        [msgId]: [
          ...(t[msgId] || []),
          make("huddle", {
            kind: "verdict",
            correct: right?.answer_id === answerId,
            right: right?.answer ?? "",
            quiz,
          }),
        ],
      }));
    }, 750);
  };

  /* ── Composer commands ── */
  const send = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    push("you", { kind: "text", text });
    const [head, ...rest] = text.split(/\s+/);
    const arg = rest.join(" ");
    const cmd = head.toLowerCase();
    if (!cmd.startsWith("/")) return;

    if (cmd === "/learn") {
      if (arg.length < 2) {
        botSay({ kind: "text", text: "Tell me what to look for, for example /learn certificates." });
        return;
      }
      setTyping("main");
      fetchJson<SearchResults>(`/api/search?q=${encodeURIComponent(arg)}&limit=8`)
        .then((results) => push("huddle", { kind: "search", query: arg, results }))
        .catch((e: Error) => push("huddle", { kind: "search", query: arg, results: null, error: e.message }))
        .finally(() => setTyping(null));
      return;
    }
    if (cmd === "/lesson" || cmd === "/quiz") {
      if (!pools) {
        botSay({ kind: "text", text: "Still fetching today’s course. Try again in a second." });
        return;
      }
      if (cmd === "/lesson" && pools.lessons.length) {
        const n = seq.current.lesson++;
        botSay({ kind: "lesson", label: "Another lesson", lesson: pools.lessons[(day + n) % pools.lessons.length] });
      } else if (cmd === "/quiz" && pools.quizzes.length) {
        const n = seq.current.quiz++;
        botSay({ kind: "quiz", quiz: pools.quizzes[(day + n) % pools.quizzes.length] });
      } else {
        botSay({ kind: "text", text: "Today’s course has nothing more of that kind. Try /learn instead." });
      }
      return;
    }
    if (cmd === "/help") {
      botSay({ kind: "help" });
      return;
    }
    botSay({ kind: "text", text: `I don’t know ${head}. Type /help to see what I can do.` });
  };

  /* ── Auto-scroll on new messages ── */
  const listRef = useRef<HTMLDivElement>(null);
  const count = posted.length;
  useEffect(() => {
    const el = listRef.current;
    if (el && count) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [count, typing]);

  const threadMsg = openThread ? [...daily, ...posted].find((m) => m.id === openThread) : null;
  const threadReplies = openThread ? threads[openThread] || [] : [];

  const renderBody = (m: Msg, inThread = false) => {
    const p = m.payload;
    switch (p.kind) {
      case "text":
        return <p className="hb-text">{p.text}</p>;
      case "lesson":
        return <LessonCard label={p.label} lesson={p.lesson} />;
      case "quiz": {
        const replies = threads[m.id]?.length || 0;
        return (
          <>
            <QuizCard
              quiz={p.quiz}
              picked={answers[m.id]}
              onAnswer={inThread ? undefined : (a) => answer(m.id, p.quiz, a)}
            />
            {!inThread && replies > 0 && (
              <button type="button" className="hb-thread-link" onClick={() => setOpenThread(m.id)}>
                <ArrowBendUpLeft size={14} aria-hidden="true" />
                {replies} {replies === 1 ? "reply" : "replies"} · View thread
              </button>
            )}
          </>
        );
      }
      case "search":
        return <SearchReply query={p.query} results={p.results} error={p.error} />;
      case "verdict":
        return <Verdict correct={p.correct} right={p.right} quiz={p.quiz} />;
      case "help":
        return <HelpReply />;
    }
  };

  return (
    <div className={`hb-app${openThread ? " has-thread" : ""}`}>
      <aside className={`hb-side${drawer ? " is-open" : ""}`} aria-label="Workspace">
        <div className="hb-side__head">
          <span className="hb-ws-mark" aria-hidden="true">
            A
          </span>
          <span className="hb-ws-name">
            Alder &amp; Finch <CaretDown size={12} weight="bold" aria-hidden="true" />
          </span>
          <button type="button" className="hb-icon-btn hb-side__close" onClick={() => setDrawer(false)} aria-label="Close sidebar">
            <X size={18} />
          </button>
        </div>
        <nav className="hb-side__nav" aria-label="Channels">
          <p className="hb-side__label">Channels</p>
          <ul>
            {CHANNELS.map((c) => (
              <li key={c} className={c === "learning" ? "is-active" : ""} aria-current={c === "learning" ? "page" : undefined}>
                <Hash size={15} aria-hidden="true" />
                {c}
              </li>
            ))}
          </ul>
          <p className="hb-side__label">Direct messages</p>
          <ul>
            {DMS.map((d) => (
              <li key={d}>
                <Avatar author={d} />
                {AUTHORS[d].name}
                {AUTHORS[d].bot && <span className="hb-app-tag">App</span>}
              </li>
            ))}
          </ul>
        </nav>
        <div className="hb-side__foot">
          <BackToDemos className="hb-back" />
        </div>
      </aside>
      {drawer && <button type="button" className="hb-scrim" aria-label="Close sidebar" onClick={() => setDrawer(false)} />}

      <main className="hb-main" aria-label="#learning">
        <header className="hb-head">
          <button type="button" className="hb-icon-btn hb-menu" onClick={() => setDrawer(true)} aria-label="Open channels">
            <List size={20} />
          </button>
          <div className="hb-head__title">
            <h1>
              <Hash size={18} weight="bold" aria-hidden="true" />
              learning
            </h1>
            <p>Daily lessons from LearnHouse University. Try /learn and a topic.</p>
          </div>
          <span className="hb-head__members">
            <Users size={16} aria-hidden="true" /> 24
          </span>
          <span className="hb-icon-btn" aria-hidden="true">
            <Bell size={18} />
          </span>
        </header>

        <div className="hb-list" ref={listRef} role="log" aria-live="polite" aria-relevant="additions">
          <div className="hb-intro">
            <span className="hb-intro__icon" aria-hidden="true">
              <Hash size={26} weight="bold" />
            </span>
            <h2>Welcome to #learning</h2>
            <p>
              Huddle posts a lesson and a quiz here every morning from the academy. Answer in one tap,
              discuss in the thread.
            </p>
          </div>
          <div className="hb-day" role="separator">
            <span>Today</span>
          </div>
          {feed.map((m) => (
            <MessageRow key={m.id} msg={m}>
              {renderBody(m)}
            </MessageRow>
          ))}
          {loadingDaily && (
            <MessageRow msg={{ id: "loading", author: "huddle", time: "9:30 AM", payload: { kind: "help" } }}>
              <div className="hb-card hb-card--loading" aria-busy="true">
                <span className="hb-skel hb-skel--sm" />
                <span className="hb-skel hb-skel--lg" />
                <span className="hb-skel" />
                <span className="hb-skel hb-skel--md" />
              </div>
            </MessageRow>
          )}
          {loadError && (
            <MessageRow msg={{ id: "err", author: "huddle", time: "9:30 AM", payload: { kind: "help" } }}>
              <p className="hb-text hb-text--error">Today’s lesson could not be fetched: {loadError}</p>
            </MessageRow>
          )}
          {typing === "main" && <Typing />}
        </div>

        <Composer onSend={send} />
      </main>

      {threadMsg && (
        <aside className="hb-thread" aria-label="Thread">
          <header className="hb-thread__head">
            <div>
              <h2>Thread</h2>
              <p>
                <Hash size={12} aria-hidden="true" />
                learning
              </p>
            </div>
            <button type="button" className="hb-icon-btn" onClick={() => setOpenThread(null)} aria-label="Close thread">
              <X size={18} />
            </button>
          </header>
          <div className="hb-thread__body" role="log" aria-live="polite">
            <MessageRow msg={threadMsg}>{renderBody(threadMsg, true)}</MessageRow>
            <div className="hb-day hb-day--thread" role="separator">
              <span>
                {threadReplies.length} {threadReplies.length === 1 ? "reply" : "replies"}
              </span>
            </div>
            {threadReplies.map((m) => (
              <MessageRow key={m.id} msg={m}>
                {renderBody(m, true)}
              </MessageRow>
            ))}
            {typing === "thread" && <Typing />}
          </div>
        </aside>
      )}
    </div>
  );
}

function MessageRow({ msg, children }: { msg: Msg; children: React.ReactNode }) {
  const a = AUTHORS[msg.author];
  return (
    <article className="hb-msg">
      <Avatar author={msg.author} />
      <div className="hb-msg__body">
        <header className="hb-msg__head">
          <strong>{a.name}</strong>
          {a.bot && <span className="hb-app-tag">App</span>}
          <time>{msg.time}</time>
        </header>
        {children}
      </div>
    </article>
  );
}

function Typing() {
  return (
    <div className="hb-typing" aria-label="Huddle is typing">
      <span className="hb-typing__dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Huddle is typing…
    </div>
  );
}

function Composer({ onSend }: { onSend: (text: string) => void }) {
  const [value, setValue] = useState("");
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  const showMenu = value.startsWith("/") && !value.includes(" ") && !dismissed;
  const matches = showMenu ? COMMANDS.filter((c) => c.cmd.startsWith(value.toLowerCase())) : [];
  const open = matches.length > 0;
  const current = matches[Math.min(active, matches.length - 1)];

  const submit = () => {
    onSend(value);
    setValue("");
    setActive(0);
    setDismissed(false);
  };

  const complete = (c: (typeof COMMANDS)[number]) => {
    setValue(c.cmd + (c.args ? " " : ""));
    setActive(0);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const d = e.key === "ArrowDown" ? 1 : -1;
        setActive((a) => (a + d + matches.length) % matches.length);
        return;
      }
      if (e.key === "Escape") {
        setDismissed(true);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && current && value.toLowerCase() !== current.cmd)) {
        e.preventDefault();
        if (current) complete(current);
        return;
      }
    }
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="hb-composer">
      {open && (
        <ul className="hb-slash" id="hb-slash" role="listbox" aria-label="Commands">
          {matches.map((c, i) => (
            <li
              key={c.cmd}
              id={`hb-slash-${i}`}
              role="option"
              aria-selected={c === current}
              className={c === current ? "is-active" : ""}
              onMouseDown={(e) => {
                e.preventDefault();
                complete(c);
              }}
            >
              <code>
                {c.cmd}
                {c.args && <span> {c.args}</span>}
              </code>
              <span>{c.desc}</span>
            </li>
          ))}
        </ul>
      )}
      <form
        className="hb-composer__box"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          className="hb-composer__input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setDismissed(false);
            setActive(0);
          }}
          onKeyDown={onKey}
          placeholder="Message #learning, or type / for commands"
          aria-label="Message #learning"
          role="combobox"
          aria-expanded={open}
          aria-controls="hb-slash"
          aria-autocomplete="list"
          aria-activedescendant={open ? `hb-slash-${matches.indexOf(current)}` : undefined}
          autoComplete="off"
        />
        <button type="submit" className="hb-send" aria-label="Send" disabled={!value.trim()}>
          <PaperPlaneRight size={18} weight="fill" />
        </button>
      </form>
      <p className="hb-composer__hint">
        <kbd>/learn</kbd> searches the academy · <kbd>/quiz</kbd> posts a question
      </p>
    </div>
  );
}
