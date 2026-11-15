"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  DotsSixVertical,
  Plus,
  Trash,
} from "@phosphor-icons/react";
import { getThumbnailUrl } from "@/lib/api";
import { PathsShell } from "./shell";
import { type LearningPath, type LibCourse, formatMinutes, newPathId, plural, useLibrary, usePaths } from "./data";

export default function PathBuilder({ pathId }: { pathId?: string }) {
  const lib = useLibrary();
  const paths = usePaths(lib.courses.map((c) => c.course));
  const existing = pathId ? paths.find(pathId) : null;

  if (lib.error) {
    return (
      <PathsShell hideNew>
        <main id="main" className="pa-page">
          <div className="pa-empty" role="alert">
            <h1>Courses didn&rsquo;t load</h1>
            <p>We couldn&rsquo;t reach LearnHouse ({lib.error}). Reload to try again.</p>
          </div>
        </main>
      </PathsShell>
    );
  }
  if (lib.loading) {
    return (
      <PathsShell hideNew>
        <main id="main" className="pa-page" aria-busy="true">
          <div className="pa-card pa-card--skel" style={{ marginTop: 40 }} />
        </main>
      </PathsShell>
    );
  }
  if (pathId && !existing) {
    return (
      <PathsShell hideNew>
        <main id="main" className="pa-page">
          <div className="pa-empty">
            <h1>Path not found</h1>
            <p>It may have been deleted, or it was saved in another browser.</p>
            <Link href="/paths" className="pa-btn">
              Back to paths
            </Link>
          </div>
        </main>
      </PathsShell>
    );
  }

  // Presets can't be edited in place; editing one makes your own copy.
  const seed: LearningPath | null = existing
    ? existing.preset
      ? { ...existing, id: "", name: `${existing.name} (my version)`, preset: false }
      : existing
    : null;

  return <Editor key={pathId ?? "new"} seed={seed} lib={lib.courses} orgUuid={lib.orgUuid} onSave={paths.save} />;
}

