"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BookOpen, ChatsCircle, CircleNotch, FileText, MagnifyingGlass, X } from "@phosphor-icons/react";
import { type SearchResults, getThumbnailUrl } from "@/lib/api";
import { useCourses, useSearch } from "@/lib/client";

export interface SearchOptions {
  placeholder: string;
  maxResults: number;
  accent: string;
}

interface Result {
  id: string;
  group: "courses" | "lessons" | "discussions";
  title: string;
  detail: string;
  href: string | null;
  thumb: string | null;
}

const GROUPS: { id: Result["group"]; label: string }[] = [
  { id: "courses", label: "Courses" },
  { id: "lessons", label: "Lessons" },
  { id: "discussions", label: "Discussions" },
];

const MIN_CHARS = 3;
const SUGGESTIONS = ["quiz", "certificate", "branding", "boards", "podcast"];

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Wrap every occurrence of the query's words in <mark>. */
export function Highlight({ text, query }: { text: string; query: string }): ReactNode {
  const words = query.split(/\s+/).filter((w) => w.length >= 2).map(escapeRegExp);
  if (!words.length) return text;
  const re = new RegExp(`(${words.join("|")})`, "gi");
  return text.split(re).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
}

/** Readable text on an arbitrary accent colour. */
function contrastOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#fff";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111" : "#fff";
}

