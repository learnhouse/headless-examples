"use client";

import { useEffect, useState } from "react";
import { useTheme } from "../theme-provider";

const MESSAGES: Record<string, string> = {
  kids: "Perfect score! You earned a star ⭐",
  retro: "> ALL ANSWERS CORRECT. +100 XP",
  luxe: "Impeccable.",
  vr: "Quiz complete",
  mobile: "All correct!",
  zine: "Perfect print run!",
  blueprint: "Spec met. All answers correct.",
  pixel: "STAGE CLEAR! ★★★",
  notebook: "Gold star!",
  swiss: "Correct.",
};

/**
 * Short burst shown when a learner aces a quiz. Increment `trigger` to
 * fire it. Each theme restyles .celebrate pieces in its own CSS.
 */
export default function Celebration({ trigger }: { trigger: number }) {
  const { theme } = useTheme();
  const [finished, setFinished] = useState(0);

  useEffect(() => {
    if (!trigger) return;
    const t = setTimeout(() => setFinished(trigger), 2600);
    return () => clearTimeout(t);
  }, [trigger]);

  if (!trigger || finished === trigger) return null;
  return (
    <div className="celebrate" key={trigger} role="status" aria-live="polite">
      <div className="celebrate__pieces" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            className="celebrate__piece"
            style={{
              ["--i" as string]: i,
              ["--x" as string]: `${((i * 37) % 100) - 50}vw`,
              ["--r" as string]: `${(i * 53) % 360}deg`,
            }}
          />
        ))}
      </div>
      <div className="celebrate__toast">{MESSAGES[theme] || "All correct!"}</div>
    </div>
  );
}
