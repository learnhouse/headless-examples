export interface CourseAuthor {
  user: {
    username: string;
    first_name: string;
    last_name: string;
    avatar_image: string | null;
    user_uuid: string;
  };
  authorship: string;
  authorship_status: string;
}

export interface Course {
  id: number;
  name: string;
  description: string | null;
  about: string | null;
  learnings: string | null;
  tags: string | null;
  thumbnail_image: string | null;
  thumbnail_video: string | null;
  thumbnail_type: string | null;
  public: boolean;
  published: boolean;
  open_to_contributors: boolean;
  course_uuid: string;
  creation_date: string;
  update_date: string;
  authors: CourseAuthor[];
  org_id: number;
}

export interface Activity {
  id: number;
  name: string;
  activity_type: string;
  activity_sub_type: string;
  activity_uuid: string;
  published: boolean;
}

export interface Chapter {
  id: number;
  name: string;
  description: string | null;
  chapter_uuid: string;
  activities: Activity[];
}

export interface CourseStructure extends Course {
  chapters: Chapter[];
  org_uuid: string | null;
}

/** A TipTap / ProseMirror JSON node, as stored in dynamic activities. */
export interface DocNode {
  type: string;
  attrs?: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  content?: DocNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, any> }[]; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/** Full activity record from GET /api/v1/activities/{uuid}. */
export interface ActivityDetail {
  id: number;
  course_id: number;
  name: string;
  activity_type: string;
  activity_sub_type: string;
  activity_uuid: string;
  published: boolean;
  /**
   * TYPE_DYNAMIC: a TipTap doc ({ type: "doc", content: [...] }).
   * TYPE_VIDEO: { uri, type: "youtube" } or { filename }.
   * TYPE_DOCUMENT: { filename } (PDF).
   * TYPE_ASSIGNMENT / others: usually {}.
   */
  content: DocNode | Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  details: Record<string, unknown> | null;
  creation_date: string;
  update_date: string;
}

export interface QuizAnswer {
  answer_id: string;
  answer: string;
  correct: boolean;
}

export interface QuizQuestion {
  question_id: string;
  question: string;
  type: string;
  answers: QuizAnswer[];
}

export interface SearchActivity {
  activity_uuid: string;
  name: string;
  activity_type: string;
  activity_sub_type: string;
  course_uuid: string;
  course_name: string;
  course_thumbnail_image: string | null;
  chapter_uuid: string;
  chapter_name: string;
}

export interface SearchDiscussion {
  discussion_uuid: string;
  title: string;
  content: string | null;
  label: string | null;
  emoji: string | null;
  upvote_count: number;
  community_uuid: string;
  creation_date: string;
}

export interface SearchPodcast {
  podcast_uuid: string;
  name: string;
  description: string | null;
  thumbnail_image: string | null;
}

/** GET /api/v1/search/org_slug/{slug}?query=… — one call, every content type. */
export interface SearchResults {
  courses: Course[];
  activities: SearchActivity[];
  discussions: SearchDiscussion[];
  podcasts: SearchPodcast[];
  total_courses: number;
  total_activities: number;
  total_discussions: number;
  total_podcasts: number;
}

export interface Certification {
  certification_uuid: string;
  config: Record<string, unknown>;
  [key: string]: unknown;
}

/* ───────────────────────── Content paths ───────────────────────── */

/**
 * Any LearnHouse content file, proxied through /api/content so the API
 * token stays on the server. `path` is relative to /content on the API.
 */
export function contentUrl(path: string): string {
  return `/api/content/${path.replace(/^\/+/, "")}`;
}

/** Media for a block inside a dynamic lesson (image, video, audio, pdf). */
export function blockMediaUrl(
  orgUuid: string,
  courseUuid: string,
  activityUuid: string,
  blockKind: "imageBlock" | "videoBlock" | "audioBlock" | "pdfBlock",
  blockUuid: string,
  fileName: string
): string {
  return contentUrl(
    `orgs/${orgUuid}/courses/${courseUuid}/activities/${activityUuid}/dynamic/blocks/${blockKind}/${blockUuid}/${fileName}`
  );
}

