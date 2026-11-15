import {
  type ActivityDetail,
  type CourseStructure,
  type DocNode,
  type QuizQuestion,
  authorName,
  docSections,
  docText,
  getActivityTypeLabel,
  isDoc,
} from "@/lib/api";

/**
 * Turns a course (structure + every lesson body) into a flat, deterministic
 * list of slides. Same input, same deck, so `#12` always means the same
 * slide for everyone in the room.
 */

/** Fixed design size of a slide. Everything is laid out at this size and scaled. */
export const STAGE_W = 1600;
export const STAGE_H = 900;

/** localStorage namespace (lib/progress) and per-course "last slide" key. */
export const PROGRESS_NS = "slides";
export const deckKey = (courseUuid: string) => `deck:${courseUuid}`;

interface Base {
  key: string;
  title: string;
  /** -1 for front and back matter. */
  chapterIndex: number;
  chapterName: string;
  notes: string;
  source?: string;
}

export interface TitleSlide extends Base {
  kind: "title";
  description: string;
  authors: string[];
  parts: number;
  lessons: number;
}

export interface AgendaSlide extends Base {
  kind: "agenda";
  items: { name: string; count: number }[];
}

export interface ChapterSlide extends Base {
  kind: "chapter";
  part: number;
  description: string;
  lessons: { name: string; type: string }[];
}

export interface ContentSlide extends Base {
  kind: "content";
  activityUuid: string;
  lessonName: string;
  nodes: DocNode[];
  /** [page, of] when a long section was split across slides. */
  page: [number, number] | null;
}

export interface QuizSlide extends Base {
  kind: "quiz";
  activityUuid: string;
  lessonName: string;
  quizId: string;
  question: QuizQuestion;
  index: number;
  total: number;
}

export interface ActivitySlide extends Base {
  kind: "activity";
  activity: ActivityDetail;
  typeLabel: string;
}

/** An activity the content endpoint could not return; fetched on demand. */
export interface PendingSlide extends Base {
  kind: "pending";
  activityUuid: string;
  activityType: string;
}

export interface EndSlide extends Base {
  kind: "end";
  recap: string[];
}

export type Slide =
  | TitleSlide
  | AgendaSlide
  | ChapterSlide
  | ContentSlide
  | QuizSlide
  | ActivitySlide
  | PendingSlide
  | EndSlide;

/* ───────────────────────── Sizing ───────────────────────── */

/** How many body "lines" fit under a slide title at projection size. */
const BUDGET = 12.5;
const CHARS_PER_LINE = 80;

function lines(text: string, perLine = CHARS_PER_LINE) {
  return Math.max(1, Math.ceil(text.length / perLine));
}

/** Rough height of a node in body lines, used to split long sections. */
export function nodeWeight(node: DocNode): number {
  const text = docText(node);
  switch (node.type) {
    case "paragraph":
      return text ? 0.45 + lines(text) : 0;
    case "bulletList":
    case "orderedList":
      return (
        0.3 +
        (node.content || []).reduce((sum, li) => sum + 0.3 + lines(docText(li), CHARS_PER_LINE - 4), 0)
      );
    case "table": {
      const rows = node.content || [];
      return (
        0.6 +
        rows.reduce((sum, row) => {
          const cells = row.content || [];
          const widest = Math.max(1, ...cells.map((c) => docText(c).length));
          const perCell = Math.max(12, Math.floor(CHARS_PER_LINE / Math.max(1, cells.length)) + 4);
          return sum + 0.5 + Math.ceil(widest / perCell);
        }, 0)
      );
    }
    case "codeBlock":
      return 1.2 + text.split("\n").length * 0.8;
    case "callout":
    case "calloutInfo":
    case "calloutWarning":
    case "blockquote":
      return 1.2 + lines(text, CHARS_PER_LINE - 8);
    case "blockImage":
      return 7;
    case "blockVideo":
    case "youtube":
      return 11;
    case "blockAudio":
      return 3;
    case "flipcardGrid": {
      const cards = (node.content || []).length;
      const cols = Number(node.attrs?.columns) || 3;
      return Math.ceil(cards / cols) * 4.5;
    }
    case "flipcard":
      return 4.5;
    case "blockMathEquation":
      return 2.5;
    case "blockLibrary":
      return 3;
    case "heading":
      return 1.8;
    default:
      return text ? 0.5 + lines(text) : 0.5;
  }
}

/**
 * A short centered or all-italic paragraph right after an image is its
 * caption: it stays on the image's slide and renders under it.
 */
