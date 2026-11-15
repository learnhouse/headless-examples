/**
 * Orbit's progress ring: a track, an arc for progress and a small
 * "satellite" riding the end of the arc. Decorative; callers label it.
 */
export default function ProgressRing({
  percent,
  size = 44,
  stroke = 4,
  className,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const r = (size - stroke) / 2 - 1.5;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));
  const angle = (p / 100) * 2 * Math.PI - Math.PI / 2;
  const cx = size / 2 + r * Math.cos(angle);
  const cy = size / 2 + r * Math.sin(angle);
  return (
    <svg
      className={`ob-ring${p >= 100 ? " is-complete" : ""}${className ? ` ${className}` : ""}`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      focusable="false"
    >
      <circle className="ob-ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
      <circle
        className="ob-ring__arc"
        cx={size / 2}
        cy={size / 2}
        r={r}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${(p / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      {p > 0 && p < 100 && <circle className="ob-ring__sat" cx={cx} cy={cy} r={stroke * 0.85} />}
    </svg>
  );
}
