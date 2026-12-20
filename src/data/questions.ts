import type { QuizQuestion } from "../types/study.ts";
import { QUESTIONS_PART_1 } from "./questions-part1.ts";
import { QUESTIONS_PART_2 } from "./questions-part2.ts";
import { QUESTIONS_PART_3 } from "./questions-part3.ts";

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  ...QUESTIONS_PART_1,
  ...QUESTIONS_PART_2,
  ...QUESTIONS_PART_3,
];

export function getQuestionsByModule(moduleId: number): QuizQuestion[] {
  return QUIZ_QUESTIONS.filter((q) => q.moduleId === moduleId);
}

/**
 * Generates a balanced mock exam covering all 11 modules proportionally.
 */
export function buildBalancedMockQuestions(count: number, seed?: number): QuizQuestion[] {
  const total = Math.min(count, QUIZ_QUESTIONS.length);
  const byMod = new Map<number, QuizQuestion[]>();
  for (const q of QUIZ_QUESTIONS) {
    const arr = byMod.get(q.moduleId) ?? [];
    arr.push(q);
    byMod.set(q.moduleId, arr);
  }

  let s = seed ?? Date.now();
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const shuffle = <T,>(items: T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const moduleIds = shuffle(Array.from(byMod.keys()));
  const shuffledByMod = new Map<number, QuizQuestion[]>();
  for (const id of moduleIds) {
    shuffledByMod.set(id, shuffle(byMod.get(id) ?? []));
  }

  const picked: QuizQuestion[] = [];
  let round = 0;
  while (picked.length < total) {
    let addedInRound = false;
    for (const id of moduleIds) {
      if (picked.length >= total) break;
      const list = shuffledByMod.get(id) ?? [];
      if (round < list.length) {
        picked.push(list[round]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return shuffle(picked);
}
