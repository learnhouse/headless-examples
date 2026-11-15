"use client";

import { Fragment, useState, type ReactNode } from "react";
import {
  type DocNode,
  type QuizQuestion,
  blockMediaUrl,
  docText,
  episodeAudioUrl,
  slugify,
} from "@/lib/api";

/**
 * Renders a LearnHouse dynamic lesson (TipTap JSON) as plain React.
 *
 * Every element carries an `lh-*` class and nothing else, so each demo
 * styles lessons its own way (see src/app/lesson.css for the neutral
 * base, driven by --lh-* CSS variables). Unknown node types render their
 * children, so new editor blocks degrade gracefully.
 */

export interface LessonContext {
  orgUuid: string;
  courseUuid: string;
  activityUuid: string;
}

export interface QuizOutcome {
  quizId: string;
  correct: number;
  total: number;
}

interface RenderOpts {
  ctx: LessonContext;
  onQuiz?: (outcome: QuizOutcome) => void;
  headingIds: Map<DocNode, string>;
}

export default function LessonContent({
  doc,
  ctx,
  onQuiz,
  className,
}: {
  doc: DocNode;
  ctx: LessonContext;
  onQuiz?: (outcome: QuizOutcome) => void;
  className?: string;
}) {
  const nodes = doc.content || [];
  const opts: RenderOpts = { ctx, onQuiz, headingIds: headingIdMap(nodes) };
  return (
    <div className={`lh-content${className ? ` ${className}` : ""}`}>
      {nodes.map((n, i) => (
        <Node key={i} node={n} opts={opts} />
      ))}
    </div>
  );
}

/** Render a slice of top-level nodes (e.g. one slide / section). */
export function LessonNodes({
  nodes,
  ctx,
  onQuiz,
}: {
  nodes: DocNode[];
  ctx: LessonContext;
  onQuiz?: (outcome: QuizOutcome) => void;
}) {
  const opts: RenderOpts = { ctx, onQuiz, headingIds: headingIdMap(nodes) };
  return (
    <>
      {nodes.map((n, i) => (
        <Node key={i} node={n} opts={opts} />
      ))}
    </>
  );
}

// Same id scheme as docHeadings() in lib/api.ts so tables of contents link up.
function headingIdMap(nodes: DocNode[]) {
  const ids = new Map<DocNode, string>();
  const seen = new Map<string, number>();
  for (const n of nodes) {
    if (n.type !== "heading") continue;
    const base = slugify(docText(n)) || "section";
    const k = seen.get(base) || 0;
    seen.set(base, k + 1);
    ids.set(n, k ? `${base}-${k}` : base);
  }
  return ids;
}

function Children({ node, opts }: { node: DocNode; opts: RenderOpts }) {
  return (
    <>
      {(node.content || []).map((c, i) => (
        <Node key={i} node={c} opts={opts} />
      ))}
    </>
  );
}

