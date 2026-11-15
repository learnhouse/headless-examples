/**
 * Builds a two-voice "radio show" from a course. The host's lines are
 * fixed templates (show intro, lesson titles, and each section heading
 * turned into a question); everything the guest says is read verbatim
 * from the lessons.
 */

import type { CorpusCourse } from "@/components/ask/kit/corpus";
import { headingToQuestion, splitSentences } from "@/components/ask/kit/text";
import { spokenSeconds } from "@/components/ask/kit/speech";

export type Speaker = "host" | "guest";

export interface ShowLine {
  speaker: Speaker;
  sentences: string[];
  /** Read from the lesson (guest answers, flashcards) vs show framing. */
  quoted: boolean;
}

export interface Segment {
  id: number;
  label: string;
  chapterIndex: number;
  lessonUuid: string | null;
  lessonName: string;
  lines: ShowLine[];
}

export interface Step {
  segment: number;
  line: number;
  sentence: number;
  speaker: Speaker;
  text: string;
  /** Estimated start, in seconds at 1×. */
  at: number;
  seconds: number;
}

export interface Show {
  segments: Segment[];
  steps: Step[];
  /** First step of each segment. */
  segmentStart: number[];
  total: number;
}

const CALLOUT: Record<string, string> = { tip: "A tip:", warning: "One warning:", info: "Worth noting:" };

export function buildShow(course: CorpusCourse): Show {
  const segments: Segment[] = [];
  const c = course.course;
  const add = (seg: Omit<Segment, "id">) => {
    if (seg.lines.some((l) => l.sentences.length)) segments.push({ ...seg, id: segments.length });
  };
  const host = (text: string): ShowLine => ({ speaker: "host", sentences: splitSentences(text), quoted: false });
  const guest = (sentences: string[], quoted = true): ShowLine => ({ speaker: "guest", sentences, quoted });

  const lessonCount = course.lessons.length;
  add({
    label: "Welcome",
    chapterIndex: -1,
    lessonUuid: null,
    lessonName: c.name,
    lines: [
      host(`Welcome to Course radio. Today's show is ${c.name}.`),
      ...(c.description ? [guest(splitSentences(c.description))] : []),
      host(
        `We'll go through ${c.chapters.length} chapters and ${lessonCount} lessons. Everything our guest says is read from the course itself.`
      ),
    ],
  });

  let lastChapter = -1;
  for (const lesson of course.lessons) {
    const blocks = lesson.text.blocks.filter((b) => b.kind !== "caption");
    const chapterIntro = lesson.chapterIndex !== lastChapter;
    lastChapter = lesson.chapterIndex;
    const lead = chapterIntro
      ? `Chapter ${lesson.chapterIndex + 1}: ${lesson.chapterName}. First up, ${lesson.name}.`
      : `Next, ${lesson.name}.`;

    if (!blocks.length) {
      // Quiz-only lessons: the host reads flashcard prompts, the guest the backs.
      const cards = lesson.text.cards.filter((x) => x.question && x.answer).slice(0, 3);
      if (!cards.length) continue;
      add({
        label: "Quick check",
        chapterIndex: lesson.chapterIndex,
        lessonUuid: lesson.activityUuid,
        lessonName: lesson.name,
        lines: [
          host(`${lead} A quick check before we move on.`),
          ...cards.flatMap((card) => [
            { speaker: "host" as const, sentences: splitSentences(card.question), quoted: true },
            guest(splitSentences(card.answer)),
          ]),
        ],
      });
      continue;
    }

    // One segment per section: the intro, then each heading.
    let lines: ShowLine[] = [host(lead)];
    let label = "Introduction";
    const flush = () => {
      add({ label, chapterIndex: lesson.chapterIndex, lessonUuid: lesson.activityUuid, lessonName: lesson.name, lines });
    };
    for (const b of blocks) {
      if (b.kind === "heading") {
        flush();
        label = b.text;
        lines = [host(headingToQuestion(b.text))];
      } else if (b.kind === "list") {
        lines.push(guest((b.items || []).flatMap(splitSentences)));
      } else if (b.kind === "callout") {
        const s = splitSentences(b.text);
        lines.push(guest([`${CALLOUT[b.calloutType || "info"] ?? "Worth noting:"} ${s[0] ?? ""}`, ...s.slice(1)]));
      } else {
        lines.push(guest(splitSentences(b.text)));
      }
    }
    flush();
  }

  add({
    label: "Sign-off",
    chapterIndex: c.chapters.length,
    lessonUuid: null,
    lessonName: c.name,
    lines: [host(`That's the end of ${c.name}. Thanks for listening to Course radio.`)],
  });

  const steps: Step[] = [];
  const segmentStart: number[] = [];
  let at = 0;
  segments.forEach((seg, si) => {
    segmentStart.push(steps.length);
    seg.lines.forEach((line, li) =>
      line.sentences.forEach((text, k) => {
        const seconds = spokenSeconds(text) + 0.35;
        steps.push({ segment: si, line: li, sentence: k, speaker: line.speaker, text, at, seconds });
        at += seconds;
      })
    );
  });
  return { segments, steps, segmentStart, total: at };
}