function Editor({
  seed,
  lib,
  orgUuid,
  onSave,
}: {
  seed: LearningPath | null;
  lib: LibCourse[];
  orgUuid: string;
  onSave: (p: LearningPath) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(seed?.name ?? "");
  const [order, setOrder] = useState<string[]>(seed?.courses ?? []);
  const [announce, setAnnounce] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const handles = useRef<(HTMLButtonElement | null)[]>([]);

  const byUuid = new Map(lib.map((c) => [c.course.course_uuid, c]));
  const picked = order.map((u) => byUuid.get(u)).filter((c): c is LibCourse => !!c);
  const lessons = picked.reduce((n, c) => n + c.lessons, 0);
  const chapters = picked.reduce((n, c) => n + c.chapters, 0);
  const timed = picked.every((c) => c.totalMinutes !== null);
  const minutes = picked.reduce((n, c) => n + (c.totalMinutes ?? 0), 0);
  const nameOf = (u: string) => byUuid.get(u)?.course.name ?? "Course";

  const focusHandle = (i: number) => requestAnimationFrame(() => handles.current[i]?.focus());

  const move = (from: number, to: number, focus = true) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setOrder(next);
    setAnnounce(`${nameOf(item)} moved to position ${to + 1} of ${next.length}.`);
    if (focus) focusHandle(to);
  };
  const add = (u: string) => {
    setOrder((o) => [...o, u]);
    setAnnounce(`${nameOf(u)} added at position ${order.length + 1}.`);
  };
  const removeAt = (i: number) => {
    const u = order[i];
    setOrder((o) => o.filter((_, k) => k !== i));
    setAnnounce(`${nameOf(u)} removed.`);
    if (order.length > 1) focusHandle(Math.min(i, order.length - 2));
  };

  const onHandleKey = (e: KeyboardEvent, i: number) => {
    if (e.key === "ArrowUp" && (e.altKey || e.metaKey)) move(i, i - 1);
    else if (e.key === "ArrowDown" && (e.altKey || e.metaKey)) move(i, i + 1);
    else if (e.key === "ArrowUp") handles.current[i - 1]?.focus();
    else if (e.key === "ArrowDown") handles.current[i + 1]?.focus();
    else if (e.key === "Delete" || e.key === "Backspace") removeAt(i);
    else return;
    e.preventDefault();
  };

  const onDrop = (e: DragEvent, i: number) => {
    e.preventDefault();
    if (dragging !== null) move(dragging, i, false);
    setDragging(null);
    setOver(null);
  };

  const canSave = name.trim().length > 0 && order.length > 0;
  const save = () => {
    if (!canSave) return;
    const id = seed?.id || newPathId(name);
    onSave({ id, name: name.trim(), courses: order, updatedAt: Date.now() });
    router.push(`/paths/${id}`);
  };

  return (
    <PathsShell hideNew>
      <main id="main" className="pa-page pa-builder">
        <Link href={seed?.id ? `/paths/${seed.id}` : "/paths"} className="pa-back">
          <ArrowLeft size={14} aria-hidden="true" /> {seed?.id ? "Back to path" : "All paths"}
        </Link>
        <form
          className="pa-builder__head"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label className="pa-name">
            <span>Path name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="For example: New instructor onboarding"
              maxLength={60}
              required
            />
          </label>
          <button type="submit" className="pa-btn" disabled={!canSave}>
            <Check size={16} weight="bold" aria-hidden="true" /> Save path
          </button>
        </form>

        <div className="pa-totals" aria-live="polite">
          <div>
            <strong>{order.length}</strong>
            <span>{order.length === 1 ? "course" : "courses"}</span>
          </div>
          <div>
            <strong>{chapters}</strong>
            <span>chapters</span>
          </div>
          <div>
            <strong>{lessons}</strong>
            <span>lessons</span>
          </div>
          <div>
            <strong>{timed ? formatMinutes(minutes) : "…"}</strong>
            <span>reading time</span>
          </div>
        </div>

        <div className="pa-builder__cols">
          <section className="pa-seq" aria-labelledby="pa-seq-h">
            <h2 id="pa-seq-h" className="pa-h2">
              Your path
            </h2>
            <p className="pa-muted" id="pa-seq-help">
              Drag to reorder, or focus a handle and press Alt with the arrow keys. Delete removes a course.
            </p>
            {order.length === 0 ? (
              <div className="pa-drop-empty">Add courses from the list to start your path.</div>
            ) : (
              <ol className="pa-seq__list">
                {order.map((u, i) => {
                  const c = byUuid.get(u);
                  return (
                    <li
                      key={u}
                      className={`pa-step${dragging === i ? " is-dragging" : ""}${over === i && dragging !== i ? " is-over" : ""}`}
                      draggable
                      onDragStart={(e) => {
                        setDragging(i);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setOver(i);
                      }}
                      onDrop={(e) => onDrop(e, i)}
                    >
                      <button
                        type="button"
                        className="pa-step__handle"
                        ref={(el) => {
                          handles.current[i] = el;
                        }}
                        aria-label={`${nameOf(u)}, position ${i + 1} of ${order.length}`}
                        aria-describedby="pa-seq-help"
                        onKeyDown={(e) => onHandleKey(e, i)}
                      >
                        <DotsSixVertical size={18} weight="bold" aria-hidden="true" />
                        <span className="pa-step__n">{i + 1}</span>
                      </button>
                      <span className="pa-step__text">
                        <strong>{nameOf(u)}</strong>
                        <span>
                          {c?.structure ? plural(c.lessons, "lesson") : "…"} ·{" "}
                          {c?.totalMinutes != null ? formatMinutes(c.totalMinutes) : "…"}
                        </span>
                      </span>
                      <span className="pa-step__btns">
                        <button
                          type="button"
                          className="pa-iconbtn"
                          onClick={() => move(i, i - 1)}
                          disabled={i === 0}
                          aria-label={`Move ${nameOf(u)} up`}
                        >
                          <ArrowUp size={16} weight="bold" />
                        </button>
                        <button
                          type="button"
                          className="pa-iconbtn"
                          onClick={() => move(i, i + 1)}
                          disabled={i === order.length - 1}
                          aria-label={`Move ${nameOf(u)} down`}
                        >
                          <ArrowDown size={16} weight="bold" />
                        </button>
                        <button
                          type="button"
                          className="pa-iconbtn pa-iconbtn--danger"
                          onClick={() => removeAt(i)}
                          aria-label={`Remove ${nameOf(u)}`}
                        >
                          <Trash size={16} weight="bold" />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section className="pa-pool" aria-labelledby="pa-pool-h">
            <h2 id="pa-pool-h" className="pa-h2">
              Courses
            </h2>
            <ul className="pa-pool__list">
              {lib.map((c) => {
                const u = c.course.course_uuid;
                const added = order.includes(u);
                const thumb = getThumbnailUrl(orgUuid, u, c.course.thumbnail_image);
                return (
                  <li key={u} className={`pa-poolitem${added ? " is-added" : ""}`}>
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" loading="lazy" />
                    ) : (
                      <span className="pa-poolitem__ph" />
                    )}
                    <span className="pa-poolitem__text">
                      <strong>{c.course.name}</strong>
                      <span>
                        {c.structure ? `${plural(c.chapters, "chapter")} · ${plural(c.lessons, "lesson")}` : "…"}
                        {c.totalMinutes != null && ` · ${formatMinutes(c.totalMinutes)}`}
                      </span>
                    </span>
                    {added ? (
                      <span className="pa-poolitem__added">
                        <Check size={14} weight="bold" aria-hidden="true" /> Added
                      </span>
                    ) : (
                      <button type="button" className="pa-btn pa-btn--small" onClick={() => add(u)}>
                        <Plus size={14} weight="bold" aria-hidden="true" /> Add
                        <span className="pa-sr"> {c.course.name}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <p className="pa-sr" aria-live="assertive">
          {announce}
        </p>
      </main>
    </PathsShell>
  );
}