function Node({ node, opts }: { node: DocNode; opts: RenderOpts }): ReactNode {
  const a = node.attrs || {};
  switch (node.type) {
    case "text":
      return <Text node={node} />;
    case "paragraph":
      return node.content?.length ? (
        <p className="lh-p" style={alignStyle(a)}>
          <Children node={node} opts={opts} />
        </p>
      ) : null;
    case "heading": {
      const level = Math.min(Math.max(Number(a.level) || 2, 1), 4);
      const Tag = `h${level}` as "h1" | "h2" | "h3" | "h4";
      return (
        <Tag className={`lh-h lh-h${level}`} id={opts.headingIds.get(node)} style={alignStyle(a)}>
          <Children node={node} opts={opts} />
        </Tag>
      );
    }
    case "bulletList":
      return (
        <ul className="lh-ul">
          <Children node={node} opts={opts} />
        </ul>
      );
    case "orderedList":
      return (
        <ol className="lh-ol" start={a.start ?? 1}>
          <Children node={node} opts={opts} />
        </ol>
      );
    case "listItem":
      return (
        <li className="lh-li">
          <Children node={node} opts={opts} />
        </li>
      );
    case "blockquote":
      return (
        <blockquote className="lh-quote">
          <Children node={node} opts={opts} />
        </blockquote>
      );
    case "hardBreak":
      return <br />;
    case "horizontalRule":
      return <hr className="lh-hr" />;
    case "codeBlock":
      return <CodeBlock code={docText(node)} language={a.language} />;
    case "table":
      return (
        <div className="lh-table-wrap">
          <table className="lh-table">
            <tbody>
              <Children node={node} opts={opts} />
            </tbody>
          </table>
        </div>
      );
    case "tableRow":
      return (
        <tr>
          <Children node={node} opts={opts} />
        </tr>
      );
    case "tableHeader":
    case "tableCell": {
      const Cell = node.type === "tableHeader" ? "th" : "td";
      return (
        <Cell colSpan={a.colspan || 1} rowSpan={a.rowspan || 1}>
          <Children node={node} opts={opts} />
        </Cell>
      );
    }
    case "callout":
    case "calloutInfo":
    case "calloutWarning": {
      const kind =
        node.type === "calloutWarning" ? "warning" : node.type === "calloutInfo" ? "info" : a.type || "info";
      // Older callouts hold inline text directly; newer ones hold paragraphs.
      const inline = node.content?.every((c) => c.type === "text");
      return (
        <aside className={`lh-callout lh-callout--${kind}`} role="note">
          <span className="lh-callout__icon" aria-hidden="true">
            {kind === "warning" ? "!" : kind === "tip" ? "✦" : "i"}
          </span>
          <div className="lh-callout__body">
            {inline ? (
              <p className="lh-p">
                <Children node={node} opts={opts} />
              </p>
            ) : (
              <Children node={node} opts={opts} />
            )}
          </div>
        </aside>
      );
    }
    case "blockMathEquation":
      return (
        <div className="lh-math" role="math">
          {a.math_equation}
        </div>
      );
    case "blockQuiz":
      return (
        <Quiz
          quizId={a.quizId || opts.ctx.activityUuid}
          questions={(a.questions as QuizQuestion[]) || []}
          onDone={opts.onQuiz}
        />
      );
    case "flipcardGrid":
      return (
        <div className="lh-flipgrid" style={{ ["--lh-cols" as string]: a.columns || 3 }}>
          <Children node={node} opts={opts} />
        </div>
      );
    case "flipcard":
      return <Flipcard question={a.question} answer={a.answer} color={a.color} />;
    case "blockImage":
      return <ImageBlock attrs={a} ctx={opts.ctx} />;
    case "blockVideo":
      return <VideoBlock attrs={a} ctx={opts.ctx} />;
    case "blockAudio":
      return <AudioBlock attrs={a} ctx={opts.ctx} />;
    case "youtube":
      return <YouTube url={a.src || node.attrs?.uri} />;
    case "blockLibrary":
      return (
        <div className="lh-resource">
          <span className="lh-resource__kind">{a.resourceType || "Resource"}</span>
          <strong className="lh-resource__name">{a.snapshot?.name || "Interactive resource"}</strong>
          <span className="lh-resource__note">Interactive block: opens in LearnHouse.</span>
        </div>
      );
    default:
      return node.content ? <Children node={node} opts={opts} /> : null;
  }
}

/** TipTap's text-align extension stores alignment on the block. */
function alignStyle(attrs: Record<string, unknown>) {
  const align = attrs.textAlign;
  return align === "center" || align === "right" || align === "justify"
    ? { textAlign: align as "center" | "right" | "justify" }
    : undefined;
}

