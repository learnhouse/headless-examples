"use client";

import Link from "next/link";
import { useEffect, useId, type ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";
import { useProgress } from "@/lib/progress";

export const NS = "civic";
export const CITY = "City of Harbor Vale";

export type TextSize = "standard" | "large" | "largest";
export type Contrast = "standard" | "high";

const SIZES: { id: TextSize; label: string; sample: string }[] = [
  { id: "standard", label: "Standard text size", sample: "A" },
  { id: "large", label: "Large text size", sample: "A" },
  { id: "largest", label: "Largest text size", sample: "A" },
];

/** Reading preferences, remembered on this device. */
export function usePrefs() {
  const { state, setExtra } = useProgress(NS);
  const size = (["standard", "large", "largest"] as const).includes(state.extra.size as TextSize)
    ? (state.extra.size as TextSize)
    : "standard";
  const contrast: Contrast = state.extra.contrast === "high" ? "high" : "standard";
  return {
    size,
    contrast,
    setSize: (s: TextSize) => setExtra("size", s),
    setContrast: (c: Contrast) => setExtra("contrast", c),
  };
}

export function Seal({ size = 56 }: { size?: number }) {
  const ring = useId();
  return (
    <svg className="cl-seal" width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`Seal of the ${CITY} (fictional)`}>
      <defs>
        <path id={ring} d="M60 60m-45 0a45 45 0 1 1 90 0a45 45 0 1 1-90 0" />
      </defs>
      <circle cx="60" cy="60" r="58" className="cl-seal__outer" />
      <circle cx="60" cy="60" r="53" className="cl-seal__line" />
      <circle cx="60" cy="60" r="35" className="cl-seal__line" />
      <text className="cl-seal__text">
        <textPath href={`#${ring}`} startOffset="0">
          CITY OF HARBOR VALE · EST. 1871 · CITY OF HARBOR VALE ·
        </textPath>
      </text>
      <g className="cl-seal__art">
        {/* lighthouse on a headland, over two waves */}
        <path d="M54 76 56.5 46h7L66 76Z" />
        <path d="M53 46h14l-2-5H55Z" />
        <rect x="56" y="36" width="8" height="5" />
        <path d="M60 30l5 6H55Z" />
        <path d="M39 76c6-6 12-8 21-8s15 2 21 8Z" />
        <path className="cl-seal__wave" d="M34 82c4 3 8 3 13 0s9-3 13 0 8 3 13 0 9-3 13 0" />
        <path className="cl-seal__wave" d="M38 88c4 3 7 3 11 0s7-3 11 0 7 3 11 0 7-3 11 0" />
      </g>
    </svg>
  );
}

export default function CivicShell({ children }: { children: ReactNode }) {
  const { size, contrast, setSize, setContrast } = usePrefs();

  // Preferences live on <html> so the page background and rem sizes follow.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-cl-size", size);
    root.setAttribute("data-cl-contrast", contrast);
    return () => {
      root.removeAttribute("data-cl-size");
      root.removeAttribute("data-cl-contrast");
    };
  }, [size, contrast]);

  return (
    <div className="cl-root">
      <a href="#main" className="cl-skip">
        Skip to main content
      </a>
      <div className="cl-banner">
        <div className="cl-wrap">
          <span className="cl-banner__flag" aria-hidden="true" />A demo training site for the fictional {CITY}. Not a
          real government service.
        </div>
      </div>

      <header className="cl-header">
        <div className="cl-wrap cl-header__inner">
          <Link href="/civic" className="cl-logo">
            <Seal />
            <span>
              <span className="cl-logo__name">CityLearn</span>
              <span className="cl-logo__city">{CITY}</span>
            </span>
          </Link>

          <section className="cl-prefs" aria-label="Reading settings">
            <fieldset className="cl-pref">
              <legend>Text size</legend>
              <div className="cl-seg">
                {SIZES.map((s) => (
                  <label key={s.id} className={`cl-seg__opt cl-seg__opt--${s.id}`}>
                    <input
                      type="radio"
                      name="cl-size"
                      value={s.id}
                      checked={size === s.id}
                      onChange={() => setSize(s.id)}
                    />
                    <span aria-hidden="true">{s.sample}</span>
                    <span className="cl-sr">{s.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="cl-pref">
              <span className="cl-pref__label" id="cl-contrast-label">
                High contrast
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={contrast === "high"}
                aria-labelledby="cl-contrast-label"
                className="cl-switch"
                onClick={() => setContrast(contrast === "high" ? "standard" : "high")}
              >
                <span className="cl-switch__track" aria-hidden="true">
                  <span className="cl-switch__thumb" />
                </span>
                <span className="cl-switch__state">{contrast === "high" ? "On" : "Off"}</span>
              </button>
            </div>
          </section>
        </div>
      </header>

      {children}

      <footer className="cl-footer">
        <div className="cl-wrap cl-footer__inner">
          <Seal size={44} />
          <div>
            <p>
              <strong>CityLearn</strong> is free training from the {CITY} for residents, volunteers and city staff.
            </p>
            <p>
              Built to meet WCAG 2.2 AA, with AAA contrast for text. Your progress and settings stay on this device.
            </p>
          </div>
        </div>
      </footer>
      <BackToDemos className="cl-demo-back" />
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="cl-crumbs">
      <ol>
        {items.map((it, i) => (
          <li key={i}>
            {it.href ? (
              <Link href={it.href}>{it.label}</Link>
            ) : (
              <span aria-current="page">{it.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Status({ kind = "loading", children }: { kind?: "loading" | "error"; children: ReactNode }) {
  return (
    <div className={`cl-status cl-status--${kind}`} role={kind === "error" ? "alert" : "status"}>
      {kind === "error" && <strong>There is a problem. </strong>}
      {children}
    </div>
  );
}
