"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getThumbnailUrl } from "@/lib/api";
import { useDeck } from "./data";
import {
  type Mode,
  type PracticeItem,
  MODES,
  countKinds,
  inMode,
  plural,
} from "./items";
import {
  STATE_LABEL,
  boxCounts,
  dueCount,
  planSession,
  relativeAgo,
  relativeDue,
  stateCounts,
  stateOf,
  useNow,
  usePractice,
} from "./leitner";
import { BoxMeter, Icon, KindTag, TopBar } from "./ui";

export default function DeckOverview({ courseUuid }: { courseUuid: string }) {
  const { data, error, loading, retry } = useDeck(courseUuid);
  const { boxes, saveDeck, lastSession } = usePractice();
  const now = useNow();
  const [mode, setMode] = useState<Mode>("mixed");
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    if (!data) return;
    saveDeck(courseUuid, {
      counts: countKinds(data.items),
      ids: data.items.map((i) => i.id),
      at: Date.now(),
    });
  }, [data, courseUuid, saveDeck]);

  const items = useMemo(() => data?.items ?? [], [data]);
  const ids = useMemo(() => items.map((i) => i.id), [items]);
  const states = stateCounts(ids, boxes);
  const due = dueCount(ids, boxes, now);
  const kinds = countKinds(items);
  const modeCount = (m: Mode) => items.filter((i) => inMode(i, m)).length;
  const sessionSize = planSession(items.filter((i) => inMode(i, mode)), boxes, now).length;
  const last = lastSession(courseUuid);

  const lessons = useMemo(() => {
    const out: { chapter: string; lessons: { uuid: string; name: string; items: PracticeItem[] }[] }[] = [];
    for (const it of items) {
      let ch = out[out.length - 1];
      if (!ch || ch.chapter !== it.chapterName) {
        ch = { chapter: it.chapterName, lessons: [] };
        out.push(ch);
      }
      let ls = ch.lessons[ch.lessons.length - 1];
      if (!ls || ls.uuid !== it.activityUuid) {
        ls = { uuid: it.activityUuid, name: it.lessonName, items: [] };
        ch.lessons.push(ls);
      }
      ls.items.push(it);
    }
    return out;
  }, [items]);

  const lessonCount = lessons.reduce((n, c) => n + c.lessons.length, 0);
  const thumb = data ? getThumbnailUrl(data.orgUuid, courseUuid, data.course.thumbnail_image) : null;

  return (
    <div className="pr-page">
      <TopBar>
        <Link href="/practice" className="pr-back">
          <Icon.ArrowLeft size={15} /> All decks
        </Link>
      </TopBar>
      <main className="pr-main" id="main">
        {error && !data && (
          <div className="pr-alert" role="alert">
            <p>
              <strong>Couldn&apos;t load this deck.</strong> {error}
            </p>
            <button type="button" className="pr-btn" onClick={retry}>
              <Icon.Retry size={15} /> Try again
            </button>
          </div>
        )}

        {loading && <DeckSkeleton />}

        {data && (
          <>
            <header className="pr-deckhead">
              {thumb && !thumbFailed && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="pr-deckhead__thumb" src={thumb} alt="" onError={() => setThumbFailed(true)} />
              )}
              <div>
                <p className="pr-eyebrow">Deck</p>
                <h1 className="pr-deckhead__title">{data.course.name}</h1>
                <p className="pr-muted">
                  {plural(items.length, "item")} from {plural(lessonCount, "lesson")}
                  {last && (
                    <>
                      {" "}
                      · Last session {relativeAgo(last.at, now)},{" "}
                      {Math.round((last.correct / Math.max(1, last.total)) * 100)}% correct
                    </>
                  )}
                </p>
              </div>
            </header>

            {items.length === 0 ? (
              <div className="pr-blank">
                <h2 className="pr-h3">Nothing to practice in this course yet</h2>
                <p className="pr-muted">
                  Drill looks for quiz blocks, flashcards and headed sections in the course&apos;s
                  lessons. This one has none of those yet.
                </p>
                <Link href="/practice" className="pr-btn">
                  Browse other decks
                </Link>
              </div>
            ) : (
              <>
                <section className="pr-overview" aria-label="Deck progress">
                  <dl className="pr-states">
                    {(["new", "learning", "mastered"] as const).map((s) => (
                      <div key={s} className={`pr-state pr-state--${s}`}>
                        <dt>{STATE_LABEL[s]}</dt>
                        <dd>{states[s]}</dd>
                      </div>
                    ))}
                    <div className="pr-state pr-state--due">
                      <dt>Due now</dt>
                      <dd>{due}</dd>
                    </div>
                  </dl>
                  <div className="pr-overview__boxes">
                    <BoxMeter counts={boxCounts(ids, boxes)} total={ids.length} size="lg" labelled />
                    <p className="pr-small pr-muted">
                      Right answers move an item up a box; each box waits longer before it comes
                      back (1, 2, 4, 8, 16 days). Boxes 4 and 5 count as mastered.
                    </p>
                  </div>
                </section>

                <section className="pr-modes" aria-labelledby="pr-mode-title">
                  <h2 id="pr-mode-title" className="pr-h2">
                    Start a session
                  </h2>
                  <div className="pr-modes__grid" role="radiogroup" aria-labelledby="pr-mode-title">
                    {MODES.map((m) => {
                      const n = modeCount(m.id);
                      return (
                        <label
                          key={m.id}
                          className={`pr-mode${mode === m.id ? " is-on" : ""}${n === 0 ? " is-off" : ""}`}
                        >
                          <input
                            type="radio"
                            name="mode"
                            value={m.id}
                            checked={mode === m.id}
                            disabled={n === 0}
                            onChange={() => setMode(m.id)}
                          />
                          <span className="pr-mode__icon" aria-hidden="true">
                            {m.id === "quiz" ? <Icon.Check size={18} /> : m.id === "flashcards" ? <Icon.Flip size={18} /> : <Icon.Stack size={18} />}
                          </span>
                          <span className="pr-mode__label">{m.label}</span>
                          <span className="pr-mode__blurb">{m.blurb}</span>
                          <span className="pr-mode__count">
                            {n === 0 ? "None in this course" : plural(n, "item")}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="pr-modes__go">
                    <Link
                      href={`/practice/${courseUuid}/session?mode=${mode}`}
                      className="pr-btn pr-btn--primary pr-btn--lg"
                      aria-disabled={sessionSize === 0}
                      onClick={(e) => sessionSize === 0 && e.preventDefault()}
                    >
                      Start {MODES.find((m) => m.id === mode)?.label.toLowerCase()} · {plural(sessionSize, "item")}
                      <Icon.Arrow size={17} />
                    </Link>
                    <p className="pr-small pr-muted">Due items first, then new ones. Up to 20 per session.</p>
                  </div>
                </section>

                <section className="pr-sources" aria-labelledby="pr-sources-title">
                  <div className="pr-section-head">
                    <h2 id="pr-sources-title" className="pr-h2">
                      Where the items come from
                    </h2>
                    <p className="pr-small pr-muted">
                      {kinds.quiz} quiz · {kinds.card} flashcard · {kinds.recall} recall
                    </p>
                  </div>
                  {lessons.map((ch, ci) => (
                    <div key={ci} className="pr-chapter">
                      <h3 className="pr-chapter__name">{ch.chapter}</h3>
                      <ul className="pr-lessons">
                        {ch.lessons.map((ls) => {
                          const k = countKinds(ls.items);
                          const lsIds = ls.items.map((i) => i.id);
                          const m = stateCounts(lsIds, boxes).mastered;
                          return (
                            <li key={ls.uuid}>
                              <details className="pr-lesson">
                                <summary>
                                  <span className="pr-lesson__name">{ls.name}</span>
                                  <span className="pr-lesson__kinds">
                                    {k.quiz > 0 && <span>{k.quiz} quiz</span>}
                                    {k.card > 0 && <span>{k.card} cards</span>}
                                    {k.recall > 0 && <span>{k.recall} recall</span>}
                                  </span>
                                  <span className="pr-lesson__mastery">
                                    {m}/{ls.items.length}
                                  </span>
                                  <Icon.Down size={14} className="pr-lesson__chev" />
                                </summary>
                                <ul className="pr-items">
                                  {ls.items.map((it) => {
                                    const rec = boxes[it.id];
                                    const st = stateOf(rec);
                                    return (
                                      <li key={it.id} className="pr-item">
                                        <KindTag kind={it.kind} />
                                        <span className="pr-item__text">
                                          {it.kind === "quiz" ? it.prompt : it.front}
                                        </span>
                                        <span className={`pr-item__state is-${st}`}>
                                          {rec ? `Box ${rec.b} · ${relativeDue(rec.d, now)}` : "New"}
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </details>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function DeckSkeleton() {
  return (
    <div aria-busy="true" aria-label="Reading the course's lessons">
      <div className="pr-deckhead">
        <span className="pr-deckhead__thumb pr-skel" />
        <div style={{ flex: 1 }}>
          <span className="pr-skel pr-skel--line" style={{ width: 80 }} />
          <span className="pr-skel pr-skel--h1" />
          <span className="pr-skel pr-skel--line" style={{ width: 220 }} />
        </div>
      </div>
      <div className="pr-overview">
        <div className="pr-states">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="pr-state">
              <span className="pr-skel pr-skel--line" style={{ width: 60 }} />
              <span className="pr-skel pr-skel--num" />
            </div>
          ))}
        </div>
        <span className="pr-skel pr-skel--meter-lg" />
      </div>
      <p className="pr-muted pr-small pr-loading-note">
        Reading every lesson in the course for quizzes, flashcards and key sections. The first
        load can take a few seconds.
      </p>
    </div>
  );
}
