import type { CheatSheetCategoryId, QuizQuestion } from "../types/study.ts";
import { QUESTIONS_PART_1 } from "./questions-part1.ts";
import { QUESTIONS_PART_2 } from "./questions-part2.ts";
import { QUESTIONS_PART_3 } from "./questions-part3.ts";
import { QUESTIONS_PART_4 } from "./questions-part4.ts";

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  ...QUESTIONS_PART_1,
  ...QUESTIONS_PART_2,
  ...QUESTIONS_PART_3,
  ...QUESTIONS_PART_4,
];

export function getQuestionsByModule(moduleId: number): QuizQuestion[] {
  return QUIZ_QUESTIONS.filter((q) => q.moduleId === moduleId);
}

function createRng(seed?: number): () => number {
  let s = (seed ?? Date.now()) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Returns a copy of the question with its 4 choices shuffled and correctIndex remapped.
 */
export function shuffleQuestionChoices(question: QuizQuestion, rand?: () => number): QuizQuestion {
  const nextRand = rand ?? createRng();
  const indexed = question.choices.map((text, idx) => ({ text, isCorrect: idx === question.correctIndex }));
  const shuffled = shuffleWithRng(indexed, nextRand);
  const newCorrectIndex = shuffled.findIndex((item) => item.isCorrect) as 0 | 1 | 2 | 3;
  return {
    ...question,
    choices: [shuffled[0].text, shuffled[1].text, shuffled[2].text, shuffled[3].text],
    correctIndex: newCorrectIndex,
  };
}

export interface CustomMockOptions {
  moduleIds?: number[];
  difficulties?: QuizQuestion["difficulty"][];
  count: number;
  shuffleChoices?: boolean;
  seed?: number;
}

/**
 * Generates a balanced mock exam from selected modules and optional difficulty filters.
 */
export function buildCustomMockQuestions(options: CustomMockOptions): QuizQuestion[] {
  const { moduleIds, difficulties, count, shuffleChoices = true, seed } = options;
  const modSet = moduleIds && moduleIds.length > 0 ? new Set(moduleIds) : null;
  const diffSet = difficulties && difficulties.length > 0 ? new Set(difficulties) : null;

  const pool = QUIZ_QUESTIONS.filter((q) => {
    if (modSet && !modSet.has(q.moduleId)) return false;
    if (diffSet && !diffSet.has(q.difficulty)) return false;
    return true;
  });

  if (pool.length === 0 || count <= 0) return [];

  const total = Math.min(count, pool.length);
  const byMod = new Map<number, QuizQuestion[]>();
  for (const q of pool) {
    const arr = byMod.get(q.moduleId) ?? [];
    arr.push(q);
    byMod.set(q.moduleId, arr);
  }

  const rand = createRng(seed);
  const activeModuleIds = shuffleWithRng(Array.from(byMod.keys()), rand);
  const shuffledByMod = new Map<number, QuizQuestion[]>();
  for (const id of activeModuleIds) {
    shuffledByMod.set(id, shuffleWithRng(byMod.get(id) ?? [], rand));
  }

  const picked: QuizQuestion[] = [];
  let round = 0;
  while (picked.length < total) {
    let addedInRound = false;
    for (const id of activeModuleIds) {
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

  const ordered = shuffleWithRng(picked, rand);
  return shuffleChoices ? ordered.map((q) => shuffleQuestionChoices(q, rand)) : ordered;
}

/**
 * Generates a balanced mock exam covering all 12 modules proportionally.
 */
export function buildBalancedMockQuestions(
  count: number,
  seed?: number,
  shuffleChoices = true,
): QuizQuestion[] {
  return buildCustomMockQuestions({ count, seed, shuffleChoices });
}

const DIFFICULTY_ORDER: Record<QuizQuestion["difficulty"], number> = {
  พื้นฐาน: 0,
  กลาง: 1,
  วิเคราะห์: 2,
};

export interface CheatSheetDrillOptions {
  category?: CheatSheetCategoryId | "all";
  moduleIds?: number[];
  difficulties?: QuizQuestion["difficulty"][];
  tieredOrder?: boolean;
  shuffle?: boolean;
  seed?: number;
}

/**
 * Returns questions tagged with cheat-sheet drill categories (years/numbers/sections/agencies).
 * When tieredOrder is true (default), sorts พื้นฐาน -> กลาง -> วิเคราะห์.
 */
export function getCheatSheetDrillQuestions(options: CheatSheetDrillOptions = {}): QuizQuestion[] {
  const {
    category = "all",
    moduleIds,
    difficulties,
    tieredOrder = true,
    shuffle = false,
    seed,
  } = options;
  const modSet = moduleIds && moduleIds.length > 0 ? new Set(moduleIds) : null;
  const diffSet = difficulties && difficulties.length > 0 ? new Set(difficulties) : null;

  let pool = QUIZ_QUESTIONS.filter((q) => {
    if (!q.drillCategory) return false;
    if (category !== "all" && q.drillCategory !== category) return false;
    if (modSet && !modSet.has(q.moduleId)) return false;
    if (diffSet && !diffSet.has(q.difficulty)) return false;
    return true;
  });

  if (pool.length === 0) return [];

  const rand = shuffle ? createRng(seed) : null;

  if (tieredOrder) {
    const grouped: Record<QuizQuestion["difficulty"], QuizQuestion[]> = {
      พื้นฐาน: [],
      กลาง: [],
      วิเคราะห์: [],
    };
    for (const q of pool) grouped[q.difficulty].push(q);
    pool = (["พื้นฐาน", "กลาง", "วิเคราะห์"] as const).flatMap((diff) => {
      const items = grouped[diff];
      return rand ? shuffleWithRng(items, rand) : items.sort((a, b) => a.moduleId - b.moduleId || a.id.localeCompare(b.id));
    });
  } else if (rand) {
    pool = shuffleWithRng(pool, rand);
  } else {
    pool = [...pool].sort(
      (a, b) =>
        DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty] ||
        a.moduleId - b.moduleId ||
        a.id.localeCompare(b.id),
    );
  }

  return rand ? pool.map((q) => shuffleQuestionChoices(q, rand)) : pool;
}


