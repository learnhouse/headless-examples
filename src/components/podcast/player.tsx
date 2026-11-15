"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CaretLeft, Pause, Play, Quotes, SkipBack, SkipForward, SpeakerSimpleSlash } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { useCorpus } from "@/components/ask/kit/corpus";
import {
  findVoice,
  formatClock,
  speak,
  stopSpeaking,
  useTtsSupported,
  useVoices,
  voiceLabel,
} from "@/components/ask/kit/speech";
import { getThumbnailUrl } from "@/lib/api";
import { useCourses } from "@/lib/client";
import { type Show, buildShow } from "./show";
import Waveform, { type WaveSignal } from "./waveform";

const RATES = [0.9, 1, 1.15, 1.3];

export default function RadioPlayer({ courseUuid }: { courseUuid: string }) {
  const ids = useMemo(() => [courseUuid], [courseUuid]);
  const corpus = useCorpus(ids);
  const { data: catalog } = useCourses();
  const course = corpus.courses[0];
  const show = useMemo<Show | null>(() => (course ? buildShow(course) : null), [course]);

  const tts = useTtsSupported();
  const voices = useVoices();
  const [hostUri, setHostUri] = useState<string | null>(null);
  const [guestUri, setGuestUri] = useState<string | null>(null);
  const [rateIdx, setRateIdx] = useState(1);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [ended, setEnded] = useState(false);

  const hostVoice = findVoice(voices, hostUri);
  // Default guest: the first voice with a different name from the host's.
  const guestVoice =
    voices.find((v) => v.voiceURI === guestUri) ??
    voices.find((v) => v.lang.slice(0, 2) === hostVoice?.lang.slice(0, 2) && v.name !== hostVoice?.name) ??
    hostVoice;
  const sameVoice = !!hostVoice && hostVoice === guestVoice;
  const rate = RATES[rateIdx];

  const wave = useRef<WaveSignal>({ level: 0, speaking: false, speaker: "host", tick: 0 });
  const transcriptRef = useRef<HTMLOListElement>(null);

  const current = show?.steps[step] ?? null;
  const segIdx = current?.segment ?? 0;

  useEffect(() => {
    if (!playing || !tts || !show) return;
    const s = show.steps[step];
    if (!s) return;
    const voice = s.speaker === "host" ? hostVoice : guestVoice;
    // With one voice installed, pitch tells the two speakers apart.
    const pitch = sameVoice ? (s.speaker === "host" ? 1.15 : 0.85) : 1;
    const signal = wave.current;
    return speak(s.text, {
      voice,
      rate,
      pitch,
      onStart: () => {
        signal.speaking = true;
        signal.speaker = s.speaker;
        signal.level = 0.6;
        signal.tick += 1;
      },
      onWord: (i, len) => {
        const w = len || (s.text.slice(i).match(/^\S+/)?.[0].length ?? 3);
        signal.speaking = true;
        signal.speaker = s.speaker;
        signal.level = Math.min(1, 0.45 + w / 12);
        signal.tick += 1;
      },
      onEnd: () => {
        signal.speaking = false;
        signal.tick += 1;
        if (step + 1 < show.steps.length) setStep(step + 1);
        else {
          setPlaying(false);
          setEnded(true);
        }
      },
    });
  }, [playing, tts, show, step, nonce, hostVoice, guestVoice, sameVoice, rate]);

  useEffect(() => {
    if (!playing) {
      wave.current.speaking = false;
      wave.current.tick += 1;
    }
  }, [playing]);

  useEffect(() => () => stopSpeaking(), []);

  // Keep the current line in view inside the transcript panel only.
  useEffect(() => {
    const box = transcriptRef.current;
    const el = box?.querySelector<HTMLElement>(".is-current-line");
    if (!box || !el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.offsetTop - box.offsetTop - box.clientHeight / 3;
    box.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  }, [step]);

  const seekSegment = useCallback(
    (i: number) => {
      if (!show) return;
      const target = Math.min(Math.max(i, 0), show.segments.length - 1);
      setStep(show.segmentStart[target]);
      setEnded(false);
      setNonce((n) => n + 1);
    },
    [show]
  );

  const toggle = () => {
    if (ended) {
      setStep(0);
      setEnded(false);
    }
    setPlaying((p) => !p);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, select, textarea, button, a")) return;
      if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "ArrowRight") seekSegment(segIdx + 1);
      else if (e.key === "ArrowLeft") seekSegment(segIdx - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seekSegment, segIdx]);

  if (corpus.error) {
    return (
      <Frame>
        <div className="cr-state">
          <p>Couldn&apos;t load this course: {corpus.error}</p>
          <Link href="/podcast" className="cr-btn">
            Back to shows
          </Link>
        </div>
      </Frame>
    );
  }
  if (!course || !show) {
    return (
      <Frame>
        <div className="cr-state" role="status">
          <span className="cr-loader" aria-hidden="true" />
          <p>Writing the running order from the lessons…</p>
        </div>
      </Frame>
    );
  }

  const thumb = catalog
    ? getThumbnailUrl(catalog.orgUuid, course.course.course_uuid, course.course.thumbnail_image)
    : null;
  const elapsed = (current?.at ?? 0) / rate;
  const total = show.total / rate;
  const seg = show.segments[segIdx];

  // Chapter list: chapters → lessons, each pointing at its first segment.
  const chapters = course.course.chapters.map((ch, ci) => ({
    name: ch.name,
    lessons: course.lessons
      .filter((l) => l.chapterIndex === ci)
      .map((l) => ({ name: l.name, uuid: l.activityUuid, first: show.segments.findIndex((s) => s.lessonUuid === l.activityUuid) }))
      .filter((l) => l.first >= 0),
  }));

  return (
    <Frame>
      <main id="main" className="cr-main">
        <Link href="/podcast" className="cr-crumb">
          <CaretLeft aria-hidden="true" /> All shows
        </Link>

        <section className="cr-deck" aria-label="Now playing">
          <div className="cr-cover">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {thumb ? <img src={thumb} alt="" /> : <span className="cr-cover__blank" />}
            <span className="cr-cover__badge">On air</span>
          </div>
          <div className="cr-deck__body">
            <p className="cr-eyebrow">
              Course radio · {show.segments.length} segments · about {formatClock(total)}
            </p>
            <h1 className="cr-title">{course.course.name}</h1>
            <p className="cr-now">
              <span className={`cr-who cr-who--${current?.speaker ?? "host"}`}>
                {current?.speaker === "guest" ? "Guest" : "Host"}
              </span>
              <span className="cr-now__seg">
                {seg.lessonName !== course.course.name ? `${seg.lessonName} · ` : ""}
                {seg.label}
              </span>
            </p>

            <Waveform
              signal={wave}
              label={playing ? `Waveform: ${current?.speaker} speaking` : "Waveform: paused"}
            />

            <div className="cr-controls">
              <button type="button" className="cr-icon" onClick={() => seekSegment(segIdx - 1)} aria-label="Previous segment">
                <SkipBack weight="fill" />
              </button>
              <button type="button" className="cr-play" onClick={toggle} disabled={!tts} aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
              </button>
              <button type="button" className="cr-icon" onClick={() => seekSegment(segIdx + 1)} aria-label="Next segment">
                <SkipForward weight="fill" />
              </button>
              <span className="cr-clock">
                {formatClock(elapsed)} <span>/ {formatClock(total)}</span>
              </span>
            </div>

            <div className="cr-track" role="group" aria-label="Seek by segment">
              {show.segments.map((s, i) => {
                const start = show.steps[show.segmentStart[i]]?.at ?? 0;
                const end = show.steps[show.segmentStart[i + 1]]?.at ?? show.total;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`cr-track__seg${i < segIdx ? " is-past" : ""}${i === segIdx ? " is-current" : ""}${
                      s.label === "Introduction" ? " is-lesson" : ""
                    }`}
                    style={{ flexGrow: Math.max(end - start, 1) }}
                    onClick={() => seekSegment(i)}
                    aria-label={`${s.lessonName}: ${s.label}`}
                    title={`${s.lessonName}: ${s.label}`}
                  />
                );
              })}
            </div>

            {!tts ? (
              <p className="cr-note">
                <SpeakerSimpleSlash aria-hidden="true" /> Your browser can&apos;t read aloud, so the show can&apos;t play
                here. The full transcript is below.
              </p>
            ) : (
              <div className="cr-voices">
                <label>
                  <span>Host voice</span>
                  <select value={hostVoice?.voiceURI ?? ""} onChange={(e) => setHostUri(e.target.value)} disabled={!voices.length}>
                    {!voices.length && <option value="">Browser default</option>}
                    {voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {voiceLabel(v)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Guest voice</span>
                  <select value={guestVoice?.voiceURI ?? ""} onChange={(e) => setGuestUri(e.target.value)} disabled={!voices.length}>
                    {!voices.length && <option value="">Browser default</option>}
                    {voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {voiceLabel(v)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Speed</span>
                  <select value={rateIdx} onChange={(e) => setRateIdx(Number(e.target.value))}>
                    {RATES.map((r, i) => (
                      <option key={r} value={i}>
                        {r}×
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <p className="cr-fine">
              Both voices are your browser&apos;s built-in speech. The waveform follows word timing events from the speech
              engine, not the sound itself. The host reads titles and questions made from headings; the guest reads the
              lessons word for word.
            </p>
          </div>
        </section>

        <div className="cr-columns">
          <nav className="cr-chapters" aria-label="Chapters">
            <h2 className="cr-h">Chapters</h2>
            <ol>
              {chapters.map((ch, ci) => (
                <li key={ci} className={seg.chapterIndex === ci ? "is-current" : ""}>
                  <span className="cr-chapters__num">{String(ci + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="cr-chapters__name">{ch.name}</p>
                    <ul>
                      {ch.lessons.map((l) => (
                        <li key={l.uuid}>
                          <button
                            type="button"
                            className={seg.lessonUuid === l.uuid ? "is-current" : ""}
                            aria-current={seg.lessonUuid === l.uuid ? "true" : undefined}
                            onClick={() => seekSegment(l.first)}
                          >
                            {l.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </nav>

          <section className="cr-transcript" aria-labelledby="cr-transcript-h">
            <h2 id="cr-transcript-h" className="cr-h">
              Transcript
            </h2>
            <ol ref={transcriptRef} className="cr-transcript__list">
              {show.segments.map((s, si) => (
                <li key={s.id} className={`cr-seg${si === segIdx ? " is-current" : ""}`}>
                  <button type="button" className="cr-seg__head" onClick={() => seekSegment(si)}>
                    <span>{s.label}</span>
                    {s.lessonUuid && s.label === "Introduction" ? <em>{s.lessonName}</em> : null}
                    <time>{formatClock((show.steps[show.segmentStart[si]]?.at ?? 0) / rate)}</time>
                  </button>
                  {s.lines.map((line, li) => {
                    const isLine = si === segIdx && current?.line === li;
                    return (
                      <div
                        key={li}
                        className={`cr-line cr-line--${line.speaker}${isLine ? " is-current-line" : ""}`}
                      >
                        <span className="cr-line__who">{line.speaker === "host" ? "Host" : "Guest"}</span>
                        <p>
                          {line.quoted && line.speaker === "guest" && <Quotes className="cr-line__q" weight="fill" aria-label="Quoted from the lesson" />}
                          {line.sentences.map((t, k) => (
                            <span key={k} className={isLine && current?.sentence === k ? "cr-said" : undefined}>
                              {t}{" "}
                            </span>
                          ))}
                        </p>
                      </div>
                    );
                  })}
                  {s.lessonUuid && s.label === "Introduction" && (
                    <Link className="cr-seg__link" href={`/docs/${courseUuid}/${s.lessonUuid}`}>
                      Read this lesson
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </main>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="cr">
      <header className="cr-top">
        <BackToDemos className="cr-back" />
        <span className="cr-brand">
          <span className="cr-brand__dot" aria-hidden="true" />
          Course radio
        </span>
      </header>
      {children}
    </div>
  );
}
