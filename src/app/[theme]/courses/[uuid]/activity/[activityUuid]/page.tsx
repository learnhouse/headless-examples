"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { CourseStructure } from "@/lib/api";
import ActivityView from "@/components/activity-view";
import ThemeShell from "@/components/theme-shell";

export default function ActivityPage() {
  const params = useParams();
  const courseUuid = params.uuid as string;
  const initialActivityUuid = params.activityUuid as string;
  const theme = params.theme as string;

  const [course, setCourse] = useState<CourseStructure | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const cache = useRef<Record<string, CourseStructure>>({});

  useEffect(() => {
    if (cache.current[courseUuid]) {
      setCourse(cache.current[courseUuid]);
      setLoading(false);
      return;
    }

    fetch(`/api/courses/${courseUuid}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          cache.current[courseUuid] = data;
          setCourse(data);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [courseUuid]);

  return (
    <ThemeShell>
      <main className="t-page">
        {loading && (
          <>
            <div className="t-skeleton" style={{ height: 40 }} />
            <div
              className="t-skeleton"
              style={{ height: 480, marginTop: 16 }}
            />
          </>
        )}
        {(error || (!loading && !course)) && (
          <div className="t-error">
            <strong>Failed to load activity.</strong>
            <span>{error || "Unknown error"}</span>
            <Link
              href={`/${theme}/courses/${courseUuid}`}
              className="t-pill"
              style={{ marginTop: 16 }}
            >
              ← Back to course
            </Link>
          </div>
        )}
        {!loading && course && (
          <ActivityView
            course={course}
            initialActivityUuid={initialActivityUuid}
          />
        )}
      </main>
    </ThemeShell>
  );
}
