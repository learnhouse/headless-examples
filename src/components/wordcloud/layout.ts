import { termKey, tokenize, type Term, type TermIndex } from "@/components/cloze/kit/corpus";

/**
 * Word map layout, no libraries: words go biggest first, each one
 * walking out from the centre along an Archimedean spiral until its
 * box doesn't overlap anything already placed.
 */

export interface Placed {
  term: Term;
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  /** 0 (heaviest) … 4 (lightest), for colour. */
  tier: number;
}

/** The terms worth drawing: top by weight, skipping words a phrase already covers. */
export function pickTerms(index: TermIndex, limit: number): Term[] {
  const ranked = [...index.terms.values()].filter((t) => t.display.length >= 3).sort((a, b) => b.weight - a.weight);
  const out: Term[] = [];
  const phrases = ranked.filter((t) => t.bigram).slice(0, Math.ceil(limit / 3));
  for (const t of ranked) {
    if (out.length >= limit) break;
    if (t.bigram && !phrases.includes(t)) continue;
    // "invite" is mostly said as "invite code": keep only the phrase.
    if (!t.bigram && phrases.some((p) => p.key.split(" ").includes(t.key) && p.count >= t.count * 0.75)) continue;
    out.push(t);
  }
  return out;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

export function layout(
  terms: Term[],
  width: number,
  height: number,
  measure: (text: string, size: number) => number
): Placed[] {
  if (!terms.length) return [];
  const max = terms[0].weight;
  const min = terms[terms.length - 1].weight;
  const minSize = width < 520 ? 12 : 14;
  const maxSize = Math.max(minSize + 10, Math.min(68, width / (width < 520 ? 7.5 : 11)));
  const placed: Placed[] = [];
  const cx = width / 2;
  const cy = height / 2;
  const aspect = width / height;
  const pad = 3;

  terms.forEach((term, i) => {
    // Blend weight and rank so a long tail of near-equal weights still
    // spreads across sizes instead of all landing at the top.
    const byWeight = max === min ? 1 : (term.weight - min) / (max - min);
    const byRank = 1 - i / Math.max(1, terms.length - 1);
    const t = 0.55 * Math.sqrt(byWeight) + 0.45 * byRank;
    const size = Math.round(minSize + t * (maxSize - minSize));
    const w = measure(term.display, size) + pad * 2;
    const h = size * 1.05 + pad * 2;
    const start = hash(term.key) * Math.PI * 2;
    for (let step = 0; step < 4000; step++) {
      const theta = start + step * 0.13;
      const r = 1.6 * step * 0.13;
      const x = cx + r * Math.cos(theta) * Math.max(1, aspect * 0.8) - w / 2;
      const y = cy + r * Math.sin(theta) - h / 2;
      if (x < 4 || y < 4 || x + w > width - 4 || y + h > height - 4) {
        if (r > Math.max(width, height)) break;
        continue;
      }
      const hit = placed.some((p) => x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y);
      if (!hit) {
        placed.push({ term, x, y, w, h, size, tier: Math.min(4, Math.floor((i / terms.length) * 5)) });
        break;
      }
    }
  });
  return placed;
}

/** Splits a sentence into plain and highlighted runs for one term. */
export function highlight(text: string, term: Term): { text: string; hit: boolean }[] {
  const keys = term.key.split(" ");
  const toks = tokenize(text);
  const spans: [number, number][] = [];
  for (let i = 0; i + keys.length <= toks.length; i++) {
    if (keys.every((k, j) => termKey(toks[i + j].norm) === k)) {
      spans.push([toks[i].start, toks[i + keys.length - 1].end]);
      i += keys.length - 1;
    }
  }
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const [s, e] of spans) {
    if (s > at) out.push({ text: text.slice(at, s), hit: false });
    out.push({ text: text.slice(s, e), hit: true });
    at = e;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}
