"use client";

import {
  BookOpenText,
  CaretDown,
  CaretRight,
  ChalkboardTeacher,
  FileText,
  Info,
  List,
  MagnifyingGlass,
  Minus,
  ShareNetwork,
  TextH,
  TextT,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useMemo, useState, type KeyboardEvent } from "react";
import BackToDemos from "@/components/back-to-demos";
import { docQuizzes, isDoc } from "@/lib/api";
import { useCourseContent, useCourses, useSearch } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import LiveLesson from "./live-lesson";

type NewBlock =
  | { type: "p" | "h2" | "callout"; text: string }
  | { type: "divider" }
  | { type: "lesson"; courseUuid: string; activityUuid: string };
type Block = NewBlock & { id: string };

type LineType = "p" | "h2" | "callout";

const TREE = [
  { name: "Company handbook", children: ["Mission and values", "Benefits", "Time off"] },
  { name: "Customer education", children: ["Academy playbook", "Release training", "Office hours"], open: true },
  { name: "Engineering", children: [] },
  { name: "Support", children: [] },
];

const BASIC: { type: LineType | "divider"; label: string; hint: string; icon: typeof TextT }[] = [
  { type: "p", label: "Text", hint: "Plain paragraph", icon: TextT },
  { type: "h2", label: "Heading", hint: "Section title", icon: TextH },
  { type: "callout", label: "Callout", hint: "Highlighted note", icon: Info },
  { type: "divider", label: "Divider", hint: "Horizontal rule", icon: Minus },
];

