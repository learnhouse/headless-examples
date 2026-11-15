"use client";

/**
 * Thin helpers over the browser's Web Speech API, shared by the voice
 * tutor and course radio demos. Speech comes from the voices installed in
 * the visitor's browser / operating system; nothing is generated remotely
 * by this app.
 */

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** True once mounted in a browser that has speechSynthesis. */
export function useTtsSupported(): boolean {
  return useSyncExternalStore(
    noop,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => false
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RecognitionCtor = new () => any;

export function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** True once mounted in a browser with (webkit)SpeechRecognition. */
export function useSttSupported(): boolean {
  return useSyncExternalStore(noop, () => !!recognitionCtor(), () => false);
}

/* ───────────── Voices ───────────── */

let voiceCache: SpeechSynthesisVoice[] = [];
let voiceKey = "";

function voiceSnapshot(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return voiceCache;
  const list = window.speechSynthesis.getVoices();
  const key = list.map((v) => v.voiceURI).join("|");
  if (key !== voiceKey) {
    voiceKey = key;
    voiceCache = sortVoices(list);
  }
  return voiceCache;
}

function subscribeVoices(cb: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return () => {};
  const synth = window.speechSynthesis;
  synth.addEventListener("voiceschanged", cb);
  // Some browsers fill the list a moment after load without an event.
  const t = setTimeout(cb, 400);
  return () => {
    synth.removeEventListener("voiceschanged", cb);
    clearTimeout(t);
  };
}

const EMPTY: SpeechSynthesisVoice[] = [];

/** Installed voices, English first, then local voices first. */
export function useVoices(): SpeechSynthesisVoice[] {
  return useSyncExternalStore(subscribeVoices, voiceSnapshot, () => EMPTY);
}

function sortVoices(list: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  const lang = (typeof navigator !== "undefined" && navigator.language) || "en-US";
  const base = lang.slice(0, 2);
  const rank = (v: SpeechSynthesisVoice) =>
    (v.lang === lang ? 0 : v.lang.startsWith(base) ? 1 : v.lang.startsWith("en") ? 2 : 3) * 2 +
    (v.localService ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

export function voiceLabel(v: SpeechSynthesisVoice): string {
  return `${v.name.replace(/\s*\(.*\)$/, "")} · ${v.lang}`;
}

/** First voice matching uri, else the browser default, else the first. */
export function findVoice(voices: SpeechSynthesisVoice[], uri: string | null): SpeechSynthesisVoice | null {
  return voices.find((v) => v.voiceURI === uri) || voices.find((v) => v.default) || voices[0] || null;
}

/* ───────────── Speaking ───────────── */

export interface SpeakOptions {
  voice?: SpeechSynthesisVoice | null;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  /** Word boundary: character index into the text. */
  onWord?: (charIndex: number, charLength: number) => void;
  onEnd?: () => void;
}

/**
 * Speak one piece of text. Returns a cancel function. Cancelling never
 * fires onEnd, which keeps "stop" from being mistaken for "finished".
 */
export function speak(text: string, opts: SpeakOptions = {}): () => void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    opts.onEnd?.();
    return () => {};
  }
  const synth = window.speechSynthesis;
  let live = true;
  const u = new SpeechSynthesisUtterance(text);
  if (opts.voice) {
    u.voice = opts.voice;
    u.lang = opts.voice.lang;
  }
  u.rate = opts.rate ?? 1;
  u.pitch = opts.pitch ?? 1;
  u.onstart = () => live && opts.onStart?.();
  u.onboundary = (e) => {
    if (live && e.name !== "sentence") opts.onWord?.(e.charIndex, e.charLength || 0);
  };
  const finish = () => {
    if (!live) return;
    live = false;
    opts.onEnd?.();
  };
  u.onend = finish;
  u.onerror = (e) => {
    // "interrupted"/"canceled" come from our own cancel(); anything else
    // (no voice, synthesis failed) moves on so playback doesn't hang.
    if (e.error !== "interrupted" && e.error !== "canceled") finish();
  };
  synth.cancel();
  synth.speak(u);
  return () => {
    if (!live) return;
    live = false;
    synth.cancel();
  };
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** Rough spoken length in seconds at a given rate (about 165 wpm at 1×). */
export function spokenSeconds(text: string, rate = 1): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return (words / 165) * 60 / rate;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
