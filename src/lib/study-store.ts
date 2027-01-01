import { ESSAY_PROMPTS, INTERVIEW_QAS } from "../data/essays-and-interview.ts";
import { STUDY_MODULES } from "../data/modules.ts";
import { QUIZ_QUESTIONS } from "../data/questions.ts";
import type {
  CheatSheetCategoryId,
  FlashcardRating,
  FontScale,
  QuizDifficultyFilter,
  QuizSessionState,
  QuizSubMode,
  ReadingMode,
  ReadingTheme,
  StudyProgressState,
  VisualTreeNode,
} from "../types/study.ts";

export const STORAGE_KEY = "pattani-social-dev-pwa:progress:v2";

export function createDefaultQuizSession(): QuizSessionState {
  return {
    mode: "drill",
    drillModuleId: 1,
    drillFilter: "all",
    drillUnmasteredOnly: false,
    drillShuffle: false,
    drillSeed: 2569,
    drillIndexByModule: {},
    drillQuestionId: null,
    cheatCategory: "all",
    cheatDiffFilter: "all",
    cheatTieredOrder: true,
    cheatCompletedOnly: false,
    cheatUnmasteredOnly: false,
    cheatSeed: 2570,
    cheatIndex: 0,
    cheatQuestionId: null,
    mistakeIndex: 0,
    updatedAt: "",
  };
}

export function createDefaultProgress(): StudyProgressState {
  return {
    version: 2,
    updatedAt: "",
    completedModuleIds: [],
    bookmarkedModuleIds: [],
    moduleNotes: {},
    answeredQuestions: {},
    mistakeQuestionIds: [],
    flashcardRatings: {},
    essaySelfChecks: {},
    essayDrafts: {},
    customLiveFacts: {},
    completedSprintDays: [],
    checkedDocItems: [],
    mockHistory: [],
    lastReadModuleId: null,
    quizSession: createDefaultQuizSession(),
    theme: "paper",
    fontScale: "md",
    readingMode: "textbook",
    moduleReadingModes: {},
    hideQuizChoices: false,
  };
}

const VALID_THEMES = new Set<ReadingTheme>(["paper", "sepia", "night"]);
const VALID_SCALES = new Set<FontScale>(["sm", "md", "lg", "xl"]);
const VALID_RATINGS = new Set<FlashcardRating>(["mastered", "unsure", "forgot"]);
const VALID_READING_MODES = new Set<ReadingMode>(["textbook", "visual", "horror"]);
const VALID_QUIZ_MODES = new Set<QuizSubMode>(["drill", "cheatsheet", "mock", "mistakes"]);
const VALID_QUIZ_FILTERS = new Set<QuizDifficultyFilter>(["all", "hard", "วิเคราะห์", "กลาง", "พื้นฐาน"]);
const VALID_CHEAT_CATS = new Set<CheatSheetCategoryId | "all">([
  "all",
  "years",
  "numbers",
  "sections",
  "agencies",
  "acronyms",
]);