// Lesson links are author-written: only let through web and mail links,
// so a stored `javascript:` URL renders as plain text.
function safeHref(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const href = raw.trim();
  if (/^(https?:|mailto:)/i.test(href)) return href;
  if (/^(\/(?!\/)|#)/.test(href)) return href;
  return undefined;
}

function Text({ node }: { node: DocNode }) {
  let out: ReactNode = node.text;
  for (const m of node.marks || []) {
    switch (m.type) {
      case "bold":
        out = <strong>{out}</strong>;
        break;
      case "italic":
        out = <em>{out}</em>;
        break;
      case "underline":
        out = <u>{out}</u>;
        break;
      case "strike":
        out = <s>{out}</s>;
        break;
      case "code":
        out = <code className="lh-code-inline">{out}</code>;
        break;
      case "highlight":
        out = <mark className="lh-mark">{out}</mark>;
        break;
      case "link": {
        const href = safeHref(m.attrs?.href);
        if (href)
          out = (
            <a className="lh-link" href={href} target="_blank" rel="noopener noreferrer">
              {out}
            </a>
          );
        break;
      }
    }
  }
  return <Fragment>{out}</Fragment>;
}

function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="lh-code">
      <div className="lh-code__bar">
        <span className="lh-code__lang">{language || "code"}</span>
        <button
          type="button"
          className="lh-code__copy"
          onClick={() => {
            navigator.clipboard?.writeText(code).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* ───────────────────────── Quiz ───────────────────────── */

export function Quiz({
  quizId,
  questions,
  onDone,
}: {
  quizId: string;
  questions: QuizQuestion[];
  onDone?: (outcome: QuizOutcome) => void;
}) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [checked, setChecked] = useState(false);

  const isMulti = (q: QuizQuestion) => q.answers.filter((x) => x.correct).length > 1;
  const isRight = (q: QuizQuestion) => {
    const want = q.answers.filter((x) => x.correct).map((x) => x.answer_id).sort();
    const got = [...(picked[q.question_id] || [])].sort();
    return want.length === got.length && want.every((w, i) => w === got[i]);
  };
  const score = questions.filter(isRight).length;
  const allAnswered = questions.every((q) => (picked[q.question_id] || []).length > 0);

  const toggle = (q: QuizQuestion, answerId: string) => {
    if (checked) return;
    setPicked((p) => {
      const cur = p[q.question_id] || [];
      const next = isMulti(q)
        ? cur.includes(answerId)
          ? cur.filter((x) => x !== answerId)
          : [...cur, answerId]
        : [answerId];
      return { ...p, [q.question_id]: next };
    });
  };

  return (
    <section className={`lh-quiz${checked ? " is-checked" : ""}`} aria-label="Quiz">
      {questions.map((q, qi) => (
        <fieldset key={q.question_id} className="lh-quiz__q">
          <legend className="lh-quiz__question">
            <span className="lh-quiz__num">{qi + 1}</span>
            {q.question}
            {isMulti(q) && <span className="lh-quiz__hint">Select all that apply</span>}
          </legend>
          <div className="lh-quiz__answers">
            {q.answers.map((ans) => {
              const on = (picked[q.question_id] || []).includes(ans.answer_id);
              const state = checked
                ? ans.correct
                  ? "is-correct"
                  : on
                    ? "is-wrong"
                    : ""
                : on
                  ? "is-selected"
                  : "";
              return (
                <button
                  type="button"
                  key={ans.answer_id}
                  className={`lh-quiz__answer ${state}`}
                  aria-pressed={on}
                  onClick={() => toggle(q, ans.answer_id)}
                  disabled={checked}
                >
                  <span className="lh-quiz__mark" aria-hidden="true">
                    {checked && ans.correct ? "✓" : checked && on ? "✕" : ""}
                  </span>
                  {ans.answer}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="lh-quiz__footer">
        {checked ? (
          <>
            <span className="lh-quiz__score">
              {score} / {questions.length} correct
            </span>
            <button
              type="button"
              className="lh-quiz__btn lh-quiz__btn--ghost"
              onClick={() => {
                setPicked({});
                setChecked(false);
              }}
            >
              Try again
            </button>
          </>
        ) : (
          <button
            type="button"
            className="lh-quiz__btn"
            disabled={!allAnswered}
            onClick={() => {
              setChecked(true);
              onDone?.({ quizId, correct: score, total: questions.length });
            }}
          >
            Check answers
          </button>
        )}
      </div>
    </section>
  );
}

/* ───────────────────────── Flipcard ───────────────────────── */

export function Flipcard({
  question,
  answer,
  color,
}: {
  question: string;
  answer: string;
  color?: string;
}) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      className={`lh-flip lh-flip--${color || "default"}${flipped ? " is-flipped" : ""}`}
      onClick={() => setFlipped((f) => !f)}
      aria-label={flipped ? `Answer: ${answer}` : `Card: ${question}. Click to reveal.`}
    >
      <span className="lh-flip__inner">
        <span className="lh-flip__face lh-flip__front">{question}</span>
        <span className="lh-flip__face lh-flip__back">{answer}</span>
      </span>
    </button>
  );
}

/* ───────────────────────── Media ───────────────────────── */

/* eslint-disable @typescript-eslint/no-explicit-any */
function blockFile(attrs: Record<string, any>) {
  const obj = attrs.blockObject || {};
  const c = obj.content || {};
  if (!obj.block_uuid || !c.file_id) return null;
  return {
    blockUuid: obj.block_uuid as string,
    fileName: `${c.file_id}.${c.file_format}`,
    activityUuid: c.activity_uuid as string | undefined,
  };
}

function ImageBlock({ attrs, ctx }: { attrs: Record<string, any>; ctx: LessonContext }) {
  const f = blockFile(attrs);
  const src =
    attrs.unsplash_url ||
    (f &&
      blockMediaUrl(ctx.orgUuid, ctx.courseUuid, f.activityUuid || ctx.activityUuid, "imageBlock", f.blockUuid, f.fileName));
  if (!src) return null;
  return (
    <figure className={`lh-figure lh-figure--${attrs.alignment || "center"}`}>
      <img
        className="lh-img"
        src={src}
        alt={attrs.alt || ""}
        loading="lazy"
        style={attrs.size?.width ? { maxWidth: attrs.size.width } : undefined}
      />
      {attrs.unsplash_photographer_name && (
        <figcaption className="lh-caption">Photo: {attrs.unsplash_photographer_name}</figcaption>
      )}
    </figure>
  );
}

function VideoBlock({ attrs, ctx }: { attrs: Record<string, any>; ctx: LessonContext }) {
  const f = blockFile(attrs);
  if (!f) return null;
  return (
    <figure className="lh-figure">
      <video
        className="lh-video"
        controls
        preload="metadata"
        // #t=0.1 makes browsers paint a real first frame instead of black.
        src={`${blockMediaUrl(ctx.orgUuid, ctx.courseUuid, f.activityUuid || ctx.activityUuid, "videoBlock", f.blockUuid, f.fileName)}#t=0.1`}
      />
    </figure>
  );
}

function AudioBlock({ attrs, ctx }: { attrs: Record<string, any>; ctx: LessonContext }) {
  const obj = attrs.blockObject || {};
  let src: string | null = null;
  let title: string = obj.title || "Audio";
  if (obj.source_type === "episode" && obj.episode) {
    const e = obj.episode;
    src = episodeAudioUrl(ctx.orgUuid, e.podcast_uuid, e.episode_uuid, e.audio_file);
    title = e.title || title;
  } else {
    const f = blockFile(attrs);
    if (f)
      src = blockMediaUrl(ctx.orgUuid, ctx.courseUuid, f.activityUuid || ctx.activityUuid, "audioBlock", f.blockUuid, f.fileName);
  }
  if (!src) return null;
  return (
    <figure className="lh-audio">
      <figcaption className="lh-audio__title">{title}</figcaption>
      <audio controls preload="none" src={src} />
    </figure>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function youTubeEmbed(url: string | undefined): string | null {
  if (!url) return null;
  const m = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

export function YouTube({ url, title }: { url?: string; title?: string }) {
  const src = youTubeEmbed(url);
  if (!src) return null;
  return (
    <div className="lh-embed">
      <iframe
        src={src}
        title={title || "YouTube video"}
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}
