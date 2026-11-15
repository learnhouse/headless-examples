"use client";

import Link from "next/link";
import { ArrowRight, Microphone, SpeakerHigh } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { getThumbnailUrl } from "@/lib/api";
import { useCourses } from "@/lib/client";
import { useSttSupported, useTtsSupported } from "@/components/ask/kit/speech";

export default function VoiceIndex() {
  const { data, error, loading } = useCourses();
  const tts = useTtsSupported();
  const stt = useSttSupported();

  return (
    <div className="vt">
      <header className="vt-top">
        <BackToDemos className="vt-back" />
        <span className="vt-brand">
          <span className="vt-brand__mark" aria-hidden="true">
            <Microphone weight="fill" />
          </span>
          Voice tutor
        </span>
      </header>
      <main className="vt-home" id="main">
        <section className="vt-hero">
          <p className="vt-hero__eyebrow">Hands-free lessons</p>
          <h1 className="vt-hero__title">Listen to a lesson. Steer it with your voice.</h1>
          <p className="vt-hero__lede">
            Your browser&apos;s built-in voice reads each lesson sentence by sentence while the text follows along. Say
            “next”, “previous”, “repeat”, “pause” or “quiz” to move around.
          </p>
          <ul className="vt-support" aria-label="What your browser supports">
            <li className={tts ? "is-ok" : "is-off"}>
              <SpeakerHigh weight="fill" aria-hidden="true" />
              {tts ? "Read aloud is available" : "Read aloud isn't available in this browser"}
            </li>
            <li className={stt ? "is-ok" : "is-off"}>
              <Microphone weight="fill" aria-hidden="true" />
              {stt ? "Voice commands are available" : "No voice commands here; buttons still work"}
            </li>
          </ul>
        </section>

        <section aria-labelledby="vt-courses">
          <h2 id="vt-courses" className="vt-section-title">
            Pick a course
          </h2>
          {error && <p className="vt-state">Couldn&apos;t load courses: {error}</p>}
          {loading && (
            <div className="vt-grid" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="vt-card vt-card--skeleton" />
              ))}
            </div>
          )}
          {data && (
            <ul className="vt-grid">
              {data.courses.map((c) => {
                const thumb = getThumbnailUrl(data.orgUuid, c.course_uuid, c.thumbnail_image);
                return (
                  <li key={c.course_uuid}>
                    <Link href={`/voice/${c.course_uuid}`} className="vt-card">
                      <span className="vt-card__thumb">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {thumb && <img src={thumb} alt="" loading="lazy" />}
                      </span>
                      <span className="vt-card__body">
                        <span className="vt-card__name">{c.name}</span>
                        {c.description && <span className="vt-card__desc">{c.description}</span>}
                        <span className="vt-card__go">
                          Start listening <ArrowRight aria-hidden="true" />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
