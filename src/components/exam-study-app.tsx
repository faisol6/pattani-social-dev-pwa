"use client";

import {
  BookOpen,
  ClipboardCheck,
  Home,
  Moon,
  Search,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { CurriculumTab } from "@/components/curriculum-tab";
import { InterviewToolsTab } from "@/components/interview-tools-tab";
import { OverviewTab } from "@/components/overview-tab";
import { PracticeTab, type PracticeSubMode } from "@/components/practice-tab";
import { PwaInstallBanner } from "@/components/pwa-install-banner";
import {
  STORAGE_KEY,
  computeReadinessMetrics,
  createDefaultProgress,
  loadProgress,
  parseProgressJson,
  saveProgress,
  searchAllContent,
  type SearchHit,
} from "@/lib/study-store";
import type { FontScale, MockExamRecord, ReadingTheme, StudyProgressState } from "@/types/study";

type MainTab = "overview" | "curriculum" | "practice" | "interview";

const DEFAULT_SNAPSHOT = createDefaultProgress();
let cachedRaw: string | null | undefined = undefined;
let cachedProgress: StudyProgressState = DEFAULT_SNAPSHOT;
const storeListeners = new Set<() => void>();

function subscribeProgress(listener: () => void): () => void {
  storeListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cachedRaw = undefined;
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
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedProgress;
    cachedRaw = raw;
    cachedProgress = raw ? loadProgress() : DEFAULT_SNAPSHOT;
    return cachedProgress;
  } catch {
    return DEFAULT_SNAPSHOT;
  }
}

function getServerProgressSnapshot(): StudyProgressState {
  return DEFAULT_SNAPSHOT;
}

function commitProgress(updater: (prev: StudyProgressState) => StudyProgressState): void {
  const next = updater(getProgressSnapshot());
  saveProgress(next);
  cachedRaw = JSON.stringify(next);
  cachedProgress = next;
  for (const listener of storeListeners) listener();
}

