"use client";

import { type RefObject, useEffect, useRef } from "react";

/**
 * Shared, mutable signal the player writes from speech events. The
 * waveform is drawn from it: a word boundary kicks the level up and it
 * decays between words. It is not an analysis of the audio itself
 * (browsers don't expose speechSynthesis audio to the page).
 */
export interface WaveSignal {
  level: number;
  speaking: boolean;
  speaker: "host" | "guest";
  /** Bumped on every word, so a static (reduced motion) frame redraws. */
  tick: number;
}

const BAR = 4;
const GAP = 3;

export default function Waveform({
  signal,
  label,
}: {
  signal: RefObject<WaveSignal>;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const styles = getComputedStyle(canvas);
    const colors = {
      host: styles.getPropertyValue("--cr-host").trim() || "#ea580c",
      guest: styles.getPropertyValue("--cr-guest").trim() || "#7c2d12",
      idle: styles.getPropertyValue("--cr-idle").trim() || "#e7d8c9",
    };

    let width = 0;
    let height = 0;
    let bars: { v: number; who: "host" | "guest" | "idle" }[] = [];
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.ceil(width / (BAR + GAP));
      bars = Array.from({ length: n }, (_, i) => bars[bars.length - n + i] ?? { v: 0, who: "idle" as const });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const mid = height / 2;
      bars.forEach((b, i) => {
        const h = Math.max(2, b.v * (height - 8));
        ctx.fillStyle = colors[b.who];
        const x = i * (BAR + GAP);
        ctx.beginPath();
        ctx.roundRect(x, mid - h / 2, BAR, h, 2);
        ctx.fill();
      });
    };

    const sample = () => {
      const s = signal.current;
      const jitter = 0.55 + Math.random() * 0.45;
      const v = s.speaking ? Math.min(1, 0.12 + s.level * jitter) : 0.04;
      return { v, who: s.speaking ? s.speaker : ("idle" as const) };
    };

    let raf = 0;
    let last = 0;
    let lastTick = -1;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (reduce) {
        // No scrolling: redraw a still frame only when a word arrives.
        const s = signal.current;
        if (s.tick === lastTick) return;
        lastTick = s.tick;
        bars = bars.map((_, i) => {
          const v = s.speaking ? 0.15 + 0.6 * Math.abs(Math.sin(i * 0.7 + s.tick)) * s.level : 0.04;
          return { v, who: s.speaking ? s.speaker : "idle" };
        });
        draw();
        return;
      }
      if (t - last < 45) return;
      last = t;
      const s = signal.current;
      s.level *= 0.82;
      bars.push(sample());
      bars.shift();
      draw();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [signal]);

  return <canvas ref={canvasRef} className="cr-wave" role="img" aria-label={label} />;
}