export function parseQuizSession(raw: unknown): QuizSessionState {
  const base = createDefaultQuizSession();
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Partial<QuizSessionState>;

  const drillIndexByModule: Record<number, number> = {};
  if (src.drillIndexByModule && typeof src.drillIndexByModule === "object") {
    for (const [k, v] of Object.entries(src.drillIndexByModule)) {
      const modId = Number(k);
      if (
        Number.isInteger(modId) &&
        modId >= 1 &&
        modId <= STUDY_MODULES.length &&
        typeof v === "number" &&
        Number.isFinite(v) &&
        v >= 0
      ) {
        drillIndexByModule[modId] = Math.min(1000, Math.floor(v));
      }
    }
  }

  const drillModuleId =
    typeof src.drillModuleId === "number" &&
    Number.isInteger(src.drillModuleId) &&
    src.drillModuleId >= 1 &&
    src.drillModuleId <= STUDY_MODULES.length
      ? src.drillModuleId
      : 1;

  return {
    mode: src.mode && VALID_QUIZ_MODES.has(src.mode) ? src.mode : "drill",
    drillModuleId,
    drillFilter: src.drillFilter && VALID_QUIZ_FILTERS.has(src.drillFilter) ? src.drillFilter : "all",
    drillUnmasteredOnly: typeof src.drillUnmasteredOnly === "boolean" ? src.drillUnmasteredOnly : false,
    drillShuffle: typeof src.drillShuffle === "boolean" ? src.drillShuffle : false,
    drillSeed: typeof src.drillSeed === "number" && Number.isFinite(src.drillSeed) ? Math.floor(src.drillSeed) : 2569,
    drillIndexByModule,
    drillQuestionId: typeof src.drillQuestionId === "string" && src.drillQuestionId.length <= 32 ? src.drillQuestionId : null,
    cheatCategory: src.cheatCategory && VALID_CHEAT_CATS.has(src.cheatCategory) ? src.cheatCategory : "all",
    cheatDiffFilter: src.cheatDiffFilter && VALID_QUIZ_FILTERS.has(src.cheatDiffFilter) ? src.cheatDiffFilter : "all",
    cheatTieredOrder: typeof src.cheatTieredOrder === "boolean" ? src.cheatTieredOrder : true,
    cheatCompletedOnly: typeof src.cheatCompletedOnly === "boolean" ? src.cheatCompletedOnly : false,
    cheatUnmasteredOnly: typeof src.cheatUnmasteredOnly === "boolean" ? src.cheatUnmasteredOnly : false,
    cheatSeed: typeof src.cheatSeed === "number" && Number.isFinite(src.cheatSeed) ? Math.floor(src.cheatSeed) : 2570,
    cheatIndex:
      typeof src.cheatIndex === "number" && Number.isFinite(src.cheatIndex) && src.cheatIndex >= 0
        ? Math.min(1000, Math.floor(src.cheatIndex))
        : 0,
    cheatQuestionId: typeof src.cheatQuestionId === "string" && src.cheatQuestionId.length <= 32 ? src.cheatQuestionId : null,
    mistakeIndex:
      typeof src.mistakeIndex === "number" && Number.isFinite(src.mistakeIndex) && src.mistakeIndex >= 0
        ? Math.min(1000, Math.floor(src.mistakeIndex))
        : 0,
    updatedAt: typeof src.updatedAt === "string" ? src.updatedAt : "",
  };
}

export function getEffectiveReadingMode(state: StudyProgressState, moduleId: number): ReadingMode {
  return state.moduleReadingModes[moduleId] ?? state.readingMode;
}

export function setGlobalReadingMode(state: StudyProgressState, mode: ReadingMode): StudyProgressState {
  return {
    ...state,
    readingMode: mode,
    moduleReadingModes: {},
  };
}

export function setModuleReadingMode(
  state: StudyProgressState,
  moduleId: number,
  mode: ReadingMode,
): StudyProgressState {
  return {
    ...state,
    moduleReadingModes: {
      ...state.moduleReadingModes,
      [moduleId]: mode,
    },
  };
}

export function toggleModuleReadingMode(state: StudyProgressState, moduleId: number): StudyProgressState {
  const current = getEffectiveReadingMode(state, moduleId);
  const next: ReadingMode = current === "horror" ? "textbook" : "horror";
  return {
    ...state,
    moduleReadingModes: {
      ...state.moduleReadingModes,
      [moduleId]: next,
    },
  };
}