export default function Wiki() {
  const progress = useProgress("wiki");
  const blocks = (progress.state.extra.blocks as Block[] | undefined) ?? [];
  const setBlocks = (next: Block[]) => progress.setExtra("blocks", next);
  const [drawer, setDrawer] = useState(false);

  // The reference block: the first lesson with a quiz in the assessment course.
  const courses = useCourses();
  const list = courses.data?.courses ?? [];
  const course = list.find((c) => /assess/i.test(c.name)) ?? list[0] ?? null;
  const content = useCourseContent(course?.course_uuid ?? null);
  const reference = useMemo(() => {
    if (!content.data) return null;
    const hit = Object.values(content.data).find((a) => isDoc(a.content) && docQuizzes(a.content).length > 0);
    return hit?.activity_uuid ?? null;
  }, [content.data]);

  const add = (b: NewBlock) => setBlocks([...blocks, { ...b, id: `b${Date.now().toString(36)}` }]);
  const remove = (id: string) => setBlocks(blocks.filter((b) => b.id !== id));

  return (
    <div className="wk-app">
      <aside className={`wk-side${drawer ? " is-open" : ""}`} aria-label="Wiki pages">
        <div className="wk-side__head">
          <span className="wk-ws" aria-hidden="true">
            H
          </span>
          <strong>Halyard wiki</strong>
          <button type="button" className="wk-tool wk-side__close" onClick={() => setDrawer(false)} aria-label="Close pages">
            <X size={16} />
          </button>
        </div>
        <div className="wk-side__search" aria-hidden="true">
          <MagnifyingGlass size={14} /> Search pages
        </div>
        <nav className="wk-tree" aria-label="Pages">
          <ul>
            {TREE.map((g) => (
              <li key={g.name}>
                <span className="wk-tree__group">
                  {g.open ? <CaretDown size={11} weight="bold" /> : <CaretRight size={11} weight="bold" />}
                  <FileText size={15} aria-hidden="true" />
                  {g.name}
                </span>
                {g.open && (
                  <ul>
                    {g.children.map((c) => (
                      <li key={c}>
                        <span
                          className={`wk-tree__page${c === "Academy playbook" ? " is-active" : ""}`}
                          aria-current={c === "Academy playbook" ? "page" : undefined}
                        >
                          {c === "Academy playbook" ? (
                            <ChalkboardTeacher size={15} aria-hidden="true" />
                          ) : (
                            <FileText size={15} aria-hidden="true" />
                          )}
                          {c}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <div className="wk-side__foot">
          <BackToDemos className="wk-back" />
        </div>
      </aside>
      {drawer && <button type="button" className="wk-scrim" aria-label="Close pages" onClick={() => setDrawer(false)} />}

      <div className="wk-main">
        <header className="wk-top">
          <button type="button" className="wk-tool wk-burger" onClick={() => setDrawer(true)} aria-label="Open pages">
            <List size={18} />
          </button>
          <nav className="wk-crumbs" aria-label="Breadcrumb">
            <span>Customer education</span>
            <CaretRight size={11} aria-hidden="true" />
            <span aria-current="page">Academy playbook</span>
          </nav>
          <span className="wk-top__edited">Edited 2 days ago</span>
          <span className="wk-share" aria-hidden="true">
            <ShareNetwork size={14} /> Share
          </span>
        </header>

        <main className="wk-page">
          <span className="wk-page__icon" aria-hidden="true">
            <ChalkboardTeacher size={34} weight="duotone" />
          </span>
          <h1 className="wk-page__title">Academy playbook</h1>
          <dl className="wk-props">
            <div>
              <dt>Owner</dt>
              <dd>
                <span className="wk-person" aria-hidden="true">
                  LB
                </span>
                Leah Brandt
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <span className="wk-tag">Living doc</span>
              </dd>
            </div>
            <div>
              <dt>Team</dt>
              <dd>Customer education</dd>
            </div>
          </dl>

          <div className="wk-doc">
            <p>
              This page is how the customer education team runs the Halyard academy: what we publish, how we check it,
              and where to send people. Lessons on this page are live blocks from our LearnHouse academy, so they always
              match what learners see.
            </p>
            <h2>How a lesson gets published</h2>
            <ul>
              <li>Draft it in the LearnHouse editor, not in a doc. Screenshots go in as image blocks with a caption.</li>
              <li>Every chapter ends with a short check. Three questions is plenty.</li>
              <li>Someone else reads it on their phone before it goes public.</li>
            </ul>
            <h2>The check we use in training</h2>
            <p>
              When someone asks what a good end-of-chapter check looks like, point them here. It is embedded live, so you
              can take it right on this page.
            </p>

            {course && reference ? (
              <LiveLesson courseUuid={course.course_uuid} activityUuid={reference} />
            ) : courses.error || content.error ? (
              <p className="wk-note wk-note--error">The academy could not be reached: {courses.error || content.error}</p>
            ) : (
              <div className="wk-live wk-live--loading" aria-busy="true" aria-label="Loading lesson">
                <div className="wk-skel">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}

            <h2>Notes from this quarter</h2>
            <p>
              Completion is highest on lessons under two minutes. Anything longer gets split in two, and the second half
              usually turns out to be its own lesson.
            </p>
            <div className="wk-callout">
              <Info size={18} weight="fill" aria-hidden="true" />
              <p>
                Add your own blocks below. Type <kbd>/</kbd> on the empty line and search to insert any lesson from the
                academy.
              </p>
            </div>

            {blocks.map((b) => (
              <UserBlock key={b.id} block={b} onRemove={() => remove(b.id)} />
            ))}

            <SlashLine onAdd={add} />
          </div>
        </main>
      </div>
    </div>
  );
}

function UserBlock({ block, onRemove }: { block: Block; onRemove: () => void }) {
  if (block.type === "lesson") {
    return <LiveLesson courseUuid={block.courseUuid} activityUuid={block.activityUuid} onRemove={onRemove} />;
  }
  const removeBtn = (
    <button type="button" className="wk-tool wk-block__remove" onClick={onRemove} aria-label="Remove block">
      <Trash size={14} />
    </button>
  );
  if (block.type === "divider") {
    return (
      <div className="wk-block wk-block--divider">
        <hr />
        {removeBtn}
      </div>
    );
  }
  return (
    <div className={`wk-block wk-block--${block.type}`}>
      {block.type === "h2" ? (
        <h2>{block.text}</h2>
      ) : block.type === "callout" ? (
        <div className="wk-callout">
          <Info size={18} weight="fill" aria-hidden="true" />
          <p>{block.text}</p>
        </div>
      ) : (
        <p>{block.text}</p>
      )}
      {removeBtn}
    </div>
  );
}

type MenuItem =
  | { kind: "basic"; type: LineType | "divider"; label: string; hint: string; icon: typeof TextT }
  | { kind: "lesson"; courseUuid: string; activityUuid: string; label: string; hint: string };

/**
 * The empty line at the end of the page. Plain text + Enter adds a
 * paragraph; "/" opens the block menu, where anything typed after the
 * slash also searches the academy's lessons.
 */
function SlashLine({ onAdd }: { onAdd: (b: NewBlock) => void }) {
  const [value, setValue] = useState("");
  const [lineType, setLineType] = useState<LineType>("p");
  const [active, setActive] = useState(0);
  const [closed, setClosed] = useState(false);

  const slash = value.startsWith("/") && !closed;
  const term = slash ? value.slice(1) : "";
  const search = useSearch(slash ? term : "", 180, 6);

  const items: MenuItem[] = slash
    ? [
        ...BASIC.filter((b) => b.label.toLowerCase().startsWith(term.trim().toLowerCase())).map(
          (b) => ({ kind: "basic", ...b }) as MenuItem
        ),
        ...(search.data?.activities ?? []).map(
          (a) =>
            ({
              kind: "lesson",
              courseUuid: a.course_uuid,
              activityUuid: a.activity_uuid,
              label: a.name,
              hint: `${a.course_name} · ${a.chapter_name}`,
            }) as MenuItem
        ),
      ]
    : [];
  const current = items[Math.min(active, items.length - 1)];

  const reset = () => {
    setValue("");
    setActive(0);
    setClosed(false);
  };

  const choose = (item: MenuItem) => {
    if (item.kind === "lesson") {
      onAdd({ type: "lesson", courseUuid: item.courseUuid, activityUuid: item.activityUuid });
      setLineType("p");
    } else if (item.type === "divider") {
      onAdd({ type: "divider" });
    } else {
      setLineType(item.type);
    }
    reset();
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (slash && items.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const d = e.key === "ArrowDown" ? 1 : -1;
        setActive((a) => (a + d + items.length) % items.length);
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (current) choose(current);
        return;
      }
    }
    if (e.key === "Escape") {
      if (slash) setClosed(true);
      else setLineType("p");
      return;
    }
    if (e.key === "Backspace" && !value && lineType !== "p") {
      setLineType("p");
      return;
    }
    if (e.key === "Enter" && value.trim() && !slash) {
      e.preventDefault();
      onAdd({ type: lineType, text: value.trim() });
      setLineType("p");
      reset();
    }
  };

  const placeholder =
    lineType === "h2" ? "Heading" : lineType === "callout" ? "Write a callout" : "Type / for blocks, or just write";
  const lessonStart = items.findIndex((i) => i.kind === "lesson");

  return (
    <div className={`wk-line wk-line--${lineType}`}>
      <input
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setActive(0);
          setClosed(false);
        }}
        onKeyDown={onKey}
        placeholder={placeholder}
        aria-label="New block"
        role="combobox"
        aria-expanded={slash}
        aria-controls="wk-menu"
        aria-autocomplete="list"
        aria-activedescendant={slash && current ? `wk-opt-${items.indexOf(current)}` : undefined}
        autoComplete="off"
      />
      {slash && (
        <div className="wk-menu" id="wk-menu" role="listbox" aria-label="Insert block">
          {items.length > 0 && items[0].kind === "basic" && <p className="wk-menu__label">Basic blocks</p>}
          {items.map((item, i) => (
            <div key={item.kind === "lesson" ? item.activityUuid : item.label}>
              {i === lessonStart && <p className="wk-menu__label">LearnHouse lessons</p>}
              <div
                id={`wk-opt-${i}`}
                role="option"
                aria-selected={item === current}
                className={`wk-menu__item${item === current ? " is-active" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(item);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <span className={`wk-menu__icon${item.kind === "lesson" ? " is-lesson" : ""}`} aria-hidden="true">
                  {item.kind === "lesson" ? <BookOpenText size={16} weight="fill" /> : <item.icon size={16} />}
                </span>
                <span className="wk-menu__text">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
              </div>
            </div>
          ))}
          {lessonStart < 0 && (
            <p className="wk-menu__hint" aria-live="polite">
              {term.trim().length < 2
                ? "Keep typing to search lessons, for example /grading"
                : search.pending
                  ? "Searching the academy…"
                  : search.error
                    ? `Search failed: ${search.error}`
                    : `No lessons match “${term.trim()}”`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
