import {
  type ActivityDetail,
  type CourseStructure,
  type DocNode,
  blockMediaUrl,
  docText,
  getThumbnailUrl,
  isDoc,
} from "@/lib/api";

/**
 * Builds the digest as a standalone HTML email: nested tables, inline
 * styles (plus one media query that drops lesson thumbnails on phones),
 * absolute URLs. What the preview shows is exactly what "Copy
 * HTML" puts on the clipboard.
 */

export interface DigestLesson {
  activityUuid: string;
  name: string;
  chapterName: string;
  excerpt: string;
  image: string | null;
}

export interface DigestCourse {
  courseUuid: string;
  name: string;
  description: string;
  chapters: number;
  lessons: number;
  thumb: string | null;
  featured: DigestLesson[];
}

function excerptOf(doc: DocNode, max = 150): string {
  for (const n of doc.content || []) {
    if (n.type !== "paragraph" || n.attrs?.textAlign === "center") continue;
    const text = docText(n).replace(/\s+/g, " ").trim();
    if (text.length < 40) continue;
    if (text.length <= max) return text;
    return text.slice(0, text.lastIndexOf(" ", max)).replace(/[,.;:]$/, "") + "…";
  }
  return "";
}

function imageOf(doc: DocNode, orgUuid: string, courseUuid: string, activityUuid: string) {
  const obj = (doc.content || []).find((n) => n.type === "blockImage")?.attrs?.blockObject;
  const c = obj?.content;
  if (!obj?.block_uuid || !c?.file_id) return null;
  return blockMediaUrl(orgUuid, courseUuid, c.activity_uuid || activityUuid, "imageBlock", obj.block_uuid, `${c.file_id}.${c.file_format}`);
}

/**
 * One featured lesson per chapter (the first with a readable opening),
 * up to `count`, so a digest samples the whole course.
 */