export function ExamStudyApp() {
  const progress = useSyncExternalStore(
    subscribeProgress,
    getProgressSnapshot,
    getServerProgressSnapshot,
  );
  const [activeTab, setActiveTab] = useState<MainTab>("overview");
  const [selectedModuleId, setSelectedModuleId] = useState<number | null>(null);
  const [practiceMode, setPracticeMode] = useState<PracticeSubMode>("drill");
  const [practiceModuleId, setPracticeModuleId] = useState<number>(1);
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openPractice = (mode: PracticeSubMode, moduleId?: number) => {
    setPracticeMode(mode);
    if (moduleId) setPracticeModuleId(moduleId);
    setActiveTab("practice");
    window.scrollTo({ top: 0, behavior: "smooth" });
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

  const toggleFlashcardMastered = (cardId: string) => {
    commitProgress((prev) => {
      const exists = prev.masteredFlashcardIds.includes(cardId);
      return {
        ...prev,
        masteredFlashcardIds: exists
          ? prev.masteredFlashcardIds.filter((id) => id !== cardId)
          : [...prev.masteredFlashcardIds, cardId],
      };
    });
  };

  const toggleSprintDay = (day: number) => {
    commitProgress((prev) => {
      const exists = prev.completedSprintDays.includes(day);
      return {
        ...prev,
        completedSprintDays: exists
          ? prev.completedSprintDays.filter((d) => d !== day)
          : [...prev.completedSprintDays, day],
      };
    });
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
    a.download = `pattani-social-dev-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
      openPractice("drill", hit.moduleId);
    } else if (hit.type === "flashcard") {
      openPractice("flashcards");
    } else if (hit.type === "essay") {
      openPractice("essay");
    } else if (hit.type === "interview") {
      setActiveTab("interview");
    }
  };

  const navItems: { id: MainTab; label: string; Icon: typeof Home }[] = [
    { id: "overview", label: "ภาพรวม", Icon: Home },
    { id: "curriculum", label: "เนื้อหา 11 บท", Icon: BookOpen },
    { id: "practice", label: "ฝึกสอบ", Icon: ClipboardCheck },
    { id: "interview", label: "สัมภาษณ์ & เครื่องมือ", Icon: UserCheck },
  ];

  return (
    <div className="app-shell" data-theme={progress.theme} data-scale={progress.fontScale}>
      {/* Sticky Top Header */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="brand-lockup">
            <div className="brand-emblem" aria-hidden="true">
              <BookOpen size={19} />
            </div>
            <div className="brand-text">
              <p className="brand-title">นักพัฒนาสังคม · พมจ.ปัตตานี</p>
              <p className="brand-sub">คู่มือเตรียมสอบ PWA ครบ 11 หัวข้อ + 110 ข้อสอบ</p>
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
              title="ค้นหาด่วน"
            >
              <Search size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={cycleTheme}
              aria-label="สลับโหมดสีหน้าจอ"
              title={`โหมดปัจจุบัน: ${progress.theme}`}
            >
              {progress.theme === "night" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        <PwaInstallBanner />

        {activeTab === "overview" ? (
          <OverviewTab
            progress={progress}
            metrics={metrics}
            onOpenModule={openModule}
            onOpenPractice={openPractice}
            onToggleSprintDay={toggleSprintDay}
          />
        ) : null}

        {activeTab === "curriculum" ? (
          <CurriculumTab
            selectedModuleId={selectedModuleId}
            progress={progress}
            onSelectModule={(id) => {
              setSelectedModuleId(id);
              if (id !== null) {
                commitProgress((prev) => ({ ...prev, lastReadModuleId: id }));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            onToggleComplete={toggleModuleComplete}
            onToggleBookmark={toggleModuleBookmark}
            onUpdateNote={updateModuleNote}
            onStartModuleQuiz={(id) => openPractice("drill", id)}
          />
        ) : null}

        {activeTab === "practice" ? (
          <PracticeTab
            mode={practiceMode}
            drillModuleId={practiceModuleId}
            progress={progress}
            onModeChange={setPracticeMode}
            onDrillModuleChange={setPracticeModuleId}
            onRecordAnswer={recordAnswer}
            onSaveMockRecord={saveMockRecord}
            onToggleFlashcardMastered={toggleFlashcardMastered}
            onOpenModule={openModule}
          />
        ) : null}

        {activeTab === "interview" ? (
          <InterviewToolsTab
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

      {/* Mobile Bottom 4-Tab Navigation */}
      <nav className="bottom-nav" aria-label="แถบนำทางมือถือ">
        <div className="bottom-nav-grid">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const shortLabel = id === "interview" ? "สัมภาษณ์" : id === "curriculum" ? "เนื้อหา 11 บท" : label;
            return (
              <button
                key={id}
                type="button"
                className={`bottom-tab ${active ? "active" : ""}`}
                onClick={() => {
                  setActiveTab(id);
                  if (id === "curriculum" && activeTab === "curriculum") setSelectedModuleId(null);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <Icon size={20} />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Instant Full-Text Search Modal */}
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
                placeholder="ค้นหาคำสำคัญ เช่น ตราครุฑ, 15 วัน, 21,780, MSO-LogBook, ค้ามนุษย์, SMART..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="button" className="icon-btn" onClick={() => setSearchOpen(false)} aria-label="ปิดหน้าต่างค้นหา">
                <X size={18} />
              </button>
            </div>

            {searchQuery.trim().length < 2 ? (
              <p style={{ margin: "0.35rem 0", fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                พิมพ์อย่างน้อย 2 ตัวอักษร เพื่อค้นหาพร้อมกันทั้งเนื้อหา 11 บท, ข้อสอบ 110 ข้อ, แฟลชการ์ด, อัตนัย และสัมภาษณ์
              </p>
            ) : searchHits.length === 0 ? (
              <p style={{ margin: "0.5rem 0", fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                ไม่พบคำว่า &ldquo;{searchQuery}&rdquo; ลองใช้คำสั้นลง เช่น สารบรรณ, ผู้สูงอายุ, อพม., พม.
              </p>
            ) : (
              <div className="stack-sm" style={{ maxHeight: "55vh", overflowY: "auto" }}>
                {searchHits.map((hit) => (
                  <button
                    key={`${hit.type}-${hit.id}`}
                    type="button"
                    className="module-card"
                    style={{ padding: "0.75rem 0.85rem", flexDirection: "column", gap: "0.2rem" }}
                    onClick={() => handleSearchHitClick(hit)}
                  >
                    <strong style={{ fontSize: "0.88rem", color: "var(--primary)" }}>{hit.title}</strong>
                    <span style={{ fontSize: "0.82rem", color: "var(--ink-secondary)", lineHeight: 1.45 }}>
                      {hit.snippet}
                    </span>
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