export function parseProgressJson(raw: string): StudyProgressState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StudyProgressState> & {
      masteredFlashcardIds?: unknown;
    };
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
        if (!Number.isNaN(num) && typeof v === "string") moduleNotes[num] = v;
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

    const flashcardRatings: Record<string, FlashcardRating> = {};
    if (parsed.flashcardRatings && typeof parsed.flashcardRatings === "object") {
      for (const [k, v] of Object.entries(parsed.flashcardRatings)) {
        if (typeof v === "string" && VALID_RATINGS.has(v as FlashcardRating)) {
          flashcardRatings[k] = v as FlashcardRating;
        }
      }
    } else if (Array.isArray(parsed.masteredFlashcardIds)) {
      for (const id of parsed.masteredFlashcardIds) {
        if (typeof id === "string") flashcardRatings[id] = "mastered";
      }
    }

    const essaySelfChecks: Record<string, number[]> = {};
    if (parsed.essaySelfChecks && typeof parsed.essaySelfChecks === "object") {
      for (const [k, v] of Object.entries(parsed.essaySelfChecks)) {
        if (Array.isArray(v)) {
          essaySelfChecks[k] = v.filter((n): n is number => typeof n === "number");
        }
      }
    }

    const essayDrafts: Record<string, string> = {};
    if (parsed.essayDrafts && typeof parsed.essayDrafts === "object") {
      for (const [k, v] of Object.entries(parsed.essayDrafts)) {
        if (typeof v === "string") essayDrafts[k] = v;
      }
    }

    const customLiveFacts: Record<string, string> = {};
    if (parsed.customLiveFacts && typeof parsed.customLiveFacts === "object") {
      for (const [k, v] of Object.entries(parsed.customLiveFacts)) {
        if (typeof v === "string") customLiveFacts[k] = v;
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

    const moduleReadingModes: Record<number, ReadingMode> = {};
    if (parsed.moduleReadingModes && typeof parsed.moduleReadingModes === "object") {
      for (const [k, v] of Object.entries(parsed.moduleReadingModes)) {
        const num = Number(k);
        if (!Number.isNaN(num) && typeof v === "string" && VALID_READING_MODES.has(v as ReadingMode)) {
          moduleReadingModes[num] = v as ReadingMode;
        }
      }
    }

    return {
      ...base,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
      completedModuleIds: Array.from(new Set(completedModuleIds)),
      bookmarkedModuleIds: Array.from(new Set(bookmarkedModuleIds)),
      moduleNotes,
      answeredQuestions,
      mistakeQuestionIds: Array.from(new Set(mistakeQuestionIds)),
      flashcardRatings,
      essaySelfChecks,
      essayDrafts,
      customLiveFacts,
      completedSprintDays: Array.from(new Set(completedSprintDays)),
      checkedDocItems: Array.from(new Set(checkedDocItems)),
      mockHistory: mockHistory.slice(0, 30),
      lastReadModuleId: typeof parsed.lastReadModuleId === "number" ? parsed.lastReadModuleId : null,
      quizSession: parseQuizSession(parsed.quizSession),
      theme: parsed.theme && VALID_THEMES.has(parsed.theme) ? parsed.theme : "paper",
      fontScale: parsed.fontScale && VALID_SCALES.has(parsed.fontScale) ? parsed.fontScale : "md",
      readingMode:
        parsed.readingMode && VALID_READING_MODES.has(parsed.readingMode) ? parsed.readingMode : "textbook",
      moduleReadingModes,
      hideQuizChoices: typeof parsed.hideQuizChoices === "boolean" ? parsed.hideQuizChoices : false,
    };
  } catch {
    return null;
  }
}

function isoTimeMs(iso?: string): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function hasMeaningfulProgress(state: StudyProgressState): boolean {
  return (
    state.completedModuleIds.length > 0 ||
    state.bookmarkedModuleIds.length > 0 ||
    Object.keys(state.answeredQuestions).length > 0 ||
    Object.keys(state.flashcardRatings).length > 0 ||
    Object.keys(state.moduleNotes).some((k) => state.moduleNotes[Number(k)]?.trim().length > 0) ||
    Object.keys(state.essayDrafts).some((k) => state.essayDrafts[k]?.trim().length > 0) ||
    Object.keys(state.customLiveFacts).length > 0 ||
    state.mockHistory.length > 0 ||
    Boolean(state.quizSession.updatedAt)
  );
}

/**
 * Timestamp-aware merge used on initial Google sign-in so work done offline or
 * before signing in on one device is preserved cleanly alongside cloud progress.
 */
export function mergeProgressStates(
  local: StudyProgressState,
  remote: StudyProgressState,
): StudyProgressState {
  const localNewer = isoTimeMs(local.updatedAt) > isoTimeMs(remote.updatedAt);
  const primary = localNewer ? local : remote;
  const secondary = localNewer ? remote : local;

  const answeredQuestions: StudyProgressState["answeredQuestions"] = {
    ...secondary.answeredQuestions,
  };
  for (const [qId, rec] of Object.entries(primary.answeredQuestions)) {
    const prev = answeredQuestions[qId];
    if (!prev || isoTimeMs(rec.updatedAt) >= isoTimeMs(prev.updatedAt)) {
      answeredQuestions[qId] = rec;
    }
  }

  const mistakeSet = new Set<string>([
    ...secondary.mistakeQuestionIds,
    ...primary.mistakeQuestionIds,
  ]);
  for (const [qId, rec] of Object.entries(answeredQuestions)) {
    if (rec.isCorrect) mistakeSet.delete(qId);
    else mistakeSet.add(qId);
  }

  const mockById = new Map(secondary.mockHistory.map((m) => [m.id, m]));
  for (const m of primary.mockHistory) mockById.set(m.id, m);
  const mockHistory = Array.from(mockById.values())
    .sort((a, b) => isoTimeMs(b.takenAt) - isoTimeMs(a.takenAt))
    .slice(0, 30);

  const quizSession =
    isoTimeMs(local.quizSession.updatedAt) > isoTimeMs(remote.quizSession.updatedAt)
      ? {
          ...local.quizSession,
          drillIndexByModule: {
            ...remote.quizSession.drillIndexByModule,
            ...local.quizSession.drillIndexByModule,
          },
        }
      : {
          ...remote.quizSession,
          drillIndexByModule: {
            ...local.quizSession.drillIndexByModule,
            ...remote.quizSession.drillIndexByModule,
          },
        };

  const mergedUpdatedAt =
    isoTimeMs(local.updatedAt) >= isoTimeMs(remote.updatedAt)
      ? local.updatedAt || new Date().toISOString()
      : remote.updatedAt || new Date().toISOString();

  return {
    ...primary,
    version: 2,
    updatedAt: mergedUpdatedAt,
    completedModuleIds: Array.from(
      new Set([...secondary.completedModuleIds, ...primary.completedModuleIds]),
    ),
    bookmarkedModuleIds: Array.from(
      new Set([...secondary.bookmarkedModuleIds, ...primary.bookmarkedModuleIds]),
    ),
    moduleNotes: { ...secondary.moduleNotes, ...primary.moduleNotes },
    answeredQuestions,
    mistakeQuestionIds: Array.from(mistakeSet),
    flashcardRatings: { ...secondary.flashcardRatings, ...primary.flashcardRatings },
    essaySelfChecks: { ...secondary.essaySelfChecks, ...primary.essaySelfChecks },
    essayDrafts: { ...secondary.essayDrafts, ...primary.essayDrafts },
    customLiveFacts: { ...secondary.customLiveFacts, ...primary.customLiveFacts },
    completedSprintDays: Array.from(
      new Set([...secondary.completedSprintDays, ...primary.completedSprintDays]),
    ),
    checkedDocItems: Array.from(
      new Set([...secondary.checkedDocItems, ...primary.checkedDocItems]),
    ),
    mockHistory,
    lastReadModuleId: primary.lastReadModuleId ?? secondary.lastReadModuleId,
    quizSession,
    moduleReadingModes: {
      ...secondary.moduleReadingModes,
      ...primary.moduleReadingModes,
    },
  };
}