/** Main file of a video or PDF activity. */
export function activityMediaUrl(
  orgUuid: string,
  courseUuid: string,
  activityUuid: string,
  kind: "video" | "documentpdf",
  fileName: string
): string {
  return contentUrl(
    `orgs/${orgUuid}/courses/${courseUuid}/activities/${activityUuid}/${kind}/${fileName}`
  );
}

export function episodeAudioUrl(
  orgUuid: string,
  podcastUuid: string,
  episodeUuid: string,
  fileName: string
): string {
  return contentUrl(
    `orgs/${orgUuid}/podcasts/${podcastUuid}/episodes/${episodeUuid}/audio/${fileName}`
  );
}

/* ───────────────────────── Content helpers ───────────────────────── */

export function isDoc(content: unknown): content is DocNode {
  return (
    !!content &&
    typeof content === "object" &&
    (content as DocNode).type === "doc"
  );
}

/** Plain text of a node tree, blocks separated by newlines. */
export function docText(node: DocNode | undefined | null): string {
  if (!node) return "";
  if (node.type === "text") return node.text || "";
  const attrs = node.attrs || {};
  let own = "";
  if (node.type === "flipcard") own = `${attrs.question ?? ""} ${attrs.answer ?? ""}`;
  if (node.type === "blockQuiz")
    own = ((attrs.questions as QuizQuestion[]) || [])
      .map((q) => `${q.question} ${q.answers.map((a) => a.answer).join(" ")}`)
      .join(" ");
  if (node.type === "blockMathEquation") own = attrs.math_equation ?? "";
  // Text blocks hold inline runs that join directly; everything else
  // holds blocks that go on their own line.
  const inline = ["paragraph", "heading", "codeBlock", "calloutWarning"].includes(node.type);
  const inner = (node.content || []).map(docText).filter(Boolean);
  return [own, inner.join(inline ? "" : "\n")].filter(Boolean).join("\n").trim();
}

export function wordCount(node: DocNode | undefined | null): number {
  const text = docText(node);
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

/** Estimated reading time in minutes (220 wpm, minimum 1). */
export function readingMinutes(node: DocNode | undefined | null): number {
  return Math.max(1, Math.round(wordCount(node) / 220));
}

export interface DocHeading {
  id: string;
  level: number;
  text: string;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

/** Headings of a lesson, with ids matching the ones LessonContent renders. */
export function docHeadings(node: DocNode | undefined | null): DocHeading[] {
  if (!node) return [];
  const out: DocHeading[] = [];
  const seen = new Map<string, number>();
  for (const child of node.content || []) {
    if (child.type !== "heading") continue;
    const text = docText(child);
    const base = slugify(text) || "section";
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    out.push({
      id: n ? `${base}-${n}` : base,
      level: Number(child.attrs?.level) || 2,
      text,
    });
  }
  return out;
}

/** Every quiz question in a lesson, flattened. */
export function docQuizzes(node: DocNode | undefined | null): QuizQuestion[] {
  if (!node) return [];
  const out: QuizQuestion[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "blockQuiz") out.push(...((n.attrs?.questions as QuizQuestion[]) || []));
    n.content?.forEach(walk);
  };
  walk(node);
  return out;
}

/** Every flipcard (term / definition pair) in a lesson. */
export function docFlipcards(
  node: DocNode | undefined | null
): { question: string; answer: string }[] {
  if (!node) return [];
  const out: { question: string; answer: string }[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "flipcard")
      out.push({ question: n.attrs?.question ?? "", answer: n.attrs?.answer ?? "" });
    n.content?.forEach(walk);
  };
  walk(node);
  return out;
}

/**
 * Split a lesson into sections at its top-level headings. The first
 * section holds whatever comes before the first heading.
 */
