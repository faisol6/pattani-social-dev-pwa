"use client";

import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  Filter,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Target,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { STUDY_MODULES } from "@/data/modules";
import {
  QUIZ_QUESTIONS,
  buildBalancedMockQuestions,
  buildCustomMockQuestions,
  getCheatSheetDrillQuestions,
  getQuestionsByModule,
  shuffleQuestionChoices,
} from "@/data/questions";
import { formatQuizResumeLabel } from "@/lib/study-store";
import type {
  CheatSheetCategoryId,
  MockExamRecord,
  QuizDifficultyFilter,
  QuizQuestion,
  QuizSessionState,
  QuizSubMode,
  StudyProgressState,
} from "@/types/study";

export type { QuizSubMode };

type DifficultyFilter = QuizDifficultyFilter;

const CHEAT_CATEGORY_META: { id: CheatSheetCategoryId | "all"; label: string; badge: string }[] = [
  { id: "all", label: "ทั้งหมด", badge: "รวม 5 หมวด" },
  { id: "years", label: "📅 ปี พ.ศ. & วันบังคับใช้", badge: "ปี พ.ศ." },
  { id: "numbers", label: "🔢 ตัวเลข & ระยะเวลา", badge: "ตัวเลข/เวลา" },
  { id: "sections", label: "⚖️ มาตรา & ข้อยกเว้น", badge: "มาตรา/ข้อยกเว้น" },
  { id: "agencies", label: "🏛️ หน่วยงาน & คณะกรรมการ", badge: "หน่วยงาน/คกก." },
  { id: "acronyms", label: "🔤 ชื่อย่อ ↔ ชื่อเต็ม", badge: "ชื่อย่อ/เต็ม" },
];

interface QuizTabProps {
  mode: QuizSubMode;
  drillModuleId: number;
  cheatCategory: CheatSheetCategoryId | "all";
  progress: StudyProgressState;
  hideQuizChoices: boolean;
  cloudSyncUserEmail?: string | null;
  cloudSyncStatus?: "idle" | "syncing" | "synced" | "error";
  onOpenCloudSync: () => void;
  onToggleHideQuizChoices: () => void;
  onModeChange: (mode: QuizSubMode) => void;
  onDrillModuleChange: (moduleId: number) => void;
  onCheatCategoryChange: (category: CheatSheetCategoryId | "all") => void;
  onUpdateQuizSession: (updater: (prev: QuizSessionState) => QuizSessionState) => void;
  onRecordAnswer: (questionId: string, selectedIndex: number, isCorrect: boolean) => void;
  onSaveMockRecord: (record: MockExamRecord) => void;
  onOpenModule: (moduleId: number) => void;
}

const CHOICE_LABELS = ["ก", "ข", "ค", "ง"];

