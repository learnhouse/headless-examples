/**
 * "Ask the course" retrieval: every prose block of every lesson in scope
 * becomes a passage, ranked with BM25 against the question. The answer is
 * the best-matching sentences, quoted as written, each with its source.
 */

import type { CorpusLesson } from "./kit/corpus";
import {
  Bm25,
  type TextBlock,
  blockSentences,
  headingToQuestion,
  keys,
  tokenize,
} from "./kit/text";

export interface Passage {
  lesson: CorpusLesson;
  block: TextBlock;
}

export interface AskIndex {
  passages: Passage[];
  bm25: Bm25;
  lessonCount: number;
  starters: { question: string; lesson: CorpusLesson; sectionId: string }[];
}

export function buildIndex(lessons: CorpusLesson[]): AskIndex {
  const passages: Passage[] = [];
  const docs: string[][] = [];
  const starters: AskIndex["starters"] = [];
  for (const lesson of lessons) {
    const context = keys(lesson.name);
    for (const block of lesson.text.blocks) {
      if (block.kind === "heading") {
        const question = headingToQuestion(block.text);
        if (question) starters.push({ question, lesson, sectionId: block.sectionId });
        continue;
      }
      passages.push({ lesson, block });
      // The section heading and lesson title travel with each passage so
      // "how do I publish" finds the paragraph under "Publishing".
      docs.push([...keys(block.text), ...keys(block.section), ...keys(block.section), ...context]);
    }
    // Flipcards are question / answer pairs written by the course author.
    for (const card of lesson.text.cards) {
      if (!card.question || !card.answer) continue;
      const block: TextBlock = {
        kind: "card",
        text: card.answer,
        section: card.question,
        sectionId: "",
        sectionIndex: 0,
      };
      passages.push({ lesson, block });
      docs.push([...keys(card.question), ...keys(card.question), ...keys(card.answer), ...context]);
    }
  }
  return {
    passages,
    bm25: new Bm25(docs),
    lessonCount: lessons.filter((l) => l.text.blocks.length || l.text.cards.length).length,
    starters,
  };
}

/** A few starter questions spread across lessons; `seed` reshuffles. */
export function pickStarters(index: AskIndex, seed: number, n = 6) {
  const list = index.starters;
  if (!list.length) return [];
  const out: AskIndex["starters"] = [];
  const seen = new Set<string>();
  const step = Math.max(1, Math.floor(list.length / n));
  for (let i = 0; out.length < n && i < list.length * 2; i++) {
    const s = list[(seed * 7 + i * step + Math.floor(i / n)) % list.length];
    if (seen.has(s.lesson.activityUuid) || s.question.length > 70) continue;
    seen.add(s.lesson.activityUuid);
    out.push(s);
  }
  return out;
}

export interface Quote {
  passage: Passage;
  sentences: string[];
  /** Sentences were left out before / after the quoted ones. */
  cutBefore: boolean;
  cutAfter: boolean;
  score: number;
}

export interface Answer {
  query: string;
  status: "ok" | "none" | "empty";
  quotes: Quote[];
  /** Stems of the question found in the lessons (for highlighting). */
  matched: string[];
  /** Words of the question that no lesson in scope uses. */
  missing: string[];
  /** The question's rarest known word, for the title search. */
  searchWord: string;
  followUps: string[];
}

const PRONOUN_START = /^(this|that|these|those|it|they|then|there|here)\b/i;

function quoteFor(passage: Passage, q: Set<string>, score: number): Quote {
  const all = blockSentences(passage.block);
  const hits = all.map((s) => new Set(keys(s).filter((k) => q.has(k))).size);
  const best = Math.max(...hits);
  let picked: number[];
  if (best === 0) {
    // Matched through the heading or title: open with the first lines.
    picked = all.map((_, i) => i).slice(0, passage.block.kind === "list" ? 3 : 2);
  } else {
    picked = hits.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
    picked.sort((a, b) => hits[b] - hits[a] || a - b);
    picked = picked.slice(0, 3).sort((a, b) => a - b);
    // A sentence that opens with "This…" needs the one before it.
    if (picked[0] > 0 && PRONOUN_START.test(all[picked[0]])) picked.unshift(picked[0] - 1);
  }
  return {
    passage,
    sentences: picked.map((i) => all[i]),
    cutBefore: picked[0] > 0,
    cutAfter: picked[picked.length - 1] < all.length - 1,
    score,
  };
}

