import {
  type ActivityDetail,
  type CourseStructure,
  type DocNode,
  type QuizQuestion,
  blockMediaUrl,
  docQuizzes,
  docText,
  flattenCourse,
  isDoc,
} from "@/lib/api";

export interface LessonPick {
  courseUuid: string;
  courseName: string;
  activityUuid: string;
  name: string;
  chapterName: string;
  excerpt: string;
  image: string | null;
}

export interface QuizPick {
  key: string;
  courseUuid: string;
  courseName: string;
  activityUuid: string;
  lessonName: string;
  question: QuizQuestion;
}

/** The reading-mode link for a lesson in this app. */
export function lessonHref(courseUuid: string, activityUuid: string) {
  return `/reader/${courseUuid}/${activityUuid}`;
}

/** First real paragraph of a lesson (captions under screenshots are centred, so skip those). */
export function excerptOf(doc: DocNode, max = 180): string {
  for (const n of doc.content || []) {
    if (n.type !== "paragraph" || n.attrs?.textAlign === "center") continue;
    const text = docText(n).replace(/\s+/g, " ").trim();
    if (text.length < 40) continue;
    if (text.length <= max) return text;
    return text.slice(0, text.lastIndexOf(" ", max)).replace(/[,.;:]$/, "") + "…";
  }
  return "";
}

/** First screenshot in a lesson, as a proxied URL. */
export function imageOf(doc: DocNode, orgUuid: string, courseUuid: string, activityUuid: string): string | null {
  const node = (doc.content || []).find((n) => n.type === "blockImage");
  const obj = node?.attrs?.blockObject;
  const c = obj?.content;
  if (!obj?.block_uuid || !c?.file_id) return null;
  return blockMediaUrl(
    orgUuid,
    courseUuid,
    c.activity_uuid || activityUuid,
    "imageBlock",
    obj.block_uuid,
    `${c.file_id}.${c.file_format}`
  );
}

/** Lessons worth posting (they have a readable opening paragraph). */
export function lessonPool(
  course: CourseStructure,
  content: Record<string, ActivityDetail>,
  orgUuid: string
): LessonPick[] {
  const out: LessonPick[] = [];
  for (const { activity, chapter } of flattenCourse(course)) {
    const detail = content[activity.activity_uuid];
    if (!detail || !isDoc(detail.content)) continue;
    const excerpt = excerptOf(detail.content);
    if (!excerpt) continue;
    out.push({
      courseUuid: course.course_uuid,
      courseName: course.name,
      activityUuid: activity.activity_uuid,
      name: activity.name,
      chapterName: chapter.name,
      excerpt,
      image: imageOf(detail.content, orgUuid, course.course_uuid, activity.activity_uuid),
    });
  }
  return out;
}

/** Single-answer quiz questions, which work as one-tap buttons in chat. */
export function quizPool(course: CourseStructure, content: Record<string, ActivityDetail>): QuizPick[] {
  const out: QuizPick[] = [];
  for (const { activity } of flattenCourse(course)) {
    const detail = content[activity.activity_uuid];
    if (!detail || !isDoc(detail.content)) continue;
    for (const q of docQuizzes(detail.content)) {
      const right = q.answers.filter((a) => a.correct).length;
      if (right !== 1 || q.answers.length < 2) continue;
      out.push({
        key: q.question_id,
        courseUuid: course.course_uuid,
        courseName: course.name,
        activityUuid: activity.activity_uuid,
        lessonName: activity.name,
        question: q,
      });
    }
  }
  return out;
}

/** Days since the epoch, so "of the day" picks stay put all day. */
export function dayNumber(d = new Date()): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}
