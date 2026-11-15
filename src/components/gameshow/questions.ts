import { docFlipcards, docQuizzes, isDoc } from "@/lib/api";
import {
  courseIndex,
  fold,
  isContentWord,
  shuffle,
  termKey,
  tokenize,
  type Corpus,
  type LessonRef,
} from "@/components/cloze/kit/corpus";

/**
 * Builds a round of questions from real course material:
 * - lesson quizzes (blockQuiz) are used as written, answers shuffled;
 * - flashcards (term / definition) become multiple choice, using the
 *   other cards of the same course as wrong answers.
 */

export interface ShowOption {
  id: string;
  text: string;
  correct: boolean;
}

export interface ShowQuestion {
  id: string;
  kind: "quiz" | "card";
  prompt: string;
  /** Short line above the prompt ("Which term matches…"). */
  lead: string;
  options: ShowOption[];
  multi: boolean;
  lesson: LessonRef;
  corpus: Corpus;
}

export interface Pool {
  quizzes: number;
  cards: number;
  questions: ShowQuestion[];
}

export const ROUND_LENGTH = 15;

export function buildPool(corpora: Corpus[]): Pool {
  const quizQs: ShowQuestion[] = [];
  const cardQs: ShowQuestion[] = [];
  let cards = 0;

  for (const corpus of corpora) {
    const deck: { term: string; def: string; lesson: LessonRef }[] = [];
    for (const lesson of corpus.lessons) {
      const doc = corpus.content[lesson.uuid]?.content;
      if (!isDoc(doc)) continue;
      for (const q of docQuizzes(doc)) {
        const answers = q.answers.filter((a) => a.answer.trim());
        if (answers.length < 2 || !answers.some((a) => a.correct)) continue;
        const nCorrect = answers.filter((a) => a.correct).length;
        quizQs.push({
          id: q.question_id,
          kind: "quiz",
          lead: nCorrect > 1 ? "Pick every right answer" : "Pick one answer",
          prompt: q.question,
          options: shuffle(answers.map((a) => ({ id: a.answer_id, text: a.answer, correct: a.correct }))),
          multi: nCorrect > 1,
          lesson,
          corpus,
        });
      }
      for (const c of docFlipcards(doc)) {
        if (c.question.trim() && c.answer.trim()) deck.push({ term: c.question.trim(), def: c.answer.trim(), lesson });
      }
    }
    cards += deck.length;

    deck.forEach((card, i) => {
      // Wrong answers: cards from the same lesson first (same topic, so
      // they're plausible), then the rest of the course.
      const others = shuffle(deck.filter((c, j) => j !== i)).sort(
        (a, b) => Number(b.lesson.uuid === card.lesson.uuid) - Number(a.lesson.uuid === card.lesson.uuid)
      );
      const askTerm = (i + card.term.length) % 2 === 0;
      const pick = (field: "term" | "def") => {
        const seen = new Set([fold(card[field])]);
        const out: string[] = [];
        for (const o of others) {
          const k = fold(o[field]);
          if (seen.has(k)) continue;
          seen.add(k);
          out.push(o[field]);
          if (out.length === 3) break;
        }
        return out;
      };
      const field = askTerm ? "term" : "def";
      const wrong = pick(field);
      if (wrong.length < 2) return;
      cardQs.push({
        id: `${card.lesson.uuid}:card:${i}`,
        kind: "card",
        lead: askTerm ? "Which term matches this description?" : "What does this mean?",
        prompt: askTerm ? card.def : card.term,
        options: shuffle([
          { id: "right", text: card[field], correct: true },
          ...wrong.map((w, k) => ({ id: `wrong-${k}`, text: w, correct: false })),
        ]),
        multi: false,
        lesson: card.lesson,
        corpus,
      });
    });
  }
  return { quizzes: quizQs.length, cards, questions: [...quizQs, ...cardQs] };
}

/** A round: shuffled, about half quizzes and half flashcards when both exist. */
export function dealRound(pool: Pool, size = ROUND_LENGTH): ShowQuestion[] {
  const quiz = shuffle(pool.questions.filter((q) => q.kind === "quiz"));
  const card = shuffle(pool.questions.filter((q) => q.kind === "card"));
  const out: ShowQuestion[] = [];
  while (out.length < size && (quiz.length || card.length)) {
    const from = out.length % 2 === 0 ? (quiz.length ? quiz : card) : card.length ? card : quiz;
    out.push(from.shift()!);
  }
  return out;
}

/** Streak 0–2 → ×1, 3–5 → ×2, 6–9 → ×3, 10+ → ×4. */
export function multiplierFor(streak: number): number {
  if (streak >= 10) return 4;
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

export const SECONDS = 15;
export const LIVES = 3;

/** 100 points, plus 10 per second left, times the streak multiplier. */
export function pointsFor(secondsLeft: number, streakAfter: number): number {
  return Math.round((100 + Math.max(0, secondsLeft) * 10) * multiplierFor(streakAfter));
}

/* ───────────────────────── Where it's taught ───────────────────────── */

/**
 * Quizzes sit in "check your understanding" lessons, so for review we
 * look for the sentence that teaches the answer: every sentence in the
 * course is scored by the rare words it shares with the question and
 * its right answer (summed idf), with a bonus for the same chapter.
 */
export function findTeaching(q: ShowQuestion): { lesson: LessonRef; sentence: string } | null {
  const idx = courseIndex(q.corpus);
  const text = `${q.prompt} ${q.options.filter((o) => o.correct).map((o) => o.text).join(" ")}`;
  const keys = new Set(tokenize(text).filter(isContentWord).map((t) => termKey(t.norm)));
  let best: { lesson: LessonRef; sentence: string; score: number } | null = null;
  for (const s of q.corpus.sentences) {
    if (s.lesson.uuid === q.lesson.uuid) continue;
    const seen = new Set<string>();
    let score = 0;
    for (const t of tokenize(s.text)) {
      if (!isContentWord(t)) continue;
      const k = termKey(t.norm);
      if (!keys.has(k) || seen.has(k)) continue;
      seen.add(k);
      score += idx.terms.get(k)?.idf ?? 0;
    }
    if (s.lesson.chapterIndex === q.lesson.chapterIndex) score *= 1.5;
    if (score > (best?.score ?? 0)) best = { lesson: s.lesson, sentence: s.text, score };
  }
  return best && best.score >= 2 ? { lesson: best.lesson, sentence: best.sentence } : null;
}
