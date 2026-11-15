"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Focus, Narrow, TypeIcon, Wide } from "./icons";
import { PaletteSwitch } from "./shell";
import { TEXT_SIZES, usePrefs } from "./store";

/**
 * The "Aa" popover: text size, line width, page color and focus mode.
 * Non-modal; closes on Escape or a click outside and hands focus back.
 */
export function ReaderSettings({
  open,
  onOpenChange,
  onFocusMode,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFocusMode: () => void;
}) {
  const { prefs, setPref } = usePrefs();
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [announce, setAnnounce] = useState("");

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onOpenChange(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, onOpenChange]);

  const resize = (delta: number) => {
    const next = Math.min(Math.max(prefs.size + delta, 0), TEXT_SIZES.length - 1);
    setPref("size", next);
    setAnnounce(`Text size ${next + 1} of ${TEXT_SIZES.length}`);
  };

  return (
    <div className="rd-settings" ref={wrap}>
      <button
        ref={button}
        type="button"
        className={`rd-iconbtn${open ? " is-on" : ""}`}
        aria-expanded={open}
        aria-controls={id}
        aria-label="Reading settings"
        title="Reading settings"
        onClick={() => onOpenChange(!open)}
      >
        <TypeIcon size={20} />
      </button>

      {open && (
        <div id={id} className="rd-settings__panel" role="group" aria-label="Reading settings">
          <div className="rd-settings__row">
            <span className="rd-settings__label">Text size</span>
            <div className="rd-sizer">
              <button
                type="button"
                className="rd-sizer__btn rd-sizer__btn--small"
                onClick={() => resize(-1)}
                disabled={prefs.size === 0}
                aria-label="Smaller text"
              >
                A<span aria-hidden="true">−</span>
              </button>
              <span className="rd-sizer__steps" aria-hidden="true">
                {TEXT_SIZES.map((_, i) => (
                  <span key={i} className={i <= prefs.size ? "is-on" : ""} />
                ))}
              </span>
              <button
                type="button"
                className="rd-sizer__btn rd-sizer__btn--large"
                onClick={() => resize(1)}
                disabled={prefs.size === TEXT_SIZES.length - 1}
                aria-label="Larger text"
              >
                A<span aria-hidden="true">+</span>
              </button>
            </div>
            <span className="rd-sr" aria-live="polite">
              {announce}
            </span>
          </div>

          <div className="rd-settings__row">
            <span className="rd-settings__label" id={`${id}-width`}>
              Line width
            </span>
            <div className="rd-seg" role="radiogroup" aria-labelledby={`${id}-width`}>
              {(["narrow", "wide"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={prefs.measure === m}
                  className="rd-seg__btn"
                  onClick={() => setPref("measure", m)}
                >
                  {m === "narrow" ? <Narrow /> : <Wide />}
                  {m === "narrow" ? "Narrow" : "Wide"}
                </button>
              ))}
            </div>
          </div>

          <div className="rd-settings__row">
            <span className="rd-settings__label">Page</span>
            <PaletteSwitch />
          </div>

          <button
            type="button"
            className="rd-settings__focus"
            onClick={() => {
              onOpenChange(false);
              onFocusMode();
            }}
          >
            <Focus />
            <span>Focus mode</span>
            <kbd>F</kbd>
          </button>
          <p className="rd-settings__keys">
            <kbd>J</kbd> or <kbd>→</kbd> next essay · <kbd>K</kbd> or <kbd>←</kbd> previous
          </p>
        </div>
      )}
    </div>
  );
}
