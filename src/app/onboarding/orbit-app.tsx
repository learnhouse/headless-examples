"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type Course, type CourseStructure, flattenCourse } from "@/lib/api";
import { useCourseContent, useResource } from "@/lib/client";
import { useProgress } from "@/lib/progress";
import BackToDemos from "@/components/back-to-demos";
import type { QuizOutcome } from "@/components/lesson/lesson-content";
import Dashboard from "./dashboard";
import GuidePanel from "./guide-panel";
import LessonDrawer from "./lesson-drawer";
import { DEFAULT_GUIDE_NAME, useGuideCatalog, useMediaQuery } from "./use-guide";

const HELP_MATCH = /tour|dashboard|analytics|report|chart|overview|navigat/i;

/**
 * Orbit: a host product with a LearnHouse course embedded as its
 * "Getting started" guide. URL state: ?course=<uuid>&lesson=<uuid>.
 */
export default function OrbitApp() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const courseParam = params.get("course");
  const lessonParam = params.get("lesson");

  // Bumping a retry counter changes the request URL, which refetches after an error.
  const [listTry, setListTry] = useState(0);
  const [courseTry, setCourseTry] = useState(0);
  const tries = listTry + courseTry;
  const coursesRes = useResource<{ courses: Course[]; orgUuid: string }>(
    `/api/courses${listTry ? `?retry=${listTry}` : ""}`
  );
  const courses = coursesRes.data?.courses;
  const named = courses?.find((c) => c.name.trim().toLowerCase() === DEFAULT_GUIDE_NAME.toLowerCase());
  const pickedUuid = courseParam || named?.course_uuid || null;

  const courseRes = useResource<CourseStructure>(
    pickedUuid ? `/api/courses/${pickedUuid}${courseTry ? `?retry=${courseTry}` : ""}` : null
  );

  // Load the guide picker's catalog once the active guide is settled, so
  // the first paint of the checklist isn't queued behind 17 other courses.
  const { guides, loaded } = useGuideCatalog(
    pickedUuid && courseRes.loading ? undefined : courses
  );
  const fallback = !pickedUuid && loaded ? guides[0]?.course.course_uuid : undefined;
  const courseUuid = pickedUuid || fallback || null;
  const fallbackRes = useResource<CourseStructure>(fallback ? `/api/courses/${fallback}` : null);
  const contentRes = useCourseContent(courseUuid);
  const course = courseRes.data ?? fallbackRes.data;
  const guideError = coursesRes.error || courseRes.error;

  // The API can be slow on a cold cache; retry a couple of times on our own
  // before asking the user to.
  const retryGuide = useCallback(() => {
    if (coursesRes.error) setListTry((n) => n + 1);
    else setCourseTry((n) => n + 1);
  }, [coursesRes.error]);
  useEffect(() => {
    if (!guideError || tries >= 2) return;
    const t = setTimeout(retryGuide, 1500);
    return () => clearTimeout(t);
  }, [guideError, tries, retryGuide]);
  const orgUuid = course?.org_uuid || coursesRes.data?.orgUuid || "";

  const progress = useProgress("onboarding");
  const { isDone, markDone, toggleDone, recordQuiz, setLastActivity, courseProgress } = progress;

  const steps = useMemo(() => (course ? flattenCourse(course) : []), [course]);
  const uuids = useMemo(() => steps.map((s) => s.activity.activity_uuid), [steps]);
  const stats = courseProgress(uuids);
  const nextUuid = uuids.find((u) => !isDone(u)) ?? null;
  const completedAt = uuids.reduce<number | null>((max, u) => {
    const t = progress.state.completed[u];
    return t && (!max || t > max) ? t : max;
  }, null);

  const helpStep = steps.find((s) => HELP_MATCH.test(s.activity.name)) ?? steps[0];
  const helpLesson = helpStep ? { uuid: helpStep.activity.activity_uuid, name: helpStep.activity.name } : null;

  const isMobile = useMediaQuery("(max-width: 640px)");
  const [panelPref, setPanelPref] = useState<boolean | null>(null);
  const panelOpen = panelPref ?? !isMobile;

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const sp = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v) sp.set(k, v);
        else sp.delete(k);
      }
      const q = sp.toString();
      router.replace(`${pathname}${q ? `?${q}` : ""}`, { scroll: false });
    },
    [params, pathname, router]
  );

  const openLesson = (uuid: string) => {
    if (isMobile) setPanelPref(false);
    if (courseUuid) setLastActivity(courseUuid, uuid);
    setParams({ course: courseUuid, lesson: uuid });
  };

  // Finishing the last step brings the guide forward for the celebration.
  const completes = (uuid: string) =>
    uuids.includes(uuid) && !isDone(uuid) && stats.done + 1 === stats.total;

  const handleMarkDone = (uuid: string) => {
    if (completes(uuid)) setPanelPref(true);
    markDone(uuid);
  };
  const handleToggle = (uuid: string) => {
    if (completes(uuid)) setPanelPref(true);
    toggleDone(uuid);
  };
  const handleQuiz = (uuid: string, o: QuizOutcome) => recordQuiz(`${uuid}:${o.quizId}`, o.correct, o.total);

  const restart = () => uuids.filter(isDone).forEach(toggleDone);

  return (
    <div className="ob-app">
      <Dashboard
        guide={course ? stats : null}
        helpLesson={helpLesson}
        onOpenGuide={() => setPanelPref(true)}
        onOpenLesson={openLesson}
      />

      <GuidePanel
        open={panelOpen}
        sheet={isMobile}
        onOpen={() => setPanelPref(true)}
        onClose={() => setPanelPref(false)}
        courses={courses || []}
        guides={guides}
        courseUuid={courseUuid}
        course={course}
        loading={!course && !(guideError && tries >= 2)}
        error={tries >= 2 ? guideError : null}
        onRetry={retryGuide}
        content={contentRes.data}
        stats={stats}
        nextUuid={nextUuid}
        activeUuid={lessonParam}
        isDone={isDone}
        completedAt={completedAt}
        onToggleDone={handleToggle}
        onOpenLesson={openLesson}
        onChangeGuide={(uuid) => setParams({ course: uuid, lesson: null })}
        onRestart={restart}
      />

      {lessonParam && courseUuid && (
        <LessonDrawer
          steps={steps}
          uuid={lessonParam}
          orgUuid={orgUuid}
          courseUuid={courseUuid}
          preloaded={contentRes.data?.[lessonParam]}
          isDone={isDone}
          onToggleDone={handleToggle}
          onMarkDone={handleMarkDone}
          onQuiz={handleQuiz}
          onGo={openLesson}
          onClose={() => setParams({ lesson: null })}
        />
      )}

      <BackToDemos className="ob-back" />
    </div>
  );
}
