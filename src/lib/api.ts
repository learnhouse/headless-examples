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
  return `/api/content/orgs/${orgUuid}/courses/${courseUuid}/thumbnails/${thumbnailImage}`;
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