function formatTimer(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getAllowedDifficulties(filter: DifficultyFilter): QuizQuestion["difficulty"][] | undefined {
  if (filter === "all") return undefined;
  if (filter === "hard") return ["กลาง", "วิเคราะห์"];
  return [filter];
}

function shuffleDeterministic<T>(items: T[], seed: number): T[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function QuizTab({
  mode,
  drillModuleId,
  cheatCategory,
  progress,
  hideQuizChoices,
  cloudSyncUserEmail,
  cloudSyncStatus = "idle",
  onOpenCloudSync,
  onToggleHideQuizChoices,
  onModeChange,
  onDrillModuleChange,
  onCheatCategoryChange,
  onUpdateQuizSession,
  onRecordAnswer,
  onSaveMockRecord,
  onOpenModule,
}: QuizTabProps) {
  const session = progress.quizSession;

  // Recall Gate: tracks the single question key whose choices are temporarily revealed while hideQuizChoices is ON
  const [revealedQuestionKey, setRevealedQuestionKey] = useState<string | null>(null);

  // Ephemeral selection & unmastered snapshots (actual cursor/filters live in persisted progress.quizSession)
  const [drillSnapshot, setDrillSnapshot] = useState<{ scopeKey: string; ids: string[] } | null>(null);
  const [drillSelection, setDrillSelection] = useState<{
    key: string;
    question: QuizQuestion;
    selected: number;
  } | null>(null);

  const [cheatSnapshot, setCheatSnapshot] = useState<{ scopeKey: string; ids: string[] } | null>(null);
  const [cheatSelection, setCheatSelection] = useState<{
    key: string;
    question: QuizQuestion;
    selected: number;
  } | null>(null);

  // Persisted drill filters/order from progress.quizSession
  const drillFilter = session.drillFilter;
  const drillShuffle = session.drillShuffle;
  const drillSeed = session.drillSeed;
  const drillUnmasteredOnly = session.drillUnmasteredOnly;

  // Persisted cheat-sheet filters/order from progress.quizSession
  const cheatDiffFilter = session.cheatDiffFilter;
  const cheatTieredOrder = session.cheatTieredOrder;
  const cheatCompletedOnly = session.cheatCompletedOnly;
  const cheatUnmasteredOnly = session.cheatUnmasteredOnly;
  const cheatSeed = session.cheatSeed;

  // Custom Mock Exam builder state
  const [customSelectedModules, setCustomSelectedModules] = useState<number[]>(() =>
    progress.completedModuleIds.length > 0 ? [...progress.completedModuleIds].sort((a, b) => a - b) : [1, 2],
  );
  const [customCount, setCustomCount] = useState<number>(20);
  const [customDifficulty, setCustomDifficulty] = useState<DifficultyFilter>("all");
  const [customShuffleChoices, setCustomShuffleChoices] = useState<boolean>(true);
  const [mockRunCounter, setMockRunCounter] = useState<number>(1);

  // Active Mock Exam state
  const [mockQuestions, setMockQuestions] = useState<QuizQuestion[]>([]);
  const [mockAnswers, setMockAnswers] = useState<Record<string, number>>({});
  const [mockIdx, setMockIdx] = useState<number>(0);
  const [mockRemainingSec, setMockRemainingSec] = useState<number>(0);
  const [mockTotalSec, setMockTotalSec] = useState<number>(0);
  const [mockLabel, setMockLabel] = useState<string>("");
  const [mockSubmitted, setMockSubmitted] = useState<boolean>(false);
  const [mockReviewOnlyWrong, setMockReviewOnlyWrong] = useState<boolean>(false);
  const [lastMockResult, setLastMockResult] = useState<MockExamRecord | null>(null);

  // Mistake revenge review snapshot (cursor index lives in session.mistakeIndex)
  const [mistakeReview, setMistakeReview] = useState<{
    question: QuizQuestion;
    selectedIndex: number;
    wasCleared: boolean;
  } | null>(null);

  const isMastered = useCallback(
    (questionId: string) => progress.answeredQuestions[questionId]?.isCorrect === true,
    [progress.answeredQuestions],
  );

  const drillScopeKey = `${drillModuleId}-${drillFilter}`;
  const drillKey = `${drillModuleId}-${drillFilter}-${drillShuffle}-${drillUnmasteredOnly}-${drillSeed}`;

  const rawModuleQuestions = useMemo(() => getQuestionsByModule(drillModuleId), [drillModuleId]);

  const drillBaseList = useMemo(() => {
    const allowed = getAllowedDifficulties(drillFilter);
    return allowed ? rawModuleQuestions.filter((q) => allowed.includes(q.difficulty)) : rawModuleQuestions;
  }, [rawModuleQuestions, drillFilter]);

  const drillMasteredCount = useMemo(
    () => drillBaseList.filter((q) => isMastered(q.id)).length,
    [drillBaseList, isMastered],
  );
  const drillUnmasteredLiveIds = useMemo(
    () => drillBaseList.filter((q) => !isMastered(q.id)).map((q) => q.id),
    [drillBaseList, isMastered],
  );

  const drillList = useMemo(() => {
    let pool = drillBaseList;
    if (drillUnmasteredOnly) {
      const activeIds =
        drillSnapshot && drillSnapshot.scopeKey === drillScopeKey
          ? drillSnapshot.ids
          : drillUnmasteredLiveIds;
      const idSet = new Set(activeIds);
      pool = drillBaseList.filter((q) => idSet.has(q.id));
    }

    if (!drillShuffle) return pool;

    const ordered = shuffleDeterministic(pool, drillSeed + drillModuleId * 97);
    let s = (drillSeed + drillModuleId * 313) >>> 0;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return ordered.map((q) => shuffleQuestionChoices(q, rand));
  }, [drillBaseList, drillUnmasteredOnly, drillSnapshot, drillScopeKey, drillUnmasteredLiveIds, drillShuffle, drillSeed, drillModuleId]);

  const savedDrillModuleIdx = session.drillIndexByModule[drillModuleId] ?? 0;
  const drillIdx = useMemo(() => {
    if (session.drillModuleId === drillModuleId && session.drillQuestionId) {
      const found = drillList.findIndex((q) => q.id === session.drillQuestionId);
      if (found >= 0) return found;
    }
    return savedDrillModuleIdx;
  }, [session.drillModuleId, session.drillQuestionId, drillModuleId, drillList, savedDrillModuleIdx]);

  const safeDrillIdx = drillList.length > 0 ? Math.min(drillIdx, drillList.length - 1) : 0;
  const currentDrill = drillList[safeDrillIdx];
  const activeDrillSelection =
    drillSelection &&
    drillSelection.key === drillKey &&
    (!session.drillQuestionId || drillSelection.question.id === session.drillQuestionId)
      ? drillSelection
      : null;
  const activeDrill = activeDrillSelection?.question ?? currentDrill;
  const drillSelected = activeDrillSelection ? activeDrillSelection.selected : null;

  const customAvailableCount = useMemo(() => {
    if (customSelectedModules.length === 0) return 0;
    const modSet = new Set(customSelectedModules);
    const allowed = getAllowedDifficulties(customDifficulty);
    return QUIZ_QUESTIONS.filter(
      (q) => modSet.has(q.moduleId) && (!allowed || allowed.includes(q.difficulty)),
    ).length;
  }, [customSelectedModules, customDifficulty]);

  const effectiveCustomCount =
    customCount === 0 ? customAvailableCount : Math.min(customCount, customAvailableCount);
  const suggestedCustomMinutes = Math.max(5, Math.ceil(effectiveCustomCount * 1.2));

  const mistakeQuestions = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => progress.mistakeQuestionIds.includes(q.id)),
    [progress.mistakeQuestionIds],
  );
  const safeMistakeIdx =
    mistakeQuestions.length > 0 ? Math.min(session.mistakeIndex, mistakeQuestions.length - 1) : 0;
  const currentMistake = mistakeQuestions[safeMistakeIdx];
  const activeMistake = mistakeReview?.question ?? currentMistake;

  const launchMockSession = (qs: QuizQuestion[], minutes: number, label: string) => {
    if (qs.length === 0) return;
    setMockQuestions(qs);
    setMockAnswers({});
    setMockIdx(0);
    setMockRemainingSec(minutes * 60);
    setMockTotalSec(minutes * 60);
    setMockLabel(label);
    setMockSubmitted(false);
    setMockReviewOnlyWrong(false);
    setLastMockResult(null);
    setMockRunCounter((n) => n + 1);
  };

  const startPresetMock = (count: number, minutes: number, label: string) => {
    const qs = buildBalancedMockQuestions(count, Date.now() + mockRunCounter * 131, true);
    launchMockSession(qs, minutes, label);
  };

  const startCustomMock = () => {
    if (customSelectedModules.length === 0 || effectiveCustomCount === 0) return;
    const sortedMods = [...customSelectedModules].sort((a, b) => a - b);
    const allowed = getAllowedDifficulties(customDifficulty);
    const qs = buildCustomMockQuestions({
      moduleIds: sortedMods,
      difficulties: allowed,
      count: effectiveCustomCount,
      shuffleChoices: customShuffleChoices,
      seed: Date.now() + mockRunCounter * 197,
    });
    const modSummary =
      sortedMods.length === STUDY_MODULES.length
        ? `ครบ ${STUDY_MODULES.length} บท`
        : sortedMods.length <= 4
          ? `บท ${sortedMods.join(", ")}`
          : `เลือกเอง ${sortedMods.length} บท`;
    const diffTag =
      customDifficulty === "hard"
        ? " · ระดับกลาง+วิเคราะห์"
        : customDifficulty === "วิเคราะห์"
          ? " · วิเคราะห์ล้วน"
          : "";
    launchMockSession(qs, suggestedCustomMinutes, `จำลองสอบเลือกบท (${modSummary}${diffTag})`);
  };

  const toggleCustomModule = (modId: number) => {
    setCustomSelectedModules((prev) =>
      prev.includes(modId) ? prev.filter((id) => id !== modId) : [...prev, modId].sort((a, b) => a - b),
    );
  };

  const finishMock = useCallback(() => {
    if (mockSubmitted || mockQuestions.length === 0) return;
    let correctCount = 0;
    const byModule: Record<number, { correct: number; total: number }> = {};

    for (const q of mockQuestions) {
      const chosen = mockAnswers[q.id];
      const isCorrect = chosen === q.correctIndex;
      if (isCorrect) correctCount += 1;
      if (chosen !== undefined) onRecordAnswer(q.id, chosen, isCorrect);
      const bucket = byModule[q.moduleId] ?? { correct: 0, total: 0 };
      bucket.total += 1;
      if (isCorrect) bucket.correct += 1;
      byModule[q.moduleId] = bucket;
    }

    const record: MockExamRecord = {
      id: `mock-${Date.now()}`,
      takenAt: new Date().toISOString(),
      modeLabel: mockLabel,
      totalQuestions: mockQuestions.length,
      correctCount,
      scorePercent: Math.round((correctCount / mockQuestions.length) * 100),
      durationSec: Math.max(1, mockTotalSec - mockRemainingSec),
      byModule,
    };
    onSaveMockRecord(record);
    setLastMockResult(record);
    setMockSubmitted(true);
  }, [
    mockAnswers,
    mockLabel,
    mockQuestions,
    mockRemainingSec,
    mockSubmitted,
    mockTotalSec,
    onRecordAnswer,
    onSaveMockRecord,
  ]);

  const finishMockRef = useRef(finishMock);
  useEffect(() => {
    finishMockRef.current = finishMock;
  }, [finishMock]);

  const mockActive = mockQuestions.length > 0 && !mockSubmitted;
  useEffect(() => {
    if (!mockActive) return;
    const id = window.setInterval(() => {
      setMockRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          window.setTimeout(() => finishMockRef.current(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mockActive]);

  const perModuleCount = rawModuleQuestions.length;
  const totalQuestionCount = QUIZ_QUESTIONS.length;
  const completedCount = progress.completedModuleIds.length;

  const cheatCategoryCounts = useMemo(() => {
    const counts: Record<CheatSheetCategoryId | "all", number> = {
      all: 0,
      years: 0,
      numbers: 0,
      sections: 0,
      agencies: 0,
      acronyms: 0,
    };
    for (const q of QUIZ_QUESTIONS) {
      if (!q.drillCategory) continue;
      counts.all += 1;
      counts[q.drillCategory] += 1;
    }
    return counts;
  }, []);

  const cheatScopeKey = `${cheatCategory}-${cheatDiffFilter}-${cheatCompletedOnly}`;
  const cheatKey = `${cheatCategory}-${cheatDiffFilter}-${cheatTieredOrder}-${cheatCompletedOnly}-${cheatUnmasteredOnly}-${cheatSeed}`;

  const cheatBaseList = useMemo(
    () =>
      getCheatSheetDrillQuestions({
        category: cheatCategory,
        moduleIds: cheatCompletedOnly && completedCount > 0 ? progress.completedModuleIds : undefined,
        difficulties: getAllowedDifficulties(cheatDiffFilter),
        tieredOrder: cheatTieredOrder,
        shuffle: !cheatTieredOrder,
        seed: cheatSeed,
      }),
    [cheatCategory, cheatCompletedOnly, completedCount, progress.completedModuleIds, cheatDiffFilter, cheatTieredOrder, cheatSeed],
  );

  const cheatMasteredCount = useMemo(
    () => cheatBaseList.filter((q) => isMastered(q.id)).length,
    [cheatBaseList, isMastered],
  );
  const cheatUnmasteredLiveIds = useMemo(
    () => cheatBaseList.filter((q) => !isMastered(q.id)).map((q) => q.id),
    [cheatBaseList, isMastered],
  );

  const cheatList = useMemo(() => {
    if (!cheatUnmasteredOnly) return cheatBaseList;
    const activeIds =
      cheatSnapshot && cheatSnapshot.scopeKey === cheatScopeKey
        ? cheatSnapshot.ids
        : cheatUnmasteredLiveIds;
    const idSet = new Set(activeIds);
    return cheatBaseList.filter((q) => idSet.has(q.id));
  }, [cheatBaseList, cheatUnmasteredOnly, cheatSnapshot, cheatScopeKey, cheatUnmasteredLiveIds]);

  const cheatIdx = useMemo(() => {
    if (session.cheatCategory === cheatCategory && session.cheatQuestionId) {
      const found = cheatList.findIndex((q) => q.id === session.cheatQuestionId);
      if (found >= 0) return found;
    }
    return session.cheatIndex;
  }, [session.cheatCategory, session.cheatQuestionId, session.cheatIndex, cheatCategory, cheatList]);

  const safeCheatIdx = cheatList.length > 0 ? Math.min(cheatIdx, cheatList.length - 1) : 0;
  const currentCheat = cheatList[safeCheatIdx];
  const activeCheatSelection =
    cheatSelection &&
    cheatSelection.key === cheatKey &&
    (!session.cheatQuestionId || cheatSelection.question.id === session.cheatQuestionId)
      ? cheatSelection
      : null;
  const activeCheat = activeCheatSelection?.question ?? currentCheat;
  const cheatSelected = activeCheatSelection ? activeCheatSelection.selected : null;

  // Active Recall key for the currently visible question across drill / cheatsheet / mistakes
  const drillRevealKey = activeDrill ? `drill-${drillKey}-${activeDrill.id}` : null;
  const cheatRevealKey = activeCheat ? `cheat-${cheatKey}-${activeCheat.id}` : null;
  const mistakeRevealKey = activeMistake ? `mistake-${activeMistake.id}-${safeMistakeIdx}` : null;

  const drillChoicesHidden =
    hideQuizChoices && drillSelected === null && drillRevealKey !== null && revealedQuestionKey !== drillRevealKey;
  const cheatChoicesHidden =
    hideQuizChoices && cheatSelected === null && cheatRevealKey !== null && revealedQuestionKey !== cheatRevealKey;
  const mistakeChoicesHidden =
    hideQuizChoices && mistakeReview === null && mistakeRevealKey !== null && revealedQuestionKey !== mistakeRevealKey;

  const activeHiddenRevealKey =
    mode === "drill" && drillChoicesHidden
      ? drillRevealKey
      : mode === "cheatsheet" && cheatChoicesHidden
        ? cheatRevealKey
        : mode === "mistakes" && mistakeChoicesHidden
          ? mistakeRevealKey
          : null;

  // Spacebar shortcut to reveal choices when Recall Gate is active (ignores inputs/textareas/buttons)
  useEffect(() => {
    if (!activeHiddenRevealKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.key !== " ") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setRevealedQuestionKey(activeHiddenRevealKey);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeHiddenRevealKey]);

  const getCheatCatBadge = (cat?: CheatSheetCategoryId) =>
    CHEAT_CATEGORY_META.find((m) => m.id === cat)?.badge ?? "สูตรจำ";

  const switchSubMode = (nextMode: QuizSubMode) => {
    setDrillSelection(null);
    setDrillSnapshot(null);
    setCheatSelection(null);
    setCheatSnapshot(null);
    setMistakeReview(null);
    setRevealedQuestionKey(null);
    onModeChange(nextMode);
  };

  return (
    <div className="stack-md">
      {/* Sub-mode switcher + global Active Recall toggle + Cross-Device Cloud Sync strip */}
      <div className="card stack-sm" style={{ padding: "0.95rem 1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
          <div className="chip-row">
            <button
              type="button"
              className={`chip ${mode === "drill" ? "active" : ""}`}
              onClick={() => switchSubMode("drill")}
            >
              ฝึกทำทีละบท ({totalQuestionCount} ข้อ)
            </button>
            <button
              type="button"
              className={`chip ${mode === "cheatsheet" ? "active" : ""}`}
              onClick={() => switchSubMode("cheatsheet")}
            >
              ⚡ เจาะสูตรจำ ({cheatCategoryCounts.all} ข้อ)
            </button>
            <button
              type="button"
              className={`chip ${mode === "mock" ? "active" : ""}`}
              onClick={() => switchSubMode("mock")}
            >
              จำลองสอบ / เลือกบทเอง
            </button>
            <button
              type="button"
              className={`chip ${mode === "mistakes" ? "active" : ""}`}
              onClick={() => switchSubMode("mistakes")}
            >
              ล้างแค้นข้อที่เคยผิด ({progress.mistakeQuestionIds.length})
            </button>
          </div>

          <button
            type="button"
            className={hideQuizChoices ? "btn-primary" : "btn-secondary"}
            style={{ padding: "0.42rem 0.78rem", fontSize: "0.8rem", flexShrink: 0 }}
            aria-pressed={hideQuizChoices}
            onClick={() => {
              setRevealedQuestionKey(null);
              onToggleHideQuizChoices();
            }}
            title="ซ่อนช้อยส์ ก–ง เพื่อฝึกดึงคำตอบจากความจำเองก่อนเห็นตัวเลือก (กด Space เพื่อเปิดช้อยส์ได้)"
          >
            {hideQuizChoices ? <EyeOff size={14} /> : <Eye size={14} />}
            {hideQuizChoices ? "ซ่อนช้อยส์ก่อนคิด: เปิดอยู่" : "ซ่อนช้อยส์ก่อนคิด (ปิด)"}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.5rem",
            flexWrap: "wrap",
            paddingTop: "0.55rem",
            borderTop: "1px dashed var(--border)",
            fontSize: "0.78rem",
            color: "var(--ink-secondary)",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
            {cloudSyncUserEmail ? (
              <>
                <Cloud size={14} style={{ color: "var(--success)", flexShrink: 0 }} />
                <span>
                  ซิงก์ข้ามเครื่องอัตโนมัติ (<strong>{cloudSyncUserEmail}</strong>) · ล่าสุด: {formatQuizResumeLabel(session)}
                </span>
              </>
            ) : (
              <>
                <CloudOff size={14} style={{ color: "var(--ink-muted)", flexShrink: 0 }} />
                <span>บันทึกตำแหน่งล่าสุดในเครื่องนี้ ({formatQuizResumeLabel(session)}) · ล็อกอิน Google เพื่อซิงก์ข้ามมือถือ↔คอมอัตโนมัติ</span>
              </>
            )}
          </span>
          <button
            type="button"
            className={cloudSyncUserEmail ? "btn-ghost" : "btn-secondary"}
            style={{ padding: "0.28rem 0.65rem", fontSize: "0.76rem" }}
            onClick={onOpenCloudSync}
          >
            {cloudSyncUserEmail
              ? cloudSyncStatus === "syncing"
                ? "กำลังซิงก์..."
                : cloudSyncStatus === "error"
                  ? "ซิงก์ติดขัด (ดูรายละเอียด)"
                  : "✓ ซิงก์คลาวด์แล้ว"
              : "เชื่อมต่อซิงก์ Google"}
          </button>
        </div>
      </div>

      {/* MODE 1: TOPIC DRILL */}
      {mode === "drill" ? (
        <div className="stack-md">
          <div className="card stack-sm" style={{ padding: "0.95rem 1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <label
                htmlFor="quiz-mod-select"
                style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--ink-muted)" }}
              >
                เลือกบทฝึกทำข้อสอบ (บทนี้มี {perModuleCount} ข้อ · รวม {totalQuestionCount} ข้อระดับดักหลอกสนามจริง)
              </label>
              <span className={`badge ${drillMasteredCount === drillBaseList.length && drillBaseList.length > 0 ? "badge-success" : "badge-primary"}`}>
                ผ่านแล้ว {drillMasteredCount} / {drillBaseList.length} ข้อ
              </span>
            </div>
            <select
              id="quiz-mod-select"
              className="text-input"
              value={drillModuleId}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                onDrillModuleChange(nextId);
                setRevealedQuestionKey(null);
                setDrillSnapshot(null);
                setDrillSelection(null);
              }}
            >
              {STUDY_MODULES.map((m) => (
                <option key={m.id} value={m.id}>
                  บทที่ {m.id} (Tier {m.tier}): {m.shortTitle}
                  {progress.completedModuleIds.includes(m.id) ? " ✓ อ่านจบแล้ว" : ""}
                </option>
              ))}
            </select>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <div className="chip-row" style={{ alignItems: "center" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
                  <Filter size={13} /> ระดับ:
                </span>
                {(
                  [
                    { id: "all", label: `ทั้งหมด (${rawModuleQuestions.length})` },
                    {
                      id: "วิเคราะห์",
                      label: `วิเคราะห์/โหด (${rawModuleQuestions.filter((q) => q.difficulty === "วิเคราะห์").length})`,
                    },
                    {
                      id: "กลาง",
                      label: `กลาง (${rawModuleQuestions.filter((q) => q.difficulty === "กลาง").length})`,
                    },
                    {
                      id: "พื้นฐาน",
                      label: `พื้นฐาน (${rawModuleQuestions.filter((q) => q.difficulty === "พื้นฐาน").length})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`chip ${drillFilter === item.id ? "active" : ""}`}
                    onClick={() => {
                      setRevealedQuestionKey(null);
                      setDrillSnapshot(null);
                      setDrillSelection(null);
                      onUpdateQuizSession((prev) => ({
                        ...prev,
                        mode: "drill",
                        drillModuleId,
                        drillFilter: item.id,
                        drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: 0 },
                        drillQuestionId: null,
                        updatedAt: new Date().toISOString(),
                      }));
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={drillUnmasteredOnly ? "btn-primary" : "btn-secondary"}
                  style={{ padding: "0.38rem 0.72rem", fontSize: "0.8rem" }}
                  onClick={() => {
                    const nextOnly = !drillUnmasteredOnly;
                    setRevealedQuestionKey(null);
                    setDrillSelection(null);
                    setDrillSnapshot(nextOnly ? { scopeKey: drillScopeKey, ids: drillUnmasteredLiveIds } : null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "drill",
                      drillModuleId,
                      drillUnmasteredOnly: nextOnly,
                      drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: 0 },
                      drillQuestionId: null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  <Target size={14} />
                  เฉพาะข้อที่ยังไม่ผ่าน ({drillUnmasteredLiveIds.length} ข้อ)
                </button>

                {drillUnmasteredOnly ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: "0.38rem 0.6rem", fontSize: "0.78rem" }}
                    onClick={() => {
                      setRevealedQuestionKey(null);
                      setDrillSelection(null);
                      setDrillSnapshot({ scopeKey: drillScopeKey, ids: drillUnmasteredLiveIds });
                      onUpdateQuizSession((prev) => ({
                        ...prev,
                        mode: "drill",
                        drillModuleId,
                        drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: 0 },
                        drillQuestionId: null,
                        updatedAt: new Date().toISOString(),
                      }));
                    }}
                  >
                    <RotateCcw size={13} /> อัปเดตรายการที่เหลือ
                  </button>
                ) : null}

                <button
                  type="button"
                  className={drillShuffle ? "btn-primary" : "btn-secondary"}
                  style={{ padding: "0.38rem 0.72rem", fontSize: "0.8rem" }}
                  onClick={() => {
                    const nextShuffle = !drillShuffle;
                    const nextSeed = nextShuffle ? drillSeed + 17 : drillSeed;
                    setRevealedQuestionKey(null);
                    setDrillSelection(null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "drill",
                      drillModuleId,
                      drillShuffle: nextShuffle,
                      drillSeed: nextSeed,
                      drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: 0 },
                      drillQuestionId: null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  <Shuffle size={14} />
                  {drillShuffle ? "กำลังสลับข้อ+ช้อยส์" : "สลับข้อ & ช้อยส์"}
                </button>
              </div>
            </div>
          </div>

          {activeDrill ? (
            <section className="card stack-md">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
                  <span className="badge badge-primary">ข้อที่ {safeDrillIdx + 1} / {drillList.length}</span>
                  <span
                    className={`badge ${
                      activeDrill.difficulty === "วิเคราะห์"
                        ? "badge-danger"
                        : activeDrill.difficulty === "กลาง"
                          ? "badge-gold"
                          : "badge-neutral"
                    }`}
                  >
                    ระดับ: {activeDrill.difficulty}
                  </span>
                  {activeDrill.drillCategory ? (
                    <span className="badge badge-gold">{getCheatCatBadge(activeDrill.drillCategory)}</span>
                  ) : null}
                  {isMastered(activeDrill.id) ? (
                    <span className="badge badge-success">✓ เคยตอบถูกแล้ว</span>
                  ) : null}
                </div>
                <button type="button" className="btn-ghost" onClick={() => onOpenModule(activeDrill.moduleId)}>
                  เปิดอ่านเนื้อหาบทที่ {activeDrill.moduleId}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.58 }}>{activeDrill.question}</h2>

              {drillChoicesHidden ? (
                <div className="teach-box teach-30s" style={{ textAlign: "center", padding: "1.35rem 1rem" }}>
                  <p style={{ margin: "0 0 0.35rem", fontWeight: 700, fontSize: "0.96rem", color: "var(--primary)" }}>
                    🧠 ลองนึกคำตอบในใจก่อน 3 วินาที...
                  </p>
                  <p style={{ margin: "0 0 0.9rem", fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
                    ดึงคำตอบจากความจำเองก่อนเห็นตัวเลือก (ช่วยกันการจำรูปช้อยส์หลอก!)
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setRevealedQuestionKey(drillRevealKey)}
                  >
                    <Eye size={16} />
                    คิดในใจแล้ว — เปิดช้อยส์ ก–ง
                  </button>
                  <p style={{ margin: "0.55rem 0 0", fontSize: "0.76rem", color: "var(--ink-muted)" }}>
                    ทิปคีย์บอร์ด: กด Space เพื่อเปิดช้อยส์ได้ทันที
                  </p>
                </div>
              ) : (
                <div className="stack-sm">
                  {activeDrill.choices.map((choice, cIdx) => {
                    const answered = drillSelected !== null;
                    const isSelected = drillSelected === cIdx;
                    const isCorrect = cIdx === activeDrill.correctIndex;
                    let cls = "choice-btn";
                    if (answered) {
                      if (isCorrect) cls += " correct";
                      else if (isSelected) cls += " wrong";
                    }
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        disabled={answered}
                        className={cls}
                        onClick={() => {
                          if (drillUnmasteredOnly && (!drillSnapshot || drillSnapshot.scopeKey !== drillScopeKey)) {
                            setDrillSnapshot({ scopeKey: drillScopeKey, ids: drillUnmasteredLiveIds });
                          }
                          setDrillSelection({ key: drillKey, question: activeDrill, selected: cIdx });
                          onRecordAnswer(activeDrill.id, cIdx, cIdx === activeDrill.correctIndex);
                          onUpdateQuizSession((prev) => ({
                            ...prev,
                            mode: "drill",
                            drillModuleId,
                            drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: safeDrillIdx },
                            drillQuestionId: activeDrill.id,
                            updatedAt: new Date().toISOString(),
                          }));
                        }}
                      >
                        <span className="choice-letter">{CHOICE_LABELS[cIdx]}</span>
                        <span style={{ flex: 1 }}>{choice}</span>
                        {answered && isCorrect ? <CheckCircle2 size={18} style={{ color: "var(--success)", flexShrink: 0 }} /> : null}
                        {answered && isSelected && !isCorrect ? <XCircle size={18} style={{ color: "var(--danger)", flexShrink: 0 }} /> : null}
                      </button>
                    );
                  })}
                </div>
              )}

              {drillSelected !== null ? (
                <div className={`teach-box ${drillSelected === activeDrill.correctIndex ? "teach-30s" : "teach-trap"}`}>
                  <p className="teach-title" style={{ color: drillSelected === activeDrill.correctIndex ? "var(--success)" : "var(--danger)" }}>
                    {drillSelected === activeDrill.correctIndex
                      ? "ตอบถูกต้อง! เก็บคะแนนแม่น"
                      : `เฉลยที่ถูกต้องคือข้อ ${CHOICE_LABELS[activeDrill.correctIndex]}`}
                  </p>
                  <p style={{ margin: "0 0 0.4rem", fontSize: "0.92rem", lineHeight: 1.68 }}>{activeDrill.explanation}</p>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
                    อ้างอิง: {activeDrill.reference}
                  </p>
                </div>
              ) : null}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={safeDrillIdx === 0}
                  onClick={() => {
                    const prevIdx = Math.max(0, safeDrillIdx - 1);
                    setRevealedQuestionKey(null);
                    setDrillSelection(null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "drill",
                      drillModuleId,
                      drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: prevIdx },
                      drillQuestionId: drillList[prevIdx]?.id ?? null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  ข้อก่อนหน้า
                </button>
                {safeDrillIdx > 0 ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setRevealedQuestionKey(null);
                      setDrillSelection(null);
                      onUpdateQuizSession((prev) => ({
                        ...prev,
                        mode: "drill",
                        drillModuleId,
                        drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: 0 },
                        drillQuestionId: drillList[0]?.id ?? null,
                        updatedAt: new Date().toISOString(),
                      }));
                    }}
                  >
                    <RotateCcw size={14} /> เริ่มข้อ 1 ใหม่
                  </button>
                ) : null}
                {safeDrillIdx < drillList.length - 1 ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      const nextIdx = safeDrillIdx + 1;
                      setRevealedQuestionKey(null);
                      setDrillSelection(null);
                      onUpdateQuizSession((prev) => ({
                        ...prev,
                        mode: "drill",
                        drillModuleId,
                        drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: nextIdx },
                        drillQuestionId: drillList[nextIdx]?.id ?? null,
                        updatedAt: new Date().toISOString(),
                      }));
                    }}
                  >
                    ข้อถัดไป
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      const nextMod = drillModuleId < STUDY_MODULES.length ? drillModuleId + 1 : 1;
                      onDrillModuleChange(nextMod);
                      setRevealedQuestionKey(null);
                      setDrillSnapshot(null);
                      setDrillSelection(null);
                    }}
                  >
                    ฝึกต่อบทที่ {drillModuleId < STUDY_MODULES.length ? drillModuleId + 1 : 1}
                  </button>
                )}
              </div>
            </section>
          ) : (
            <section className="card" style={{ textAlign: "center", padding: "1.6rem 1rem" }}>
              <p style={{ margin: "0 0 0.7rem", color: "var(--ink-secondary)" }}>
                {drillUnmasteredOnly && drillUnmasteredLiveIds.length === 0
                  ? "🎉 ยอดเยี่ยม! คุณตอบถูกผ่านครบทุกข้อในตัวกรองนี้แล้ว"
                  : "ไม่มีข้อสอบในระดับที่เลือกสำหรับบทนี้"}
              </p>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setDrillSnapshot(null);
                  setDrillSelection(null);
                  setRevealedQuestionKey(null);
                  onUpdateQuizSession((prev) => ({
                    ...prev,
                    mode: "drill",
                    drillModuleId,
                    drillFilter: "all",
                    drillUnmasteredOnly: false,
                    drillIndexByModule: { ...prev.drillIndexByModule, [drillModuleId]: 0 },
                    drillQuestionId: null,
                    updatedAt: new Date().toISOString(),
                  }));
                }}
              >
                แสดงทุกระดับ / ทั้งหมด
              </button>
            </section>
          )}
        </div>
      ) : null}

      {/* MODE 1.5: CHEAT-SHEET DRILL (ไต่ระดับ พื้นฐาน → กลาง → วิเคราะห์) */}
      {mode === "cheatsheet" ? (
        <div className="stack-md">
          <div className="card stack-sm" style={{ padding: "0.95rem 1rem" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.45rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <Zap size={17} style={{ color: "var(--gold)" }} />
                <strong style={{ fontSize: "0.96rem" }}>เจาะสูตรจำ มาตรา · ตัวเลข · พ.ศ. · หน่วยงาน · ชื่อย่อ</strong>
              </div>
              <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
                <span className={`badge ${cheatMasteredCount === cheatBaseList.length && cheatBaseList.length > 0 ? "badge-success" : "badge-primary"}`}>
                  ผ่านแล้ว {cheatMasteredCount} / {cheatBaseList.length} ข้อ
                </span>
                <span className="badge badge-gold">แสดง {cheatList.length} ข้อ</span>
              </div>
            </div>

            {/* 6 category filter chips (ทั้งหมด + 5 หมวด) */}
            <div className="chip-row">
              {CHEAT_CATEGORY_META.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip ${cheatCategory === cat.id ? "active" : ""}`}
                  onClick={() => {
                    onCheatCategoryChange(cat.id);
                    setRevealedQuestionKey(null);
                    setCheatSnapshot(null);
                    setCheatSelection(null);
                  }}
                >
                  {cat.label} ({cheatCategoryCounts[cat.id]})
                </button>
              ))}
            </div>

            {/* Difficulty + Mastery + Order + Completed-only controls */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <div className="chip-row" style={{ alignItems: "center" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
                  <Filter size={13} /> ระดับ:
                </span>
                {(
                  [
                    { id: "all", label: "ทั้งหมด" },
                    { id: "พื้นฐาน", label: "พื้นฐาน" },
                    { id: "กลาง", label: "กลาง" },
                    { id: "วิเคราะห์", label: "วิเคราะห์/โหด" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`chip ${cheatDiffFilter === item.id ? "active" : ""}`}
                    onClick={() => {
                      setRevealedQuestionKey(null);
                      setCheatSnapshot(null);
                      setCheatSelection(null);
                      onUpdateQuizSession((prev) => ({
                        ...prev,
                        mode: "cheatsheet",
                        cheatCategory,
                        cheatDiffFilter: item.id,
                        cheatIndex: 0,
                        cheatQuestionId: null,
                        updatedAt: new Date().toISOString(),
                      }));
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={cheatUnmasteredOnly ? "btn-primary" : "btn-secondary"}
                  style={{ padding: "0.38rem 0.72rem", fontSize: "0.78rem" }}
                  onClick={() => {
                    const nextOnly = !cheatUnmasteredOnly;
                    setRevealedQuestionKey(null);
                    setCheatSelection(null);
                    setCheatSnapshot(nextOnly ? { scopeKey: cheatScopeKey, ids: cheatUnmasteredLiveIds } : null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "cheatsheet",
                      cheatCategory,
                      cheatUnmasteredOnly: nextOnly,
                      cheatIndex: 0,
                      cheatQuestionId: null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  <Target size={13} />
                  เฉพาะข้อที่ยังไม่ผ่าน ({cheatUnmasteredLiveIds.length} ข้อ)
                </button>

                {cheatUnmasteredOnly ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: "0.38rem 0.6rem", fontSize: "0.78rem" }}
                    onClick={() => {
                      setRevealedQuestionKey(null);
                      setCheatSelection(null);
                      setCheatSnapshot({ scopeKey: cheatScopeKey, ids: cheatUnmasteredLiveIds });
                      onUpdateQuizSession((prev) => ({
                        ...prev,
                        mode: "cheatsheet",
                        cheatCategory,
                        cheatIndex: 0,
                        cheatQuestionId: null,
                        updatedAt: new Date().toISOString(),
                      }));
                    }}
                  >
                    <RotateCcw size={13} /> อัปเดตรายการที่เหลือ
                  </button>
                ) : null}

                <button
                  type="button"
                  className={cheatCompletedOnly ? "btn-primary" : "btn-secondary"}
                  style={{ padding: "0.38rem 0.72rem", fontSize: "0.78rem" }}
                  disabled={completedCount === 0}
                  title={completedCount === 0 ? "ติ๊กอ่านจบบทอย่างน้อย 1 บทก่อนใช้งานตัวกรองนี้" : "กรองเฉพาะบทที่อ่านจบแล้ว"}
                  onClick={() => {
                    const nextOnly = !cheatCompletedOnly;
                    setRevealedQuestionKey(null);
                    setCheatSnapshot(null);
                    setCheatSelection(null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "cheatsheet",
                      cheatCategory,
                      cheatCompletedOnly: nextOnly,
                      cheatIndex: 0,
                      cheatQuestionId: null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  <Check size={13} />
                  เฉพาะบทที่อ่านจบ ({completedCount} บท)
                </button>

                <button
                  type="button"
                  className={cheatTieredOrder ? "btn-primary" : "btn-secondary"}
                  style={{ padding: "0.38rem 0.72rem", fontSize: "0.78rem" }}
                  onClick={() => {
                    const nextTiered = !cheatTieredOrder;
                    const nextSeed = !nextTiered ? cheatSeed + 23 : cheatSeed;
                    setRevealedQuestionKey(null);
                    setCheatSelection(null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "cheatsheet",
                      cheatCategory,
                      cheatTieredOrder: nextTiered,
                      cheatSeed: nextSeed,
                      cheatIndex: 0,
                      cheatQuestionId: null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  {cheatTieredOrder ? <TrendingUp size={14} /> : <Shuffle size={14} />}
                  {cheatTieredOrder ? "ไต่ระดับ (พื้นฐาน → กลาง → โหด)" : "สลับข้อ & ช้อยส์"}
                </button>
              </div>
            </div>
          </div>

          {activeCheat ? (
            <section className="card stack-md">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
                  <span className="badge badge-primary">ข้อที่ {safeCheatIdx + 1} / {cheatList.length}</span>
                  <span
                    className={`badge ${
                      activeCheat.difficulty === "วิเคราะห์"
                        ? "badge-danger"
                        : activeCheat.difficulty === "กลาง"
                          ? "badge-gold"
                          : "badge-neutral"
                    }`}
                  >
                    ระดับ: {activeCheat.difficulty}
                  </span>
                  <span className="badge badge-gold">{getCheatCatBadge(activeCheat.drillCategory)}</span>
                  <span className="badge badge-neutral">บทที่ {activeCheat.moduleId}</span>
                  {isMastered(activeCheat.id) ? (
                    <span className="badge badge-success">✓ เคยตอบถูกแล้ว</span>
                  ) : null}
                </div>
                <button type="button" className="btn-ghost" onClick={() => onOpenModule(activeCheat.moduleId)}>
                  เปิดอ่านเนื้อหาบทที่ {activeCheat.moduleId}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.58 }}>{activeCheat.question}</h2>

              {cheatChoicesHidden ? (
                <div className="teach-box teach-30s" style={{ textAlign: "center", padding: "1.35rem 1rem" }}>
                  <p style={{ margin: "0 0 0.35rem", fontWeight: 700, fontSize: "0.96rem", color: "var(--primary)" }}>
                    🧠 ลองนึกคำตอบในใจก่อน 3 วินาที...
                  </p>
                  <p style={{ margin: "0 0 0.9rem", fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
                    ดึงคำตอบจากความจำเองก่อนเห็นตัวเลือก (ช่วยกันการจำรูปช้อยส์หลอก!)
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setRevealedQuestionKey(cheatRevealKey)}
                  >
                    <Eye size={16} />
                    คิดในใจแล้ว — เปิดช้อยส์ ก–ง
                  </button>
                  <p style={{ margin: "0.55rem 0 0", fontSize: "0.76rem", color: "var(--ink-muted)" }}>
                    ทิปคีย์บอร์ด: กด Space เพื่อเปิดช้อยส์ได้ทันที
                  </p>
                </div>
              ) : (
                <div className="stack-sm">
                  {activeCheat.choices.map((choice, cIdx) => {
                    const answered = cheatSelected !== null;
                    const isSelected = cheatSelected === cIdx;
                    const isCorrect = cIdx === activeCheat.correctIndex;
                    let cls = "choice-btn";
                    if (answered) {
                      if (isCorrect) cls += " correct";
                      else if (isSelected) cls += " wrong";
                    }
                    return (
                      <button
                        key={cIdx}
                        type="button"
                        disabled={answered}
                        className={cls}
                        onClick={() => {
                          if (cheatUnmasteredOnly && (!cheatSnapshot || cheatSnapshot.scopeKey !== cheatScopeKey)) {
                            setCheatSnapshot({ scopeKey: cheatScopeKey, ids: cheatUnmasteredLiveIds });
                          }
                          setCheatSelection({ key: cheatKey, question: activeCheat, selected: cIdx });
                          onRecordAnswer(activeCheat.id, cIdx, cIdx === activeCheat.correctIndex);
                          onUpdateQuizSession((prev) => ({
                            ...prev,
                            mode: "cheatsheet",
                            cheatCategory,
                            cheatIndex: safeCheatIdx,
                            cheatQuestionId: activeCheat.id,
                            updatedAt: new Date().toISOString(),
                          }));
                        }}
                      >
                        <span className="choice-letter">{CHOICE_LABELS[cIdx]}</span>
                        <span style={{ flex: 1 }}>{choice}</span>
                        {answered && isCorrect ? <CheckCircle2 size={18} style={{ color: "var(--success)", flexShrink: 0 }} /> : null}
                        {answered && isSelected && !isCorrect ? <XCircle size={18} style={{ color: "var(--danger)", flexShrink: 0 }} /> : null}
                      </button>
                    );
                  })}
                </div>
              )}

              {cheatSelected !== null ? (
                <div className={`teach-box ${cheatSelected === activeCheat.correctIndex ? "teach-30s" : "teach-trap"}`}>
                  <p className="teach-title" style={{ color: cheatSelected === activeCheat.correctIndex ? "var(--success)" : "var(--danger)" }}>
                    {cheatSelected === activeCheat.correctIndex
                      ? "ตอบถูกต้อง! เก็บสูตรจำแม่นเป๊ะ"
                      : `เฉลยที่ถูกต้องคือข้อ ${CHOICE_LABELS[activeCheat.correctIndex]}`}
                  </p>
                  <p style={{ margin: "0 0 0.4rem", fontSize: "0.92rem", lineHeight: 1.68 }}>{activeCheat.explanation}</p>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
                    อ้างอิง: {activeCheat.reference}
                  </p>
                </div>
              ) : null}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={safeCheatIdx === 0}
                  onClick={() => {
                    const prevIdx = Math.max(0, safeCheatIdx - 1);
                    setRevealedQuestionKey(null);
                    setCheatSelection(null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "cheatsheet",
                      cheatCategory,
                      cheatIndex: prevIdx,
                      cheatQuestionId: cheatList[prevIdx]?.id ?? null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  ข้อก่อนหน้า
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setRevealedQuestionKey(null);
                    setCheatSelection(null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "cheatsheet",
                      cheatCategory,
                      cheatIndex: 0,
                      cheatQuestionId: cheatList[0]?.id ?? null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  <RotateCcw size={14} /> เริ่มข้อ 1 ใหม่
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={safeCheatIdx >= cheatList.length - 1}
                  onClick={() => {
                    const nextIdx = Math.min(cheatList.length - 1, safeCheatIdx + 1);
                    setRevealedQuestionKey(null);
                    setCheatSelection(null);
                    onUpdateQuizSession((prev) => ({
                      ...prev,
                      mode: "cheatsheet",
                      cheatCategory,
                      cheatIndex: nextIdx,
                      cheatQuestionId: cheatList[nextIdx]?.id ?? null,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                >
                  ข้อถัดไป
                </button>
              </div>
            </section>
          ) : (
            <section className="card" style={{ textAlign: "center", padding: "1.6rem 1rem" }}>
              <p style={{ margin: "0 0 0.7rem", color: "var(--ink-secondary)" }}>
                {cheatUnmasteredOnly && cheatUnmasteredLiveIds.length === 0
                  ? "🎉 ยอดเยี่ยม! คุณตอบถูกผ่านครบทุกข้อในหมวดสูตรจำที่เลือกแล้ว"
                  : "ไม่พบข้อสอบสูตรจำตามตัวกรองที่เลือก (ลองปิดตัวกรองบทที่อ่านจบ หรือเปลี่ยนระดับความยาก)"}
              </p>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setCheatSnapshot(null);
                  setCheatSelection(null);
                  setRevealedQuestionKey(null);
                  onCheatCategoryChange("all");
                  onUpdateQuizSession((prev) => ({
                    ...prev,
                    mode: "cheatsheet",
                    cheatCategory: "all",
                    cheatDiffFilter: "all",
                    cheatCompletedOnly: false,
                    cheatUnmasteredOnly: false,
                    cheatIndex: 0,
                    cheatQuestionId: null,
                    updatedAt: new Date().toISOString(),
                  }));
                }}
              >
                รีเซ็ตตัวกรองทั้งหมด
              </button>
            </section>
          )}
        </div>
      ) : null}

      {/* MODE 2: MOCK EXAM (CUSTOM BY CHAPTER + FULL PRESETS) */}
      {mode === "mock" ? (
        <div className="stack-md">
          {mockQuestions.length === 0 ? (
            <>
              {/* Custom Chapter-Filtered Mock Exam */}
              <section className="card stack-md">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", marginBottom: "0.25rem", flexWrap: "wrap" }}>
                    <SlidersHorizontal size={18} style={{ color: "var(--primary)" }} />
                    <h1 style={{ margin: 0, fontSize: "1.14rem" }}>จำลองสอบเลือกบทเอง / เฉพาะบทที่อ่านจบแล้ว</h1>
                    <span className="badge badge-primary">ไม่ต้องรออ่านครบ {STUDY_MODULES.length} บท!</span>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
                    อ่านจบไปกี่บทก็จับเวลาสอบรวมเฉพาะบทเหล่านั้นได้ทันที พร้อมสลับลำดับข้อและสลับช้อยส์ทุกครั้ง
                  </p>
                </div>

                {/* Quick selection shortcuts */}
                <div className="chip-row">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: "0.38rem 0.7rem", fontSize: "0.8rem" }}
                    disabled={completedCount === 0}
                    onClick={() => setCustomSelectedModules([...progress.completedModuleIds].sort((a, b) => a - b))}
                  >
                    <Check size={14} />
                    เฉพาะบทที่ติ๊กอ่านจบแล้ว ({completedCount} บท)
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => setCustomSelectedModules([13, 14])}
                  >
                    🔥 วิชาใหม่ 25 ธ.ค. (บท 13–14)
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => setCustomSelectedModules([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14])}
                  >
                    🎯 13 หัวข้อสอบจริง (ไม่รวมบท 12)
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => setCustomSelectedModules([1, 2, 3, 4, 13, 14])}
                  >
                    Tier S (บท 1–4, 13–14)
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => setCustomSelectedModules([5, 6, 7, 8, 9, 10])}
                  >
                    Tier A (บท 5–10)
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => setCustomSelectedModules(STUDY_MODULES.map((m) => m.id))}
                  >
                    เลือกทั้งหมด {STUDY_MODULES.length} บท
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: "0.8rem" }}
                    onClick={() => setCustomSelectedModules([])}
                  >
                    ล้างที่เลือก
                  </button>
                </div>

                {/* Chapter toggle chips */}
                <div className="chip-row">
                  {STUDY_MODULES.map((m) => {
                    const selected = customSelectedModules.includes(m.id);
                    const done = progress.completedModuleIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className={`chip ${selected ? "active" : ""}`}
                        title={`บทที่ ${m.id}: ${m.shortTitle}`}
                        onClick={() => toggleCustomModule(m.id)}
                      >
                        บท {m.id}{done ? " ✓" : ""} · {m.shortTitle.length > 22 ? `${m.shortTitle.slice(0, 22)}…` : m.shortTitle}
                      </button>
                    );
                  })}
                </div>

                {/* Count, difficulty & shuffle controls */}
                <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                  <div>
                    <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-muted)", marginBottom: "0.35rem" }}>
                      จำนวนข้อที่จะสุ่ม (มีในคลังที่เลือก {customAvailableCount} ข้อ)
                    </div>
                    <div className="chip-row">
                      {[10, 20, 30, 50, 0].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`chip ${customCount === n ? "active" : ""}`}
                          onClick={() => setCustomCount(n)}
                        >
                          {n === 0 ? `ทั้งหมด (${customAvailableCount})` : `${n} ข้อ`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ink-muted)", marginBottom: "0.35rem" }}>
                      ระดับความยาก
                    </div>
                    <div className="chip-row">
                      {(
                        [
                          { id: "all", label: "ทุกระดับ" },
                          { id: "hard", label: "กลาง + วิเคราะห์" },
                          { id: "วิเคราะห์", label: "วิเคราะห์ล้วน (โหด)" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`chip ${customDifficulty === opt.id ? "active" : ""}`}
                          onClick={() => setCustomDifficulty(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap", paddingTop: "0.25rem", borderTop: "1px solid var(--border)" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontSize: "0.84rem", color: "var(--ink-secondary)", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={customShuffleChoices}
                      onChange={(e) => setCustomShuffleChoices(e.target.checked)}
                    />
                    <Shuffle size={14} />
                    สลับลำดับช้อยส์ ก–ง ทุกข้อ (กันจำตำแหน่งคำตอบ)
                  </label>

                  <button
                    type="button"
                    className="btn-primary"
                    disabled={effectiveCustomCount === 0}
                    onClick={startCustomMock}
                  >
                    <Clock size={15} />
                    {effectiveCustomCount > 0
                      ? `เริ่มจำลองสอบ ${effectiveCustomCount} ข้อ (${suggestedCustomMinutes} นาที)`
                      : "กรุณาเลือกอย่างน้อย 1 บท"}
                  </button>
                </div>
              </section>

              {/* Full Syllabus Presets */}
              <section className="card stack-md">
                <div>
                  <h2 style={{ margin: "0 0 0.3rem", fontSize: "1.06rem" }}>จำลองสอบสนามจริงครบ {STUDY_MODULES.length} บท / 13 หัวข้อประกาศแก้ไข (สลับช้อยส์อัตโนมัติ)</h2>
                  <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
                    สุ่มสมดุลจากคลัง {totalQuestionCount} ข้อ เมื่อส่งกระดาษคำตอบจะคำนวณเกณฑ์ผ่าน 60% พร้อมกราฟชี้เป้าจุดอ่อนรายบท (ชุด 100 ข้อเน้น 13 หัวข้อสอบจริงตามประกาศ 25 ธ.ค. 69)
                  </p>
                </div>
                <div className="grid-3">
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.4rem" }}
                    onClick={() => startPresetMock(42, 45, "ชุดอุ่นเครื่อง 42 ข้อ (ครบ 14 บท)")}
                  >
                    <span className="badge badge-primary">45 นาที</span>
                    <strong>ชุดอุ่นเครื่อง 42 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>ครบทั้ง 14 บท (บทละ 3 ข้อ) เหมาะทวนไว</span>
                  </button>
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.4rem" }}
                    onClick={() => startPresetMock(70, 80, "ชุดเข้มข้น 70 ข้อ (ครบ 14 บท)")}
                  >
                    <span className="badge badge-gold">80 นาที</span>
                    <strong>ชุดเข้มข้น 70 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>ครบ 14 บท (บทละ 5 ข้อ) วัดความแม่น</span>
                  </button>
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.4rem" }}
                    onClick={() => {
                      const qs = buildCustomMockQuestions({
                        moduleIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14],
                        count: 100,
                        shuffleChoices: true,
                        seed: Date.now() + mockRunCounter * 131,
                      });
                      launchMockSession(qs, 120, "Mock Exam สนามจริง 100 ข้อ (13 หัวข้อ 25 ธ.ค. 69)");
                    }}
                  >
                    <span className="badge badge-tier-s">120 นาที · สนามจริง</span>
                    <strong>ชุดเต็ม 100 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>13 หัวข้อสอบจริง (รวมคิดวิเคราะห์+อังกฤษ) เป้า 90+</span>
                  </button>
                </div>
              </section>

              {progress.mockHistory.length > 0 ? (
                <section className="card stack-sm">
                  <h2 style={{ margin: 0, fontSize: "1rem" }}>ประวัติคะแนนจำลองสอบล่าสุด</h2>
                  {progress.mockHistory.slice(0, 6).map((rec) => {
                    const passed = rec.scorePercent >= 60;
                    return (
                      <div key={rec.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", padding: "0.6rem 0", borderBottom: "1px solid var(--border)" }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{rec.modeLabel}</div>
                          <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                            ถูก {rec.correctCount}/{rec.totalQuestions} ข้อ · เวลา {formatTimer(rec.durationSec)}
                          </div>
                        </div>
                        <span className={`badge ${passed ? "badge-success" : "badge-danger"}`} style={{ fontSize: "0.84rem" }}>
                          {rec.scorePercent}% ({passed ? "ผ่าน" : "ไม่ผ่าน"})
                        </span>
                      </div>
                    );
                  })}
                </section>
              ) : null}
            </>
          ) : !mockSubmitted ? (
            <section className="card stack-md">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
                  <span className="badge badge-primary">
                    ข้อ {mockIdx + 1} / {mockQuestions.length} · ตอบแล้ว {Object.keys(mockAnswers).length}
                  </span>
                  <span className="badge badge-neutral">
                    บทที่ {mockQuestions[mockIdx].moduleId} · {mockQuestions[mockIdx].difficulty}
                  </span>
                </div>
                <span className={`badge ${mockRemainingSec < 300 ? "badge-danger" : "badge-gold"}`} style={{ fontSize: "0.86rem" }}>
                  <Clock size={14} /> {formatTimer(mockRemainingSec)}
                </span>
              </div>

              <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.58 }}>{mockQuestions[mockIdx].question}</h2>

              <div className="stack-sm">
                {mockQuestions[mockIdx].choices.map((c, idx) => {
                  const chosen = mockAnswers[mockQuestions[mockIdx].id] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`choice-btn ${chosen ? "selected" : ""}`}
                      onClick={() => setMockAnswers((prev) => ({ ...prev, [mockQuestions[mockIdx].id]: idx }))}
                    >
                      <span className="choice-letter">{CHOICE_LABELS[idx]}</span>
                      <span>{c}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                <button type="button" className="btn-secondary" disabled={mockIdx === 0} onClick={() => setMockIdx((i) => Math.max(0, i - 1))}>
                  ก่อนหน้า
                </button>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  {mockIdx < mockQuestions.length - 1 ? (
                    <button type="button" className="btn-primary" onClick={() => setMockIdx((i) => i + 1)}>
                      ข้อถัดไป
                    </button>
                  ) : null}
                  <button type="button" className="btn-primary" style={{ background: "var(--success)" }} onClick={finishMock}>
                    ส่งกระดาษคำตอบ
                  </button>
                </div>
              </div>
            </section>
          ) : (
            (() => {
              const rec = lastMockResult;
              const pct = rec?.scorePercent ?? 0;
              const passed = pct >= 60;
              const testedModulesCount = rec ? Object.keys(rec.byModule).length : 0;
              const wrongCount = mockQuestions.filter((q) => mockAnswers[q.id] !== q.correctIndex).length;
              const reviewList = mockReviewOnlyWrong
                ? mockQuestions.filter((q) => mockAnswers[q.id] !== q.correctIndex)
                : mockQuestions;

              return (
                <div className="stack-md">
                  <section className="card" style={{ textAlign: "center", padding: "1.45rem 1rem" }}>
                    <span className={`badge ${passed ? "badge-success" : "badge-danger"}`} style={{ fontSize: "0.86rem" }}>
                      {pct >= 90
                        ? "ระดับอันดับ 1 (90+ คะแนน!)"
                        : passed
                          ? "ผ่านเกณฑ์ ≥ 60% (มีสิทธิ์เข้าสัมภาษณ์!)"
                          : "ยังไม่ถึงเกณฑ์ 60% — ปิดจุดอ่อนตามกราฟด้านล่างเลย"}
                    </span>
                    <div style={{ fontSize: "2.5rem", fontWeight: 700, margin: "0.5rem 0 0.2rem", color: passed ? "var(--success)" : "var(--danger)" }}>
                      {pct}%
                    </div>
                    <p style={{ margin: "0 0 1rem", color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
                      ตอบถูก {rec?.correctCount ?? 0} / {mockQuestions.length} ข้อ · {mockLabel}
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setMockQuestions([]);
                        setMockSubmitted(false);
                      }}
                    >
                      <RotateCcw size={15} />
                      เลือกชุดจำลองสอบใหม่
                    </button>
                  </section>

                  {/* Module Weakness Bar Chart */}
                  {rec ? (
                    <section className="card stack-sm">
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                        <BarChart3 size={18} style={{ color: "var(--primary)" }} />
                        <h3 style={{ margin: 0, fontSize: "1rem" }}>
                          กราฟวิเคราะห์จุดอ่อนรายบท ({testedModulesCount} บทที่สอบ)
                        </h3>
                      </div>
                      {STUDY_MODULES.map((m) => {
                        const stat = rec.byModule[m.id];
                        if (!stat) return null;
                        const modPct = Math.round((stat.correct / stat.total) * 100);
                        const barColor =
                          modPct >= 80 ? "var(--success)" : modPct >= 60 ? "var(--gold)" : "var(--danger)";
                        return (
                          <div key={m.id} style={{ padding: "0.35rem 0" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", marginBottom: "0.22rem", gap: "0.5rem" }}>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ padding: 0, textAlign: "left", color: "var(--ink)", fontWeight: 600 }}
                                onClick={() => onOpenModule(m.id)}
                              >
                                บทที่ {m.id} (Tier {m.tier}): {m.shortTitle}
                              </button>
                              <strong style={{ color: barColor, flexShrink: 0 }}>
                                {stat.correct}/{stat.total} ({modPct}%)
                              </strong>
                            </div>
                            <div className="progress-track">
                              <div className="progress-fill" style={{ width: `${modPct}%`, background: barColor }} />
                            </div>
                          </div>
                        );
                      })}
                    </section>
                  ) : null}

                  <section className="card stack-sm">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0, fontSize: "1rem" }}>เฉลยละเอียดทุกข้อ</h3>
                      <div className="chip-row">
                        <button
                          type="button"
                          className={`chip ${!mockReviewOnlyWrong ? "active" : ""}`}
                          onClick={() => setMockReviewOnlyWrong(false)}
                        >
                          ทั้งหมด ({mockQuestions.length})
                        </button>
                        <button
                          type="button"
                          className={`chip ${mockReviewOnlyWrong ? "active" : ""}`}
                          onClick={() => setMockReviewOnlyWrong(true)}
                        >
                          เฉพาะข้อที่ผิด ({wrongCount})
                        </button>
                      </div>
                    </div>
                    {reviewList.length === 0 ? (
                      <p style={{ margin: "0.4rem 0", fontSize: "0.88rem", color: "var(--success)", fontWeight: 700 }}>
                        ยอดเยี่ยม! ชุดนี้ตอบถูกครบทุกข้อ ไม่มีข้อผิดเลย
                      </p>
                    ) : (
                      reviewList.map((q) => {
                        const origIdx = mockQuestions.findIndex((item) => item.id === q.id);
                        const chosen = mockAnswers[q.id];
                        const ok = chosen === q.correctIndex;
                        return (
                          <div key={q.id} style={{ padding: "0.8rem 0", borderBottom: "1px solid var(--border)" }}>
                            <div style={{ display: "flex", gap: "0.4rem", marginBottom: "0.25rem", flexWrap: "wrap" }}>
                              <span className={`badge ${ok ? "badge-success" : "badge-danger"}`}>
                                ข้อ {origIdx + 1} · {ok ? "ถูก" : "ผิด"}
                              </span>
                              <span className="badge badge-neutral">บทที่ {q.moduleId} · {q.difficulty}</span>
                            </div>
                            <p style={{ margin: "0 0 0.3rem", fontWeight: 700, fontSize: "0.93rem" }}>{q.question}</p>
                            <p style={{ margin: "0 0 0.2rem", fontSize: "0.86rem", color: "var(--success)", fontWeight: 700 }}>
                              เฉลย: {CHOICE_LABELS[q.correctIndex]}. {q.choices[q.correctIndex]}
                            </p>
                            {!ok && chosen !== undefined ? (
                              <p style={{ margin: "0 0 0.2rem", fontSize: "0.84rem", color: "var(--danger)" }}>
                                คุณเลือก: {CHOICE_LABELS[chosen]}. {q.choices[chosen]}
                              </p>
                            ) : null}
                            <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-secondary)", lineHeight: 1.58 }}>
                              {q.explanation}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </section>
                </div>
              );
            })()
          )}
        </div>
      ) : null}

      {/* MODE 3: MISTAKE REVENGE */}
      {mode === "mistakes" ? (
        !activeMistake ? (
          <section className="card" style={{ textAlign: "center", padding: "2.2rem 1rem" }}>
            <CheckCircle2 size={36} style={{ color: "var(--success)", marginBottom: "0.5rem" }} />
            <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.12rem" }}>ยอดเยี่ยม! ไม่มีข้อผิดค้างในโหมดล้างแค้น</h2>
            <p style={{ margin: "0 0 1rem", fontSize: "0.88rem", color: "var(--ink-secondary)" }}>
              ทุกข้อที่คุณตอบผิดจะถูกรวมไว้ที่นี่อัตโนมัติ และหายไปเมื่อคุณกลับมาล้างแค้นตอบถูก!
            </p>
            <button type="button" className="btn-primary" onClick={() => switchSubMode("drill")}>
              ไปลุยข้อสอบ {totalQuestionCount} ข้อ
            </button>
          </section>
        ) : (
          <section className="card stack-md">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
                <span className={`badge ${mistakeReview?.wasCleared ? "badge-success" : "badge-danger"}`}>
                  <AlertCircle size={13} />{" "}
                  {mistakeReview?.wasCleared
                    ? `เคลียร์แล้ว · เหลือค้าง ${mistakeQuestions.length} ข้อ (บทที่ ${activeMistake.moduleId})`
                    : `โหมดล้างแค้น ${safeMistakeIdx + 1} / ${mistakeQuestions.length} (บทที่ ${activeMistake.moduleId})`}
                </span>
                <span className="badge badge-neutral">ระดับ: {activeMistake.difficulty}</span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setMistakeReview(null);
                  setRevealedQuestionKey(null);
                  onOpenModule(activeMistake.moduleId);
                }}
              >
                กลับไปอ่านบทที่ {activeMistake.moduleId}
              </button>
            </div>
            <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.58 }}>{activeMistake.question}</h2>
            {mistakeChoicesHidden ? (
              <div className="teach-box teach-30s" style={{ textAlign: "center", padding: "1.35rem 1rem" }}>
                <p style={{ margin: "0 0 0.35rem", fontWeight: 700, fontSize: "0.96rem", color: "var(--primary)" }}>
                  🧠 ลองนึกคำตอบในใจก่อน 3 วินาที...
                </p>
                <p style={{ margin: "0 0 0.9rem", fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
                  ดึงคำตอบจากความจำเองก่อนเห็นตัวเลือก (ช่วยกันการจำรูปช้อยส์หลอก!)
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setRevealedQuestionKey(mistakeRevealKey)}
                >
                  <Eye size={16} />
                  คิดในใจแล้ว — เปิดช้อยส์ ก–ง
                </button>
                <p style={{ margin: "0.55rem 0 0", fontSize: "0.76rem", color: "var(--ink-muted)" }}>
                  ทิปคีย์บอร์ด: กด Space เพื่อเปิดช้อยส์ได้ทันที
                </p>
              </div>
            ) : (
              <div className="stack-sm">
                {activeMistake.choices.map((c, idx) => {
                  const answered = mistakeReview !== null;
                  const isSelected = mistakeReview?.selectedIndex === idx;
                  const isCorrect = idx === activeMistake.correctIndex;
                  let cls = "choice-btn";
                  if (answered) {
                    if (isCorrect) cls += " correct";
                    else if (isSelected) cls += " wrong";
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      className={cls}
                      onClick={() => {
                        const isRight = idx === activeMistake.correctIndex;
                        setMistakeReview({
                          question: activeMistake,
                          selectedIndex: idx,
                          wasCleared: isRight,
                        });
                        onRecordAnswer(activeMistake.id, idx, isRight);
                      }}
                    >
                      <span className="choice-letter">{CHOICE_LABELS[idx]}</span>
                      <span style={{ flex: 1 }}>{c}</span>
                      {answered && isCorrect ? <CheckCircle2 size={18} style={{ color: "var(--success)", flexShrink: 0 }} /> : null}
                      {answered && isSelected && !isCorrect ? <XCircle size={18} style={{ color: "var(--danger)", flexShrink: 0 }} /> : null}
                    </button>
                  );
                })}
              </div>
            )}
            {mistakeReview !== null ? (
              <div className={`teach-box ${mistakeReview.wasCleared ? "teach-30s" : "teach-trap"}`}>
                <p
                  className="teach-title"
                  style={{
                    margin: "0 0 0.35rem",
                    color: mistakeReview.wasCleared ? "var(--success)" : "var(--danger)",
                  }}
                >
                  {mistakeReview.wasCleared
                    ? "ล้างแค้นสำเร็จ! เคลียร์ข้อนี้ออกจากคลังข้อผิดแล้ว"
                    : `คำตอบที่ถูกต้องคือข้อ ${CHOICE_LABELS[activeMistake.correctIndex]} (ข้อนี้จะยังค้างไว้ให้ทวนอีกครั้ง)`}
                </p>
                <p style={{ margin: "0 0 0.4rem", fontSize: "0.88rem", lineHeight: 1.65 }}>{activeMistake.explanation}</p>
                <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
                  อ้างอิง: {activeMistake.reference}
                </p>
              </div>
            ) : null}
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const wasCleared = mistakeReview?.wasCleared ?? false;
                  setMistakeReview(null);
                  setRevealedQuestionKey(null);
                  let nextMistakeIdx = 0;
                  if (mistakeQuestions.length === 0) {
                    nextMistakeIdx = 0;
                  } else if (wasCleared) {
                    nextMistakeIdx = safeMistakeIdx >= mistakeQuestions.length ? 0 : safeMistakeIdx;
                  } else {
                    nextMistakeIdx = mistakeQuestions.length > 1 ? (safeMistakeIdx + 1) % mistakeQuestions.length : 0;
                  }
                  onUpdateQuizSession((prev) => ({
                    ...prev,
                    mode: "mistakes",
                    mistakeIndex: nextMistakeIdx,
                    updatedAt: new Date().toISOString(),
                  }));
                }}
              >
                {mistakeReview !== null && mistakeQuestions.length === 0 ? "เคลียร์ครบทุกข้อแล้ว!" : "ข้อถัดไป"}
              </button>
            </div>
          </section>
        )
      ) : null}
    </div>
  );
}
