"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Gear, HandTap, House, SignOut, X } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { useProgress } from "@/lib/progress";

export const NS = "factory";
export const PLANT = "Halden Works";
export const STATION = "Plant 2 · Line 3 · Kiosk B";
export const PASS_MARK = 4;
export const CHECK_LENGTH = 5;

const IDLE_OPTIONS = [
  { seconds: 30, label: "30 sec" },
  { seconds: 60, label: "1 min" },
  { seconds: 120, label: "2 min" },
  { seconds: 0, label: "Off" },
];
const WARN_SECONDS = 10;

/* ───────────── today's date, read outside render ───────────── */

const noop = () => () => {};
export function useToday() {
  return useSyncExternalStore(
    noop,
    () => new Date().toISOString().slice(0, 10),
    () => ""
  );
}
export const checkKey = (day: string) => `safety:${day}`;

/* ───────────── kiosk session ───────────── */

interface Kiosk {
  end: () => void;
  openSettings: () => void;
}
const KioskContext = createContext<Kiosk | null>(null);
export function useKiosk() {
  const k = useContext(KioskContext);
  if (!k) throw new Error("useKiosk must be used inside FloorShell");
  return k;
}

export function useIdleSetting() {
  const { state, setExtra } = useProgress(NS);
  const raw = state.extra.idle;
  const idle = typeof raw === "number" && IDLE_OPTIONS.some((o) => o.seconds === raw) ? raw : 60;
  return { idle, setIdle: (s: number) => setExtra("idle", s) };
}

export default function FloorShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [started, setStarted] = useState(false);
  const [settings, setSettings] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const { idle } = useIdleSetting();
  const last = useRef(0);

  const end = useCallback(() => {
    setStarted(false);
    setSettings(false);
    setRemaining(null);
    router.push("/factory");
  }, [router]);

  const start = () => {
    last.current = Date.now();
    setStarted(true);
  };

  // Any touch, key or scroll counts as activity.
  useEffect(() => {
    if (!started) return;
    last.current = Date.now();
    const bump = () => {
      last.current = Date.now();
      setRemaining(null);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, bump));
  }, [started]);

  // Each route change is activity too.
  useEffect(() => {
    last.current = Date.now();
  }, [pathname]);

  useEffect(() => {
    if (!started || !idle) return;
    const t = setInterval(() => {
      const left = idle - Math.floor((Date.now() - last.current) / 1000);
      if (left <= 0) end();
      else setRemaining(left <= WARN_SECONDS ? left : null);
    }, 500);
    return () => clearInterval(t);
  }, [started, idle, end]);

  return (
    <KioskContext.Provider value={{ end, openSettings: () => setSettings(true) }}>
      <div className="fl-root">
        <a href="#main" className="fl-skip">
          Skip to content
        </a>
        {started ? children : <StartScreen onStart={start} />}
        {settings && <Settings onClose={() => setSettings(false)} />}
        {remaining !== null && (
          <div className="fl-idle" role="alertdialog" aria-modal="true" aria-labelledby="fl-idle-title">
            <div className="fl-idle__box">
              <p id="fl-idle-title" className="fl-idle__title">
                Still there?
              </p>
              <p className="fl-idle__count" aria-live="assertive">
                Back to the start screen in <strong>{remaining}</strong> s
              </p>
              <button
                type="button"
                className="fl-btn fl-btn--yellow fl-btn--xl"
                autoFocus
                onClick={() => {
                  last.current = Date.now();
                  setRemaining(null);
                }}
              >
                I&apos;m still here
              </button>
            </div>
          </div>
        )}
        {!started && <BackToDemos className="fl-demo-back" />}
      </div>
    </KioskContext.Provider>
  );
}

function StartScreen({ onStart }: { onStart: () => void }) {
  const today = useToday();
  const { state } = useProgress(NS);
  const check = today ? state.quizzes[checkKey(today)] : undefined;
  const passed = !!check && check.correct >= PASS_MARK;

  return (
    <main id="main" className="fl-start">
      <div className="fl-stripes" aria-hidden="true" />
      <div className="fl-start__body">
        <p className="fl-station">{STATION}</p>
        <h1 className="fl-start__title">
          <span>FLOOR</span> training kiosk
        </h1>
        <p className="fl-start__sub">{PLANT}. Safety check before every shift, training any time.</p>
        <button type="button" className="fl-tap" onClick={onStart}>
          <HandTap size={64} weight="bold" aria-hidden="true" />
          <span>Tap to start</span>
        </button>
        <p className={`fl-start__status${passed ? " is-ok" : ""}`}>
          {passed ? "Today's safety check: passed on this kiosk" : "Today's safety check: not done yet"}
        </p>
      </div>
      <div className="fl-stripes" aria-hidden="true" />
    </main>
  );
}

function Settings({ onClose }: { onClose: () => void }) {
  const { idle, setIdle } = useIdleSetting();
  return (
    <div className="fl-idle" role="dialog" aria-modal="true" aria-labelledby="fl-settings-title">
      <div className="fl-idle__box fl-settings">
        <button type="button" className="fl-icon-btn fl-settings__x" onClick={onClose} aria-label="Close settings" autoFocus>
          <X size={32} weight="bold" />
        </button>
        <h2 id="fl-settings-title" className="fl-idle__title">
          Kiosk settings
        </h2>
        <fieldset className="fl-field">
          <legend>Return to start screen when idle for</legend>
          <div className="fl-options">
            {IDLE_OPTIONS.map((o) => (
              <button
                key={o.seconds}
                type="button"
                className={`fl-option${idle === o.seconds ? " is-on" : ""}`}
                aria-pressed={idle === o.seconds}
                onClick={() => setIdle(o.seconds)}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="fl-hint">A warning shows {WARN_SECONDS} seconds before it resets. Off keeps the session open.</p>
        </fieldset>
        <button type="button" className="fl-btn fl-btn--yellow fl-btn--xl" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

export function KioskBar({ title, back }: { title: string; back?: { href: string; label: string } }) {
  const { end, openSettings } = useKiosk();
  return (
    <header className="fl-bar">
      <div className="fl-bar__left">
        {back ? (
          <Link href={back.href} className="fl-btn fl-btn--dark">
            <span aria-hidden="true">←</span> {back.label}
          </Link>
        ) : (
          <Link href="/factory" className="fl-btn fl-btn--dark" aria-label="Home">
            <House size={30} weight="bold" aria-hidden="true" />
          </Link>
        )}
        <span className="fl-bar__title">{title}</span>
      </div>
      <div className="fl-bar__right">
        <BackToDemos className="fl-demo-back fl-demo-back--bar" />
        <button type="button" className="fl-icon-btn" onClick={openSettings} aria-label="Kiosk settings">
          <Gear size={30} weight="bold" />
        </button>
        <button type="button" className="fl-btn fl-btn--dark" onClick={end}>
          <SignOut size={28} weight="bold" aria-hidden="true" /> <span className="fl-bar__label">End</span>
        </button>
      </div>
    </header>
  );
}

export function Notice({ kind = "loading", children }: { kind?: "loading" | "error"; children: ReactNode }) {
  return (
    <p className={`fl-notice fl-notice--${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}
