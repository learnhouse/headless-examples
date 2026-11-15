import type { Metadata } from "next";
import { parseMode } from "@/components/practice/items";
import { CourseSession } from "@/components/practice/session-routes";

export const metadata: Metadata = { title: "Drill: session" };

export default async function SessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseUuid: string }>;
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const [{ courseUuid }, { mode }] = await Promise.all([params, searchParams]);
  const m = parseMode(Array.isArray(mode) ? mode[0] : mode);
  // Keyed so switching modes starts a fresh session.
  return <CourseSession key={`${courseUuid}:${m}`} courseUuid={courseUuid} mode={m} />;
}
