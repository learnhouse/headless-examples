import {
  type ActivityDetail,
  type CourseStructure,
  type DocNode,
  docFlipcards,
  docQuizzes,
  flattenCourse,
  isDoc,
  wordCount,
} from "@/lib/api";

/* ───────────────────────── Study time ───────────────────────── */

/**
 * Minutes to study a lesson: reading time at 220 words a minute, plus
 * time for what reading time leaves out (screenshots, videos, quiz
 * questions, flipcards) and a minute to settle in.
 */
export const ESTIMATE_RULES = {
  wpm: 220,
  perImage: 1 / 3,
  perVideo: 3,
  perQuestion: 0.5,
  perFlipcard: 0.25,
  overhead: 1,
};

function countType(node: DocNode, type: string): number {
  return (node.type === type ? 1 : 0) + (node.content || []).reduce((n, c) => n + countType(c, type), 0);
}

export function studyMinutes(detail: ActivityDetail | undefined, type: string): number {
  if (detail && isDoc(detail.content)) {
    const doc = detail.content;
    const r = ESTIMATE_RULES;
    const raw =
      wordCount(doc) / r.wpm +
      countType(doc, "blockImage") * r.perImage +
      countType(doc, "blockVideo") * r.perVideo +
      docQuizzes(doc).length * r.perQuestion +
      docFlipcards(doc).length * r.perFlipcard +
      r.overhead;
    return Math.max(2, Math.ceil(raw));
  }
  if (type === "TYPE_VIDEO") return 6;
  if (type === "TYPE_DOCUMENT") return 8;
  return 5;
}

export interface PlanLesson {
  activityUuid: string;
  courseUuid: string;
  courseName: string;
  chapterName: string;
  title: string;
  minutes: number;
}

export function courseLessons(course: CourseStructure, content: Record<string, ActivityDetail>): PlanLesson[] {
  return flattenCourse(course).map(({ activity, chapter }) => ({
    activityUuid: activity.activity_uuid,
    courseUuid: course.course_uuid,
    courseName: course.name,
    chapterName: chapter.name,
    title: activity.name,
    minutes: studyMinutes(content[activity.activity_uuid], activity.activity_type),
  }));
}

/* ───────────────────────── Scheduling ───────────────────────── */

/** 0 = Monday … 6 = Sunday */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** A sensible spread of study days for each "days per week" choice. */
export const DAY_PATTERNS: Record<number, number[]> = {
  1: [2],
  2: [1, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

export interface Session {
  index: number;
  date: Date; // local date at the start time
  lessons: PlanLesson[];
  minutes: number;
}

export function mondayIndex(d: Date) {
  return (d.getDay() + 6) % 7;
}

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Pack lessons in order into sessions of about `sessionMinutes` (a
 * session may run 10% over rather than split a lesson; a lesson longer
 * than a session gets one to itself), then put each session on the next
 * study day from `start`.
 */
export function buildSchedule(
  lessons: PlanLesson[],
  opts: { days: number[]; sessionMinutes: number; start: string; time: string }
): Session[] {
  const groups: PlanLesson[][] = [];
  let current: PlanLesson[] = [];
  let used = 0;
  const limit = opts.sessionMinutes * 1.1;
  for (const lesson of lessons) {
    if (current.length && used + lesson.minutes > limit) {
      groups.push(current);
      current = [];
      used = 0;
    }
    current.push(lesson);
    used += lesson.minutes;
  }
  if (current.length) groups.push(current);

  const days = new Set(opts.days);
  if (!days.size) return [];
  const [hh, mm] = opts.time.split(":").map(Number);
  const cursor = parseDay(opts.start);
  const sessions: Session[] = [];
  for (const group of groups) {
    while (!days.has(mondayIndex(cursor))) cursor.setDate(cursor.getDate() + 1);
    const date = new Date(cursor);
    date.setHours(hh || 0, mm || 0, 0, 0);
    sessions.push({
      index: sessions.length,
      date,
      lessons: group,
      minutes: group.reduce((n, l) => n + l.minutes, 0),
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return sessions;
}

/* ───────────────────────── iCalendar ───────────────────────── */

function icsText(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Fold content lines at 75 octets, as RFC 5545 asks. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let chunk = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    const max = out.length ? 74 : 75; // continuation lines start with a space
    if (size + n > max) {
      out.push(chunk);
      chunk = "";
      size = 0;
    }
    chunk += ch;
    size += n;
  }
  out.push(chunk);
  return out.join("\r\n ");
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Floating local time: the event happens at 18:00 wherever the learner is. */
function localStamp(d: Date) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

function utcStamp(d: Date) {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(
    d.getUTCMinutes()
  )}${pad(d.getUTCSeconds())}Z`;
}

export function buildIcs(sessions: Session[], origin: string, planName: string): string {
  const now = utcStamp(new Date());
  const seed = sessions[0]?.lessons[0]?.courseUuid.replace(/^course_/, "").slice(0, 8) ?? "plan";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LearnHouse headless demos//Study planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(planName)}`,
  ];
  for (const s of sessions) {
    const end = new Date(s.date.getTime() + s.minutes * 60000);
    const courses = [...new Set(s.lessons.map((l) => l.courseName))].join(" + ");
    const description = [
      `Session ${s.index + 1} of ${sessions.length}, about ${s.minutes} minutes.`,
      "",
      ...s.lessons.map(
        (l) => `• ${l.title} (${l.minutes} min)\n  ${origin}/docs/${l.courseUuid}/${l.activityUuid}`
      ),
    ].join("\n");
    const first = s.lessons[0];
    lines.push(
      "BEGIN:VEVENT",
      `UID:${seed}-${dayKey(s.date)}-${s.index + 1}@study-planner.learnhouse-demo`,
      `DTSTAMP:${now}`,
      `DTSTART:${localStamp(s.date)}`,
      `DTEND:${localStamp(end)}`,
      `SUMMARY:${icsText(`Study: ${courses} (${s.index + 1}/${sessions.length})`)}`,
      `DESCRIPTION:${icsText(description)}`,
      `URL:${origin}/docs/${first.courseUuid}/${first.activityUuid}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsText(`Study session: ${first.title}`)}`,
      "TRIGGER:-PT10M",
      "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(ics: string, filename: string) {
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
