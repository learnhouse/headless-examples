import {
  courseIndex,
  fold,
  isContentWord,
  levenshtein,
  lessonScore,
  rng,
  shuffle,
  termKey,
  tokenize,
  type Corpus,
  type Sentence,
  type Term,
} from "./kit/corpus";

/**
 * Fill-in-the-blank items from lesson sentences. In each sentence the
 * word with the highest TF-IDF score for its lesson is blanked: frequent
 * in this lesson, rare across the rest of the course. Words the author
 * set in bold get a boost, since they're usually the terms being taught.
 */

export interface ClozeItem {
  id: string;
  sentence: Sentence;
  answer: string;
  start: number;
  end: number;
  term: Term;
  /** Times the word appears in this lesson. */
  inLesson: number;
  bold: boolean;
}

const BOLD_BOOST = 1.6;

function candidates(corpus: Corpus, lessonUuid: string | null) {
  const index = courseIndex(corpus);
  const out: (ClozeItem & { score: number })[] = [];
  for (const s of corpus.sentences) {
    if (lessonUuid && s.lesson.uuid !== lessonUuid) continue;
    if (/:\s*$/.test(s.text)) continue; // lead-ins to a list
    const toks = tokenize(s.text);
    if (toks.length < 7 || toks.length > 45) continue;
    let best: (ClozeItem & { score: number }) | null = null;
    for (const t of toks) {
      if (!isContentWord(t) || t.raw.length < 4) continue;
      const term = index.terms.get(termKey(t.norm));
      if (!term || term.idf < 0.4) continue;
      const bold = s.bold.has(t.norm);
      const score = lessonScore(term, s.lesson.uuid) * (bold ? BOLD_BOOST : 1);
      if (!best || score > best.score) {
        best = {
          id: s.id,
          sentence: s,
          answer: t.raw,
          start: t.start,
          end: t.end,
          term,
          inLesson: term.perLesson.get(s.lesson.uuid) || 0,
          bold,
          score,
        };
      }
    }
    if (best) out.push(best);
  }
  return out;
}

/**
 * Picks a set: the strongest third of the candidates, sampled with a
 * seed, one item per answer word and at most two per lesson, then put
 * back in reading order.
 */
export function buildSet(corpus: Corpus, lessonUuid: string | null, size: number, seed: number): ClozeItem[] {
  const all = candidates(corpus, lessonUuid).sort((a, b) => b.score - a.score);
  const pool = all.slice(0, Math.max(size * 3, Math.ceil(all.length / 3)));
  const random = rng(seed);
  const picked: ClozeItem[] = [];
  const answers = new Set<string>();
  const perLesson = new Map<string, number>();
  for (const c of shuffle(pool, random)) {
    if (picked.length >= size) break;
    if (answers.has(c.term.key)) continue;
    const n = perLesson.get(c.sentence.lesson.uuid) || 0;
    if (!lessonUuid && n >= 2) continue;
    answers.add(c.term.key);
    perLesson.set(c.sentence.lesson.uuid, n + 1);
    picked.push(c);
  }
  const order = new Map(corpus.sentences.map((s, i) => [s.id, i]));
  return picked.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
}

/** Extra words for the bank: other high-scoring terms from the course. */
export function distractors(corpus: Corpus, items: ClozeItem[], count: number, seed: number): string[] {
  const index = courseIndex(corpus);
  const used = new Set(items.map((i) => i.term.key));
  const lessons = new Set(items.map((i) => i.sentence.lesson.uuid));
  const ranked = [...index.terms.values()]
    .filter((t) => !t.bigram && !used.has(t.key) && t.display.length >= 4 && t.idf >= 0.4)
    .map((t) => ({
      t,
      // Words from the same lessons make the bank harder to game.
      s: [...lessons].reduce((sum, l) => sum + lessonScore(t, l), 0) + t.weight * 0.05,
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, count * 4)
    .map((x) => x.t.display);
  return shuffle(ranked, rng(seed + 7)).slice(0, count);
}

export type Grade = "right" | "close" | "wrong";

const bare = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");

/**
 * Tolerant matching: case and accents never matter, plural/singular is
 * fine, and one typo in a word of five or more letters counts as close.
 */
export function grade(input: string, answer: string): Grade {
  const a = bare(answer);
  const b = bare(input);
  if (!b) return "wrong";
  if (a === b || termKey(a) === termKey(b)) return "right";
  if (a.length >= 5 && levenshtein(a, b) <= 1) return "close";
  return "wrong";
}
