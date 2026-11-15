"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import BackToDemos from "@/components/back-to-demos";
import { PALETTES, usePrefs } from "./store";

/**
 * Wraps every reader page. The chosen palette is set on <html> so the
 * page background (and overscroll) follow it, and removed again when the
 * visitor leaves the demo.
 */
export function ReaderShell({ children }: { children: ReactNode }) {
  const { prefs } = usePrefs();

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-rd-palette", prefs.palette);
    return () => root.removeAttribute("data-rd-palette");
  }, [prefs.palette]);

  return <div className="rd">{children}</div>;
}

/** Three swatches: Paper / Sepia / Night. */
export function PaletteSwitch({ compact = false }: { compact?: boolean }) {
  const { prefs, setPref } = usePrefs();
  return (
    <div className={`rd-palettes${compact ? " rd-palettes--compact" : ""}`} role="radiogroup" aria-label="Page color">
      {PALETTES.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={prefs.palette === p.id}
          className={`rd-palette rd-palette--${p.id}`}
          onClick={() => setPref("palette", p.id)}
          title={p.label}
        >
          <span className="rd-palette__swatch" aria-hidden="true" />
          <span className={compact ? "rd-sr" : "rd-palette__label"}>{p.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Slim bar above the masthead / series cover. */
export function TopBar({ crumb }: { crumb?: { href: string; label: string } }) {
  return (
    <header className="rd-topbar">
      <div className="rd-topbar__left">
        <BackToDemos className="rd-back" />
        {crumb && (
          <Link href={crumb.href} className="rd-topbar__crumb">
            {crumb.label}
          </Link>
        )}
      </div>
      <PaletteSwitch compact />
    </header>
  );
}
