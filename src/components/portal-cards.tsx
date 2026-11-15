"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import type { ThemeMeta } from "@/lib/themes";
import DemoIcon from "./demo-icon";

/**
 * One portal section: a row of mini cards that slides on its own (two
 * copies of the set, translated by half, so it loops seamlessly). It pauses
 * while pointed at or focused. Cards tilt toward the pointer; lingering on
 * one floats a peek above or below it, rendered outside the moving track
 * so the row's mask never clips it.
 */

function listOf(items: string[]) {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function tilt(e: PointerEvent<HTMLAnchorElement>) {
  if (e.pointerType !== "mouse") return;
  const r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  e.currentTarget.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`);
  e.currentTarget.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`);
}

function untilt(e: PointerEvent<HTMLAnchorElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}

interface PeekState {
  demo: ThemeMeta;
  rect: DOMRect;
}

const PEEK_W = 380;
const PEEK_DELAY = 420;

function Peek({ peek, hasPreview }: { peek: PeekState; hasPreview: boolean }) {
  const { demo, rect } = peek;
  const vw = window.innerWidth;
  const left = Math.min(Math.max(12, rect.left + rect.width / 2 - PEEK_W / 2), vw - PEEK_W - 12);
  // Prefer below the card; flip above when there isn't room.
  const below = window.innerHeight - rect.bottom > 360 || rect.top < 360;
  const style = below ? { left, top: rect.bottom + 12 } : { left, bottom: window.innerHeight - rect.top + 12 };
  return createPortal(
    <div className={`mp ${below ? "mp--below" : "mp--above"}`} style={style} role="tooltip">
      {hasPreview && (
        <span className="mp__shot">
          <Image src={`/previews/${demo.id}.jpg`} alt="" width={1440} height={900} sizes={`${PEEK_W}px`} />
        </span>
      )}
      <span className="mp__body">
        <span className="mp__title">
          <DemoIcon name={demo.icon} color={demo.color} size={20} />
          {demo.brandName}
          <span className="mp__kind">{demo.tagline}</span>
        </span>
        <span className="mp__text">{demo.blurb}</span>
        <span className="mp__meta">Built on {listOf(demo.features)}.</span>
      </span>
    </div>,
    document.body
  );
}

function Card({
  demo,
  hasPreview,
  clone,
  onPeek,
  onUnpeek,
}: {
  demo: ThemeMeta;
  hasPreview: boolean;
  clone: boolean;
  onPeek: (demo: ThemeMeta, el: HTMLElement, now?: boolean) => void;
  onUnpeek: () => void;
}) {
  return (
    <li className="mc-cell" aria-hidden={clone || undefined}>
      <Link
        href={`/${demo.id}`}
        className="mc"
        tabIndex={clone ? -1 : undefined}
        onPointerMove={tilt}
        onPointerEnter={(e) => e.pointerType === "mouse" && onPeek(demo, e.currentTarget)}
        onPointerLeave={(e) => {
          untilt(e);
          onUnpeek();
        }}
        onFocus={(e) => onPeek(demo, e.currentTarget, true)}
        onBlur={onUnpeek}
      >
        <span className="mc__thumb">
          {hasPreview ? (
            <Image src={`/previews/${demo.id}.jpg`} alt="" width={1440} height={900} sizes="280px" />
          ) : (
            <span className="mc__placeholder">
              <DemoIcon name={demo.icon} color={demo.color} size={44} />
            </span>
          )}
        </span>
        <span className="mc__label">
          <DemoIcon name={demo.icon} color={demo.color} />
          <span className="mc__name">{demo.brandName}</span>
          <span className="mc__kind">{demo.tagline}</span>
        </span>
      </Link>
    </li>
  );
}

export default function PortalRow({
  demos,
  previews,
  reverse = false,
  speed = 70,
}: {
  demos: ThemeMeta[];
  /** Demo ids that have a captured screenshot in public/previews. */
  previews: string[];
  reverse?: boolean;
  /** Seconds for one full loop. */
  speed?: number;
}) {
  const [peek, setPeek] = useState<PeekState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const has = (id: string) => previews.includes(id);

  const onPeek = useCallback((demo: ThemeMeta, el: HTMLElement, now = false) => {
    if (timer.current) clearTimeout(timer.current);
    const show = () => setPeek({ demo, rect: el.getBoundingClientRect() });
    if (now) show();
    else timer.current = setTimeout(show, PEEK_DELAY);
  }, []);

  const onUnpeek = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setPeek(null);
  }, []);

  // A scroll moves the card out from under the peek: close it.
  useEffect(() => {
    if (!peek) return;
    window.addEventListener("scroll", onUnpeek, { passive: true });
    return () => window.removeEventListener("scroll", onUnpeek);
  }, [peek, onUnpeek]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  return (
    <div className={`mr${reverse ? " mr--reverse" : ""}`} style={{ ["--mr-speed" as string]: `${speed}s` }}>
      <ul className="mr__track">
        {demos.map((d) => (
          <Card key={d.id} demo={d} hasPreview={has(d.id)} clone={false} onPeek={onPeek} onUnpeek={onUnpeek} />
        ))}
        {demos.map((d) => (
          <Card key={`${d.id}-clone`} demo={d} hasPreview={has(d.id)} clone onPeek={onPeek} onUnpeek={onUnpeek} />
        ))}
      </ul>
      {peek && <Peek peek={peek} hasPreview={has(peek.demo.id)} />}
    </div>
  );
}
