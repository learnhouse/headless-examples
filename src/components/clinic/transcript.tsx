"use client";

import Link from "next/link";
import { Printer } from "@phosphor-icons/react";
import {
  REQUIRED_HOURS,
  certificateId,
  courseRecord,
  fmtDate,
  fmtHours,
  renewalCycle,
  useCatalog,
  useClinician,
} from "./data";
import { Failed, Loading } from "./ui";

export default function Transcript() {
  const { data, error, loading } = useCatalog();
  const { state, displayName, profile } = useClinician();
  const cycle = renewalCycle();

  const rows = (data?.entries || [])
    .map((entry) => ({ entry, rec: courseRecord(entry, state.completed) }))
    .filter((r) => r.rec.complete && r.rec.completedAt)
    .sort((a, b) => (b.rec.completedAt || 0) - (a.rec.completedAt || 0));
  const total = rows.reduce((n, r) => n + r.entry.seat.hours, 0);

  return (
    <div className="cp-wrap cp-page">
      <div className="cp-section-head cp-section-head--top">
        <div>
          <p className="cp-eyebrow">Continuing education transcript</p>
          <h1 className="cp-h1">
            {displayName}
            {profile.credential ? `, ${profile.credential}` : ""}
          </h1>
          <p className="cp-sub">
            Cycle {fmtDate(cycle.start)} to {fmtDate(cycle.end)} · requirement {fmtHours(REQUIRED_HOURS)} contact hours
          </p>
        </div>
        <button type="button" className="cp-btn cp-btn--ghost cp-noprint" onClick={() => window.print()} disabled={!rows.length}>
          <Printer aria-hidden="true" /> Print transcript
        </button>
      </div>

      {loading && <Loading label="Loading your transcript…" />}
      {error && <Failed message={`Your transcript didn't load: ${error}`} />}
      {data && !rows.length && (
        <div className="cp-card cp-empty">
          <h2 className="cp-h2">No completed activities yet</h2>
          <p className="cp-muted">
            An activity appears here, with its contact hours and certificate, once you finish every lesson in it.
          </p>
          <Link href="/clinic" className="cp-btn">
            Browse approved activities
          </Link>
        </div>
      )}
      {data && rows.length > 0 && (
        <div className="cp-card cp-table-card">
          <table className="cp-table">
            <caption className="cp-sr">Completed continuing education activities</caption>
            <thead>
              <tr>
                <th scope="col">Completed</th>
                <th scope="col">Activity</th>
                <th scope="col">Certificate no.</th>
                <th scope="col" className="cp-num">
                  Contact hours
                </th>
                <th scope="col" className="cp-noprint">
                  <span className="cp-sr">Certificate</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ entry, rec }) => (
                <tr key={entry.course.course_uuid}>
                  <td data-label="Completed">{fmtDate(rec.completedAt!)}</td>
                  <td data-label="Activity">
                    <Link href={`/clinic/${entry.course.course_uuid}`} className="cp-table__name">
                      {entry.course.name}
                    </Link>
                    <span className="cp-muted"> · {entry.seat.minutes} min, {rec.total} lessons</span>
                  </td>
                  <td data-label="Certificate no." className="cp-mono">
                    {certificateId(entry.course.course_uuid, rec.completedAt!)}
                  </td>
                  <td data-label="Contact hours" className="cp-num">
                    {fmtHours(entry.seat.hours)}
                  </td>
                  <td className="cp-noprint cp-table__action">
                    <Link href={`/clinic/certificate/${entry.course.course_uuid}`} className="cp-link">
                      View certificate
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={3}>
                  Total this cycle
                </th>
                <td className="cp-num" data-label="Total this cycle">
                  <strong>{fmtHours(total)}</strong>
                  <span className="cp-muted"> / {fmtHours(REQUIRED_HOURS)}</span>
                </td>
                <td className="cp-noprint" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