export function docSections(node: DocNode | undefined | null): DocNode[][] {
  const sections: DocNode[][] = [[]];
  for (const child of node?.content || []) {
    if (child.type === "heading" && sections[sections.length - 1].length > 0) {
      sections.push([]);
    }
    sections[sections.length - 1].push(child);
  }
  return sections.filter((s) => s.length > 0);
}

/** Course tags come comma- or pipe-separated. */
export function parseTags(tags: string | null | undefined): string[] {
  if (!tags) return [];
  return tags
    .split(/[,|]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/** Course learnings come as a JSON array string or comma-separated text. */
export function parseLearnings(learnings: string | null | undefined): string[] {
  if (!learnings) return [];
  try {
    const parsed = JSON.parse(learnings);
    if (Array.isArray(parsed))
      return parsed
        .map((l) => (typeof l === "string" ? l : l?.text || l?.name || ""))
        .filter(Boolean);
  } catch {
    // Not JSON: fall through to plain text.
  }
  return learnings
    .split(/\n|,(?=\s*[A-Z])/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export function authorName(author: CourseAuthor): string {
  const u = author.user;
  return [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username;
}

/** Activities of a course in reading order, with their chapter. */
export function flattenCourse(
  course: CourseStructure
): { activity: Activity; chapter: Chapter; chapterIndex: number; index: number }[] {
  const out: { activity: Activity; chapter: Chapter; chapterIndex: number; index: number }[] = [];
  course.chapters.forEach((chapter, chapterIndex) => {
    chapter.activities.forEach((activity) => {
      out.push({ activity, chapter, chapterIndex, index: out.length });
    });
  });
  return out;
}

/**
 * Build the proxied thumbnail URL.
 * Thumbnails on disk live at: content/orgs/{org_uuid}/courses/{course_uuid}/thumbnails/{filename}
 * We proxy through /api/content/... to add the auth token server-side.
 */
export function getThumbnailUrl(
  orgUuid: string,
  courseUuid: string,
  thumbnailImage: string | null | undefined
): string | null {
  if (!thumbnailImage || thumbnailImage.trim() === "") return null;
  if (thumbnailImage.startsWith("http")) return thumbnailImage;
  if (!orgUuid) return null;
  return contentUrl(`orgs/${orgUuid}/courses/${courseUuid}/thumbnails/${thumbnailImage}`);
}

// Index signature keeps it compatible with URLSearchParams's init
// type (Record<string, string>) so callers can pass a theme's colors
// straight through — same pattern as the clickdemo embed helper.
export type EmbedColors = {
  [key: string]: string;
  bgcolor: string;
  textcolor: string;
  accentcolor: string;
  bordercolor: string;
};

/**
 * Build the embed URL for an activity.
 * Pattern: {EMBED_URL}/embed/{org_slug}/course/{course_id}/activity/{activity_id}
 * UUIDs need the prefix stripped (course_xxx -> xxx, activity_xxx -> xxx).
 */
export function getEmbedUrl(
  courseUuid: string,
  activityUuid: string,
  colors: EmbedColors
): string {
  const embedBase =
    process.env.NEXT_PUBLIC_EMBED_URL || "http://localhost:3000";
  const orgSlug = process.env.NEXT_PUBLIC_ORG_SLUG || "default";
  const courseId = courseUuid.replace(/^course_/, "");
  const activityId = activityUuid.replace(/^activity_/, "");

  const params = new URLSearchParams(colors);

  return `${embedBase}/embed/${orgSlug}/course/${courseId}/activity/${activityId}?${params}`;
}

export function formatDate(dateStr: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
}

export function getActivityTypeLabel(type: string): string {
  const map: Record<string, string> = {
    TYPE_DYNAMIC: "Lesson",
    TYPE_VIDEO: "Video",
    TYPE_DOCUMENT: "Document",
    TYPE_ASSIGNMENT: "Assignment",
    TYPE_SCORM: "SCORM",
    TYPE_CUSTOM: "Custom",
  };
  return map[type] || type;
}
