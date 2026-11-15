"use client";

import { useEffect, useState } from "react";
import type { Course } from "@/lib/api";
import CoursesGrid from "@/components/courses-grid";
import ThemeShell from "@/components/theme-shell";
import RetroTerminal from "@/components/themes/retro-terminal";
import { useTheme } from "@/components/theme-provider";

export default function HomePage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [orgUuid, setOrgUuid] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();
  // The retro theme boots into its terminal; `gui` switches to the grid.
  const [gui, setGui] = useState(false);

  useEffect(() => {
    fetch("/api/courses")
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
          setCourses(data.courses || []);
          setOrgUuid(data.orgUuid || "");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ThemeShell>
      <main className="t-page">
        {error && (
          <div className="t-error">
            <strong>Unable to load courses.</strong>
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <div className="t-grid">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="t-skeleton" />
            ))}
          </div>
        )}

        {!loading && !error && theme === "retro" && !gui && (
          <RetroTerminal courses={courses} onGui={() => setGui(true)} />
        )}

        {!loading && !error && (theme !== "retro" || gui) && (
          <CoursesGrid courses={courses} orgUuid={orgUuid} />
        )}
      </main>
    </ThemeShell>
  );
}
