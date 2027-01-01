export type ModuleTier = "S" | "A" | "B";

export interface ComparisonTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface WorkedExampleCard {
  title: string;
  rule: string;
  bullets?: string[];
  example: string;
  steps: string[];
  answer: string;
  tip?: string;
}

export interface StudySection {
  id: string;
  heading: string;
  points: string[];
  workedCards?: WorkedExampleCard[];
  lawRef?: string;
  table?: ComparisonTable;
}

export interface HorrorEpisode {
  id: string;
  episodeNumber: 1 | 2 | 3;
  title: string;
  locationTime: string;
  paragraphs: string[];
  coverageItems: string[];
}

export interface VisualDiagramCard {
  badge: string;
  subtitle?: string;
  bullets: string[];
}

export interface VisualChartPoint {
  label: string;
  sublabel?: string;
  value: number;
  displayValue: string;
}

export type VisualTreeKind = "org-tree" | "flow" | "decision";

export type VisualTreeNodeTone = "root" | "branch" | "leaf" | "accent" | "trap";

export interface VisualTreeNode {
  id: string;
  role?: string;
  label: string;
  note?: string;
  tone?: VisualTreeNodeTone;
  keepVisible?: boolean;
  children?: VisualTreeNode[];
}

export interface VisualStructureDiagram {
  id: string;
  kind: VisualTreeKind;
  title: string;
  subtitle?: string;
  root: VisualTreeNode;
}

export interface VisualNotePage {
  moduleId: number;
  tagline: string;
  metaRightTop: string;
  metaRightBottom: string;
  diagramTitle: string;
  diagramCards: VisualDiagramCard[];
  secondaryDiagramTitle?: string;
  secondaryDiagramCards?: VisualDiagramCard[];
  structureDiagrams?: VisualStructureDiagram[];
  graphTitle: string;
  graphKind: "bar" | "ladder";
  graphXAxisLabel: string;
  graphYAxisLabel: string;
  graphPoints: VisualChartPoint[];
  exampleTitle: string;
  exampleBullets: string[];
  trapOneLiner: string;
}

export interface StudyModule {
  id: number;
  slug: string;
  tier: ModuleTier;
  tierLabel: string;
  shortTitle: string;
  officialTitle: string;
  estimatedMinutes: number;
  quick30s: string[];
  keyNumbers: { label: string; value: string; note?: string }[];
  sections: StudySection[];
  memoryTricks: string[];
  examTraps: string[];
  pattaniContext: string;
  horrorEpisodes?: HorrorEpisode[];
  visualNote?: VisualNotePage;
}

export type CheatSheetCategoryId = "years" | "numbers" | "sections" | "agencies" | "acronyms";

export interface QuizQuestion {
  id: string;
  moduleId: number;
  difficulty: "พื้นฐาน" | "กลาง" | "วิเคราะห์";
  drillCategory?: CheatSheetCategoryId;
  question: string;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  reference: string;
}

export type FlashcardRating = "mastered" | "unsure" | "forgot";

export interface Flashcard {
  id: string;
  moduleId: number;
  front: string;
  back: string;
  tag: string;
}

export type EssayPatternId = "project" | "case-study" | "policy" | "comparison" | "memo";

export interface EssayPrompt {
  id: string;
  moduleId: number;
  patternId: EssayPatternId;
  patternLabel: string;
  title: string;
  scenario: string;
  prompt: string;
  suggestedMinutes: number;
  decoderSteps: string[];
  starterTemplate: string;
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

export interface LiveFactItem {
  id: string;
  label: string;
  value: string;
  note: string;
}

export type ReadingTheme = "paper" | "sepia" | "night";
export type FontScale = "sm" | "md" | "lg" | "xl";
export type ReadingMode = "textbook" | "visual" | "horror";
export type QuizSubMode = "drill" | "cheatsheet" | "mock" | "mistakes";
export type QuizDifficultyFilter = "all" | "hard" | "วิเคราะห์" | "กลาง" | "พื้นฐาน";

export interface QuizSessionState {
  mode: QuizSubMode;
  drillModuleId: number;
  drillFilter: QuizDifficultyFilter;
  drillUnmasteredOnly: boolean;
  drillShuffle: boolean;
  drillSeed: number;
  drillIndexByModule: Record<number, number>;
  drillQuestionId: string | null;
  cheatCategory: CheatSheetCategoryId | "all";
  cheatDiffFilter: QuizDifficultyFilter;
  cheatTieredOrder: boolean;
  cheatCompletedOnly: boolean;
  cheatUnmasteredOnly: boolean;
  cheatSeed: number;
  cheatIndex: number;
  cheatQuestionId: string | null;
  mistakeIndex: number;
  updatedAt: string;
}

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
  version: 2;
  updatedAt: string;
  completedModuleIds: number[];
  bookmarkedModuleIds: number[];
  moduleNotes: Record<number, string>;
  answeredQuestions: Record<string, { selectedIndex: number; isCorrect: boolean; updatedAt: string }>;
  mistakeQuestionIds: string[];
  flashcardRatings: Record<string, FlashcardRating>;
  essaySelfChecks: Record<string, number[]>;
  essayDrafts: Record<string, string>;
  customLiveFacts: Record<string, string>;
  completedSprintDays: number[];
  checkedDocItems: string[];
  mockHistory: MockExamRecord[];
  lastReadModuleId: number | null;
  quizSession: QuizSessionState;
  theme: ReadingTheme;
  fontScale: FontScale;
  readingMode: ReadingMode;
  moduleReadingModes: Record<number, ReadingMode>;
  hideQuizChoices: boolean;
}
