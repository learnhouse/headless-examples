"use client";

import { useCallback, useEffect, useState } from "react";
import type { ActivityDetail, CourseStructure, DocNode } from "@/lib/api";
import { flattenCourse, isDoc } from "@/lib/api";
import { fetchJson } from "@/lib/client";

/**
 * Shared text kit for the "AI & experiments" demos (quiz show, typist,
 * fill the gap, focus room, word map). Nothing here calls a model: a
 * course is loaded once, its lessons are split into sentences, and the
 * demos run plain algorithms (tokenizing, TF-IDF, shuffling) over them.
 */

export interface LessonRef {
  uuid: string;
  name: string;
  type: string;
  chapter: string;
  chapterIndex: number;
  index: number;
}

export interface Sentence {
  id: string;
  text: string;
  lesson: LessonRef;
  /** Folded (lowercase, no accents) words the author set in bold. */
  bold: Set<string>;
}

export interface Corpus {
  course: CourseStructure;
  content: Record<string, ActivityDetail>;
  orgUuid: string;
  lessons: LessonRef[];
  sentences: Sentence[];
}

/* ───────────────────────── Loading ───────────────────────── */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (i < tries - 1) await sleep(1200 * (i + 1));
    }
  }
  throw last;
}

async function fetchCorpus(courseUuid: string): Promise<Corpus> {
  const [course, bulk] = await Promise.all([
    withRetry(() => fetchJson<CourseStructure>(`/api/courses/${courseUuid}`)),
    withRetry(() => fetchJson<Record<string, ActivityDetail>>(`/api/courses/${courseUuid}/content`)),
  ]);
  const content = { ...bulk };
  // The bulk endpoint can skip lessons that timed out upstream; fetch
  // those one by one so nothing is silently missing.
  const missing = course.chapters
    .flatMap((c) => c.activities)
    .filter((a) => a.activity_type === "TYPE_DYNAMIC" && !content[a.activity_uuid]);
  for (const a of missing) {
    try {
      content[a.activity_uuid] = await withRetry(
        () => fetchJson<ActivityDetail>(`/api/activities/${a.activity_uuid}`),
        2
      );
    } catch {
      // One unreadable lesson shouldn't sink the course.
    }
  }
  const lessons: LessonRef[] = flattenCourse(course).map(({ activity, chapter, chapterIndex, index }) => ({
    uuid: activity.activity_uuid,
    name: activity.name,
    type: activity.activity_type,
    chapter: chapter.name,
    chapterIndex,
    index,
  }));
  const sentences: Sentence[] = [];
  for (const lesson of lessons) {
    const doc = content[lesson.uuid]?.content;
    if (isDoc(doc)) sentences.push(...lessonSentences(doc, lesson));
  }
  return { course, content, orgUuid: course.org_uuid || "", lessons, sentences };
}

const corpora = new Map<string, Promise<Corpus>>();
const settled = new Map<string, Corpus>();

export function loadCorpus(courseUuid: string): Promise<Corpus> {
  const hit = corpora.get(courseUuid);
  if (hit) return hit;
  const p = fetchCorpus(courseUuid).then((c) => {
    settled.set(courseUuid, c);
    return c;
  });
  corpora.set(courseUuid, p);
  p.catch(() => corpora.delete(courseUuid));
  return p;
}

interface CorpusState {
  key: string | null;
  data: Corpus[] | null;
  error: string | null;
}

/**
 * Load one or more courses. Returns them in the order asked; a course
 * that fails is skipped when others loaded, and reported when none did.
 */
export function useCorpora(courseUuids: string[] | null) {
  const [nonce, setNonce] = useState(0);
  const ids = courseUuids?.join(",") ?? "";
  const key = ids ? `${ids}#${nonce}` : null;
  const cached = () => {
    if (!ids) return null;
    const list = ids.split(",").map((id) => settled.get(id));
    return list.every(Boolean) ? (list as Corpus[]) : null;
  };
  const [state, setState] = useState<CorpusState>(() => ({ key, data: cached(), error: null }));
  if (state.key !== key) setState({ key, data: cached(), error: null });

  useEffect(() => {
    if (!ids) return;
    let alive = true;
    Promise.allSettled(ids.split(",").map(loadCorpus)).then((res) => {
      if (!alive) return;
      const ok = res.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      const failed = res.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
      if (ok.length) setState({ key, data: ok, error: null });
      else setState({ key, data: null, error: (failed?.reason as Error)?.message || "Request failed" });
    });
    return () => {
      alive = false;
    };
  }, [ids, key]);

  const retry = useCallback(() => setNonce((n) => n + 1), []);
  return { data: state.data, error: state.error, loading: !!ids && !state.data && !state.error, retry };
}

