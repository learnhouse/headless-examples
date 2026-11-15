import { plainText, type Corpus, type LessonRef } from "@/components/cloze/kit/corpus";

export interface Passage {
  id: string;
  index: number;
  text: string;
  lesson: LessonRef;
  /** First sentence as written, used to find the passage in the lesson. */
  anchor: string;
}

const TYPEABLE = /^[\x20-\x7E]+$/;
const MIN = 140;
const MAX = 320;

/**
 * Cuts a lesson into typing passages: consecutive sentences, joined
 * until a passage is 140–320 characters. Typographic quotes and dashes
 * become keyboard characters; sentences with symbols you can't type
 * (⌘, arrows, emoji) are skipped.
 */
export function lessonPassages(corpus: Corpus, lessonUuid: string): Passage[] {
  const lesson = corpus.lessons.find((l) => l.uuid === lessonUuid);
  if (!lesson) return [];
  const out: Passage[] = [];
  let buf: string[] = [];
  let anchor = "";
  const flush = () => {
    const text = buf.join(" ");
    if (text.length >= 40) out.push({ id: `${lessonUuid}:${out.length}`, index: out.length, text, lesson, anchor });
    buf = [];
    anchor = "";
  };
  for (const s of corpus.sentences) {
    if (s.lesson.uuid !== lessonUuid) continue;
    const t = plainText(s.text);
    if (!TYPEABLE.test(t)) {
      if (buf.join(" ").length >= MIN) flush();
      continue;
    }
    if (buf.length && buf.join(" ").length + t.length + 1 > MAX) flush();
    if (!buf.length) anchor = s.text;
    buf.push(t);
    if (buf.join(" ").length >= MIN) flush();
  }
  if (buf.length) flush();
  return out;
}

export function typeableLessons(corpus: Corpus): LessonRef[] {
  return corpus.lessons.filter((l) => lessonPassages(corpus, l.uuid).length > 0);
}

export interface RunStats {
  wpm: number;
  accuracy: number;
  seconds: number;
  errors: number;
  chars: number;
}

/**
 * WPM counts correctly typed characters / 5 per minute (the standard
 * "word" is five characters). Accuracy is right keystrokes over all
 * keystrokes, so a fixed typo still counts against it.
 */
export function stats(passage: string, typed: string, keystrokes: number, errors: number, ms: number): RunStats {
  let right = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === passage[i]) right++;
  const minutes = ms / 60000;
  return {
    wpm: minutes > 0.02 ? Math.round(right / 5 / minutes) : 0,
    accuracy: keystrokes ? Math.max(0, Math.round(((keystrokes - errors) / keystrokes) * 100)) : 100,
    seconds: ms / 1000,
    errors,
    chars: typed.length,
  };
}