export default function SearchWidget({ options }: { options: SearchOptions }) {
  const router = useRouter();
  const uid = useId();
  const listId = `${uid}-list`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const { data: org } = useCourses();
  const orgUuid = org?.orgUuid ?? "";
  const typed = query.trim();
  // LearnHouse search needs at least three characters.
  const search = useSearch(typed.length >= MIN_CHARS ? query : "", 180, options.maxResults);

  // Keep the previous results on screen while the next query loads.
  const [lastData, setLastData] = useState<SearchResults | null>(null);
  if (search.data && search.data !== lastData) setLastData(search.data);
  const data = typed.length >= MIN_CHARS ? (search.data ?? lastData) : null;

  const results = useMemo<Result[]>(() => {
    const d = data;
    if (!d) return [];
    const cap = options.maxResults;
    const courses: Result[] = d.courses.slice(0, cap).map((c) => ({
      id: c.course_uuid,
      group: "courses",
      title: c.name,
      detail: c.description || "",
      href: `/docs/${c.course_uuid}`,
      thumb: getThumbnailUrl(orgUuid, c.course_uuid, c.thumbnail_image),
    }));
    const lessons: Result[] = d.activities.slice(0, cap).map((a) => ({
      id: a.activity_uuid,
      group: "lessons",
      title: a.name,
      detail: `${a.course_name} · ${a.chapter_name}`,
      href: `/docs/${a.course_uuid}/${a.activity_uuid}`,
      thumb: null,
    }));
    const discussions: Result[] = d.discussions.slice(0, cap).map((x) => ({
      id: x.discussion_uuid,
      group: "discussions",
      title: x.title,
      detail: `${x.upvote_count} upvote${x.upvote_count === 1 ? "" : "s"}${x.label ? ` · ${x.label}` : ""}`,
      href: null,
      thumb: null,
    }));
    return [...courses, ...lessons, ...discussions];
  }, [data, options.maxResults, orgUuid]);

  // Keep the active row inside the list when results change.
  const activeIndex = results.length ? Math.min(active, results.length - 1) : -1;

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(`${uid}-opt-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, uid]);

  const go = (r: Result | undefined) => {
    if (!r?.href) return;
    setOpen(false);
    router.push(r.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      if (results.length) setActive((activeIndex + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length) setActive((activeIndex - 1 + results.length) % results.length);
    } else if (e.key === "Home" && open && results.length) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && open && results.length) {
      e.preventDefault();
      setActive(results.length - 1);
    } else if (e.key === "Enter") {
      if (open && activeIndex >= 0) {
        e.preventDefault();
        go(results[activeIndex]);
      }
    } else if (e.key === "Escape") {
      if (open) setOpen(false);
      else setQuery("");
    }
  };

  const showPanel = open;
  const style = { "--sb-w-accent": options.accent, "--sb-w-on-accent": contrastOn(options.accent) } as CSSProperties;
  const counts = data ? data.total_courses + data.total_activities + data.total_discussions : 0;

  let status = "";
  if (typed.length >= MIN_CHARS && !search.pending && search.data) {
    status = results.length ? `${results.length} results shown` : `No results for ${typed}`;
  }

  return (
    <div className="sbw" ref={wrapRef} style={style}>
      <div className={`sbw-field${showPanel ? " is-open" : ""}`}>
        <MagnifyingGlass className="sbw-field__icon" weight="bold" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search the academy"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && activeIndex >= 0 ? `${uid}-opt-${activeIndex}` : undefined}
          placeholder={options.placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck={false}
        />
        {query ? (
          <button
            type="button"
            className="sbw-field__clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <X weight="bold" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="sbw-field__kbd" aria-hidden="true">
            /
          </kbd>
        )}
      </div>

      <p className="sbw-sr" role="status" aria-live="polite">
        {status}
      </p>

      {showPanel && (
        <div className="sbw-panel">
          {typed.length < MIN_CHARS ? (
            <div className="sbw-hint">
              <p>Search courses, lessons and discussions. Type three letters or more, or try:</p>
              <div className="sbw-chips">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="sbw-chip"
                    onClick={() => {
                      setQuery(s);
                      setActive(0);
                      inputRef.current?.focus();
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : search.error ? (
            <p className="sbw-state sbw-state--error">Search isn&rsquo;t available right now. {search.error}</p>
          ) : search.pending && results.length === 0 ? (
            <p className="sbw-state">
              <CircleNotch className="sbw-spin" weight="bold" aria-hidden="true" /> Searching…
            </p>
          ) : results.length === 0 && !search.pending ? (
            <div className="sbw-state sbw-empty">
              <p>
                No results for <strong>&ldquo;{typed}&rdquo;</strong>.
              </p>
              <p className="sbw-empty__sub">Check the spelling, or try a shorter word like &ldquo;quiz&rdquo;.</p>
            </div>
          ) : null}

          <ul id={listId} role="listbox" aria-label="Search results" className="sbw-list" hidden={!results.length || typed.length < MIN_CHARS}>
            {GROUPS.map((g) => {
              const items = results.filter((r) => r.group === g.id);
              if (!items.length) return null;
              return (
                <li key={g.id} role="presentation" className="sbw-group">
                  <p className="sbw-group__label" id={`${uid}-${g.id}`}>
                    {g.label}
                  </p>
                  <ul role="group" aria-labelledby={`${uid}-${g.id}`}>
                    {items.map((r) => {
                      const i = results.indexOf(r);
                      const Icon = r.group === "lessons" ? FileText : r.group === "discussions" ? ChatsCircle : BookOpen;
                      return (
                        <li
                          key={r.id}
                          id={`${uid}-opt-${i}`}
                          role="option"
                          aria-selected={i === activeIndex}
                          className={`sbw-opt${i === activeIndex ? " is-active" : ""}${r.href ? "" : " is-static"}`}
                          onPointerMove={() => i !== activeIndex && setActive(i)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => go(r)}
                        >
                          {r.thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img className="sbw-opt__thumb" src={r.thumb} alt="" />
                          ) : (
                            <span className="sbw-opt__icon" aria-hidden="true">
                              <Icon weight="duotone" />
                            </span>
                          )}
                          <span className="sbw-opt__text">
                            <span className="sbw-opt__title">
                              <Highlight text={r.title} query={typed} />
                            </span>
                            {r.detail && (
                              <span className="sbw-opt__detail">
                                <Highlight text={r.detail} query={typed} />
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>

          {typed.length >= MIN_CHARS && results.length > 0 && (
            <div className="sbw-foot">
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd> to move <kbd>↵</kbd> to open <kbd>esc</kbd> to close
              </span>
              <span>
                {counts} match{counts === 1 ? "" : "es"}
                {search.pending && <CircleNotch className="sbw-spin" weight="bold" aria-hidden="true" />}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