export function answer(index: AskIndex, query: string): Answer {
  const toks = tokenize(query);
  const qKeys = [...new Set(toks.map((t) => t.key))];
  const base: Answer = {
    query,
    status: "empty",
    quotes: [],
    matched: [],
    missing: [],
    searchWord: "",
    followUps: [],
  };
  if (!qKeys.length) return base;

  const known = qKeys.filter((k) => index.bm25.has(k));
  const missing = [
    ...new Set(toks.filter((t) => !index.bm25.has(t.key)).map((t) => t.surface.toLowerCase())),
  ];
  const rarest = [...toks]
    .filter((t) => index.bm25.has(t.key))
    .sort((a, b) => index.bm25.idf(b.key) - index.bm25.idf(a.key))[0];
  const definition = /^(what|what's|whats)\s+(is|are)\b/i.test(query.trim());
  const hits = index.bm25
    .search(known, 60)
    .map((h) => {
      const b = index.passages[h.index].block;
      // Short captions win BM25's length bonus without saying much, and
      // click-by-click steps rarely answer "what" questions.
      let f = b.kind === "caption" ? 0.55 : 1;
      if (b.sectionIndex === 0 && b.kind === "paragraph") f *= 1.2;
      if (definition && b.kind === "card") f *= 1.3;
      if (definition && /\b(is|are|lets|means)\b/.test(b.text) && b.kind !== "list") f *= 1.25;
      if (b.kind === "list" && /^(open|click|type|press|select|go)\b/i.test(b.items?.[0] ?? "")) f *= 0.8;
      return { ...h, score: h.score * f };
    })
    .sort((a, b) => b.score - a.score);
  const top = hits[0];

  // Weak match: the best passage covers too little of the question.
  const knownWeight = known.reduce((a, k) => a + index.bm25.idf(k), 0);
  const allWeight = qKeys.reduce((a, k) => a + (index.bm25.has(k) ? index.bm25.idf(k) : 4), 0);
  const topWeight = top ? top.matched.reduce((a, k) => a + index.bm25.idf(k), 0) : 0;
  if (!top || topWeight / allWeight < 0.4 || knownWeight === 0) {
    return { ...base, status: "none", missing, matched: known, searchWord: rarest?.surface ?? "" };
  }

  const q = new Set(known);
  const quotes: Quote[] = [];
  const perLesson = new Map<string, number>();
  const seenText = new Set<string>();
  for (const h of hits) {
    if (quotes.length >= 6) break;
    if (h.score < top.score * 0.45) break;
    const p = index.passages[h.index];
    const n = perLesson.get(p.lesson.activityUuid) || 0;
    if (n >= 2 || seenText.has(p.block.text)) continue;
    perLesson.set(p.lesson.activityUuid, n + 1);
    seenText.add(p.block.text);
    quotes.push(quoteFor(p, q, h.score));
  }

  // Follow-ups: other sections of the lessons we quoted.
  const used = new Set(quotes.map((x) => x.passage.block.sectionId + x.passage.lesson.activityUuid));
  const followUps: string[] = [];
  for (const s of index.starters) {
    if (followUps.length >= 3) break;
    if (!quotes.some((x) => x.passage.lesson === s.lesson)) continue;
    if (used.has(s.sectionId + s.lesson.activityUuid)) continue;
    if (s.question.toLowerCase() === query.toLowerCase()) continue;
    followUps.push(s.question);
  }

  return {
    query,
    status: "ok",
    quotes,
    matched: known,
    missing,
    searchWord: rarest?.surface ?? "",
    followUps,
  };
}
