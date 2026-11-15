"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { type DocNode, getActivityTypeLabel, isDoc } from "@/lib/api";
import { useActivity } from "@/lib/client";
import ActivityBody from "@/components/lesson/activity-body";
import LessonContent, { LessonNodes, Quiz } from "@/components/lesson/lesson-content";
import { STAGE_H, STAGE_W, isCaption, type Slide } from "./deck";
import { IconDoc, IconFilm, IconTask } from "./icons";

/* ───────────────────────── Scaled 16:9 stage ───────────────────────── */

/**
 * Lays its child out at the fixed design size (1600×900) and scales it to
 * fit the frame, so slides look identical on a laptop, a projector and a
 * thumbnail.
 */
export function ScaledStage({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setScale(Math.min(width / STAGE_W, height / STAGE_H));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={frame} className={`sl-frame${className ? ` ${className}` : ""}`}>
      <div
        className="sl-stage"
        aria-label={label}
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `translate(-50%, -50%) scale(${scale})`,
          visibility: scale ? "visible" : "hidden",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/* ───────────────────────── Auto-fit body ───────────────────────── */

const MIN_FIT = 0.64;

/**
 * Shrinks its text step by step until the content fits the slide. Splitting
 * in deck.ts does most of the work; this catches what estimates miss
 * (late-loading images, long words, wide tables). Below the floor it scrolls.
 */
function FitBody({ children, className }: { children: ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const ro = new ResizeObserver(() => {
      if (i.offsetHeight > o.clientHeight + 2) {
        setFit((f) => (f > MIN_FIT ? Math.max(MIN_FIT, +(f - 0.06).toFixed(2)) : f));
      }
    });
    ro.observe(i);
    ro.observe(o);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={outer}
      className={`sl-fit${className ? ` ${className}` : ""}`}
      style={{ "--fit": fit } as CSSProperties}
    >
      <div ref={inner} className="sl-fit__inner">
        {children}
      </div>
    </div>
  );
}

/* ───────────────────────── Slide renderer ───────────────────────── */

export interface SlideEnv {
  orgUuid: string;
  courseUuid: string;
  cover: string | null;
  totalParts: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

const HEAVY_MEDIA = new Set(["youtube", "blockVideo", "blockAudio"]);
const TEXTY = new Set([
  "paragraph",
  "bulletList",
  "orderedList",
  "blockquote",
  "callout",
  "calloutInfo",
  "calloutWarning",
  "blockMathEquation",
]);

function Kicker({ slide, extra }: { slide: Slide; extra?: string }) {
  return (
    <p className="sl-kicker">
      {slide.chapterIndex >= 0 && <span className="sl-kicker__num">{pad(slide.chapterIndex + 1)}</span>}
      <span className="sl-kicker__text">{slide.chapterName}</span>
      {extra && (
        <>
          <span className="sl-kicker__sep" aria-hidden="true">
            /
          </span>
          <span className="sl-kicker__text sl-kicker__text--soft">{extra}</span>
        </>
      )}
    </p>
  );
}

function MediaPoster({ type, name }: { type: string; name: string }) {
  const Icon = type === "TYPE_VIDEO" ? IconFilm : type === "TYPE_DOCUMENT" ? IconDoc : IconTask;
  return (
    <div className="sl-poster">
      <Icon width={72} height={72} strokeWidth={1.2} />
      <span className="sl-poster__label">{getActivityTypeLabel(type)}</span>
      <span className="sl-poster__name">{name}</span>
    </div>
  );
}

function ContentBody({
  nodes,
  env,
  activityUuid,
  preview,
}: {
  nodes: DocNode[];
  env: SlideEnv;
  activityUuid: string;
  preview: boolean;
}) {
  const ctx = { orgUuid: env.orgUuid, courseUuid: env.courseUuid, activityUuid };
  const shown = preview ? nodes.filter((n) => !HEAVY_MEDIA.has(n.type)) : nodes;
  const strippedMedia = shown.length < nodes.length;
  // Images travel with their captions (see isCaption in deck.ts).
  const captionOf = new Set(shown.filter((n, i) => isCaption(n, shown[i - 1])));
  const images = shown.filter((n) => n.type === "blockImage" || captionOf.has(n));
  const rest = shown.filter((n) => n.type !== "blockImage" && !captionOf.has(n));

  // One picture plus a little text reads best side by side.
  const imageCount = images.filter((n) => n.type === "blockImage").length;
  if (imageCount === 1 && rest.length > 0 && rest.every((n) => TEXTY.has(n.type))) {
    return (
      <div className="sl-split">
        <div className="lh-content sl-prose">
          <LessonNodes nodes={rest} ctx={ctx} />
        </div>
        <div className="lh-content sl-split__media">
          <LessonNodes nodes={images} ctx={ctx} />
        </div>
      </div>
    );
  }

  const mediaOnly = shown.length > 0 && shown.every((n) => n.type === "blockImage" || HEAVY_MEDIA.has(n.type));
  return (
    <div className={`lh-content sl-prose${mediaOnly ? " sl-prose--media" : ""}`}>
      <LessonNodes nodes={shown} ctx={ctx} />
      {strippedMedia && (
        <div className="sl-poster sl-poster--inline">
          <IconFilm width={40} height={40} strokeWidth={1.4} />
          <span className="sl-poster__label">Media</span>
        </div>
      )}
    </div>
  );
}

function PendingBody({
  slide,
  env,
}: {
  slide: Extract<Slide, { kind: "pending" }>;
  env: SlideEnv;
}) {
  const { data, error, loading } = useActivity(slide.activityUuid);
  if (loading) {
    return (
      <div className="sl-wait" role="status">
        <span className="sl-wait__bar" />
        <span className="sl-wait__bar sl-wait__bar--mid" />
        <span className="sl-wait__bar sl-wait__bar--short" />
        <span className="sl-visually-hidden">Loading this lesson</span>
      </div>
    );
  }
  if (error || !data) {
    return (
      <p className="sl-muted-line">
        This lesson did not load from LearnHouse. Move on and come back to it, or reload the deck.
      </p>
    );
  }
  if (data.activity_type === "TYPE_DYNAMIC" && isDoc(data.content)) {
    return (
      <LessonContent
        doc={data.content}
        ctx={{ orgUuid: env.orgUuid, courseUuid: env.courseUuid, activityUuid: data.activity_uuid }}
        className="sl-prose"
      />
    );
  }
  return (
    <ActivityBody
      activity={data}
      orgUuid={env.orgUuid}
      courseUuid={env.courseUuid}
      embedColors={EMBED_COLORS}
      className="sl-activity"
    />
  );
}

const EMBED_COLORS = {
  bgcolor: "0B0B0F",
  textcolor: "F4F4F5",
  accentcolor: "F97316",
  bordercolor: "27272A",
};

/**
 * One slide at design size. `preview` renders a static version for
 * thumbnails: no players, no network fetches, nothing focusable.
 */
export function SlideView({
  slide,
  env,
  preview = false,
}: {
  slide: Slide;
  env: SlideEnv;
  preview?: boolean;
}) {
  switch (slide.kind) {
    case "title":
      return (
        <article className="sl-slide sl-slide--title">
          {env.cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="sl-title__cover" src={env.cover} alt="" />
          )}
          <div className="sl-title__shade" aria-hidden="true" />
          <div className="sl-title__body">
            <p className="sl-kicker">
              <span className="sl-kicker__dot" aria-hidden="true" />
              <span className="sl-kicker__text">Live session</span>
            </p>
            <h1 className="sl-title__name">{slide.title}</h1>
            {slide.description && <p className="sl-title__desc">{slide.description}</p>}
            <div className="sl-title__meta">
              {slide.authors.length > 0 && (
                <span>
                  Presented by <strong>{slide.authors.join(", ")}</strong>
                </span>
              )}
              <span className="sl-mono">
                {pad(slide.parts)} {slide.parts === 1 ? "part" : "parts"} · {pad(slide.lessons)}{" "}
                {slide.lessons === 1 ? "lesson" : "lessons"}
              </span>
            </div>
          </div>
        </article>
      );

    case "agenda":
      return (
        <article className="sl-slide sl-slide--agenda">
          <header className="sl-slide__head">
            <p className="sl-kicker">
              <span className="sl-kicker__text">Agenda</span>
            </p>
            <h2 className="sl-slide__title">{slide.title}</h2>
          </header>
          <ol className={`sl-agenda${slide.items.length > 5 ? " sl-agenda--two" : ""}`}>
            {slide.items.map((item, i) => (
              <li key={i} className="sl-agenda__item">
                <span className="sl-agenda__num">{pad(i + 1)}</span>
                <span className="sl-agenda__name">{item.name}</span>
                <span className="sl-agenda__count">
                  {item.count ? `${item.count} ${item.count === 1 ? "lesson" : "lessons"}` : "Coming soon"}
                </span>
              </li>
            ))}
          </ol>
        </article>
      );

    case "chapter": {
      const shown = slide.lessons.slice(0, 6);
      const more = slide.lessons.length - shown.length;
      return (
        <article className="sl-slide sl-slide--chapter">
          <span className="sl-chapter__num" aria-hidden="true">
            {pad(slide.part)}
          </span>
          <div className="sl-chapter__main">
            <p className="sl-kicker">
              <span className="sl-kicker__text">
                Part {slide.part} of {env.totalParts}
              </span>
            </p>
            <h2 className="sl-chapter__title">{slide.title}</h2>
            {slide.description && <p className="sl-chapter__desc">{slide.description}</p>}
            {shown.length > 0 ? (
              <ol className="sl-chapter__lessons">
                {shown.map((l, i) => (
                  <li key={i}>
                    <span className="sl-chapter__lesson">{l.name}</span>
                    <span className="sl-chapter__type">{l.type}</span>
                  </li>
                ))}
                {more > 0 && <li className="sl-chapter__more">and {more} more</li>}
              </ol>
            ) : (
              <p className="sl-muted-line">Nothing in this part yet.</p>
            )}
          </div>
        </article>
      );
    }

    case "content": {
      const empty = slide.nodes.length === 0;
      if (empty) {
        return (
          <article className="sl-slide sl-slide--lead">
            <Kicker slide={slide} />
            <h2 className="sl-lead__title">{slide.title}</h2>
            <p className="sl-lead__note">Lesson</p>
          </article>
        );
      }
      return (
        <article className="sl-slide sl-slide--content">
          <header className="sl-slide__head">
            <Kicker
              slide={slide}
              extra={slide.title !== slide.lessonName ? slide.lessonName : undefined}
            />
            <h2 className="sl-slide__title">{slide.title}</h2>
          </header>
          <FitBody className="sl-slide__body">
            <ContentBody
              nodes={slide.nodes}
              env={env}
              activityUuid={slide.activityUuid}
              preview={preview}
            />
          </FitBody>
          {slide.page && (
            <span className="sl-slide__page sl-mono">
              {slide.page[0]}/{slide.page[1]}
            </span>
          )}
        </article>
      );
    }

    case "quiz":
      return (
        <article className="sl-slide sl-slide--quiz">
          <header className="sl-slide__head">
            <Kicker
              slide={slide}
              extra={`Quick check${slide.total > 1 ? ` ${slide.index + 1} of ${slide.total}` : ""}`}
            />
          </header>
          <FitBody className="sl-slide__body">
            <div className="lh-content sl-prose">
              <Quiz quizId={slide.quizId} questions={[slide.question]} />
            </div>
          </FitBody>
        </article>
      );

    case "activity":
      return (
        <article className={`sl-slide sl-slide--media sl-slide--${slide.activity.activity_type.toLowerCase()}`}>
          <header className="sl-slide__head">
            <Kicker slide={slide} extra={slide.typeLabel} />
            <h2 className="sl-slide__title">{slide.title}</h2>
          </header>
          <div className="sl-slide__body sl-media">
            {preview ? (
              <MediaPoster type={slide.activity.activity_type} name={slide.title} />
            ) : (
              <ActivityBody
                activity={slide.activity}
                orgUuid={env.orgUuid}
                courseUuid={env.courseUuid}
                embedColors={EMBED_COLORS}
                className="sl-activity"
              />
            )}
          </div>
        </article>
      );

    case "pending":
      return (
        <article className="sl-slide sl-slide--content">
          <header className="sl-slide__head">
            <Kicker slide={slide} extra={getActivityTypeLabel(slide.activityType)} />
            <h2 className="sl-slide__title">{slide.title}</h2>
          </header>
          {preview ? (
            <div className="sl-slide__body sl-media">
              <MediaPoster type={slide.activityType} name={slide.title} />
            </div>
          ) : (
            <FitBody className="sl-slide__body">
              <PendingBody slide={slide} env={env} />
            </FitBody>
          )}
        </article>
      );

    case "end":
      return (
        <article className="sl-slide sl-slide--end">
          <div className="sl-end__main">
            <h2 className="sl-end__title">
              {slide.title.replace(/\?$/, "")}
              {slide.title.endsWith("?") && <span className="sl-accent">?</span>}
            </h2>
            <p className="sl-end__sub">Thanks for joining. The full course stays open in LearnHouse.</p>
          </div>
          {slide.recap.length > 0 && (
            <div className="sl-end__recap">
              <p className="sl-kicker">
                <span className="sl-kicker__text">Recap</span>
              </p>
              <ol>
                {slide.recap.map((name, i) => (
                  <li key={i}>
                    <span className="sl-end__num">{pad(i + 1)}</span>
                    {name}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </article>
      );
  }
}
