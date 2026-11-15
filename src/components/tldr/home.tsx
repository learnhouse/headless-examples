"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { useCourses } from "@/lib/client";
import { useDigests } from "./digest";
import { HowItWorks, Shell, TermChips } from "./ui";

export default function TldrHome() {
  const { data, error, loading } = useCourses();
  const uuids = useMemo(() => data?.courses.map((c) => c.course_uuid) ?? null, [data]);
  const { digests } = useDigests(uuids);
  const byId = useMemo(() => new Map(digests.map((d) => [d.course.course.course_uuid, d])), [digests]);

  return (
    <Shell>
      <main id="main" className="tl-main">
        <section className="tl-hero">
          <h1 className="tl-hero__title">
            Every lesson, <mark>in two or three sentences</mark>.
          </h1>
          <p className="tl-hero__lede">
            Short summaries pulled from each lesson&apos;s own sentences, plus the key terms that set it apart. Skim a
            whole course, then open the full lesson when you need it.
          </p>
          <HowItWorks />
        </section>

        {error && <p className="tl-state">Couldn&apos;t load courses: {error}</p>}
        {loading && <p className="tl-state">Loading courses…</p>}
        <ul className="tl-courses">
          {data?.courses.map((c) => {
            const d = byId.get(c.course_uuid);
            const lead = d?.lessons.find((l) => l.summary.length)?.summary[0];
            const total = d ? d.lessons.reduce((a, l) => a + l.words, 0) : 0;
            const short = d ? d.lessons.reduce((a, l) => a + l.summaryWords, 0) : 0;
            return (
              <li key={c.course_uuid}>
                <Link href={`/tldr/${c.course_uuid}`} className="tl-course">
                  <span className="tl-course__name">{c.name}</span>
                  {d ? (
                    <>
                      <span className="tl-course__meta">
                        {d.lessons.length} lessons · {total.toLocaleString()} words → {short.toLocaleString()}
                      </span>
                      {lead && <span className="tl-course__lead">“{lead.text}”</span>}
                      <TermChips terms={d.terms.slice(0, 6)} />
                    </>
                  ) : (
                    <span className="tl-course__meta tl-shimmer">Reading lessons…</span>
                  )}
                  <span className="tl-course__go">
                    Read the TL;DR <ArrowRight aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </Shell>
  );
}
