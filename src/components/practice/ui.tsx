import Link from "next/link";
import type { ReactNode } from "react";
import { BOX_COUNT } from "./leitner";

/* ───────────────────────── Icons ───────────────────────── */

type IconProps = { size?: number; className?: string };

function Svg({ size = 16, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

export const Icon = {
  Flame: (p: IconProps) => (
    <Svg {...p}>
      <path d="M12 22c4 0 7-2.7 7-6.8 0-3.2-2-5.6-3.6-7.3-.5 1.9-1.6 3.1-2.9 3.6.3-3.4-1-6.7-4-8.5.3 3.3-1.2 5.2-2.7 7C4.6 11.4 5 13.4 5 15.2 5 19.3 8 22 12 22Z" />
    </Svg>
  ),
  Check: (p: IconProps) => (
    <Svg {...p}>
      <polyline points="20 6 9 17 4 12" />
    </Svg>
  ),
  X: (p: IconProps) => (
    <Svg {...p}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </Svg>
  ),
  Clock: (p: IconProps) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 14" />
    </Svg>
  ),
  Arrow: (p: IconProps) => (
    <Svg {...p}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </Svg>
  ),
  ArrowLeft: (p: IconProps) => (
    <Svg {...p}>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="11 18 5 12 11 6" />
    </Svg>
  ),
  Book: (p: IconProps) => (
    <Svg {...p}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
    </Svg>
  ),
  Flip: (p: IconProps) => (
    <Svg {...p}>
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <polyline points="21 3 21 8 16 8" />
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <polyline points="3 21 3 16 8 16" />
    </Svg>
  ),
  Stack: (p: IconProps) => (
    <Svg {...p}>
      <rect x="3" y="7" width="14" height="14" rx="2" />
      <path d="M7 3h12a2 2 0 0 1 2 2v12" />
    </Svg>
  ),
  Up: (p: IconProps) => (
    <Svg {...p}>
      <line x1="12" y1="19" x2="12" y2="5" />
      <polyline points="6 11 12 5 18 11" />
    </Svg>
  ),
  Down: (p: IconProps) => (
    <Svg {...p}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <polyline points="6 13 12 19 18 13" />
    </Svg>
  ),
  Retry: (p: IconProps) => (
    <Svg {...p}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <polyline points="3 3 3 8 8 8" />
    </Svg>
  ),
};

/* ───────────────────────── Brand ───────────────────────── */

export function Mark({ size = 22 }: { size?: number }) {
  // Three stacked boxes, the top one filled: a Leitner stack.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3" y="14" width="18" height="6" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="5" y="8.5" width="14" height="4" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="7" y="3" width="10" height="4" rx="1.5" fill="var(--pr-accent)" />
    </svg>
  );
}

export function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="pr-top">
      <Link href="/practice" className="pr-brand" aria-label="Drill, all decks">
        <Mark />
        <span>Drill</span>
      </Link>
      <div className="pr-top__right">{children}</div>
    </header>
  );
}

/* ───────────────────────── Box meter ───────────────────────── */

/** Five bars, one per Leitner box, height = share of items in that box. */
export function BoxMeter({
  counts,
  total,
  size = "sm",
  labelled = false,
}: {
  /** counts[0] = new, counts[1..5] = boxes */
  counts: number[];
  total: number;
  size?: "sm" | "lg";
  labelled?: boolean;
}) {
  const max = Math.max(1, ...counts.slice(1));
  const label = counts
    .slice(1)
    .map((n, i) => `box ${i + 1}: ${n}`)
    .join(", ");
  return (
    <div
      className={`pr-meter pr-meter--${size}`}
      role="img"
      aria-label={`${total} items. New: ${counts[0]}, ${label}`}
    >
      {Array.from({ length: BOX_COUNT }, (_, i) => {
        const n = counts[i + 1] || 0;
        return (
          <div key={i} className="pr-meter__col">
            <div className="pr-meter__track">
              <div
                className={`pr-meter__bar${i >= 3 ? " is-mastered" : ""}`}
                style={{ height: n ? `${Math.max(10, (n / max) * 100)}%` : 0 }}
              />
            </div>
            {labelled && (
              <span className="pr-meter__label">
                <span className="pr-meter__n">{n}</span>
                <span className="pr-meter__box">Box {i + 1}</span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ───────────────────────── Ring ───────────────────────── */

export function Ring({ value, size = 168 }: { value: number; size?: number }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <svg
      className="pr-ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${Math.round(pct * 100)}% correct`}
    >
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--pr-line)" strokeWidth={stroke} />
      <circle
        className="pr-ring__value"
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--pr-accent)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ ["--pr-ring-c" as string]: c }}
      />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="pr-ring__text">
        {Math.round(pct * 100)}
        <tspan className="pr-ring__pct" dx="2">
          %
        </tspan>
      </text>
    </svg>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="pr-kbd">{children}</kbd>;
}

export function KindTag({ kind }: { kind: "quiz" | "card" | "recall" }) {
  const label = kind === "quiz" ? "Quiz" : kind === "card" ? "Flashcard" : "Recall";
  return <span className={`pr-tag pr-tag--${kind}`}>{label}</span>;
}
