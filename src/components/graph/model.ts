/**
 * Concept map model: course → chapters → lessons, plus the key terms that
 * recur across lessons, and a small force simulation to lay it out.
 * Written from scratch: repulsion between every pair, springs on links,
 * a gentle pull to the centre and collision padding.
 */

import { type CorpusCourse, type CorpusLesson, lessonHeadings, lessonProse } from "@/components/ask/kit/corpus";
import { keyTerms, termGrams } from "@/components/ask/kit/text";

export type NodeKind = "course" | "chapter" | "lesson" | "term";

export interface GNode {
  id: string;
  kind: NodeKind;
  label: string;
  /** Index of the course (for colour); -1 for shared terms. */
  course: number;
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fixed: boolean;
  lesson?: CorpusLesson;
  /** Terms: how many lessons share it. */
  weight?: number;
}

export interface GLink {
  s: number;
  t: number;
  dist: number;
  k: number;
}

export interface Graph {
  nodes: GNode[];
  links: GLink[];
  /** Neighbour indices per node. */
  adj: number[][];
}

const R = { course: 22, chapter: 11, lesson: 6, term: 5 };

/** Deterministic jitter so layouts are stable between visits. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

export function buildGraph(courses: CorpusCourse[], maxTerms = 60): Graph {
  const nodes: GNode[] = [];
  const links: GLink[] = [];
  const index = new Map<string, number>();
  const add = (n: Omit<GNode, "x" | "y" | "vx" | "vy" | "fixed">, x: number, y: number) => {
    index.set(n.id, nodes.length);
    nodes.push({ ...n, x, y, vx: 0, vy: 0, fixed: false });
    return nodes.length - 1;
  };
  const link = (s: number, t: number, dist: number, k: number) => links.push({ s, t, dist, k });

  const many = courses.length > 1;
  const ring = many ? 420 : 0;
  courses.forEach((c, ci) => {
    const a = (ci / courses.length) * Math.PI * 2;
    const cx = Math.cos(a) * ring;
    const cy = Math.sin(a) * ring;
    const course = add({ id: c.course.course_uuid, kind: "course", label: c.course.name, course: ci, r: R.course }, cx, cy);
    c.course.chapters.forEach((ch, chi) => {
      const b = a + ((chi + 0.5) / c.course.chapters.length - 0.5) * 2.4 + (many ? 0 : chi);
      const chx = cx + Math.cos(b) * 90;
      const chy = cy + Math.sin(b) * 90;
      const chapter = add({ id: ch.chapter_uuid, kind: "chapter", label: ch.name, course: ci, r: R.chapter }, chx, chy);
      link(course, chapter, many ? 70 : 110, 0.5);
      c.lessons
        .filter((l) => l.chapterUuid === ch.chapter_uuid)
        .forEach((l) => {
          const j = hash(l.activityUuid) * Math.PI * 2;
          const lesson = add(
            { id: l.activityUuid, kind: "lesson", label: l.name, course: ci, r: R.lesson, lesson: l },
            chx + Math.cos(j) * 40,
            chy + Math.sin(j) * 40
          );
          link(chapter, lesson, 42, 0.6);
        });
    });
  });

  // Candidate terms: each lesson's top TF-IDF terms (across everything in
  // view). A term links to every lesson that uses it at least twice or has
  // it as a key term; terms used by only one lesson, or by most of them,
  // are dropped.
  const lessons = courses.flatMap((c) => c.lessons).filter((l) => l.text.blocks.length);
  const { perDoc } = keyTerms(
    lessons.map((l) => ({ id: l.activityUuid, text: lessonProse(l), boost: lessonHeadings(l) })),
    { perDoc: 8 }
  );
  const counts = new Map(
    lessons.map((l) => {
      const m = new Map<string, number>();
      for (const t of termGrams(`${l.name}. ${lessonProse(l)}`)) m.set(t.key, (m.get(t.key) || 0) + 1);
      return [l.activityUuid, m];
    })
  );
  const candidates = new Map<string, { label: string; score: number }>();
  for (const terms of perDoc.values())
    for (const t of terms) {
      const cur = candidates.get(t.key);
      if (cur) cur.score += t.score;
      else candidates.set(t.key, { label: t.label, score: t.score });
    }
  const tooCommon = Math.max(5, Math.min(12, lessons.length * 0.25));
  [...candidates.entries()]
    .map(([key, v]) => ({
      key,
      ...v,
      lessons: lessons
        .filter((l) => (counts.get(l.activityUuid)?.get(key) ?? 0) >= 2 || perDoc.get(l.activityUuid)?.some((t) => t.key === key))
        .map((l) => l.activityUuid),
    }))
    .filter((v) => v.lessons.length >= 2 && v.lessons.length <= tooCommon)
    .sort((a, b) => Math.sqrt(b.lessons.length) * b.score - Math.sqrt(a.lessons.length) * a.score)
    .slice(0, maxTerms)
    .forEach((v) => {
      const key = v.key;
      const ends = v.lessons.map((id) => index.get(id)!).filter((i) => i !== undefined);
      const x = ends.reduce((a, i) => a + nodes[i].x, 0) / ends.length;
      const y = ends.reduce((a, i) => a + nodes[i].y, 0) / ends.length;
      const ci = new Set(ends.map((i) => nodes[i].course));
      const term = add(
        {
          id: `term:${key}`,
          kind: "term",
          label: v.label,
          course: ci.size === 1 ? [...ci][0] : -1,
          r: R.term + Math.min(5, v.lessons.length),
          weight: v.lessons.length,
        },
        x + (hash(key) - 0.5) * 30,
        y + (hash(key + "y") - 0.5) * 30
      );
      ends.forEach((i) => link(i, term, 80, 0.07));
    });

  const adj: number[][] = nodes.map(() => []);
  for (const l of links) {
    adj[l.s].push(l.t);
    adj[l.t].push(l.s);
  }
  return { nodes, links, adj };
}

/** One step of the simulation. Returns nothing; mutates positions. */
export function tick(g: Graph, alpha: number) {
  const { nodes, links } = g;
  const n = nodes.length;
  // Repulsion (and collision padding) between every pair.
  for (let i = 0; i < n; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < n; j++) {
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d2 = dx * dx + dy * dy;
      if (d2 > 250000) continue;
      if (d2 < 0.01) {
        dx = (i % 7) - 3 || 1;
        dy = (j % 5) - 2 || 1;
        d2 = dx * dx + dy * dy;
      }
      const d = Math.sqrt(d2);
      const charge = (a.r + 4) * (b.r + 4) * 9;
      let f = (charge * alpha) / d2;
      const min = a.r + b.r + 6;
      if (d < min) f += ((min - d) / d) * 0.5;
      const fx = (dx / d) * f;
      const fy = (dy / d) * f;
      a.vx -= fx;
      a.vy -= fy;
      b.vx += fx;
      b.vy += fy;
    }
  }
  // Springs.
  for (const l of links) {
    const a = nodes[l.s];
    const b = nodes[l.t];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const f = ((d - l.dist) / d) * l.k * alpha;
    const wa = b.r / (a.r + b.r);
    a.vx += dx * f * wa;
    a.vy += dy * f * wa;
    b.vx -= dx * f * (1 - wa);
    b.vy -= dy * f * (1 - wa);
  }
  // Centre pull, damping, integrate.
  for (const p of nodes) {
    if (p.fixed) {
      p.vx = 0;
      p.vy = 0;
      continue;
    }
    p.vx -= p.x * 0.004 * alpha;
    p.vy -= p.y * 0.004 * alpha;
    p.vx *= 0.55;
    p.vy *= 0.55;
    p.x += p.vx;
    p.y += p.vy;
  }
}

export function bounds(g: Graph) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of g.nodes) {
    x0 = Math.min(x0, p.x - p.r);
    y0 = Math.min(y0, p.y - p.r);
    x1 = Math.max(x1, p.x + p.r);
    y1 = Math.max(y1, p.y + p.r);
  }
  return { x0, y0, x1, y1 };
}

/** Muted hues that read on a dark background, one per course. */
export const COURSE_COLORS = [
  "#2dd4bf",
  "#60a5fa",
  "#f472b6",
  "#fbbf24",
  "#a78bfa",
  "#4ade80",
  "#fb923c",
  "#38bdf8",
  "#f87171",
];
