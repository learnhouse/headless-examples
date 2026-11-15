"use client";

import Link from "next/link";
import { Headphones, Play } from "@phosphor-icons/react";
import BackToDemos from "@/components/back-to-demos";
import { getThumbnailUrl } from "@/lib/api";
import { useCourses } from "@/lib/client";

export default function Shows() {
  const { data, error, loading } = useCourses();
  return (
    <div className="cr">
      <header className="cr-top">
        <BackToDemos className="cr-back" />
        <span className="cr-brand">
          <span className="cr-brand__dot" aria-hidden="true" />
          Course radio
        </span>
      </header>
      <main id="main" className="cr-main">
        <section className="cr-hero">
          <p className="cr-eyebrow">
            <Headphones weight="fill" aria-hidden="true" /> Listen instead of read
          </p>
          <h1 className="cr-hero__title">Every course, as a two-voice show.</h1>
          <p className="cr-hero__lede">
            A host asks each section&apos;s heading as a question and a guest answers by reading the lesson. Both voices
            come from your browser, so nothing is recorded or generated. Pick a show to tune in.
          </p>
        </section>

        {error && <p className="cr-state">Couldn&apos;t load the shows: {error}</p>}
        <ul className="cr-shows">
          {loading &&
            Array.from({ length: 6 }, (_, i) => <li key={i} className="cr-show cr-show--skeleton" aria-hidden="true" />)}
          {data?.courses.map((c, i) => {
            const thumb = getThumbnailUrl(data.orgUuid, c.course_uuid, c.thumbnail_image);
            return (
              <li key={c.course_uuid}>
                <Link href={`/podcast/${c.course_uuid}`} className="cr-show">
                  <span className="cr-show__art">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {thumb && <img src={thumb} alt="" loading="lazy" />}
                    <span className="cr-show__play" aria-hidden="true">
                      <Play weight="fill" />
                    </span>
                  </span>
                  <span className="cr-show__ep">Show {String(i + 1).padStart(2, "0")}</span>
                  <span className="cr-show__name">{c.name}</span>
                  {c.description && <span className="cr-show__desc">{c.description}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
