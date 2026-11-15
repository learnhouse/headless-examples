"use client";

import {
  type ActivityDetail,
  type EmbedColors,
  activityMediaUrl,
  getActivityTypeLabel,
  getEmbedUrl,
  isDoc,
} from "@/lib/api";
import LessonContent, { YouTube, type QuizOutcome } from "./lesson-content";

/**
 * Renders any activity natively: dynamic lessons through LessonContent,
 * videos and PDFs with the browser's own players. Types that need the
 * full LearnHouse runtime (assignments, SCORM…) fall back to the embed.
 */
export default function ActivityBody({
  activity,
  orgUuid,
  courseUuid,
  embedColors,
  onQuiz,
  className,
}: {
  activity: ActivityDetail;
  orgUuid: string;
  courseUuid: string;
  /** Colors passed to the LearnHouse embed for non-native activity types. */
  embedColors?: EmbedColors;
  onQuiz?: (outcome: QuizOutcome) => void;
  className?: string;
}) {
  const content = activity.content as Record<string, string>;
  const ctx = { orgUuid, courseUuid, activityUuid: activity.activity_uuid };

  if (activity.activity_type === "TYPE_DYNAMIC") {
    if (isDoc(activity.content) && activity.content.content?.length) {
      return <LessonContent doc={activity.content} ctx={ctx} onQuiz={onQuiz} className={className} />;
    }
    return (
      <div className={`lh-content${className ? ` ${className}` : ""}`}>
        <p className="lh-p lh-empty">This lesson doesn&apos;t have any content yet.</p>
      </div>
    );
  }

  if (activity.activity_type === "TYPE_VIDEO") {
    if (content.type === "youtube" || content.uri) {
      return (
        <div className={`lh-content${className ? ` ${className}` : ""}`}>
          <YouTube url={content.uri} title={activity.name} />
        </div>
      );
    }
    if (content.filename) {
      return (
        <div className={`lh-content${className ? ` ${className}` : ""}`}>
          <div className="lh-embed lh-embed--video">
            <video
              controls
              preload="metadata"
              src={`${activityMediaUrl(orgUuid, courseUuid, activity.activity_uuid, "video", content.filename)}#t=0.1`}
            />
          </div>
        </div>
      );
    }
  }

  if (activity.activity_type === "TYPE_DOCUMENT" && content.filename) {
    const src = activityMediaUrl(orgUuid, courseUuid, activity.activity_uuid, "documentpdf", content.filename);
    return (
      <div className={`lh-content${className ? ` ${className}` : ""}`}>
        <div className="lh-embed lh-embed--doc">
          <iframe src={src} title={activity.name} />
        </div>
        <a className="lh-link lh-download" href={src} target="_blank" rel="noopener noreferrer">
          Open PDF in a new tab
        </a>
      </div>
    );
  }

  // Assignments, SCORM and custom activities need LearnHouse's runtime.
  const embed = getEmbedUrl(
    courseUuid,
    activity.activity_uuid,
    embedColors || { bgcolor: "FFFFFF", textcolor: "111111", accentcolor: "111111", bordercolor: "DDDDDD" }
  );
  return (
    <div className={`lh-content${className ? ` ${className}` : ""}`}>
      <div className="lh-external">
        <span className="lh-external__kind">{getActivityTypeLabel(activity.activity_type)}</span>
        <p className="lh-p">
          This {getActivityTypeLabel(activity.activity_type).toLowerCase()} runs inside LearnHouse,
          where submissions and grading are tied to a signed-in learner.
        </p>
        <a className="lh-external__btn" href={embed} target="_blank" rel="noopener noreferrer">
          Open in LearnHouse
        </a>
      </div>
    </div>
  );
}
