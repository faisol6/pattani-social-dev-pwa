import { ESSAY_PROMPTS, INTERVIEW_QAS } from "../data/essays-and-interview.ts";
import { FLASHCARDS } from "../data/flashcards.ts";
import { STUDY_MODULES } from "../data/modules.ts";
import { QUIZ_QUESTIONS } from "../data/questions.ts";
import type { FontScale, ReadingTheme, StudyProgressState } from "../types/study.ts";

export const STORAGE_KEY = "pattani-social-dev-pwa:progress:v1";

export function createDefaultProgress(): StudyProgressState {
  return {
    version: 1,
    completedModuleIds: [],
    bookmarkedModuleIds: [],
    moduleNotes: {},
    answeredQuestions: {},
    mistakeQuestionIds: [],
    masteredFlashcardIds: [],
    completedSprintDays: [],
    checkedDocItems: [],
    mockHistory: [],
    lastReadModuleId: null,
    theme: "paper",
    fontScale: "md",
  };
}

const VALID_THEMES = new Set<ReadingTheme>(["paper", "sepia", "night"]);
const VALID_SCALES = new Set<FontScale>(["sm", "md", "lg", "xl"]);

export function parseProgressJson(raw: string): StudyProgressState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StudyProgressState> | null;
    if (!parsed || typeof parsed !== "object") return null;
    const base = createDefaultProgress();

    const completedModuleIds = Array.isArray(parsed.completedModuleIds)
      ? parsed.completedModuleIds.filter((n): n is number => typeof n === "number")
      : [];
    const bookmarkedModuleIds = Array.isArray(parsed.bookmarkedModuleIds)
      ? parsed.bookmarkedModuleIds.filter((n): n is number => typeof n === "number")
      : [];
    const mistakeQuestionIds = Array.isArray(parsed.mistakeQuestionIds)
      ? parsed.mistakeQuestionIds.filter((s): s is string => typeof s === "string")
      : [];
    const masteredFlashcardIds = Array.isArray(parsed.masteredFlashcardIds)
      ? parsed.masteredFlashcardIds.filter((s): s is string => typeof s === "string")
      : [];
    const completedSprintDays = Array.isArray(parsed.completedSprintDays)
      ? parsed.completedSprintDays.filter((n): n is number => typeof n === "number")
      : [];
    const checkedDocItems = Array.isArray(parsed.checkedDocItems)
      ? parsed.checkedDocItems.filter((s): s is string => typeof s === "string")
      : [];

    const moduleNotes: Record<number, string> = {};
    if (parsed.moduleNotes && typeof parsed.moduleNotes === "object") {
      for (const [k, v] of Object.entries(parsed.moduleNotes)) {
        const num = Number(k);
        if (!Number.isNaN(num) && typeof v === "string") {
          moduleNotes[num] = v;
        }
      }
    }

    const answeredQuestions: StudyProgressState["answeredQuestions"] = {};
    if (parsed.answeredQuestions && typeof parsed.answeredQuestions === "object") {
      for (const [k, v] of Object.entries(parsed.answeredQuestions)) {
        if (
          v &&
          typeof v === "object" &&
          typeof v.selectedIndex === "number" &&
          typeof v.isCorrect === "boolean" &&
          typeof v.updatedAt === "string"
        ) {
          answeredQuestions[k] = {
            selectedIndex: v.selectedIndex,
            isCorrect: v.isCorrect,
            updatedAt: v.updatedAt,
          };
        }
      }
    }

    const mockHistory = Array.isArray(parsed.mockHistory)
      ? parsed.mockHistory.filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.scorePercent === "number" &&
            typeof item.totalQuestions === "number",
        )
      : [];

    return {
      ...base,
      completedModuleIds: Array.from(new Set(completedModuleIds)),
      bookmarkedModuleIds: Array.from(new Set(bookmarkedModuleIds)),
      moduleNotes,
      answeredQuestions,
      mistakeQuestionIds: Array.from(new Set(mistakeQuestionIds)),
      masteredFlashcardIds: Array.from(new Set(masteredFlashcardIds)),
      completedSprintDays: Array.from(new Set(completedSprintDays)),
      checkedDocItems: Array.from(new Set(checkedDocItems)),
      mockHistory: mockHistory.slice(0, 30),
      lastReadModuleId: typeof parsed.lastReadModuleId === "number" ? parsed.lastReadModuleId : null,
      theme: parsed.theme && VALID_THEMES.has(parsed.theme) ? parsed.theme : "paper",
      fontScale: parsed.fontScale && VALID_SCALES.has(parsed.fontScale) ? parsed.fontScale : "md",
    };
  } catch {
    return null;
  }
}

export function loadProgress(): StudyProgressState {
  if (typeof window === "undefined") return createDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    return parseProgressJson(raw) ?? createDefaultProgress();
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(state: StudyProgressState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors safely
  }
}

export interface ModuleReadiness {
  moduleId: number;
  shortTitle: string;
  isCompleted: boolean;
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number | null;
}

export interface ReadinessMetrics {
  modulesCompleted: number;
  totalModules: number;
  questionsAnswered: number;
  questionsCorrect: number;
  totalQuestions: number;
  overallAccuracy: number;
  flashcardsMastered: number;
  totalFlashcards: number;
  readinessScore: number;
  moduleBreakdown: ModuleReadiness[];
  weakModules: ModuleReadiness[];
}