export function isCaption(node: DocNode | undefined, prev: DocNode | undefined): boolean {
  if (!node || node.type !== "paragraph" || prev?.type !== "blockImage") return false;
  const text = docText(node);
  if (!text || text.length > 200) return false;
  const runs = (node.content || []).filter((c) => c.type === "text");
  const italic = runs.length > 0 && runs.every((r) => r.marks?.some((m) => m.type === "italic"));
  return node.attrs?.textAlign === "center" || italic;
}

/** Greedy split of a section body into slide-sized chunks. */
function chunk(nodes: DocNode[]): DocNode[][] {
  // Glue each image to its caption so a split never separates them.
  const units: DocNode[][] = [];
  nodes.forEach((n, i) => {
    if (isCaption(n, nodes[i - 1]) && units.length) units[units.length - 1].push(n);
    else units.push([n]);
  });

  const out: DocNode[][] = [];
  let cur: DocNode[] = [];
  let used = 0;
  for (const unit of units) {
    const w = unit.reduce((sum, n) => sum + (n.type === "paragraph" && unit.length > 1 ? 0.6 : nodeWeight(n)), 0);
    if (cur.length && used + w > BUDGET) {
      out.push(cur);
      cur = [];
      used = 0;
    }
    cur.push(...unit);
    used += w;
  }
  if (cur.length) out.push(cur);
  return out;
}

/* ───────────────────────── Notes ───────────────────────── */

