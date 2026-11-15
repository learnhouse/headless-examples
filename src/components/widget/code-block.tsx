"use client";

import { Check, Copy } from "@phosphor-icons/react";
import { useEffect, useState, type ReactNode } from "react";

/**
 * Tiny highlighter for the HTML / TSX snippets shown here: strings, tags,
 * attribute names, keywords and comments. Enough to make a snippet
 * readable, not a parser.
 */
const TOKEN =
  /(\/\/[^\n]*|<!--[\s\S]*?-->)|("[^"\n]*"|`[^`]*`|'[^'\n]*')|(<\/?[A-Za-z][\w.-]*|\/?>)|([A-Za-z-]+)(?==)|\b(import|from|export|default|function|const|return|await|null)\b/g;

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(code))) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "t" : m[4] ? "a" : "k";
    out.push(
      <span key={i++} className={`wg-tk-${cls}`}>
        {m[0]}
      </span>
    );
    last = m.index + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export function useCopy(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false)
    );
  };
  return [copied, copy];
}

export default function CodeBlock({
  code,
  label,
  wrap = false,
}: {
  code: string;
  label: string;
  /** Wrap long lines (URLs in HTML) instead of scrolling sideways. */
  wrap?: boolean;
}) {
  const [copied, copy] = useCopy();
  return (
    <div className="wg-code">
      <div className="wg-code__bar">
        <span className="wg-code__label">{label}</span>
        <button type="button" className="wg-code__copy" onClick={() => copy(code)}>
          {copied ? <Check size={14} weight="bold" /> : <Copy size={14} />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className={`wg-code__pre${wrap ? " wg-code__pre--wrap" : ""}`} tabIndex={0} aria-label={`${label} snippet`}>
        <code>{highlight(code)}</code>
      </pre>
    </div>
  );
}