export function computeReadinessMetrics(state: StudyProgressState): ReadinessMetrics {
  const totalModules = STUDY_MODULES.length;
  const totalQuestions = QUIZ_QUESTIONS.length;
  const totalFlashcards = FLASHCARDS.length;

  const modulesCompleted = state.completedModuleIds.filter((id) =>
    STUDY_MODULES.some((m) => m.id === id),
  ).length;

  let questionsAnswered = 0;
  let questionsCorrect = 0;

  const moduleBreakdown: ModuleReadiness[] = STUDY_MODULES.map((mod) => {
    const modQuestions = QUIZ_QUESTIONS.filter((q) => q.moduleId === mod.id);
    let answered = 0;
    let correct = 0;
    for (const q of modQuestions) {
      const rec = state.answeredQuestions[q.id];
      if (rec) {
        answered += 1;
        questionsAnswered += 1;
        if (rec.isCorrect) {
          correct += 1;
          questionsCorrect += 1;
        }
      }
    }
    return {
      moduleId: mod.id,
      shortTitle: mod.shortTitle,
      isCompleted: state.completedModuleIds.includes(mod.id),
      answeredCount: answered,
      correctCount: correct,
      totalQuestions: modQuestions.length,
      accuracyPercent: answered > 0 ? Math.round((correct / answered) * 100) : null,
    };
  });

  const overallAccuracy =
    questionsAnswered > 0 ? Math.round((questionsCorrect / questionsAnswered) * 100) : 0;

  const flashcardsMastered = state.masteredFlashcardIds.filter((id) =>
    FLASHCARDS.some((f) => f.id === id),
  ).length;

  // Weighted readiness: 40% curriculum completion + 45% quiz mastery + 15% flashcards
  const modRatio = totalModules > 0 ? modulesCompleted / totalModules : 0;
  const quizMasteryRatio = totalQuestions > 0 ? questionsCorrect / totalQuestions : 0;
  const cardRatio = totalFlashcards > 0 ? flashcardsMastered / totalFlashcards : 0;
  const readinessScore = Math.round((modRatio * 0.4 + quizMasteryRatio * 0.45 + cardRatio * 0.15) * 100);

  const weakModules = moduleBreakdown
    .filter((m) => (m.accuracyPercent !== null && m.accuracyPercent < 70) || !m.isCompleted)
    .sort((a, b) => {
      const aScore = a.accuracyPercent ?? (a.isCompleted ? 65 : 30);
      const bScore = b.accuracyPercent ?? (b.isCompleted ? 65 : 30);
      return aScore - bScore;
    })
    .slice(0, 3);

  return {
    modulesCompleted,
    totalModules,
    questionsAnswered,
    questionsCorrect,
    totalQuestions,
    overallAccuracy,
    flashcardsMastered,
    totalFlashcards,
    readinessScore,
    moduleBreakdown,
    weakModules,
  };
}

export interface SearchHit {
  type: "module" | "question" | "flashcard" | "essay" | "interview";
  id: string;
  moduleId?: number;
  title: string;
  snippet: string;
}

export function searchAllContent(query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const hits: SearchHit[] = [];

  for (const mod of STUDY_MODULES) {
    const haystack = [
      mod.shortTitle,
      mod.officialTitle,
      ...mod.executiveSummary,
      ...mod.memoryTricks,
      ...mod.examTraps,
      mod.pattaniContext,
      ...mod.sections.flatMap((s) => [s.heading, ...s.points]),
    ]
      .join(" ")
      .toLowerCase();
    if (haystack.includes(q)) {
      const matchSection = mod.sections.find(
        (s) => s.heading.toLowerCase().includes(q) || s.points.some((p) => p.toLowerCase().includes(q)),
      );
      hits.push({
        type: "module",
        id: `mod-${mod.id}`,
        moduleId: mod.id,
        title: `บทที่ ${mod.id}: ${mod.shortTitle}`,
        snippet: matchSection ? matchSection.heading : mod.executiveSummary[0],
      });
    }
  }

  for (const item of QUIZ_QUESTIONS) {
    if (
      item.question.toLowerCase().includes(q) ||
      item.explanation.toLowerCase().includes(q) ||
      item.choices.some((c) => c.toLowerCase().includes(q))
    ) {
      hits.push({
        type: "question",
        id: item.id,
        moduleId: item.moduleId,
        title: `ข้อสอบ (บทที่ ${item.moduleId})`,
        snippet: item.question,
      });
    }
  }

  for (const card of FLASHCARDS) {
    if (card.front.toLowerCase().includes(q) || card.back.toLowerCase().includes(q)) {
      hits.push({
        type: "flashcard",
        id: card.id,
        moduleId: card.moduleId,
        title: `แฟลชการ์ด · ${card.tag} (บทที่ ${card.moduleId})`,
        snippet: card.front,
      });
    }
  }

  for (const essay of ESSAY_PROMPTS) {
    if (
      essay.title.toLowerCase().includes(q) ||
      essay.scenario.toLowerCase().includes(q) ||
      essay.modelAnswer.toLowerCase().includes(q)
    ) {
      hits.push({
        type: "essay",
        id: essay.id,
        moduleId: essay.moduleId,
        title: `แนวอัตนัย: ${essay.title}`,
        snippet: essay.prompt,
      });
    }
  }

  for (const qa of INTERVIEW_QAS) {
    if (qa.question.toLowerCase().includes(q) || qa.sampleAnswer.toLowerCase().includes(q)) {
      hits.push({
        type: "interview",
        id: qa.id,
        title: "แนวสัมภาษณ์",
        snippet: qa.question,
      });
    }
  }

  return hits.slice(0, 24);
}