/** Trim text to roughly `max` characters, preferring a sentence end. */
export function trimNotes(text: string, max = 700): string {
  const clean = text.replace(/\n{2,}/g, "\n").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
  return (stop > max * 0.5 ? cut.slice(0, stop + 1) : cut.replace(/\s+\S*$/, "")) + " …";
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/* ───────────────────────── Builder ───────────────────────── */

export function buildDeck(
  course: CourseStructure,
  content: Record<string, ActivityDetail>
): Slide[] {
  const slides: Slide[] = [];
  const chapters = course.chapters || [];
  const lessonCount = chapters.reduce((n, c) => n + c.activities.length, 0);
  const authors = (course.authors || [])
    .filter((a) => a.authorship_status === "ACTIVE")
    .map(authorName);
  const description = (course.description || course.about || "").trim();

  slides.push({
    kind: "title",
    key: "title",
    title: course.name,
    chapterIndex: -1,
    chapterName: "Introduction",
    description,
    authors,
    parts: chapters.length,
    lessons: lessonCount,
    notes: [
      `Welcome everyone. Today: ${course.name}.`,
      description,
      chapters.length
        ? `The session has ${chapters.length} part${chapters.length === 1 ? "" : "s"} and ${lessonCount} lesson${lessonCount === 1 ? "" : "s"}.`
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
  });

  if (chapters.length >= 2) {
    slides.push({
      kind: "agenda",
      key: "agenda",
      title: "What we'll cover",
      chapterIndex: -1,
      chapterName: "Introduction",
      items: chapters.map((c) => ({ name: c.name, count: c.activities.length })),
      notes: `Walk through the ${chapters.length} parts: ${joinNames(chapters.map((c) => c.name))}. Set expectations for breaks and questions.`,
    });
  }

  chapters.forEach((chapter, ci) => {
    const chapterName = chapter.name;
    slides.push({
      kind: "chapter",
      key: `ch-${chapter.chapter_uuid}`,
      title: chapterName,
      chapterIndex: ci,
      chapterName,
      part: ci + 1,
      description: (chapter.description || "").trim(),
      lessons: chapter.activities.map((a) => ({
        name: a.name,
        type: getActivityTypeLabel(a.activity_type),
      })),
      notes: chapter.activities.length
        ? `Part ${ci + 1}: ${chapterName}. ${chapter.description ? `${chapter.description.trim()} ` : ""}It covers ${joinNames(chapter.activities.map((a) => a.name))}.`
        : `Part ${ci + 1}: ${chapterName}. There are no lessons in this part yet, so introduce it briefly and move on.`,
    });

    for (const activity of chapter.activities) {
      const detail = content[activity.activity_uuid];
      const base = {
        chapterIndex: ci,
        chapterName,
        source: activity.name,
      };

      if (!detail) {
        slides.push({
          ...base,
          kind: "pending",
          key: `p-${activity.activity_uuid}`,
          title: activity.name,
          activityUuid: activity.activity_uuid,
          activityType: activity.activity_type,
          notes: `${getActivityTypeLabel(activity.activity_type)}: ${activity.name}.`,
        });
        continue;
      }

      if (detail.activity_type !== "TYPE_DYNAMIC") {
        const label = getActivityTypeLabel(detail.activity_type);
        slides.push({
          ...base,
          kind: "activity",
          key: `a-${activity.activity_uuid}`,
          title: activity.name,
          activity: detail,
          typeLabel: label,
          notes:
            detail.activity_type === "TYPE_VIDEO"
              ? `Play the video "${activity.name}". Pause afterwards and ask the room what stood out.`
              : detail.activity_type === "TYPE_DOCUMENT"
                ? `Show the document "${activity.name}" and point out the sections people will use most. Share the link afterwards.`
                : `${label}: "${activity.name}". Learners complete this in LearnHouse after the session.`,
        });
        continue;
      }

      slides.push(...lessonSlides(detail, activity.name, base));
    }
  });

  slides.push({
    kind: "end",
    key: "end",
    title: "Questions?",
    chapterIndex: -1,
    chapterName: "Wrap-up",
    recap: chapters.map((c) => c.name),
    notes: chapters.length
      ? `Recap the ${chapters.length} parts: ${joinNames(chapters.map((c) => c.name))}. Open the floor for questions and point people to the course in LearnHouse to keep going.`
      : "Open the floor for questions.",
  });

  return slides;
}

function lessonSlides(
  detail: ActivityDetail,
  lessonName: string,
  base: { chapterIndex: number; chapterName: string; source: string }
): Slide[] {
  const out: Slide[] = [];
  const uuid = detail.activity_uuid;
  const doc = isDoc(detail.content) ? detail.content : null;
  const sections = docSections(doc);

  if (!sections.length) {
    return [
      {
        ...base,
        kind: "content",
        key: `c-${uuid}-0`,
        title: lessonName,
        activityUuid: uuid,
        lessonName,
        nodes: [],
        page: null,
        notes: `Introduce "${lessonName}". This lesson has no written content yet.`,
      },
    ];
  }

  let carryTitle: string | null = null;
  sections.forEach((section, si) => {
    const hasHeading = section[0].type === "heading";
    const heading = hasHeading ? docText(section[0]) : "";
    const body = hasHeading ? section.slice(1) : section;
    const title = heading || carryTitle || lessonName;

    // A heading with nothing under it (e.g. an h2 right before an h3)
    // titles the next slide instead of getting an empty one.
    if (!body.length && si < sections.length - 1) {
      carryTitle = heading || carryTitle;
      return;
    }
    carryTitle = null;

    // Quizzes become their own slides, one question each.
    const groups: (DocNode[] | DocNode)[] = [];
    let run: DocNode[] = [];
    for (const n of body) {
      if (n.type === "blockQuiz") {
        if (run.length) groups.push(run);
        run = [];
        groups.push(n);
      } else run.push(n);
    }
    if (run.length) groups.push(run);
    if (!groups.length) groups.push([]);

    groups.forEach((group, gi) => {
      if (!Array.isArray(group)) {
        const questions = (group.attrs?.questions as QuizQuestion[]) || [];
        const quizId = (group.attrs?.quizId as string) || `${uuid}-${si}-${gi}`;
        questions.forEach((q, qi) => {
          const right = q.answers.filter((a) => a.correct).map((a) => a.answer);
          out.push({
            ...base,
            kind: "quiz",
            key: `q-${uuid}-${si}-${gi}-${qi}`,
            title: q.question,
            activityUuid: uuid,
            lessonName,
            quizId: `${quizId}:${q.question_id}`,
            question: q,
            index: qi,
            total: questions.length,
            notes: `Quick check. Give the room a moment, then reveal.\nAnswer: ${right.join("; ") || "no answer marked correct"}.`,
          });
        });
        return;
      }
      const pages = chunk(group);
      if (!pages.length) pages.push([]);
      pages.forEach((nodes, pi) => {
        const text = nodes.map(docText).filter(Boolean).join("\n");
        out.push({
          ...base,
          kind: "content",
          key: `c-${uuid}-${si}-${gi}-${pi}`,
          title,
          activityUuid: uuid,
          lessonName,
          nodes,
          page: pages.length > 1 ? [pi + 1, pages.length] : null,
          notes: text ? trimNotes(text) : `Talk through "${title}".`,
        });
      });
    });
  });
  return out;
}

/** Index of the first slide of each chapter, for the overview and jumps. */
export function chapterStarts(slides: Slide[]): Map<number, number> {
  const starts = new Map<number, number>();
  slides.forEach((s, i) => {
    if (!starts.has(s.chapterIndex)) starts.set(s.chapterIndex, i);
  });
  return starts;
}