export function useCorpus(courseUuid: string | null) {
  const res = useCorpora(courseUuid ? [courseUuid] : null);
  return { ...res, data: res.data?.[0] ?? null };
}

/* ───────────────────────── Sentences ───────────────────────── */

const CHAR_FIXES: [RegExp, string][] = [
  [/[‘’‛]/g, "'"],
  [/[“”‟]/g, '"'],
  [/[–—]/g, " - "],
  [/…/g, "..."],
  [/[   ]/g, " "],
];

/** Typographic punctuation → plain keyboard characters. */
export function plainText(s: string): string {
  let out = s;
  for (const [re, to] of CHAR_FIXES) out = out.replace(re, to);
  return out.replace(/\s+/g, " ").trim();
}

function inline(node: DocNode, bold: Set<string>): string {
  if (node.type === "text") {
    const t = node.text || "";
    if (node.marks?.some((m) => m.type === "bold")) {
      for (const w of tokenize(t)) bold.add(w.norm);
    }
    return t;
  }
  if (node.type === "hardBreak") return " ";
  return (node.content || []).map((c) => inline(c, bold)).join("");
}

// Splits after . ! ? when the next sentence starts with a capital,
// digit or opening quote. Good enough for lesson prose.
const SENTENCE_END = /(?<=[.!?])\s+(?=["'(\p{Lu}\p{N}])/u;

function lessonSentences(doc: DocNode, lesson: LessonRef): Sentence[] {
  const out: Sentence[] = [];
  const push = (para: DocNode) => {
    // Centred paragraphs are screenshot captions: they describe an image
    // the reader can't see here, so they make poor standalone sentences.
    if (para.attrs?.textAlign === "center") return;
    const bold = new Set<string>();
    const text = inline(para, bold).replace(/\s+/g, " ").trim();
    if (!text) return;
    for (const part of text.split(SENTENCE_END)) {
      const s = part.trim();
      if (s.length < 2) continue;
      out.push({ id: `${lesson.uuid}:${out.length}`, text: s, lesson, bold });
    }
  };
  const walk = (n: DocNode) => {
    if (n.type === "paragraph") return push(n);
    if (["bulletList", "orderedList", "listItem", "callout", "calloutInfo", "calloutWarning", "blockquote"].includes(n.type)) {
      n.content?.forEach(walk);
    }
    // Headings, quizzes, flipcards, media and code are left out.
  };
  doc.content?.forEach(walk);
  return out;
}

/* ───────────────────────── Words ───────────────────────── */

export const STOPWORDS = new Set(
  `a about above after again against all almost also am an and any are aren't as at be because been before
being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down
during each either else even ever every few for from further get gets got had hadn't has hasn't have haven't
having he her here hers herself him himself his how i if in into is isn't it it's its itself just let lets
like may me might more most much must my myself need needs no nor not now of off often on once one only or
other others our ours ourselves out over own per rather same she should shouldn't so some such than that
that's the their theirs them themselves then there there's these they they're this those through thus to
too under until up upon us use used uses using very via want was wasn't way we were weren't what what's
when where which while who whom whose why will with within without won't would wouldn't yes yet you you'd
you'll you're you've your yours yourself yourselves etc e.g i.e eg ie lot lots new next first two three
see shows show go goes going let's make makes made take takes thing things something anything everything
really well back still another many already always never instead`.split(/\s+/)
);

/** Lowercase, accents removed: "Café" → "cafe". */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export interface Token {
  raw: string;
  norm: string;
  start: number;
  end: number;
}

const WORD = /[\p{L}\p{N}](?:[\p{L}\p{N}]|['’&-](?=[\p{L}\p{N}]))*/gu;

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(WORD)) {
    const raw = m[0];
    out.push({ raw, norm: fold(raw).replace(/’/g, "'"), start: m.index!, end: m.index! + raw.length });
  }
  return out;
}

/**
 * Index key for a word: possessives dropped and a light plural fold, so
 * "course", "courses" and "course's" count as one word.
 */
export function termKey(norm: string): string {
  let w = norm.replace(/'s$/, "");
  if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  return w;
}

export function isContentWord(t: Token): boolean {
  return t.norm.length >= 3 && !STOPWORDS.has(t.norm) && !/^\d+$/.test(t.norm);
}

/* ───────────────────────── TF-IDF ───────────────────────── */

export interface Term {
  key: string;
  /** Most common spelling in the text ("LearnHouse", "invite code"). */
  display: string;
  /** Times it appears in the course. */
  count: number;
  /** Lessons it appears in (document frequency). */
  df: number;
  idf: number;
  /** Course-wide weight: Σ over lessons of (1 + ln count) × idf. */
  weight: number;
  /** activity_uuid → times it appears there. */
  perLesson: Map<string, number>;
  sentenceIds: string[];
  bigram: boolean;
  boldCount: number;
}

export interface TermIndex {
  terms: Map<string, Term>;
  /** Number of lessons with text, the N in idf = ln((N + 1) / df). */
  lessons: number;
  sentences: Map<string, Sentence>;
}

/** Score of a word inside one lesson: (1 + ln count) × idf. */
export function lessonScore(term: Term, lessonUuid: string): number {
  const c = term.perLesson.get(lessonUuid) || 0;
  return c ? (1 + Math.log(c)) * term.idf : 0;
}

const indexCache = { plain: new WeakMap<Corpus[], TermIndex>(), bigrams: new WeakMap<Corpus[], TermIndex>() };

/**
 * Builds a TF-IDF index over the lessons of one or more courses. Each
 * lesson is a document: a word that appears in every lesson ("course",
 * "click") gets an idf near zero; one concentrated in a few lessons
 * ("invite", "certificate") scores high.
 */
export function buildIndex(corpora: Corpus[], opts: { bigrams?: boolean } = {}): TermIndex {
  const cache = opts.bigrams ? indexCache.bigrams : indexCache.plain;
  const hit = cache.get(corpora);
  if (hit) return hit;
  const terms = new Map<string, Term>();
  const surfaces = new Map<string, Map<string, number>>();
  const sentences = new Map<string, Sentence>();
  const lessonSet = new Set<string>();

  const bump = (key: string, surface: string, s: Sentence, bigram: boolean, bold: boolean) => {
    let t = terms.get(key);
    if (!t) {
      t = { key, display: surface, count: 0, df: 0, idf: 0, weight: 0, perLesson: new Map(), sentenceIds: [], bigram, boldCount: 0 };
      terms.set(key, t);
      surfaces.set(key, new Map());
    }
    t.count++;
    if (bold) t.boldCount++;
    t.perLesson.set(s.lesson.uuid, (t.perLesson.get(s.lesson.uuid) || 0) + 1);
    if (t.sentenceIds[t.sentenceIds.length - 1] !== s.id) t.sentenceIds.push(s.id);
    const sf = surfaces.get(key)!;
    sf.set(surface, (sf.get(surface) || 0) + 1);
  };

  for (const corpus of corpora) {
    for (const s of corpus.sentences) {
      sentences.set(s.id, s);
      lessonSet.add(s.lesson.uuid);
      const toks = tokenize(s.text);
      toks.forEach((t, i) => {
        if (!isContentWord(t)) return;
        bump(termKey(t.norm), t.raw, s, false, s.bold.has(t.norm));
        if (!opts.bigrams) return;
        const next = toks[i + 1];
        // Two content words with only a space between them.
        if (next && isContentWord(next) && s.text.slice(t.end, next.start) === " ") {
          bump(`${termKey(t.norm)} ${termKey(next.norm)}`, `${t.raw} ${next.raw}`, s, true, s.bold.has(t.norm) && s.bold.has(next.norm));
        }
      });
    }
  }

  const N = lessonSet.size || 1;
  for (const [key, t] of terms) {
    if (t.bigram && t.count < 3) {
      terms.delete(key);
      continue;
    }
    t.df = t.perLesson.size;
    t.idf = Math.log((N + 1) / t.df);
    let w = 0;
    for (const c of t.perLesson.values()) w += (1 + Math.log(c)) * t.idf;
    t.weight = w * (1 + 0.5 * (t.boldCount / t.count));
    // Prefer a capitalised spelling only when the text mostly uses it.
    const sf = [...surfaces.get(key)!.entries()].sort((a, b) => b[1] - a[1]);
    const lower = sf.find(([s]) => s === s.toLowerCase());
    t.display = lower && lower[1] * 2 >= sf[0][1] ? lower[0] : sf[0][0];
  }
  const index = { terms, lessons: N, sentences };
  cache.set(corpora, index);
  return index;
}

const single = { plain: new WeakMap<Corpus, TermIndex>(), bigrams: new WeakMap<Corpus, TermIndex>() };

/** The index of one course, built once per loaded course. */
export function courseIndex(corpus: Corpus, opts: { bigrams?: boolean } = {}): TermIndex {
  const cache = opts.bigrams ? single.bigrams : single.plain;
  let idx = cache.get(corpus);
  if (!idx) {
    idx = buildIndex([corpus], opts);
    cache.set(corpus, idx);
  }
  return idx;
}

/* ───────────────────────── Small helpers ───────────────────────── */

/** Deterministic PRNG (mulberry32) so a layout or round can be replayed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(list: T[], random: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}
