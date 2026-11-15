import type { SearchDiscussion } from "@/lib/api";

/** Progress namespace for this demo (feedback, recent searches, recent pages). */
export const NS = "docs";

export const RECENT_SEARCHES = "recentSearches";
export const RECENT_PAGES = "recentPages";

export interface RecentPage {
  courseUuid: string;
  activityUuid: string;
  name: string;
  courseName: string;
}

export function articleHref(courseUuid: string, activityUuid: string) {
  return `/docs/${courseUuid}/${activityUuid}`;
}

/** LearnHouse timestamps come as "2026-11-04 13:28:12.57" — make them ISO. */
export function formatUpdated(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value.includes("T") ? value : value.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

/** Discussions live in the LearnHouse community; open them there. */
export function discussionHref(d: SearchDiscussion): string {
  const base = process.env.NEXT_PUBLIC_EMBED_URL || "http://localhost:3000";
  const community = (d.community_uuid || "").replace(/^community_/, "");
  const id = d.discussion_uuid.replace(/^discussion_/, "");
  return community
    ? `${base}/community/${community}/discussion/${id}`
    : `${base}/discussion/${id}`;
}

/** Discussion bodies are TipTap JSON strings; pull a short plain-text excerpt. */
export function discussionExcerpt(raw: string | null, max = 110): string {
  if (!raw) return "";
  let text = raw;
  try {
    const parsed = JSON.parse(raw);
    const parts: string[] = [];
    const walk = (n: { text?: string; content?: unknown[] }) => {
      if (n.text) parts.push(n.text);
      (n.content as { text?: string; content?: unknown[] }[] | undefined)?.forEach(walk);
    };
    walk(parsed);
    text = parts.join(" ");
  } catch {
    // Plain text body.
  }
  text = text.replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function typeLabel(activityType: string): string {
  switch (activityType) {
    case "TYPE_VIDEO":
      return "Video";
    case "TYPE_DOCUMENT":
      return "PDF";
    case "TYPE_ASSIGNMENT":
      return "Assignment";
    case "TYPE_DYNAMIC":
      return "Guide";
    default:
      return "Page";
  }
}
