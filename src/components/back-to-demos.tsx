"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/**
 * Floating "All demos" pill that returns to the portal. Style: .demo-back
 * Hidden when the demo is framed (the docs show demos in an iframe with their
 * own back link), where it would only cover the demo's header.
 */
const noop = () => () => {};

function isFramed() {
  try {
    return window.self !== window.top;
  } catch {
    return true; // cross-origin parent
  }
}

export default function BackToDemos({ className }: { className?: string }) {
  const framed = useSyncExternalStore(noop, isFramed, () => false);
  if (framed) return null;
  return (
    <Link href="/" className={`demo-back${className ? ` ${className}` : ""}`}>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      <span>All demos</span>
    </Link>
  );
}