const CHEAT_CAT_LABELS: Record<CheatSheetCategoryId | "all", string> = {
  all: "รวมทุกหมวด",
  years: "ปี พ.ศ.",
  numbers: "ตัวเลข/เวลา",
  sections: "มาตรา",
  agencies: "หน่วยงาน",
  acronyms: "ชื่อย่อ",
};

export function formatQuizResumeLabel(session: QuizSessionState): string {
  if (session.mode === "cheatsheet") {
    return `เจาะสูตรจำ (${CHEAT_CAT_LABELS[session.cheatCategory]}) · ข้อที่ ${session.cheatIndex + 1}`;
  }
  if (session.mode === "mistakes") {
    return `ล้างแค้นข้อผิด · ข้อที่ ${session.mistakeIndex + 1}`;
  }
  if (session.mode === "mock") {
    return "จำลองสอบ / เลือกบทเอง";
  }
  const idx = session.drillIndexByModule[session.drillModuleId] ?? 0;
  return `บทที่ ${session.drillModuleId} · ข้อที่ ${idx + 1}`;
}

export function loadProgress(): StudyProgressState {
  if (typeof window === "undefined") return createDefaultProgress();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem("pattani-social-dev-pwa:progress:v1");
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
    // Ignore storage quota / private mode errors safely
  }
}

