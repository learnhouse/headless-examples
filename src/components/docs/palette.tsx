"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { SearchResults } from "@/lib/api";
import { useCourses, useSearch } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import {
  ActivityTypeIcon,
  ChatIcon,
  CloseIcon,
  CollectionIcon,
  ExternalIcon,
  HistoryIcon,
  ReturnIcon,
  SearchIcon,
} from "./icons";
import {
  NS,
  RECENT_SEARCHES,
  articleHref,
  discussionExcerpt,
  discussionHref,
  typeLabel,
} from "./util";

/* ───────────────────────── Context ───────────────────────── */

interface PaletteApi {
  /** Open the command palette, optionally with a query already typed. */
  open: (query?: string) => void;
}

const PaletteContext = createContext<PaletteApi | null>(null);

export function usePalette(): PaletteApi {
  const ctx = useContext(PaletteContext);
  if (!ctx) throw new Error("usePalette must be used inside PaletteProvider");
  return ctx;
}

const noop = () => () => {};

/** "⌘" on Apple platforms, "Ctrl" elsewhere. */
export function useModKey(): string {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "⌘"
  );
}

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.isContentEditable ||
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT"
  );
}

export function PaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [seed, setSeed] = useState("");
  // Bumped on every open so the palette starts fresh each time.
  const [session, setSession] = useState(0);

  const openPalette = useCallback((query = "") => {
    setSeed(query);
    setSession((s) => s + 1);
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) setOpen(false);
        else openPalette();
        return;
      }
      if (e.key === "/" && !open && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target)) {
        e.preventDefault();
        openPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openPalette]);

  const api = useMemo(() => ({ open: openPalette }), [openPalette]);

  return (
    <PaletteContext.Provider value={api}>
      {children}
      {open && <CommandPalette key={session} initialQuery={seed} onClose={() => setOpen(false)} />}
    </PaletteContext.Provider>
  );
}

/* ───────────────────────── Palette ───────────────────────── */

type Item =
  | { kind: "recent"; id: string; group: string; title: string }
  | {
      kind: "course" | "article" | "discussion";
      id: string;
      group: string;
      title: string;
      context: string;
      href: string;
      icon: ReactNode;
      external?: boolean;
    };

const GROUP_LIMITS = { courses: 4, activities: 8, discussions: 4 };

