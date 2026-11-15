/**
 * Plain text analysis over lesson content, shared by the "AI & experiments"
 * demos (ask, voice, podcast, tldr, graph). Everything here is a small,
 * deterministic algorithm that runs in the browser: sentence splitting,
 * tokenizing, a light stemmer, BM25 ranking, TF-IDF key terms and an
 * extractive summarizer. No model writes anything; every sentence these
 * functions return is copied from a lesson.
 */

import { type DocNode, type QuizQuestion, docText, slugify } from "@/lib/api";

/* ───────────────────────── Lesson blocks ───────────────────────── */

export type BlockKind = "heading" | "paragraph" | "list" | "callout" | "caption" | "card";

export interface TextBlock {
  kind: BlockKind;
  /** Block text. Lists join their items as separate sentences. */
  text: string;
  /** List items, one per entry. */
  items?: string[];
  /** Callout type (tip, warning, info…). */
  calloutType?: string;
  /** Nearest heading above the block ("" before the first heading). */
  section: string;
  /** Anchor id of that heading, matching docHeadings / LessonContent. */
  sectionId: string;
  /** 0 for the intro, then one per heading. */
  sectionIndex: number;
}

export interface LessonText {
  blocks: TextBlock[];
  quizzes: QuizQuestion[];
  cards: { question: string; answer: string }[];
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Ensure a list item or caption reads as a sentence. */
function asSentence(s: string): string {
  const t = clean(s);
  if (!t) return t;
  return /[.!?:]["”’)]?$/.test(t) ? t : `${t}.`;
}

/**
 * Walk a lesson doc into readable text blocks. Images, videos and embeds
 * are skipped; a centred paragraph right after an image is its caption.
 * Quizzes and flipcards are collected separately.
 */
export function lessonText(doc: DocNode | null | undefined): LessonText {
  const blocks: TextBlock[] = [];
  const quizzes: QuizQuestion[] = [];
  const cards: { question: string; answer: string }[] = [];
  if (!doc) return { blocks, quizzes, cards };

  const seen = new Map<string, number>();
  let section = "";
  let sectionId = "";
  let sectionIndex = 0;
  let prevType = "";

  const collect = (n: DocNode) => {
    if (n.type === "blockQuiz") quizzes.push(...((n.attrs?.questions as QuizQuestion[]) || []));
    if (n.type === "flipcard")
      cards.push({ question: n.attrs?.question ?? "", answer: n.attrs?.answer ?? "" });
    n.content?.forEach(collect);
  };

  for (const node of doc.content || []) {
    const type = node.type;
    if (type === "heading") {
      const text = clean(docText(node));
      const base = slugify(text) || "section";
      const k = seen.get(base) || 0;
      seen.set(base, k + 1);
      section = text;
      sectionId = k ? `${base}-${k}` : base;
      sectionIndex += 1;
      if (text) blocks.push({ kind: "heading", text, section, sectionId, sectionIndex });
    } else if (type === "paragraph") {
      const text = clean(docText(node));
      if (text) {
        const caption = node.attrs?.textAlign === "center" && prevType === "blockImage";
        blocks.push({
          kind: caption ? "caption" : "paragraph",
          text: caption ? asSentence(text) : text,
          section,
          sectionId,
          sectionIndex,
        });
      }
    } else if (type === "bulletList" || type === "orderedList") {
      const items = (node.content || []).map((li) => asSentence(docText(li))).filter(Boolean);
      if (items.length)
        blocks.push({ kind: "list", text: items.join(" "), items, section, sectionId, sectionIndex });
    } else if (type === "callout" || type === "calloutInfo" || type === "calloutWarning") {
      const text = clean(docText(node));
      if (text)
        blocks.push({
          kind: "callout",
          text,
          calloutType: String(node.attrs?.type || (type === "calloutWarning" ? "warning" : "info")),
          section,
          sectionId,
          sectionIndex,
        });
    } else {
      collect(node);
    }
    prevType = type;
  }
  return { blocks, quizzes, cards };
}

/* ───────────────────────── Sentences ───────────────────────── */

const ABBREVIATION = /\b(e\.g|i\.e|etc|vs|approx|incl|no|fig)\.$/i;

/** Split prose into sentences. Only splits at whitespace after . ! ? */
export function splitSentences(text: string): string[] {
  const parts = clean(text).split(/(?<=[.!?]["”’)]?)\s+(?=["“(]?[A-Z0-9⌘])/);
  const out: string[] = [];
  for (const p of parts) {
    if (out.length && ABBREVIATION.test(out[out.length - 1])) out[out.length - 1] += ` ${p}`;
    else if (p) out.push(p);
  }
  return out;
}

/** The sentences a block reads as, in order. */
export function blockSentences(block: TextBlock): string[] {
  if (block.kind === "heading") return [block.text];
  if (block.kind === "list") return (block.items || []).flatMap(splitSentences);
  return splitSentences(block.text);
}

/* ───────────────────────── Tokens ───────────────────────── */

// Common English function words plus words that carry no topic in a
// how-to course ("click", "use", "page"…).
const STOP = new Set(
  (
    "a about above after again against all also am an and any are aren't as at be because been before being below between both but by can can't cannot could did do does doing don't down during each either else even every few for from further get gets got had has have having he her here hers herself him himself his how i if in into is isn't it it's its itself just let lets like make makes many may me more most much must my myself need needs no nor not now of off on once one only or other our ours ourselves out over own same say says see seen she should so some such than that that's the their theirs them themselves then there these they this those through to too under until up upon us use used uses using very via was way we well were what when where which while who whom why will with within without would yes yet you your yours yourself yourselves " +
    "click clicks clicked open opens opened show shows shown go goes going want wants new add adds added just still already lets keep keeps put puts take takes give gives look looks right left top bottom next first second last back thing things something anything everything everyone anyone someone part across along around another each every page pages button buttons tab tabs time times lot lots kind way ways two three four five whole own sure set sets really simply simple quick quickly easy full ready explained check understanding learnhouse"
  ).split(/\s+/)
);

/** Very light suffix stripping so "courses", "course" and "coursed" meet. */
export function stem(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.endsWith("sses")) w = w.slice(0, -2);
  else if (w.length > 3 && /[^su]s$/.test(w)) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
  if (w.length > 4 && /([bdgmnprt])\1$/.test(w)) w = w.slice(0, -1);
  return w;
}

export interface Token {
  /** Stemmed key used for matching. */
  key: string;
  /** Word as written. */
  surface: string;
}

// Hyphenated words ("sign-in", "two-factor") stay one token.
const WORD = /[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*(?:['’][a-z]+)?|\d+[A-Za-z]*/g;

/** Every word, lowercased, with stop words marked as null. */
function rawTokens(text: string): (Token | null)[] {
  const out: (Token | null)[] = [];
  for (const m of text.matchAll(WORD)) {
    const surface = m[0].replace(/['’]s$/i, "");
    const lower = surface.toLowerCase();
    if (STOP.has(lower) || lower.length < 2 || /^\d+$/.test(lower)) out.push(null);
    else out.push({ key: stem(lower), surface });
  }
  return out;
}

/** Content words of a text, stemmed. */
export function tokenize(text: string): Token[] {
  return rawTokens(text).filter((t): t is Token => !!t);
}

export function keys(text: string): string[] {
  return tokenize(text).map((t) => t.key);
}

/**
 * Unigrams and bigrams for key-term extraction. Bigrams only join two
 * content words that sit next to each other inside one sentence.
 */
export function termGrams(text: string): Token[] {
  const out: Token[] = [];
  for (const sentence of splitSentences(text)) {
    // Punctuation inside a sentence also breaks bigrams.
    for (const part of sentence.split(/[,;:()"“”]/)) {
      const t = rawTokens(part);
      t.forEach((tok, i) => {
        if (!tok) return;
        if (tok.key.length >= 3) out.push(tok);
        const next = t[i + 1];
        if (next) out.push({ key: `${tok.key} ${next.key}`, surface: `${tok.surface} ${next.surface}` });
      });
    }
  }
  return out;
}

/* ───────────────────────── BM25 ───────────────────────── */

export interface Bm25Hit {
  index: number;
  score: number;
  /** Query keys found in the passage. */
  matched: string[];
}

/** Okapi BM25 over pre-tokenized passages. */
export class Bm25 {
  private tf: Map<string, number>[];
  private len: number[];
  private avg: number;
  private df = new Map<string, number>();
  readonly size: number;

  constructor(docs: string[][], private k1 = 1.2, private b = 0.75) {
    this.size = docs.length;
    this.tf = docs.map((tokens) => {
      const m = new Map<string, number>();
      for (const t of tokens) m.set(t, (m.get(t) || 0) + 1);
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
      return m;
    });
    this.len = docs.map((d) => d.length);
    this.avg = this.len.reduce((a, b) => a + b, 0) / Math.max(1, docs.length);
  }

  idf(key: string): number {
    const n = this.df.get(key) || 0;
    return Math.log(1 + (this.size - n + 0.5) / (n + 0.5));
  }

  has(key: string): boolean {
    return this.df.has(key);
  }

  search(query: string[], limit = 10): Bm25Hit[] {
    const q = [...new Set(query)].filter((k) => this.df.has(k));
    if (!q.length) return [];
    const hits: Bm25Hit[] = [];
    this.tf.forEach((tf, i) => {
      let score = 0;
      const matched: string[] = [];
      for (const k of q) {
        const f = tf.get(k);
        if (!f) continue;
        matched.push(k);
        const norm = f + this.k1 * (1 - this.b + (this.b * this.len[i]) / this.avg);
        score += this.idf(k) * ((f * (this.k1 + 1)) / norm);
      }
      if (score > 0) hits.push({ index: i, score, matched });
    });
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

/* ───────────────────────── Key terms (TF-IDF) ───────────────────────── */

export interface KeyTerm {
  key: string;
  label: string;
  score: number;
  /** Times it appears. */
  count: number;
  /** Ids of the documents (lessons) it was a key term of. */
  docs: string[];
}

interface TermDocInput {
  id: string;
  text: string;
  /** Extra text that counts double (title, headings). */
  boost?: string;
}

/** Pick the most common written form, preferring lowercase. */
function bestLabel(forms: Map<string, number>): string {
  let best = "";
  let n = -1;
  for (const [form, c] of forms) {
    if (c > n) {
      best = form;
      n = c;
    }
  }
  const lower = best.toLowerCase();
  // Keep capitals only when the word is never written lowercase (names).
  return forms.has(lower) ? lower : /^[A-Z][a-z]/.test(best) && !best.includes(" ") ? lower : best;
}

/**
 * TF-IDF key terms. Each document gets its top terms (`perDoc`, best
 * first); `overall` ranks terms by their summed weight across documents.
 */
export function keyTerms(
  inputs: TermDocInput[],
  { perDoc = 5, overall = 16, minCount = 2 }: { perDoc?: number; overall?: number; minCount?: number } = {}
): { perDoc: Map<string, KeyTerm[]>; overall: KeyTerm[] } {
  const forms = new Map<string, Map<string, number>>();
  const df = new Map<string, number>();
  const docs = inputs.map((d) => {
    const tf = new Map<string, number>();
    const add = (tok: Token, w: number) => {
      tf.set(tok.key, (tf.get(tok.key) || 0) + w);
      let f = forms.get(tok.key);
      if (!f) forms.set(tok.key, (f = new Map()));
      f.set(tok.surface, (f.get(tok.surface) || 0) + 1);
    };
    if (d.text.trim()) {
      termGrams(d.text).forEach((t) => add(t, 1));
      if (d.boost) termGrams(d.boost).forEach((t) => add(t, t.key.includes(" ") ? 1 : 2));
    }
    for (const k of tf.keys()) df.set(k, (df.get(k) || 0) + 1);
    return { id: d.id, tf };
  });

  const N = docs.length;
  const idf = (k: string) => Math.log((N + 1) / ((df.get(k) || 0) + 0.5));
  const perDocOut = new Map<string, KeyTerm[]>();
  const total = new Map<string, KeyTerm>();

  for (const d of docs) {
    const scored: KeyTerm[] = [];
    for (const [k, c] of d.tf) {
      const bigram = k.includes(" ");
      if (c < minCount) continue;
      const score = (1 + Math.log(c)) * idf(k) * (bigram ? 1.6 : 1);
      scored.push({ key: k, label: bestLabel(forms.get(k)!), score, count: c, docs: [d.id] });
    }
    scored.sort((a, b) => b.score - a.score);
    const picked = dedupe(scored, perDoc);
    perDocOut.set(d.id, picked);
    // Course-wide weight uses idf squared so words found in nearly every
    // lesson ("course", "member") sink below distinctive ones.
    for (const t of scored) {
      const w = t.score * idf(t.key);
      const cur = total.get(t.key);
      if (cur) {
        cur.score += w;
        cur.count += t.count;
        if (picked.includes(t)) cur.docs.push(d.id);
      } else total.set(t.key, { ...t, score: w, docs: picked.includes(t) ? [d.id] : [] });
    }
  }

  const overallSorted = [...total.values()]
    .filter((t) => t.count >= minCount + 1)
    .sort((a, b) => b.score - a.score);
  return { perDoc: perDocOut, overall: dedupe(overallSorted, overall) };
}

/** Drop unigrams already covered by a chosen bigram, and vice versa. */
function dedupe(sorted: KeyTerm[], limit: number): KeyTerm[] {
  const out: KeyTerm[] = [];
  for (const t of sorted) {
    if (out.length >= limit) break;
    const parts = t.key.split(" ");
    const clash = out.some((o) => {
      const op = o.key.split(" ");
      return parts.some((p) => op.includes(p)) && (parts.length > 1 || op.length > 1);
    });
    if (!clash) out.push(t);
  }
  return out;
}

/* ───────────────────────── Extractive summary ───────────────────────── */

export interface SummarySentence {
  text: string;
  section: string;
  sectionId: string;
  /** Position among the lesson's candidate sentences. */
  position: number;
  score: number;
}

const STEP_VERB = /^(open|click|press|go|type|select|pick|choose|scroll|hit|tap|drag|enter|fill|then|next|finally|save)\b/i;

/**
 * Score each sentence by the average frequency of its words in the lesson
 * (title and headings count extra) times a position weight that favours
 * early sentences and section openers, then keep the best 2–3 in reading
 * order. Near-duplicates are skipped.
 */
export function summarize(lesson: LessonText, title = "", max?: number): SummarySentence[] {
  type Cand = SummarySentence & { keys: string[]; opener: boolean };
  const cands: Cand[] = [];
  let lastSection = -1;
  for (const b of lesson.blocks) {
    if (b.kind !== "paragraph" && b.kind !== "callout" && b.kind !== "list") continue;
    const sentences = b.kind === "list" ? [] : splitSentences(b.text);
    sentences.forEach((s, i) => {
      const words = s.split(/\s+/).length;
      if (words < 6 || words > 48 || /[:?]$/.test(s)) return;
      cands.push({
        text: s,
        section: b.section,
        sectionId: b.sectionId,
        position: cands.length,
        score: 0,
        keys: keys(s),
        opener: i === 0 && b.sectionIndex !== lastSection,
      });
    });
    lastSection = b.sectionIndex;
  }
  if (!cands.length) return [];

  const freq = new Map<string, number>();
  for (const c of cands) for (const k of c.keys) freq.set(k, (freq.get(k) || 0) + 1);
  const headingText = [title, ...lesson.blocks.filter((b) => b.kind === "heading").map((b) => b.text)].join(" ");
  for (const k of keys(headingText)) freq.set(k, (freq.get(k) || 0) + 1.5);
  const maxF = Math.max(...freq.values());

  for (const c of cands) {
    const uniq = [...new Set(c.keys)];
    if (!uniq.length) continue;
    const weight = uniq.reduce((a, k) => a + (freq.get(k) || 0) / maxF, 0) / Math.pow(uniq.length, 0.4);
    const pos = 1 + 0.7 * (1 - c.position / cands.length);
    // Step-by-step instructions ("Click Save.") make poor summaries.
    const step = STEP_VERB.test(c.text) ? 0.55 : 1;
    c.score = weight * pos * step * (c.opener ? 1.2 : 1);
  }

  const n = max ?? (cands.length > 10 ? 3 : 2);
  const chosen: Cand[] = [];
  for (const c of [...cands].sort((a, b) => b.score - a.score)) {
    if (chosen.length >= n) break;
    const set = new Set(c.keys);
    const dup = chosen.some((o) => {
      const inter = o.keys.filter((k) => set.has(k)).length;
      return inter / Math.max(1, Math.min(set.size, new Set(o.keys).size)) > 0.6;
    });
    if (!dup) chosen.push(c);
  }
  return chosen
    .sort((a, b) => a.position - b.position)
    .map(({ text, section, sectionId, position, score }) => ({ text, section, sectionId, position, score }));
}

/* ───────────────────────── Questions from headings ───────────────────────── */

const IMPERATIVE = new Set(
  "add allow archive assign attach browse build change check choose collect combine compare configure connect copy create customize define delete describe design download drag duplicate edit embed enable enroll expand export fill filter find get give go grade grant import insert install invite join keep label launch limit link lock manage mark move name open organize paste pick pin place plan post preview print publish read record remove rename reorder reply require restrict review rewrite run save schedule search sell send set share sign sort split start switch tag test track translate turn type upload use vote watch write".split(
    " "
  )
);
const QUESTION_WORD = /^(how|what|why|when|where|who|which|can|should|do|does|is|are)\b/i;

function lowerFirst(s: string): string {
  // Keep acronyms and product names (two capitals in a row) as written.
  return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

/**
 * Turn a section heading into a question a learner might ask. Used for
 * starter prompts and the radio host's lines. Purely string rules.
 */
export function headingToQuestion(heading: string): string {
  const h = heading
    .replace(/^(step\s+)?\d+[.):]\s*/i, "")
    .replace(/[.:!]+$/, "")
    .trim();
  if (!h) return h;
  if (h.endsWith("?")) return h;
  const words = h.split(/\s+/);
  if (QUESTION_WORD.test(h)) {
    // "How group access works" is a statement; "How do I…" is a question.
    const aux = /^(do|does|did|is|are|can|should|to|much|many|long|often|I)$/i.test(words[1] || "");
    return aux || words.length < 2 ? `${h}?` : `Can you explain ${lowerFirst(h)}?`;
  }
  const first = words[0].toLowerCase();
  if (/^(on|in|at|from|inside|under|after|before|during|with|for)$/.test(first) && words.length > 1)
    return `What happens ${lowerFirst(h)}?`;
  if (IMPERATIVE.has(first)) return `How do I ${lowerFirst(h)}?`;
  if (/^[A-Z][a-z]+ing\b/.test(h)) return `How does ${lowerFirst(h)} work?`;
  // Headings that are whole clauses ("The sidebar is your map").
  if (words.length > 2 && /\b(is|are|was|has|have|can|lets|let|works|work|needs|stays|comes|keep|keeps)\b/i.test(h))
    return `What does “${lowerFirst(h)}” mean?`;
  return `What should I know about ${lowerFirst(h)}?`;
}

/** Wrap matches of the given stems in a text as {text, hit} runs. */
export function highlightRuns(text: string, stems: Set<string>): { text: string; hit: boolean }[] {
  if (!stems.size) return [{ text, hit: false }];
  const out: { text: string; hit: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD)) {
    const lower = m[0].replace(/['’]s$/i, "").toLowerCase();
    if (STOP.has(lower) || !stems.has(stem(lower))) continue;
    const start = m.index ?? 0;
    if (start > last) out.push({ text: text.slice(last, start), hit: false });
    out.push({ text: m[0], hit: true });
    last = start + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hit: false });
  return out;
}
