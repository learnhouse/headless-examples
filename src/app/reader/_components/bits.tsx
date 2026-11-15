"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/** Course thumbnail, or a typeset stand-in when a series has none. */
export function Cover({
  src,
  title,
  className = "",
  eager = false,
}: {
  src: string | null;
  title: string;
  className?: string;
  eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className={`rd-cover rd-cover--blank ${className}`} aria-hidden="true">
        <span>{title}</span>
      </div>
    );
  }
  return (
    <div className={`rd-cover ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading={eager ? "eager" : "lazy"} onError={() => setBroken(true)} />
    </div>
  );
}

/** True once the element has come within `margin` of the viewport. */
export function useSeen<T extends Element>(margin = "200px"): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      const t = setTimeout(() => setSeen(true), 0);
      return () => clearTimeout(t);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: margin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin, seen]);
  return [ref, seen];
}

/** Placeholder bar used in loading states. */
export function Skel({ w = "100%", h = "1em", className = "" }: { w?: string; h?: string; className?: string }) {
  return <span className={`rd-skel ${className}`} style={{ width: w, height: h }} aria-hidden="true" />;
}

export function Thin({ value, label }: { value: number; label: string }) {
  return (
    <span
      className="rd-meter"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <span className="rd-meter__fill" style={{ width: `${value}%` }} />
    </span>
  );
}
