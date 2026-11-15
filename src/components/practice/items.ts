import {
  type ActivityDetail,
  type CourseStructure,
  type DocNode,
  type QuizAnswer,
  docFlipcards,
  docHeadings,
  docQuizzes,
  docSections,
  docText,
  flattenCourse,
  isDoc,
} from "@/lib/api";

/**
 * Turns a course's lesson bodies into practice items.
 *
 * - "quiz": every blockQuiz question (id `${activity_uuid}:${question_id}`)
 * - "card": every flipcard (id `${activity_uuid}:card-${index}`)
 * - "recall": generated from a heading and the first paragraph under it
 *   (id `${activity_uuid}:recall-${heading_id}`)
 *
 * Generation is deterministic: same content in, same items and ids out,
 * so spaced-repetition boxes stay attached across visits.
 */

export type ItemKind = "quiz" | "card" | "recall";

interface ItemBase {
  id: string;
  courseUuid: string;
  activityUuid: string;
  lessonName: string;
  chapterName: string;
}

export interface QuizItem extends ItemBase {
  kind: "quiz";
  prompt: string;
  answers: QuizAnswer[];
  multi: boolean;
}

export interface CardItem extends ItemBase {
  kind: "card" | "recall";
  front: string;
  back: string;
  /** Heading id inside the source lesson (recall cards). */
  anchor?: string;
}

export type PracticeItem = QuizItem | CardItem;

export const KIND_LABEL: Record<ItemKind, string> = {
  quiz: "Quiz",
  card: "Flashcard",
  recall: "Recall",
};

export type Mode = "quiz" | "flashcards" | "mixed";

export const MODES: { id: Mode; label: string; blurb: string }[] = [
  { id: "quiz", label: "Quiz", blurb: "Multiple choice, straight from the lessons." },
  { id: "flashcards", label: "Flashcards", blurb: "Flip, then grade how well you knew it." },
  { id: "mixed", label: "Mixed", blurb: "Everything in one session, due items first." },
];

export function parseMode(v: unknown): Mode {
  return v === "quiz" || v === "flashcards" ? v : "mixed";
}

export function inMode(item: PracticeItem, mode: Mode): boolean {
  if (mode === "quiz") return item.kind === "quiz";
  if (mode === "flashcards") return item.kind !== "quiz";
  return true;
}

// Section titles that rarely make a useful prompt on their own.
const GENERIC_HEADINGS = new Set([
  "introduction",
  "intro",
  "overview",
  "summary",
  "recap",
  "conclusion",
  "next steps",
  "what's next",
  "whats next",
  "key takeaways",
  "takeaways",
  "quiz",
  "check your understanding",
  "practice",
  "resources",
  "further reading",
  "before you start",
  "in this lesson",
]);

const MAX_RECALL_PER_LESSON = 6;

/** Clip a paragraph to whole sentences, roughly 260 characters. */
function clipSentences(text: string, max = 260): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const sentences = clean.match(/[^.!?]+[.!?]+(\s|$)/g) || [];
  let out = "";
  for (const s of sentences) {
    if (out && (out + s).length > max) break;
    out += s;
  }
  out = out.trim();
  if (out.length >= 40) return out;
  return clean.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

function recallItems(doc: DocNode, base: Omit<ItemBase, "id">): CardItem[] {
  const headings = docHeadings(doc);
  const out: CardItem[] = [];
  let headingIndex = -1;
  for (const section of docSections(doc)) {
    if (section[0]?.type !== "heading") continue;
    headingIndex++;
    const heading = headings[headingIndex];
    if (!heading) continue;
    const title = heading.text.trim();
    const key = title.toLowerCase().replace(/[:.]+$/, "");
    if (title.length < 3 || title.length > 90 || GENERIC_HEADINGS.has(key)) continue;
    const para = section.slice(1).find((n) => n.type === "paragraph" && docText(n).length >= 40);
    if (!para) continue;
    out.push({
      ...base,
      id: `${base.activityUuid}:recall-${heading.id}`,
      kind: "recall",
      front: title,
      back: clipSentences(docText(para)),
      anchor: heading.id,
    });
    if (out.length >= MAX_RECALL_PER_LESSON) break;
  }
  return out;
}

/** Every practice item in a course, in reading order. */
export function buildItems(
  course: CourseStructure,
  content: Record<string, ActivityDetail>
): PracticeItem[] {
  const items: PracticeItem[] = [];
  for (const { activity, chapter } of flattenCourse(course)) {
    const detail = content[activity.activity_uuid];
    if (!detail || !isDoc(detail.content)) continue;
    const doc = detail.content;
    const base = {
      courseUuid: course.course_uuid,
      activityUuid: activity.activity_uuid,
      lessonName: activity.name,
      chapterName: chapter.name,
    };

    for (const q of docQuizzes(doc)) {
      const answers = (q.answers || []).filter((a) => a.answer?.trim());
      const right = answers.filter((a) => a.correct).length;
      if (!q.question?.trim() || answers.length < 2 || right === 0) continue;
      items.push({
        ...base,
        id: `${activity.activity_uuid}:${q.question_id}`,
        kind: "quiz",
        prompt: q.question.trim(),
        answers,
        multi: right > 1,
      });
    }

    docFlipcards(doc).forEach((card, i) => {
      if (!card.question.trim() || !card.answer.trim()) return;
      items.push({
        ...base,
        id: `${activity.activity_uuid}:card-${i}`,
        kind: "card",
        front: card.question.trim(),
        back: card.answer.trim(),
      });
    });

    items.push(...recallItems(doc, base));
  }
  return items;
}

export function countKinds(items: PracticeItem[]): Record<ItemKind, number> {
  const out: Record<ItemKind, number> = { quiz: 0, card: 0, recall: 0 };
  for (const it of items) out[it.kind]++;
  return out;
}

/** True when the picked answer ids exactly match the correct ones. */
export function isCorrectPick(item: QuizItem, picked: string[]): boolean {
  const want = item.answers.filter((a) => a.correct).map((a) => a.answer_id).sort();
  const got = [...picked].sort();
  return want.length === got.length && want.every((w, i) => w === got[i]);
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
