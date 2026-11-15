/**
 * Turns a lesson into the sentence-by-sentence script the voice tutor
 * reads. Screenshots, captions and videos are left out; quizzes are kept
 * aside for the "quiz" command.
 */

import type { CorpusLesson } from "@/components/ask/kit/corpus";
import { splitSentences } from "@/components/ask/kit/text";

export type LineKind = "title" | "heading" | "para" | "item" | "callout";

export interface Line {
  id: number;
  /** As shown on screen. */
  text: string;
  /** As spoken (callouts get a lead-in). */
  spoken: string;
  kind: LineKind;
  block: number;
  section: number;
}

export interface ScriptBlock {
  kind: LineKind | "list";
  lines: number[];
  calloutType?: string;
}

export interface Script {
  lines: Line[];
  blocks: ScriptBlock[];
  /** Line index where each section starts (title first). */
  sectionStarts: number[];
  sectionNames: string[];
}

const CALLOUT_LEAD: Record<string, string> = {
  tip: "Tip.",
  warning: "Heads up.",
  info: "Note.",
  note: "Note.",
};

export function buildScript(lesson: CorpusLesson | null): Script {
  const lines: Line[] = [];
  const blocks: ScriptBlock[] = [];
  const sectionStarts: number[] = [];
  const sectionNames: string[] = [];
  if (!lesson) return { lines, blocks, sectionStarts, sectionNames };

  let section = 0;
  const push = (text: string, kind: LineKind, spoken = text) => {
    lines.push({ id: lines.length, text, spoken, kind, block: blocks.length, section });
    return lines.length - 1;
  };

  sectionStarts.push(0);
  sectionNames.push("Introduction");
  blocks.push({ kind: "title", lines: [push(lesson.name, "title", `${lesson.name}.`)] });

  for (const b of lesson.text.blocks) {
    if (b.kind === "caption") continue;
    if (b.kind === "heading") {
      section += 1;
      sectionStarts.push(lines.length);
      sectionNames.push(b.text);
      blocks.push({ kind: "heading", lines: [push(b.text, "heading", `${b.text}.`)] });
    } else if (b.kind === "list") {
      const ids = (b.items || []).flatMap((item) => splitSentences(item).map((s) => push(s, "item")));
      blocks.push({ kind: "list", lines: ids });
    } else if (b.kind === "callout") {
      const lead = CALLOUT_LEAD[b.calloutType || "info"] || "Note.";
      const ids = splitSentences(b.text).map((s, i) => push(s, "callout", i === 0 ? `${lead} ${s}` : s));
      blocks.push({ kind: "callout", lines: ids, calloutType: b.calloutType });
    } else {
      blocks.push({ kind: "para", lines: splitSentences(b.text).map((s) => push(s, "para")) });
    }
  }
  return { lines, blocks, sectionStarts, sectionNames };
}

export function sectionOf(script: Script, line: number): number {
  let s = 0;
  script.sectionStarts.forEach((start, i) => {
    if (start <= line) s = i;
  });
  return s;
}

/* ───────────── Spoken commands ───────────── */

export type Command =
  | "play"
  | "pause"
  | "next"
  | "previous"
  | "repeat"
  | "quiz"
  | "next-lesson"
  | "previous-lesson"
  | "slower"
  | "faster";

/** Match a short utterance to a command. Longer phrases are ignored. */
export function parseCommand(heard: string): Command | null {
  const t = heard.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.split(" ").length > 5) return null;
  if (/\bnext (lesson|page)\b/.test(t)) return "next-lesson";
  if (/\b(previous|last) (lesson|page)\b/.test(t)) return "previous-lesson";
  if (/\b(quiz|test me|question)\b/.test(t)) return "quiz";
  if (/\b(repeat|again|say that)\b/.test(t)) return "repeat";
  if (/\b(pause|stop|wait|hold on|quiet)\b/.test(t)) return "pause";
  if (/\b(next|skip|forward)\b/.test(t)) return "next";
  if (/\b(previous|back|rewind)\b/.test(t)) return "previous";
  if (/\bslower\b/.test(t)) return "slower";
  if (/\bfaster\b/.test(t)) return "faster";
  if (/\b(play|resume|continue|start|go|read)\b/.test(t)) return "play";
  return null;
}

const ORDINALS = [
  ["a", "one", "first", "1"],
  ["b", "two", "second", "2", "be", "bee"],
  ["c", "three", "third", "3", "see", "sea"],
  ["d", "four", "fourth", "4", "dee", "for"],
  ["e", "five", "fifth", "5"],
];

/** Which answer a spoken reply picks: "B", "the second one", or its words. */
export function parseAnswer(heard: string, answers: string[]): number | null {
  const t = heard.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const words = t.split(" ");
  const last = words.filter((w) => !["option", "answer", "the", "one", "is", "its", "it"].includes(w));
  for (let i = 0; i < Math.min(answers.length, ORDINALS.length); i++) {
    if (last.length === 1 && ORDINALS[i].includes(last[0])) return i;
    if (words.length <= 3 && ORDINALS[i].slice(1).some((o) => words.includes(o))) return i;
  }
  // Otherwise: the answer whose words overlap most with what was said.
  let best = -1;
  let score = 0;
  answers.forEach((a, i) => {
    const aw = a.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2);
    if (!aw.length) return;
    const s = aw.filter((w) => words.includes(w)).length / aw.length;
    if (s > score) {
      score = s;
      best = i;
    }
  });
  return score >= 0.5 ? best : null;
}
