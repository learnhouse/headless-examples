"use client";

import { useEffect, useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { type Slide } from "./deck";
import { type Clock, formatClock } from "./clock";
import { ScaledStage, SlideView, type SlideEnv } from "./stage";
import { IconClose, IconPause, IconPlay, IconReset } from "./icons";

/* ───────────────────────── Modal shell ───────────────────────── */

/** Dialog with a focus trap that hands focus back when it closes. */
function Dialog({
  label,
  className,
  onClose,
  initialFocus,
  children,
}: {
  label: string;
  className?: string;
  onClose: () => void;
  initialFocus?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const target = (initialFocus && el?.querySelector<HTMLElement>(initialFocus)) || el;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
    return () => prev?.focus?.({ preventScroll: true });
  }, [initialFocus]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !ref.current) return;
    const items = ref.current.querySelectorAll<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])");
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      ref={ref}
      className={`sl-overlay${className ? ` ${className}` : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}

/* ───────────────────────── Overview ───────────────────────── */

interface Group {
  label: string;
  part: number | null;
  items: { slide: Slide; index: number }[];
}

function groupSlides(slides: Slide[]): Group[] {
  const groups: Group[] = [];
  slides.forEach((slide, index) => {
    const last = groups[groups.length - 1];
    const part = slide.chapterIndex >= 0 ? slide.chapterIndex + 1 : null;
    if (last && last.part === part && last.label === slide.chapterName) {
      last.items.push({ slide, index });
    } else {
      groups.push({ label: slide.chapterName, part, items: [{ slide, index }] });
    }
  });
  return groups;
}

export function Overview({
  slides,
  current,
  env,
  onJump,
  onClose,
}: {
  slides: Slide[];
  current: number;
  env: SlideEnv;
  onJump: (i: number) => void;
  onClose: () => void;
}) {
  const groups = groupSlides(slides);
  return (
    <Dialog label="All slides" className="sl-overview" onClose={onClose} initialFocus=".sl-thumb.is-current">
      <header className="sl-overlay__head">
        <div>
          <h2 className="sl-overlay__title">Overview</h2>
          <p className="sl-overlay__sub sl-mono">
            {slides.length} slides · {groups.filter((g) => g.part).length} parts
          </p>
        </div>
        <button type="button" className="sl-icon-btn" onClick={onClose} aria-label="Close overview">
          <IconClose />
        </button>
      </header>
      <div className="sl-overview__scroll">
        {groups.map((group, gi) => (
          <section key={gi} className="sl-overview__group" aria-label={group.label}>
            <h3 className="sl-overview__label">
              {group.part && <span className="sl-mono sl-accent">Part {group.part}</span>}
              <span>{group.label}</span>
            </h3>
            <ol className="sl-overview__grid">
              {group.items.map(({ slide, index }) => (
                <li key={slide.key} className="sl-overview__cell">
                  <button
                    type="button"
                    className={`sl-thumb${index === current ? " is-current" : ""}`}
                    aria-current={index === current ? "true" : undefined}
                    aria-label={`Slide ${index + 1}: ${slide.title}`}
                    onClick={() => onJump(index)}
                  >
                    <ScaledStage className="sl-thumb__frame">
                      <div inert className="sl-thumb__slide">
                        <SlideView slide={slide} env={env} preview />
                      </div>
                    </ScaledStage>
                    <span className="sl-thumb__meta">
                      <span className="sl-thumb__num sl-mono">{String(index + 1).padStart(2, "0")}</span>
                      <span className="sl-thumb__title">{slide.title}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

/* ───────────────────────── Shortcuts ───────────────────────── */

const SHORTCUTS: [string[], string][] = [
  [["→", "Space", "PgDn"], "Next slide"],
  [["←", "PgUp"], "Previous slide"],
  [["Home", "End"], "First / last slide"],
  [["12", "Enter"], "Jump to slide 12"],
  [["F"], "Fullscreen"],
  [["O"], "Overview of every slide"],
  [["S"], "Speaker view with notes and timer"],
  [["?"], "This list"],
  [["Esc"], "Close overlays"],
];

export function Shortcuts({ onClose }: { onClose: () => void }) {
  return (
    <Dialog label="Keyboard shortcuts" className="sl-help" onClose={onClose} initialFocus=".sl-icon-btn">
      <div className="sl-help__card">
        <header className="sl-overlay__head">
          <h2 className="sl-overlay__title">Keyboard</h2>
          <button type="button" className="sl-icon-btn" onClick={onClose} aria-label="Close shortcuts">
            <IconClose />
          </button>
        </header>
        <dl className="sl-help__list">
          {SHORTCUTS.map(([keys, label]) => (
            <div key={label} className="sl-help__row">
              <dt>
                {keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
        <p className="sl-help__foot">On a phone or tablet, swipe left and right.</p>
      </div>
    </Dialog>
  );
}

/* ───────────────────────── Speaker view ───────────────────────── */

function SpeakerTimer({ clock }: { clock: Clock }) {
  const { secs, running } = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getSnapshot);
  return (
    <div className="sl-timer">
      <span className="sl-speaker__label">Elapsed</span>
      <span className={`sl-timer__value sl-mono${running ? "" : " is-paused"}`} role="timer" aria-live="off">
        {formatClock(secs)}
      </span>
      <div className="sl-timer__actions">
        <button
          type="button"
          className="sl-icon-btn"
          onClick={() => clock.toggle()}
          aria-label={running ? "Pause timer" : "Resume timer"}
        >
          {running ? <IconPause /> : <IconPlay />}
        </button>
        <button type="button" className="sl-icon-btn" onClick={() => clock.reset()} aria-label="Reset timer">
          <IconReset />
        </button>
      </div>
    </div>
  );
}

export function SpeakerView({
  slides,
  index,
  env,
  clock,
}: {
  slides: Slide[];
  index: number;
  env: SlideEnv;
  clock: Clock;
}) {
  const slide = slides[index];
  const next = slides[index + 1];
  return (
    <div className="sl-speaker">
      <section className="sl-speaker__current" aria-label="Current slide">
        <p className="sl-speaker__label">
          Now <span className="sl-mono">{index + 1}</span>
          <span className="sl-speaker__of sl-mono">/ {slides.length}</span>
        </p>
        <ScaledStage className="sl-speaker__stage" label={`Slide ${index + 1}: ${slide.title}`}>
          <div key={slide.key} className="sl-anim">
            <SlideView slide={slide} env={env} />
          </div>
        </ScaledStage>
      </section>

      <aside className="sl-speaker__side" aria-label="Presenter tools">
        <div className="sl-speaker__next">
          <p className="sl-speaker__label">Next</p>
          {next ? (
            <ScaledStage className="sl-speaker__preview">
              <div inert>
                <SlideView slide={next} env={env} preview />
              </div>
            </ScaledStage>
          ) : (
            <div className="sl-speaker__end">End of deck</div>
          )}
        </div>

        <SpeakerTimer clock={clock} />

        <div className="sl-notes">
          <p className="sl-speaker__label">Notes</p>
          <div className="sl-notes__body" tabIndex={0} aria-label="Speaker notes">
            <p className="sl-notes__text">{slide.notes}</p>
            {slide.source && (
              <p className="sl-notes__source">
                Source: <span>{slide.source}</span>
              </p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
