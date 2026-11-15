"use client";

import { useEffect, useRef } from "react";
import { ArrowSquareOut, X } from "@phosphor-icons/react";
import ActivityBody from "@/components/lesson/activity-body";
import type { Corpus } from "./corpus";
import { fold } from "./corpus";
import "./kit.css";

export interface SheetTarget {
  corpus: Corpus;
  lessonUuid: string;
  /** Sentence (or passage) to find, scroll to and highlight. */
  highlight?: string;
  /** Line explaining the highlight. */
  note?: string;
}

const squash = (s: string) =>
  fold(s)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * A side sheet that shows a source lesson in full, scrolled to the
 * sentence a demo pulled from it. Built on <dialog> so focus is trapped
 * and Escape closes it.
 */
export default function LessonSheet({
  target,
  onClose,
  label = "Source lesson",
}: {
  target: SheetTarget | null;
  onClose: () => void;
  label?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (target && !d.open) d.showModal();
    if (!target && d.open) d.close();
  }, [target]);

  // Find the block holding the sentence and mark it.
  useEffect(() => {
    const root = bodyRef.current;
    if (!target?.highlight || !root) return;
    const needle = squash(target.highlight).slice(0, 80);
    let hit: Element | null = null;
    const find = () => {
      const blocks = root.querySelectorAll(".lh-content p, .lh-content li");
      hit = [...blocks].find((el) => squash(el.textContent || "").includes(needle)) || null;
      if (!hit) return false;
      hit.classList.add("aik-hit");
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      hit.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      return true;
    };
    // Lesson content renders on the next frame; try a couple of times.
    let tries = 0;
    const t = window.setInterval(() => {
      if (find() || ++tries > 10) window.clearInterval(t);
    }, 60);
    return () => {
      window.clearInterval(t);
      (hit as Element | null)?.classList.remove("aik-hit");
    };
  }, [target]);

  const lesson = target?.corpus.lessons.find((l) => l.uuid === target.lessonUuid);
  const activity = target ? target.corpus.content[target.lessonUuid] : null;

  return (
    <dialog
      ref={ref}
      className="aik-sheet"
      aria-labelledby="aik-sheet-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the backdrop (the dialog element itself) closes it.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {target && lesson && (
        <div className="aik-sheet__panel">
          <header className="aik-sheet__head">
            <div className="aik-sheet__titles">
              <span className="aik-sheet__eyebrow">
                {label} · {target.corpus.course.name}
              </span>
              <h2 id="aik-sheet-title" className="aik-sheet__title">
                {lesson.name}
              </h2>
              <span className="aik-sheet__chapter">
                Chapter {lesson.chapterIndex + 1}: {lesson.chapter}
              </span>
            </div>
            <button type="button" className="aik-sheet__close" onClick={onClose} aria-label="Close lesson">
              <X size={18} weight="bold" aria-hidden />
            </button>
          </header>
          {target.highlight && (
            <p className="aik-sheet__note">
              <ArrowSquareOut size={14} aria-hidden /> {target.note ?? "The highlighted passage is where this came from."}
            </p>
          )}
          <div className="aik-sheet__body" ref={bodyRef}>
            {activity ? (
              <ActivityBody activity={activity} orgUuid={target.corpus.orgUuid} courseUuid={target.corpus.course.course_uuid} />
            ) : (
              <p className="aik-sheet__empty">This lesson couldn&apos;t be loaded.</p>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