function buildResultItems(r: SearchResults): Item[] {
  const items: Item[] = [];
  r.courses.slice(0, GROUP_LIMITS.courses).forEach((c) =>
    items.push({
      kind: "course",
      id: c.course_uuid,
      group: "Collections",
      title: c.name,
      context: c.description || "Collection",
      href: `/docs/${c.course_uuid}`,
      icon: <CollectionIcon />,
    })
  );
  r.activities.slice(0, GROUP_LIMITS.activities).forEach((a) =>
    items.push({
      kind: "article",
      id: a.activity_uuid,
      group: "Articles",
      title: a.name,
      context: [a.course_name, a.chapter_name].filter(Boolean).join("  ›  "),
      href: articleHref(a.course_uuid, a.activity_uuid),
      icon: <ActivityTypeIcon type={a.activity_type} />,
    })
  );
  r.discussions.slice(0, GROUP_LIMITS.discussions).forEach((d) =>
    items.push({
      kind: "discussion",
      id: d.discussion_uuid,
      group: "Discussions",
      title: d.title,
      context:
        discussionExcerpt(d.content, 90) ||
        `${d.upvote_count} upvote${d.upvote_count === 1 ? "" : "s"} in the community`,
      href: discussionHref(d),
      icon: <ChatIcon />,
      external: true,
    })
  );
  return items;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${safe})`, "ig"));
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="ns-pal__hit">
            {p}
          </mark>
        ) : (
          p
        )
      )}
    </>
  );
}

function CommandPalette({ initialQuery, onClose }: { initialQuery: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const router = useRouter();
  const mod = useModKey();

  const [query, setQuery] = useState(initialQuery);
  const trimmed = query.trim();
  const search = useSearch(query, 180, 10);
  const courses = useCourses();
  const { state, setExtra } = useProgress(NS);
  const recent = useMemo(
    () => (Array.isArray(state.extra[RECENT_SEARCHES]) ? (state.extra[RECENT_SEARCHES] as string[]) : []),
    [state.extra]
  );

  // Keep the last answer on screen while the next one loads, so the list
  // doesn't flash empty on every keystroke.
  const [shown, setShown] = useState<{ query: string; results: SearchResults } | null>(null);
  if (search.data && shown?.results !== search.data) {
    setShown({ query: search.query, results: search.data });
  }

  const browsing = trimmed.length < 2;
  const results = browsing ? null : shown?.results ?? null;

  const items: Item[] = useMemo(() => {
    if (browsing) {
      const out: Item[] = recent.map((q) => ({ kind: "recent", id: `recent:${q}`, group: "Recent searches", title: q }));
      (courses.data?.courses || []).slice(0, 6).forEach((c) =>
        out.push({
          kind: "course",
          id: c.course_uuid,
          group: "Jump to a collection",
          title: c.name,
          context: c.description || "Collection",
          href: `/docs/${c.course_uuid}`,
          icon: <CollectionIcon />,
        })
      );
      return out;
    }
    return results ? buildResultItems(results) : [];
  }, [browsing, recent, courses.data, results]);

  // Reset the highlighted row whenever the list itself changes.
  const listKey = `${browsing ? "browse" : shown?.query ?? ""}:${items.length}`;
  const [active, setActive] = useState(0);
  const [activeKey, setActiveKey] = useState(listKey);
  if (activeKey !== listKey) {
    setActiveKey(listKey);
    setActive(0);
  }
  const activeItem = items[active];
  const optionId = (i: number) => `${listId}-opt-${i}`;

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
    inputRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    if (!activeItem) return;
    document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, activeItem, listId]);

  const remember = useCallback(() => {
    if (trimmed.length < 2) return;
    const next = [trimmed, ...recent.filter((r) => r.toLowerCase() !== trimmed.toLowerCase())].slice(0, 5);
    setExtra(RECENT_SEARCHES, next);
  }, [trimmed, recent, setExtra]);

  const choose = (item: Item | undefined) => {
    if (!item) return;
    if (item.kind === "recent") {
      setQuery(item.title);
      inputRef.current?.focus();
      return;
    }
    remember();
    if (item.external) {
      window.open(item.href, "_blank", "noopener,noreferrer");
    } else {
      router.push(item.href);
    }
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + items.length) % items.length);
    } else if (e.key === "Home" && e.ctrlKey) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && e.ctrlKey) {
      e.preventDefault();
      setActive(items.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(activeItem);
    }
  };

  // Group consecutive items for rendering, keeping each item's flat index.
  const groups: { name: string; total?: number; entries: { item: Item; index: number }[] }[] = [];
  items.forEach((item, index) => {
    const last = groups[groups.length - 1];
    if (last && last.name === item.group) last.entries.push({ item, index });
    else groups.push({ name: item.group, entries: [{ item, index }] });
  });
  if (results) {
    for (const g of groups) {
      if (g.name === "Collections") g.total = results.total_courses;
      if (g.name === "Articles") g.total = results.total_activities;
      if (g.name === "Discussions") g.total = results.total_discussions;
    }
  }

  const loadingFirst = !browsing && !results && search.pending;
  const noResults = !browsing && !search.pending && results && items.length === 0;
  const errored = !browsing && !search.pending && search.error;
  const resultCount = results
    ? results.total_courses + results.total_activities + results.total_discussions
    : 0;

  return (
    <dialog
      ref={dialogRef}
      className="ns-pal"
      aria-label="Search documentation"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="ns-pal__panel">
        <div className="ns-pal__field">
          <SearchIcon size={18} className="ns-pal__glass" />
          <input
            ref={inputRef}
            className="ns-pal__input"
            type="text"
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeItem ? optionId(active) : undefined}
            placeholder="Search docs and discussions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {search.pending && !browsing && <span className="ns-pal__spinner" aria-hidden="true" />}
          {query && (
            <button
              type="button"
              className="ns-pal__clear"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <CloseIcon size={14} />
            </button>
          )}
          <button type="button" className="ns-pal__esc" onClick={onClose} aria-label="Close search">
            Esc
          </button>
        </div>

        <div className="ns-pal__body">
          <p className="ns-sr" role="status" aria-live="polite">
            {browsing
              ? ""
              : search.pending
                ? "Searching"
                : results
                  ? `${resultCount} result${resultCount === 1 ? "" : "s"} for ${trimmed}`
                  : ""}
          </p>

          {loadingFirst && (
            <div className="ns-pal__loading" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="ns-pal__ghost">
                  <span className="ns-skel ns-pal__ghost-icon" />
                  <span className="ns-pal__ghost-lines">
                    <span className="ns-skel" style={{ width: `${62 - i * 7}%` }} />
                    <span className="ns-skel" style={{ width: `${40 + i * 5}%` }} />
                  </span>
                </div>
              ))}
            </div>
          )}

          {errored && !results && (
            <div className="ns-pal__empty">
              <p className="ns-pal__empty-title">Search is unavailable right now</p>
              <p className="ns-pal__empty-text">Check your connection and try again in a moment.</p>
            </div>
          )}

          {noResults && (
            <div className="ns-pal__empty">
              <p className="ns-pal__empty-title">No results for “{trimmed}”</p>
              <p className="ns-pal__empty-text">
                Try a broader term like “course”, “quiz” or “analytics”.
              </p>
            </div>
          )}

          {browsing && items.length === 0 && courses.loading && (
            <div className="ns-pal__empty">
              <p className="ns-pal__empty-text">Type at least two characters to search every article.</p>
            </div>
          )}

          {items.length > 0 && (
            <div id={listId} role="listbox" aria-label="Search results" className="ns-pal__list">
              {groups.map((g) => (
                <div key={g.name} role="group" aria-labelledby={`${listId}-${g.name}`} className="ns-pal__group">
                  <div className="ns-pal__group-head" id={`${listId}-${g.name}`}>
                    <span>{g.name}</span>
                    {g.name === "Recent searches" && (
                      <button
                        type="button"
                        className="ns-pal__group-action"
                        onClick={() => {
                          setExtra(RECENT_SEARCHES, []);
                          inputRef.current?.focus();
                        }}
                      >
                        Clear
                      </button>
                    )}
                    {g.total !== undefined && g.total > g.entries.length && (
                      <span className="ns-pal__group-count">
                        {g.entries.length} of {g.total}
                      </span>
                    )}
                  </div>
                  {g.entries.map(({ item, index }) => (
                    <div
                      key={item.id}
                      id={optionId(index)}
                      role="option"
                      aria-selected={index === active}
                      className={`ns-pal__opt${index === active ? " is-active" : ""}`}
                      onMouseMove={() => index !== active && setActive(index)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(item)}
                    >
                      <span className="ns-pal__opt-icon">
                        {item.kind === "recent" ? <HistoryIcon /> : item.icon}
                      </span>
                      <span className="ns-pal__opt-text">
                        <span className="ns-pal__opt-title">
                          <Highlight text={item.title} query={browsing ? "" : shown?.query ?? ""} />
                        </span>
                        {item.kind !== "recent" && <span className="ns-pal__opt-context">{item.context}</span>}
                      </span>
                      {item.kind === "article" && (
                        <span className="ns-pal__opt-tag">
                          {typeLabel(
                            results?.activities.find((a) => a.activity_uuid === item.id)?.activity_type || ""
                          )}
                        </span>
                      )}
                      <span className="ns-pal__opt-enter" aria-hidden="true">
                        {item.kind !== "recent" && item.external ? <ExternalIcon size={14} /> : <ReturnIcon size={14} />}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ns-pal__foot">
          <span className="ns-pal__keys">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> to navigate
            </span>
            <span>
              <kbd>↵</kbd> to open
            </span>
            <span className="ns-pal__keys-wide">
              <kbd>{mod === "⌘" ? "⌘" : "Ctrl"}</kbd>
              <kbd>K</kbd> to toggle
            </span>
          </span>
          <span className="ns-pal__brand">Search by LearnHouse</span>
        </div>
      </div>
    </dialog>
  );
}
