"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle, Clock, ListNumbers, SealCheck } from "@phosphor-icons/react";
import { getThumbnailUrl } from "@/lib/api";
import { CertifyShell } from "./shell";
import { PASS_MARK, SECONDS_PER_QUESTION, bestPass, plural, useCertifyStore, useExamCatalog } from "./model";

export default function ExamPicker() {
  const { courses, orgUuid, counts, error, loading } = useExamCatalog();
  const { attempts } = useCertifyStore();
  const earned = courses.filter((c) => bestPass(attempts[c.course_uuid]));

  return (
    <CertifyShell>
      <main id="main" className="ct-page">
        <section className="ct-intro">
          <p className="ct-eyebrow">Certification exams</p>
          <h1 className="ct-title">Prove what you learned</h1>
          <p className="ct-lede">
            Each exam is built from every quiz question in a course. You get one minute per
            question, one question at a time, and you need {Math.round(PASS_MARK * 100)}% to earn
            the certificate.
          </p>
          {earned.length > 0 && (
            <p className="ct-earned">
              <SealCheck size={18} weight="fill" aria-hidden="true" />
              {plural(earned.length, "certificate")} earned
            </p>
          )}
        </section>

        {error ? (
          <div className="ct-empty" role="alert">
            <h2>Exams are unavailable</h2>
            <p>We couldn&rsquo;t reach LearnHouse ({error}). Reload to try again.</p>
          </div>
        ) : (
          <ul className="ct-exams" aria-busy={loading}>
            {loading &&
              Array.from({ length: 6 }, (_, i) => <li key={i} className="ct-exam ct-exam--skel" aria-hidden="true" />)}
            {courses.map((c) => {
              const n = counts[c.course_uuid];
              const best = bestPass(attempts[c.course_uuid]);
              const tries = attempts[c.course_uuid]?.length ?? 0;
              const thumb = getThumbnailUrl(orgUuid, c.course_uuid, c.thumbnail_image);
              const empty = n && n.questions === 0;
              return (
                <li key={c.course_uuid} className="ct-exam">
                  <Link
                    href={`/certify/${c.course_uuid}`}
                    className={`ct-exam__link${empty ? " is-disabled" : ""}`}
                    aria-disabled={empty || undefined}
                  >
                    {thumb && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" loading="lazy" />
                    )}
                    <span className="ct-exam__body">
                      <span className="ct-exam__name">{c.name}</span>
                      <span className="ct-exam__meta">
                        {n ? (
                          <>
                            <span>
                              <ListNumbers size={15} aria-hidden="true" /> {plural(n.questions, "question")}
                            </span>
                            <span>
                              <Clock size={15} aria-hidden="true" />{" "}
                              {Math.ceil((n.questions * SECONDS_PER_QUESTION) / 60)} min
                            </span>
                          </>
                        ) : (
                          <span className="ct-skel" />
                        )}
                      </span>
                      <span className="ct-exam__status">
                        {best ? (
                          <span className="ct-ok">
                            <CheckCircle size={15} weight="fill" aria-hidden="true" /> Certified ·{" "}
                            {Math.round((best.correct / best.total) * 100)}%
                          </span>
                        ) : tries ? (
                          <span>{plural(tries, "attempt")}, not passed yet</span>
                        ) : (
                          <span>Not attempted</span>
                        )}
                        <ArrowRight size={16} aria-hidden="true" />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </CertifyShell>
  );
}
