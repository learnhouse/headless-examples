"use client";

import Link from "next/link";
import { BookOpenText, CheckCircle, ShieldCheck, Warning } from "@phosphor-icons/react";
import { useProgress } from "@/lib/progress";
import { CHECK_LENGTH, KioskBar, NS, PASS_MARK, STATION, checkKey, useToday } from "./shell";

export default function FloorHome() {
  const today = useToday();
  const { state } = useProgress(NS);
  const check = today ? state.quizzes[checkKey(today)] : undefined;
  const passed = !!check && check.correct >= PASS_MARK;
  const lessonsDone = Object.keys(state.completed).length;

  return (
    <div className="fl-page">
      <KioskBar title={STATION} />
      <main id="main" className="fl-home">
        <h1 className="fl-h1">What do you need?</h1>
        <div className="fl-tiles">
          <Link href="/factory/check" className={`fl-tile fl-tile--check${passed ? " is-ok" : ""}`}>
            <span className="fl-tile__icon" aria-hidden="true">
              {passed ? <CheckCircle size={72} weight="fill" /> : <ShieldCheck size={72} weight="fill" />}
            </span>
            <span className="fl-tile__title">Pre-shift safety check</span>
            <span className="fl-tile__sub">
              {passed
                ? `Passed today, ${check!.correct} of ${check!.total}. Tap to run it again.`
                : check
                  ? `Not passed yet today (${check.correct} of ${check.total}). Try again.`
                  : `${CHECK_LENGTH} questions. ${PASS_MARK} right to pass.`}
            </span>
            {!passed && (
              <span className="fl-tile__flag">
                <Warning size={26} weight="fill" aria-hidden="true" /> Required before your shift
              </span>
            )}
          </Link>
          <Link href="/factory/train" className="fl-tile fl-tile--train">
            <span className="fl-tile__icon" aria-hidden="true">
              <BookOpenText size={72} weight="fill" />
            </span>
            <span className="fl-tile__title">Training</span>
            <span className="fl-tile__sub">
              {lessonsDone
                ? `${lessonsDone} lesson${lessonsDone === 1 ? "" : "s"} done on this kiosk.`
                : "Short lessons, large print."}
            </span>
          </Link>
        </div>
      </main>
    </div>
  );
}
