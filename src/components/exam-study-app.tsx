"use client";

import {
  BookOpen,
  ClipboardCheck,
  FileEdit,
  Layers,
  Moon,
  Search,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { CurriculumTab } from "@/components/curriculum-tab";
import { EssayTab } from "@/components/essay-tab";
import { FlashcardsTab } from "@/components/flashcards-tab";
import { InterviewTab } from "@/components/interview-tab";
import { PwaInstallBanner } from "@/components/pwa-install-banner";
import { QuizTab, type QuizSubMode } from "@/components/quiz-tab";
import {
  STORAGE_KEY,
  computeReadinessMetrics,
  createDefaultProgress,
  loadProgress,
  parseProgressJson,
  saveProgress,
  searchAllContent,
  setGlobalReadingMode,
  setModuleReadingMode,
  type SearchHit,
} from "@/lib/study-store";
import type {
  CheatSheetCategoryId,
  FlashcardRating,
  FontScale,
  MockExamRecord,
  ReadingMode,
  ReadingTheme,
  StudyProgressState,
} from "@/types/study";

type MainTab = "curriculum" | "quiz" | "flashcards" | "essay" | "interview";

const DEFAULT_SNAPSHOT = createDefaultProgress();
let initialized = false;
let currentProgress: StudyProgressState = DEFAULT_SNAPSHOT;
const storeListeners = new Set<() => void>();

function subscribeProgress(listener: () => void): () => void {
  storeListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      currentProgress = loadProgress();
      initialized = true;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    storeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getProgressSnapshot(): StudyProgressState {
  if (typeof window === "undefined") return DEFAULT_SNAPSHOT;
  if (!initialized) {
    initialized = true;
    currentProgress = loadProgress();
  }
  return currentProgress;
}

function getServerProgressSnapshot(): StudyProgressState {
  return DEFAULT_SNAPSHOT;
}

function commitProgress(updater: (prev: StudyProgressState) => StudyProgressState): void {
  const next = updater(getProgressSnapshot());
  currentProgress = next;
  initialized = true;
  saveProgress(next);
  for (const listener of storeListeners) listener();
}

function safeScrollTop(): void {
  try {
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch {
    try {
      window.scrollTo(0, 0);
    } catch {
      // ignore
    }
  }
}

export function ExamStudyApp() {
  const progress = useSyncExternalStore(
    subscribeProgress,
    getProgressSnapshot,
    getServerProgressSnapshot,
  );
  const [activeTab, setActiveTab] = useState<MainTab>("curriculum");
  const [selectedModuleId, setSelectedModuleId] = useState<number | null>(null);
  const [quizMode, setQuizMode] = useState<QuizSubMode>("drill");
  const [quizModuleId, setQuizModuleId] = useState<number>(1);
  const [quizCheatCategory, setQuizCheatCategory] = useState<CheatSheetCategoryId | "all">("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme;
    document.documentElement.dataset.scale = progress.fontScale;
  }, [progress.theme, progress.fontScale]);

  const metrics = useMemo(() => computeReadinessMetrics(progress), [progress]);
  const searchHits = useMemo(() => searchAllContent(searchQuery), [searchQuery]);

  const openModule = (moduleId: number) => {
    setSelectedModuleId(moduleId);
    setActiveTab("curriculum");
    commitProgress((prev) => ({ ...prev, lastReadModuleId: moduleId }));
    safeScrollTop();
  };

  const openQuiz = (mode: QuizSubMode, moduleId?: number) => {
    setQuizMode(mode);
    if (moduleId) setQuizModuleId(moduleId);
    setActiveTab("quiz");
    safeScrollTop();
  };

  const openCheatSheetDrill = (category: CheatSheetCategoryId) => {
    setQuizCheatCategory(category);
    setQuizMode("cheatsheet");
    setActiveTab("quiz");
    safeScrollTop();
  };

  const toggleModuleComplete = (moduleId: number) => {
    commitProgress((prev) => {
      const exists = prev.completedModuleIds.includes(moduleId);
      return {
        ...prev,
        completedModuleIds: exists
          ? prev.completedModuleIds.filter((id) => id !== moduleId)
          : [...prev.completedModuleIds, moduleId],
      };
    });
  };

  const toggleModuleBookmark = (moduleId: number) => {
    commitProgress((prev) => {
      const exists = prev.bookmarkedModuleIds.includes(moduleId);
      return {
        ...prev,
        bookmarkedModuleIds: exists
          ? prev.bookmarkedModuleIds.filter((id) => id !== moduleId)
          : [...prev.bookmarkedModuleIds, moduleId],
      };
    });
  };

  const updateModuleNote = (moduleId: number, note: string) => {
    commitProgress((prev) => ({
      ...prev,
      moduleNotes: { ...prev.moduleNotes, [moduleId]: note },
    }));
  };

  const recordAnswer = (questionId: string, selectedIndex: number, isCorrect: boolean) => {
    commitProgress((prev) => {
      const mistakes = isCorrect
        ? prev.mistakeQuestionIds.filter((id) => id !== questionId)
        : Array.from(new Set([...prev.mistakeQuestionIds, questionId]));
      return {
        ...prev,
        answeredQuestions: {
          ...prev.answeredQuestions,
          [questionId]: { selectedIndex, isCorrect, updatedAt: new Date().toISOString() },
        },
        mistakeQuestionIds: mistakes,
      };
    });
  };

  const saveMockRecord = (record: MockExamRecord) => {
    commitProgress((prev) => ({
      ...prev,
      mockHistory: [record, ...prev.mockHistory].slice(0, 30),
    }));
  };

  const rateFlashcard = (cardId: string, rating: FlashcardRating) => {
    commitProgress((prev) => ({
      ...prev,
      flashcardRatings: { ...prev.flashcardRatings, [cardId]: rating },
    }));
  };

  const updateEssayDraft = (essayId: string, text: string) => {
    commitProgress((prev) => ({
      ...prev,
      essayDrafts: { ...prev.essayDrafts, [essayId]: text },
    }));
  };

  const toggleRubricPoint = (essayId: string, pointIndex: number) => {
    commitProgress((prev) => {
      const curr = prev.essaySelfChecks[essayId] ?? [];
      const exists = curr.includes(pointIndex);
      return {
        ...prev,
        essaySelfChecks: {
          ...prev.essaySelfChecks,
          [essayId]: exists ? curr.filter((i) => i !== pointIndex) : [...curr, pointIndex],
        },
      };
    });
  };

  const saveLiveFact = (id: string, value: string) => {
    commitProgress((prev) => ({
      ...prev,
      customLiveFacts: { ...prev.customLiveFacts, [id]: value },
    }));
  };

  const resetLiveFacts = () => {
    commitProgress((prev) => ({ ...prev, customLiveFacts: {} }));
  };

  const toggleChecklistItem = (id: string) => {
    commitProgress((prev) => {
      const exists = prev.checkedDocItems.includes(id);
      return {
        ...prev,
        checkedDocItems: exists
          ? prev.checkedDocItems.filter((item) => item !== id)
          : [...prev.checkedDocItems, id],
      };
    });
  };

  const cycleTheme = () => {
    const order: ReadingTheme[] = ["paper", "sepia", "night"];
    const next = order[(order.indexOf(progress.theme) + 1) % order.length];
    commitProgress((prev) => ({ ...prev, theme: next }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pattani-social-dev-v2-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (raw: string): boolean => {
    const parsed = parseProgressJson(raw);
    if (!parsed) return false;
    commitProgress(() => parsed);
    return true;
  };

  const handleSearchHitClick = (hit: SearchHit) => {
    setSearchOpen(false);
    setSearchQuery("");
    if (hit.type === "module" && hit.moduleId) {
      openModule(hit.moduleId);
    } else if (hit.type === "question" && hit.moduleId) {
      openQuiz("drill", hit.moduleId);
    } else if (hit.type === "flashcard") {
      setActiveTab("flashcards");
      safeScrollTop();
    } else if (hit.type === "essay") {
      setActiveTab("essay");
      safeScrollTop();
    } else if (hit.type === "interview") {
      setActiveTab("interview");
      safeScrollTop();
    }
  };

  const navItems: { id: MainTab; label: string; shortLabel: string; Icon: typeof BookOpen }[] = [
    { id: "curriculum", label: "เนื้อหา 12 บท", shortLabel: "เนื้อหา", Icon: BookOpen },
    { id: "quiz", label: `ข้อสอบ (${metrics.totalQuestions})`, shortLabel: "ข้อสอบ", Icon: ClipboardCheck },
    { id: "flashcards", label: `แฟลชการ์ด (${metrics.totalFlashcards})`, shortLabel: "การ์ด", Icon: Layers },
    { id: "essay", label: "อัตนัย & โครงการ", shortLabel: "อัตนัย", Icon: FileEdit },
    { id: "interview", label: "สัมภาษณ์ 100", shortLabel: "สัมภาษณ์", Icon: UserCheck },
  ];

  return (
    <div className="app-shell" data-theme={progress.theme} data-scale={progress.fontScale}>
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="brand-lockup">
            <div className="brand-emblem" aria-hidden="true">
              <BookOpen size={19} />
            </div>
            <div className="brand-text">
              <p className="brand-title">นักพัฒนาสังคม · พมจ.ปัตตานี</p>
              <p className="brand-sub">ฉบับอันดับ 1 · 12 บท · {metrics.totalQuestions} ข้อสอบ · {metrics.totalFlashcards} การ์ด</p>
            </div>
          </div>

          <nav className="desktop-nav" aria-label="เมนูหลัก">
            {navItems.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={`desktop-nav-btn ${activeTab === id ? "active" : ""}`}
                onClick={() => {
                  setActiveTab(id);
                  if (id === "curriculum" && activeTab === "curriculum") setSelectedModuleId(null);
                  safeScrollTop();
                }}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="top-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="ค้นหาเนื้อหา กฎหมาย หรือข้อสอบ"
              title="ค้นหาด่วนทั้งแอป"
            >
              <Search size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={cycleTheme}
              aria-label="สลับโหมดสีหน้าจอ"
              title={`โหมดสีปัจจุบัน: ${progress.theme}`}
            >
              {progress.theme === "night" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <PwaInstallBanner />

        {activeTab === "curriculum" ? (
          <CurriculumTab
            selectedModuleId={selectedModuleId}
            progress={progress}
            metrics={metrics}
            onSelectModule={(id) => {
              setSelectedModuleId(id);
              if (id !== null) {
                commitProgress((prev) => ({ ...prev, lastReadModuleId: id }));
                safeScrollTop();
              }
            }}
            onToggleComplete={toggleModuleComplete}
            onToggleBookmark={toggleModuleBookmark}
            onUpdateNote={updateModuleNote}
            onStartModuleQuiz={(id) => openQuiz("drill", id)}
            onPracticeCheatSheet={openCheatSheetDrill}
            onSaveLiveFact={saveLiveFact}
            onResetLiveFacts={resetLiveFacts}
            onQuickJumpMock={() => openQuiz("mock")}
            onSetGlobalReadingMode={(mode: ReadingMode) =>
              commitProgress((prev) => setGlobalReadingMode(prev, mode))
            }
            onSetModuleReadingMode={(moduleId: number, mode: ReadingMode) =>
              commitProgress((prev) => setModuleReadingMode(prev, moduleId, mode))
            }
          />
        ) : null}

        {activeTab === "quiz" ? (
          <QuizTab
            mode={quizMode}
            drillModuleId={quizModuleId}
            cheatCategory={quizCheatCategory}
            progress={progress}
            onModeChange={setQuizMode}
            onDrillModuleChange={setQuizModuleId}
            onCheatCategoryChange={setQuizCheatCategory}
            onRecordAnswer={recordAnswer}
            onSaveMockRecord={saveMockRecord}
            onOpenModule={openModule}
            hideQuizChoices={progress.hideQuizChoices}
            onToggleHideQuizChoices={() =>
              commitProgress((prev) => ({ ...prev, hideQuizChoices: !prev.hideQuizChoices }))
            }
          />
        ) : null}

        {activeTab === "flashcards" ? (
          <FlashcardsTab progress={progress} onRateFlashcard={rateFlashcard} />
        ) : null}

        {activeTab === "essay" ? (
          <EssayTab
            progress={progress}
            onUpdateDraft={updateEssayDraft}
            onToggleRubricPoint={toggleRubricPoint}
          />
        ) : null}

        {activeTab === "interview" ? (
          <InterviewTab
            progress={progress}
            onToggleChecklistItem={toggleChecklistItem}
            onChangeTheme={(theme: ReadingTheme) => commitProgress((prev) => ({ ...prev, theme }))}
            onChangeFontScale={(fontScale: FontScale) => commitProgress((prev) => ({ ...prev, fontScale }))}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetAll={() => commitProgress(() => createDefaultProgress())}
          />
        ) : null}
      </main>

      {/* Mobile 5-Tab Bottom Bar */}
      <nav className="bottom-nav" aria-label="แถบนำทางมือถือ">
        <div className="bottom-nav-grid">
          {navItems.map(({ id, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                className={`bottom-tab ${active ? "active" : ""}`}
                onClick={() => {
                  setActiveTab(id);
                  if (id === "curriculum" && activeTab === "curriculum") setSelectedModuleId(null);
                  safeScrollTop();
                }}
              >
                <Icon size={19} />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Search Modal */}
      {searchOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="ค้นหาเนื้อหาและข้อสอบ"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="modal-panel stack-sm">
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input
                type="search"
                autoFocus
                className="text-input"
                placeholder="ค้นหาคำสำคัญ เช่น เศวต, 337, PDPA, ตราครุฑ, NRM, Transect Walk, Kirkpatrick..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="button" className="icon-btn" onClick={() => setSearchOpen(false)} aria-label="ปิดหน้าต่างค้นหา">
                <X size={18} />
              </button>
            </div>

            {searchQuery.trim().length < 2 ? (
              <p style={{ margin: "0.35rem 0", fontSize: "0.84rem", color: "var(--ink-muted)" }}>
                พิมพ์อย่างน้อย 2 ตัวอักษร เพื่อค้นหาพร้อมกันทั้ง 12 บท (รวมกฎสยองขวัญ), {metrics.totalQuestions} ข้อสอบ, {metrics.totalFlashcards} แฟลชการ์ด, อัตนัย 8 ข้อ และสัมภาษณ์ 15 ข้อ
              </p>
            ) : searchHits.length === 0 ? (
              <p style={{ margin: "0.5rem 0", fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                ไม่พบคำว่า &ldquo;{searchQuery}&rdquo; ลองใช้คำสั้นลง เช่น สารบรรณ, ม.33, อพม., พม.
              </p>
            ) : (
              <div className="stack-sm" style={{ maxHeight: "56vh", overflowY: "auto" }}>
                {searchHits.map((hit) => (
                  <button
                    key={`${hit.type}-${hit.id}`}
                    type="button"
                    className="module-card"
                    style={{ padding: "0.75rem 0.85rem", flexDirection: "column", gap: "0.2rem" }}
                    onClick={() => handleSearchHitClick(hit)}
                  >
                    <strong style={{ fontSize: "0.88rem", color: "var(--primary)" }}>{hit.title}</strong>
                    <span style={{ fontSize: "0.83rem", color: "var(--ink-secondary)", lineHeight: 1.5 }}>{hit.snippet}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