/** Strips ==highlight==, **bold**, and `formula` markers for clean TTS speech or plain-text search. */
export function stripHighlightMarkers(text: string): string {
  return text
    .replace(/==(.+?)==/g, "$1")
    .replace(/\*\*([^*]+?)\*\*/g, "$1")
    .replace(/`([^`]+?)`/g, "$1");
}

export interface ModuleReadiness {
  moduleId: number;
  tier: "S" | "A" | "B";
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
  readinessScore: number;
  moduleBreakdown: ModuleReadiness[];
}

export function computeReadinessMetrics(state: StudyProgressState): ReadinessMetrics {
  const totalModules = STUDY_MODULES.length;
  const totalQuestions = QUIZ_QUESTIONS.length;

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
      tier: mod.tier,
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

  const modRatio = totalModules > 0 ? modulesCompleted / totalModules : 0;
  const quizMasteryRatio = totalQuestions > 0 ? questionsCorrect / totalQuestions : 0;
  const readinessScore = Math.round((modRatio * 0.4 + quizMasteryRatio * 0.6) * 100);

  return {
    modulesCompleted,
    totalModules,
    questionsAnswered,
    questionsCorrect,
    totalQuestions,
    overallAccuracy,
    readinessScore,
    moduleBreakdown,
  };
}

export interface SearchHit {
  type: "module" | "question" | "essay" | "interview";
  id: string;
  moduleId?: number;
  title: string;
  snippet: string;
}

function collectVisualTreeStrings(node: VisualTreeNode): string[] {
  const out = [node.role ?? "", node.label, node.note ?? ""];
  if (node.children) {
    for (const child of node.children) {
      out.push(...collectVisualTreeStrings(child));
    }
  }
  return out;
}

export function searchAllContent(query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const hits: SearchHit[] = [];

  for (const mod of STUDY_MODULES) {
    const horrorEpisodes = mod.horrorEpisodes ?? [];
    const visualNote = mod.visualNote;
    const visualStrings = visualNote
      ? [
          visualNote.tagline,
          visualNote.diagramTitle,
          ...visualNote.diagramCards.flatMap((c) => [c.badge, c.subtitle ?? "", ...c.bullets]),
          ...(visualNote.secondaryDiagramCards ?? []).flatMap((c) => [c.badge, c.subtitle ?? "", ...c.bullets]),
          ...(visualNote.structureDiagrams ?? []).flatMap((d) => [
            d.title,
            d.subtitle ?? "",
            ...collectVisualTreeStrings(d.root),
          ]),
          visualNote.exampleTitle,
          ...visualNote.exampleBullets,
          visualNote.trapOneLiner,
        ]
      : [];
    const haystack = stripHighlightMarkers(
      [
        mod.shortTitle,
        mod.officialTitle,
        ...mod.quick30s,
        ...mod.memoryTricks,
        ...mod.examTraps,
        mod.pattaniContext,
        ...mod.sections.flatMap((s) => [
          s.heading,
          ...s.points,
          ...(s.workedCards
            ? s.workedCards.flatMap((c) => [
                c.title,
                c.rule,
                ...(c.bullets ?? []),
                c.example,
                ...c.steps,
                c.answer,
                c.tip ?? "",
              ])
            : []),
          ...(s.table ? [s.table.title, ...s.table.headers, ...s.table.rows.flat()] : []),
        ]),
        ...horrorEpisodes.flatMap((ep) => [ep.title, ...ep.paragraphs, ...ep.coverageItems]),
        ...visualStrings,
      ].join(" "),
    ).toLowerCase();

    if (haystack.includes(q)) {
      const matchSection = mod.sections.find(
        (s) =>
          s.heading.toLowerCase().includes(q) ||
          s.points.some((p) => stripHighlightMarkers(p).toLowerCase().includes(q)) ||
          Boolean(
            s.workedCards?.some((c) =>
              [c.title, c.rule, ...(c.bullets ?? []), c.example, ...c.steps, c.answer, c.tip ?? ""].some((txt) =>
                stripHighlightMarkers(txt).toLowerCase().includes(q),
              ),
            ),
          ) ||
          Boolean(
            s.table &&
              [s.table.title, ...s.table.headers, ...s.table.rows.flat()].some((cell) =>
                stripHighlightMarkers(cell).toLowerCase().includes(q),
              ),
          ),
      );
      const matchHorror = !matchSection
        ? horrorEpisodes.find(
            (ep) =>
              ep.title.toLowerCase().includes(q) ||
              ep.paragraphs.some((p) => stripHighlightMarkers(p).toLowerCase().includes(q)) ||
              ep.coverageItems.some((c) => c.toLowerCase().includes(q)),
          )
        : undefined;
      const matchVisual = !matchSection && !matchHorror && visualNote
        ? visualStrings.some((s) => stripHighlightMarkers(s).toLowerCase().includes(q))
        : false;
      hits.push({
        type: "module",
        id: `mod-${mod.id}`,
        moduleId: mod.id,
        title: `บทที่ ${mod.id} (Tier ${mod.tier}): ${mod.shortTitle}`,
        snippet: matchSection
          ? matchSection.heading
          : matchHorror
            ? `👻 ${matchHorror.title}`
            : matchVisual && visualNote
              ? `📒 ${visualNote.tagline}`
              : stripHighlightMarkers(mod.quick30s[0]),
      });
    }
  }

  for (const item of QUIZ_QUESTIONS) {
    if (
      item.question.toLowerCase().includes(q) ||
      item.explanation.toLowerCase().includes(q) ||
      item.reference.toLowerCase().includes(q) ||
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
        title: `อัตนัย: ${essay.title}`,
        snippet: essay.prompt,
      });
    }
  }

  for (const qa of INTERVIEW_QAS) {
    if (qa.question.toLowerCase().includes(q) || qa.sampleAnswer.toLowerCase().includes(q)) {
      hits.push({
        type: "interview",
        id: qa.id,
        title: "สัมภาษณ์ 100 คะแนน",
        snippet: qa.question,
      });
    }
  }

  return hits.slice(0, 24);
}
