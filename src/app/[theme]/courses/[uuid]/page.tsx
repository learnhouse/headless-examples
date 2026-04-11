"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { CourseStructure } from "@/lib/api";
import CourseDetailView from "@/components/course-detail";
import ThemeShell from "@/components/theme-shell";

export default function CourseDetailPage() {
  const params = useParams();
  const uuid = params.uuid as string;

  const [course, setCourse] = useState<CourseStructure | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/courses/${uuid}`)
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
          setCourse(data);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [uuid]);

  return (
    <ThemeShell>
      <main className="t-page">
        {loading && (
          <>
            <div className="t-skeleton" style={{ height: 60, width: "60%" }} />
            <div
              className="t-skeleton"
              style={{ height: 20, width: "40%", marginTop: 12 }}
            />
            <div
              className="t-skeleton"
              style={{ height: 320, marginTop: 32 }}
            />
          </>
        )}

        {(error || (!loading && !course)) && (
          <div className="t-error">
            <strong>Course not found.</strong>
            <span>{error || "This course could not be loaded."}</span>
            <Link href="/" className="t-pill" style={{ marginTop: 16 }}>
              ← Back to courses
            </Link>
          </div>
        )}

        {!loading && course && <CourseDetailView course={course} />}
      </main>
    </ThemeShell>
  );
}
