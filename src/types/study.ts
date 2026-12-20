export type ModuleCategory = "law" | "policy" | "social" | "ops";

export interface ComparisonTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface StudySection {
  id: string;
  heading: string;
  summary?: string;
  points: string[];
  lawRef?: string;
  table?: ComparisonTable;
}

export interface StudyModule {
  id: number;
  slug: string;
  shortTitle: string;
  officialTitle: string;
  category: ModuleCategory;
  categoryLabel: string;
  examWeight: "สูงมาก" | "สูง" | "ปานกลาง";
  estimatedMinutes: number;
  executiveSummary: string[];
  keyNumbers: { label: string; value: string; note?: string }[];
  sections: StudySection[];
  memoryTricks: string[];
  examTraps: string[];
  pattaniContext: string;
}

export interface QuizQuestion {
  id: string;
  moduleId: number;
  difficulty: "พื้นฐาน" | "กลาง" | "วิเคราะห์";
  question: string;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  reference: string;
}

export interface Flashcard {
  id: string;
  moduleId: number;
  front: string;
  back: string;
  tag: string;
}

export interface EssayPrompt {
  id: string;
  moduleId: number;
  title: string;
  scenario: string;
  prompt: string;
  keyPointsToHit: string[];
  sampleOutline: string[];
  modelAnswer: string;
}

export interface InterviewCriterion {
  id: number;
  title: string;
  maxScore: number;
  description: string;
  tips: string[];
}

export interface InterviewQA {
  id: string;
  criterionId: number;
  question: string;
  intent: string;
  framework: string;
  sampleAnswer: string;
  avoidNote: string;
}

export type ReadingTheme = "paper" | "sepia" | "night";
export type FontScale = "sm" | "md" | "lg" | "xl";

export interface MockExamRecord {
  id: string;
  takenAt: string;
  modeLabel: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSec: number;
  byModule: Record<number, { correct: number; total: number }>;
}

export interface StudyProgressState {
  version: 1;
  completedModuleIds: number[];
  bookmarkedModuleIds: number[];
  moduleNotes: Record<number, string>;
  answeredQuestions: Record<string, { selectedIndex: number; isCorrect: boolean; updatedAt: string }>;
  mistakeQuestionIds: string[];
  masteredFlashcardIds: string[];
  completedSprintDays: number[];
  checkedDocItems: string[];
  mockHistory: MockExamRecord[];
  lastReadModuleId: number | null;
  theme: ReadingTheme;
  fontScale: FontScale;
}
