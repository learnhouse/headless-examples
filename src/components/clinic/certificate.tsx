"use client";

import Link from "next/link";
import { ArrowLeft, LockSimple, Printer } from "@phosphor-icons/react";
import { certificateId, courseRecord, fmtDate, fmtHours, useClinician, useEntry } from "./data";
import { Bar, Failed, Loading } from "./ui";

export default function Certificate({ courseUuid }: { courseUuid: string }) {
  const { data: entry, error, loading } = useEntry(courseUuid);
  const { state, profile, displayName, setProfile } = useClinician();

  if (loading) return <div className="cp-wrap cp-page"><Loading label="Loading certificate…" /></div>;
  if (error || !entry)
    return (
      <div className="cp-wrap cp-page">
        <Failed message={error ? `This certificate didn't load: ${error}` : "Activity not found."} />
      </div>
    );

  const { course, seat } = entry;
  const rec = courseRecord(entry, state.completed);
  const earned = rec.complete && rec.completedAt;

  return (
    <div className="cp-wrap cp-page cp-cert-page">
      <div className="cp-cert-tools cp-noprint">
        <Link href={`/clinic/${courseUuid}`} className="cp-back">
          <ArrowLeft aria-hidden="true" /> {course.name}
        </Link>
        {earned ? (
          <div className="cp-card cp-cert-form">
            <label className="cp-field">
              <span>Name on certificate</span>
              <input
                type="text"
                value={profile.name}
                maxLength={60}
                autoComplete="off"
                onChange={(e) => setProfile({ name: e.target.value })}
              />
            </label>
            <label className="cp-field cp-field--short">
              <span>Credential</span>
              <input
                type="text"
                value={profile.credential}
                maxLength={16}
                autoComplete="off"
                onChange={(e) => setProfile({ credential: e.target.value })}
              />
            </label>
            <button type="button" className="cp-btn" onClick={() => window.print()}>
              <Printer aria-hidden="true" /> Print or save as PDF
            </button>
          </div>
        ) : (
          <div className="cp-card cp-cert-locked">
            <LockSimple aria-hidden="true" className="cp-cert-locked__icon" />
            <div>
              <strong>Certificate not earned yet</strong>
              <p className="cp-muted">
                Complete all {rec.total} lessons to earn {fmtHours(seat.hours)} contact hours. You have finished{" "}
                {rec.done}.
              </p>
              <Bar value={rec.percent} label="Activity progress" />
            </div>
            <Link href={`/clinic/${courseUuid}`} className="cp-btn">
              Continue activity
            </Link>
          </div>
        )}
      </div>

      <div className="cp-cert-scroll">
        <section className={`cp-cert${earned ? "" : " is-preview"}`} aria-label="Certificate of completion">
          {!earned && (
            <span className="cp-cert__watermark" aria-hidden="true">
              Preview
            </span>
          )}
          <div className="cp-cert__frame">
            <header className="cp-cert__head">
              <span className="cp-cert__brand">
                <svg viewBox="0 0 32 32" aria-hidden="true">
                  <rect width="32" height="32" rx="8" fill="currentColor" />
                  <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#fff" />
                </svg>
                CarePoint CE
              </span>
              <span className="cp-cert__no">
                Certificate no. {earned ? certificateId(courseUuid, rec.completedAt!) : "—"}
              </span>
            </header>
            <p className="cp-cert__kicker">Certificate of completion</p>
            <p className="cp-cert__line">This certifies that</p>
            <p className="cp-cert__name">
              {displayName}
              {profile.credential.trim() ? `, ${profile.credential.trim()}` : ""}
            </p>
            <p className="cp-cert__line">has successfully completed the continuing education activity</p>
            <p className="cp-cert__course">{course.name}</p>
            <dl className="cp-cert__facts">
              <div>
                <dt>Contact hours awarded</dt>
                <dd>{fmtHours(seat.hours)}</dd>
              </div>
              <div>
                <dt>Date of completion</dt>
                <dd>{earned ? fmtDate(rec.completedAt!) : "Not yet completed"}</dd>
              </div>
              <div>
                <dt>Format</dt>
                <dd>Self-paced online, {rec.total} lessons</dd>
              </div>
            </dl>
            <footer className="cp-cert__foot">
              <div className="cp-cert__sign">
                <span className="cp-cert__signature">Dana Whitfield</span>
                <span>Dana Whitfield, MSN, RN · Director of clinical education</span>
              </div>
              <p className="cp-cert__fine">
                Demo certificate from a fictional provider, generated by a LearnHouse headless example. It is not a
                valid continuing education record.
              </p>
            </footer>
          </div>
        </section>
      </div>
    </div>
  );
}