export function digestCourse(
  course: CourseStructure,
  content: Record<string, ActivityDetail>,
  count: number
): DigestCourse {
  const orgUuid = course.org_uuid || "";
  const featured: DigestLesson[] = [];
  for (const chapter of course.chapters) {
    if (featured.length >= count) break;
    for (const a of chapter.activities) {
      const detail = content[a.activity_uuid];
      if (!detail || !isDoc(detail.content)) continue;
      const excerpt = excerptOf(detail.content);
      if (!excerpt) continue;
      featured.push({
        activityUuid: a.activity_uuid,
        name: a.name,
        chapterName: chapter.name,
        excerpt,
        image: imageOf(detail.content, orgUuid, course.course_uuid, a.activity_uuid),
      });
      break;
    }
  }
  return {
    courseUuid: course.course_uuid,
    name: course.name,
    description: course.description || "",
    chapters: course.chapters.length,
    lessons: course.chapters.reduce((n, ch) => n + ch.activities.length, 0),
    thumb: getThumbnailUrl(orgUuid, course.course_uuid, course.thumbnail_image),
    featured,
  };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const C = {
  page: "#f4f0ee",
  card: "#ffffff",
  ink: "#1f1a1d",
  body: "#4a4146",
  muted: "#7a6f75",
  line: "#efe6ea",
  accent: "#db2777",
  font: "Helvetica, Arial, sans-serif",
};

export interface DigestInput {
  origin: string;
  week: string;
  subject: string;
  intro: string;
  courses: DigestCourse[];
}

export function buildDigestHtml({ origin, week, subject, intro, courses }: DigestInput): string {
  const abs = (path: string) => (path.startsWith("http") ? path : origin + path);
  const lessonUrl = (c: DigestCourse, l: DigestLesson) => abs(`/reader/${c.courseUuid}/${l.activityUuid}`);
  const total = courses.reduce((n, c) => n + c.featured.length, 0);
  const preheader = `${total} lessons from ${courses.length} ${courses.length === 1 ? "course" : "courses"}, picked for this week.`;

  const lessonRow = (c: DigestCourse, l: DigestLesson) => `
              <tr>
                <td style="border-top:1px solid ${C.line};padding:14px 0;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      ${
                        l.image
                          ? `<td class="lesson-thumb" width="116" valign="top" style="padding-right:14px;">
                        <a href="${lessonUrl(c, l)}"><img src="${esc(abs(l.image))}" width="116" height="72" alt="" style="display:block;width:116px;height:72px;object-fit:cover;object-position:top left;border:1px solid ${C.line};border-radius:6px;"></a>
                      </td>`
                          : ""
                      }
                      <td valign="top" style="font-family:${C.font};">
                        ${l.chapterName !== l.name ? `<div style="font-size:11px;color:${C.muted};">${esc(l.chapterName)}</div>` : ""}
                        <a href="${lessonUrl(c, l)}" style="display:block;margin-top:2px;font-size:15px;font-weight:700;line-height:1.35;color:${C.ink};text-decoration:none;">${esc(l.name)}</a>
                        <div style="margin-top:4px;font-size:13px;line-height:1.5;color:${C.body};">${esc(l.excerpt)}</div>
                        <a href="${lessonUrl(c, l)}" style="display:inline-block;margin-top:6px;font-size:13px;font-weight:700;color:${C.accent};text-decoration:none;">Read the lesson &rarr;</a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`;

  const courseBlock = (c: DigestCourse) => `
      <tr>
        <td style="padding:20px 32px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:12px;">
            ${
              c.thumb
                ? `<tr>
              <td><a href="${abs(`/reader/${c.courseUuid}`)}"><img src="${esc(abs(c.thumb))}" width="534" alt="${esc(c.name)}" style="display:block;width:100%;height:auto;border-radius:12px 12px 0 0;"></a></td>
            </tr>`
                : ""
            }
            <tr>
              <td style="padding:18px 20px 4px;font-family:${C.font};">
                <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.accent};">${c.chapters} chapters &middot; ${c.lessons} lessons</div>
                <div style="margin-top:6px;font-size:20px;font-weight:700;line-height:1.25;color:${C.ink};">${esc(c.name)}</div>
                ${c.description ? `<div style="margin-top:6px;font-size:14px;line-height:1.55;color:${C.muted};">${esc(c.description)}</div>` : ""}
              </td>
            </tr>
            <tr>
              <td style="padding:8px 20px 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${c.featured.map((l) => lessonRow(c, l)).join("")}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:6px 20px 20px;font-family:${C.font};">
                <a href="${abs(`/reader/${c.courseUuid}`)}" style="display:inline-block;padding:11px 18px;border-radius:8px;background:${C.accent};color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Continue the course</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(subject)}</title>
<style>
  @media (max-width: 480px) {
    .lesson-thumb { display: none !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};">
    <tr>
      <td align="center" style="padding:28px 10px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${C.card};border-radius:14px;">
          <tr>
            <td style="padding:26px 32px 0;font-family:${C.font};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size:15px;font-weight:700;color:${C.ink};"><span style="display:inline-block;width:10px;height:10px;margin-right:8px;border-radius:3px;background:${C.accent};"></span>LearnHouse University</td>
                  <td align="right" style="font-size:12px;color:${C.muted};">${esc(week)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 32px 4px;font-family:${C.font};">
              <div style="font-size:26px;font-weight:700;line-height:1.2;color:${C.ink};">Your week in the academy</div>
              <div style="margin-top:12px;font-size:15px;line-height:1.6;color:${C.body};">${esc(intro).replace(/\n/g, "<br>")}</div>
            </td>
          </tr>${courses.map(courseBlock).join("")}
          <tr>
            <td style="padding:28px 32px 30px;font-family:${C.font};font-size:12px;line-height:1.6;color:${C.muted};">
              You get this digest because you joined LearnHouse University.<br>
              <a href="${abs("/digest")}" style="color:${C.muted};">Email preferences</a> &middot; <a href="${abs("/digest")}" style="color:${C.muted};">Unsubscribe</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
