"use client";

import type { User } from "firebase/auth";
import {
  BookOpen,
  ClipboardCheck,
  Cloud,
  CloudOff,
  ExternalLink,
  FileEdit,
  Layers,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { CurriculumTab } from "@/components/curriculum-tab";
import { EssayTab } from "@/components/essay-tab";
import { FlashcardsTab } from "@/components/flashcards-tab";
import { InterviewTab } from "@/components/interview-tab";
import { PwaInstallBanner } from "@/components/pwa-install-banner";
import { QuizTab, type QuizSubMode } from "@/components/quiz-tab";
import {
  fetchCloudProgressOnce,
  getOrCreateDeviceId,
  getStandaloneBrowserUrl,
  isEmbeddedWebview,
  saveCloudProgress,
  signInWithGooglePopup,
  signOutGoogle,
  subscribeAuthState,
  subscribeCloudProgress,
} from "@/lib/cloud-sync";
import {
  STORAGE_KEY,
  computeReadinessMetrics,
  createDefaultProgress,
  formatQuizResumeLabel,
  hasMeaningfulProgress,
  loadProgress,
  mergeProgressStates,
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
  QuizSessionState,
  ReadingMode,
  ReadingTheme,
  StudyProgressState,
} from "@/types/study";

type MainTab = "curriculum" | "quiz" | "flashcards" | "essay" | "interview";
type CloudSyncStatus = "idle" | "syncing" | "synced" | "error";

const DEFAULT_SNAPSHOT = createDefaultProgress();
let initialized = false;
let currentProgress: StudyProgressState = DEFAULT_SNAPSHOT;
const storeListeners = new Set<() => void>();
const localMutationListeners = new Set<(next: StudyProgressState) => void>();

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

function applyRemoteProgress(next: StudyProgressState): void {
  currentProgress = next;
  initialized = true;
  saveProgress(next);
  for (const listener of storeListeners) listener();
}

function commitProgress(updater: (prev: StudyProgressState) => StudyProgressState): void {
  const prev = getProgressSnapshot();
  const updated = updater(prev);
  const next: StudyProgressState = {
    ...updated,
    updatedAt: new Date().toISOString(),
  };
  currentProgress = next;
  initialized = true;
  saveProgress(next);
  for (const listener of storeListeners) listener();
  for (const listener of localMutationListeners) listener(next);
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

function formatSyncTime(iso: string | null): string {
  if (!iso) return "ยังไม่เคยซิงก์";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "ล่าสุด";
  return d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function ExamStudyApp() {
  const progress = useSyncExternalStore(
    subscribeProgress,
    getProgressSnapshot,
    getServerProgressSnapshot,
  );
  const [activeTab, setActiveTab] = useState<MainTab>("curriculum");
  const [selectedModuleId, setSelectedModuleId] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Cloud Sync (Firebase Auth + Firestore) state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>("idle");
  const [cloudLastSyncIso, setCloudLastSyncIso] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [needsStandaloneBrowser, setNeedsStandaloneBrowser] = useState(false);

  const cloudDocExistsRef = useRef<boolean>(false);
  const cloudReadyRef = useRef<boolean>(false);
  const cloudUserRef = useRef<User | null>(null);
  const deviceIdRef = useRef<string>("server");
  const pushTimerRef = useRef<number | null>(null);
  const pendingStateRef = useRef<StudyProgressState | null>(null);

  useEffect(() => {
    deviceIdRef.current = getOrCreateDeviceId();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme;
    document.documentElement.dataset.scale = progress.fontScale;
  }, [progress.theme, progress.fontScale]);

  const pushStateToCloudNow = useCallback(async (uid: string, stateToSave: StudyProgressState) => {
    setCloudStatus("syncing");
    setCloudError(null);
    try {
      await saveCloudProgress(uid, stateToSave, deviceIdRef.current, cloudDocExistsRef.current);
      cloudDocExistsRef.current = true;
      setCloudStatus("synced");
      setCloudLastSyncIso(new Date().toISOString());
    } catch (err) {
      setCloudStatus("error");
      setCloudError(err instanceof Error ? err.message : "ซิงก์ข้อมูลขึ้นคลาวด์ไม่สำเร็จ");
    }
  }, []);

  const scheduleCloudPush = useCallback(
    (nextState: StudyProgressState) => {
      const uid = cloudUserRef.current?.uid;
      if (!uid || !cloudReadyRef.current) return;
      pendingStateRef.current = nextState;
      setCloudStatus("syncing");
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
      pushTimerRef.current = window.setTimeout(() => {
        pushTimerRef.current = null;
        const payload = pendingStateRef.current;
        pendingStateRef.current = null;
        const activeUid = cloudUserRef.current?.uid;
        if (activeUid && payload) {
          void pushStateToCloudNow(activeUid, payload);
        }
      }, 350);
    },
    [pushStateToCloudNow],
  );

  // Subscribe local commits -> debounced Firestore push while signed in
  useEffect(() => {
    localMutationListeners.add(scheduleCloudPush);
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden" && pendingStateRef.current && cloudUserRef.current?.uid) {
        if (pushTimerRef.current !== null) {
          window.clearTimeout(pushTimerRef.current);
          pushTimerRef.current = null;
        }
        const payload = pendingStateRef.current;
        pendingStateRef.current = null;
        void pushStateToCloudNow(cloudUserRef.current.uid, payload);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      localMutationListeners.delete(scheduleCloudPush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [scheduleCloudPush, pushStateToCloudNow]);

  // Firebase Auth listener + gated Firestore realtime listener
  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;
    let cancelled = false;

    const unsubAuth = subscribeAuthState((user) => {
      unsubSnapshot?.();
      unsubSnapshot = null;
      cloudUserRef.current = user;
      cloudReadyRef.current = false;
      setCloudUser(user);

      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      pendingStateRef.current = null;

      if (!user) {
        cloudDocExistsRef.current = false;
        setCloudStatus("idle");
        setCloudLastSyncIso(null);
        setCloudError(null);
        return;
      }

      setCloudStatus("syncing");
      setCloudError(null);

      void (async () => {
        try {
          const remoteDoc = await fetchCloudProgressOnce(user.uid);
          if (cancelled || cloudUserRef.current?.uid !== user.uid) return;

          const localNow = getProgressSnapshot();
          if (remoteDoc.exists && remoteDoc.progress) {
            cloudDocExistsRef.current = true;
            if (hasMeaningfulProgress(localNow) && localNow.updatedAt !== remoteDoc.progress.updatedAt) {
              const merged = mergeProgressStates(localNow, remoteDoc.progress);
              applyRemoteProgress(merged);
              if (JSON.stringify(merged) !== JSON.stringify(remoteDoc.progress)) {
                await saveCloudProgress(user.uid, merged, deviceIdRef.current, true);
              }
            } else {
              applyRemoteProgress(remoteDoc.progress);
            }
            setCloudLastSyncIso(remoteDoc.updatedAtIso ?? new Date().toISOString());
          } else {
            cloudDocExistsRef.current = false;
            const seeded: StudyProgressState = {
              ...localNow,
              updatedAt: localNow.updatedAt || new Date().toISOString(),
            };
            applyRemoteProgress(seeded);
            await saveCloudProgress(user.uid, seeded, deviceIdRef.current, false);
            cloudDocExistsRef.current = true;
            setCloudLastSyncIso(new Date().toISOString());
          }

          if (cancelled || cloudUserRef.current?.uid !== user.uid) return;
          cloudReadyRef.current = true;
          setCloudStatus("synced");

          unsubSnapshot = subscribeCloudProgress(
            user.uid,
            (snapData) => {
              if (!snapData.exists || !snapData.progress) return;
              cloudDocExistsRef.current = true;
              const currentLocal = getProgressSnapshot();
              const isOwnEcho =
                snapData.lastDeviceId === deviceIdRef.current &&
                snapData.progress.updatedAt === currentLocal.updatedAt;
              if (isOwnEcho) return;

              const remoteMs = Date.parse(snapData.progress.updatedAt || "") || 0;
              const localMs = Date.parse(currentLocal.updatedAt || "") || 0;
              if (snapData.lastDeviceId !== deviceIdRef.current || remoteMs > localMs) {
                applyRemoteProgress(snapData.progress);
                setCloudLastSyncIso(snapData.updatedAtIso ?? new Date().toISOString());
                setCloudStatus("synced");
              }
            },
            (errMsg) => {
              setCloudStatus("error");
              setCloudError(errMsg);
            },
          );
        } catch (err) {
          if (cancelled) return;
          setCloudStatus("error");
          setCloudError(err instanceof Error ? err.message : "ไม่สามารถเชื่อมต่อฐานข้อมูลคลาวด์ได้");
        }
      })();
    });

    return () => {
      cancelled = true;
      unsubSnapshot?.();
      unsubAuth();
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
  }, []);

  const quizMode = progress.quizSession.mode;
  const quizModuleId = progress.quizSession.drillModuleId;
  const quizCheatCategory = progress.quizSession.cheatCategory;

  const metrics = useMemo(() => computeReadinessMetrics(progress), [progress]);
  const searchHits = useMemo(() => searchAllContent(searchQuery), [searchQuery]);

  const updateQuizSession = useCallback(
    (updater: (prev: QuizSessionState) => QuizSessionState) => {
      commitProgress((prev) => ({
        ...prev,
        quizSession: updater(prev.quizSession),
      }));
    },
    [],
  );

  const openModule = (moduleId: number) => {
    setSelectedModuleId(moduleId);
    setActiveTab("curriculum");
    commitProgress((prev) => ({ ...prev, lastReadModuleId: moduleId }));
    safeScrollTop();
  };

  const openQuiz = (mode: QuizSubMode, moduleId?: number) => {
    updateQuizSession((prev) => ({
      ...prev,
      mode,
      drillModuleId: moduleId ?? prev.drillModuleId,
      drillQuestionId: moduleId && moduleId !== prev.drillModuleId ? null : prev.drillQuestionId,
      updatedAt: new Date().toISOString(),
    }));
    setActiveTab("quiz");
    safeScrollTop();
  };

  const resumeLastQuiz = () => {
    setActiveTab("quiz");
    safeScrollTop();
  };

  const openCheatSheetDrill = (category: CheatSheetCategoryId) => {
    updateQuizSession((prev) => ({
      ...prev,
      mode: "cheatsheet",
      cheatCategory: category,
      cheatIndex: category === prev.cheatCategory ? prev.cheatIndex : 0,
      cheatQuestionId: category === prev.cheatCategory ? prev.cheatQuestionId : null,
      updatedAt: new Date().toISOString(),
    }));
    setActiveTab("quiz");
    safeScrollTop();
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setCloudError(null);
    const res = await signInWithGooglePopup();
    setSigningIn(false);
    if (!res.ok) {
      if (res.needsStandaloneBrowser) setNeedsStandaloneBrowser(true);
      if (res.errorMessage) setCloudError(res.errorMessage);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogle();
    setCloudError(null);
  };

  const handleManualSyncNow = async () => {
    if (!cloudUser) return;
    await pushStateToCloudNow(cloudUser.uid, getProgressSnapshot());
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
      updateQuizSession((prev) => ({
        ...prev,
        mode: "drill",
        drillModuleId: hit.moduleId!,
        drillFilter: "all",
        drillUnmasteredOnly: false,
        drillShuffle: false,
        drillQuestionId: hit.id,
        updatedAt: new Date().toISOString(),
      }));
      setActiveTab("quiz");
      safeScrollTop();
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

  const standaloneBrowserUrl = getStandaloneBrowserUrl();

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
              onClick={() => setCloudModalOpen(true)}
              aria-label="ซิงก์ความคืบหน้าข้ามเครื่องด้วย Google"
              title={
                cloudUser
                  ? `ซิงก์คลาวด์แล้ว (${cloudUser.email ?? "Google"}) · ${formatQuizResumeLabel(progress.quizSession)}`
                  : "ล็อกอิน Google เพื่อซิงก์ตำแหน่งบท/ข้อและคำตอบข้ามเครื่องอัตโนมัติ"
              }
              style={{
                borderColor: cloudUser
                  ? cloudStatus === "error"
                    ? "var(--danger)"
                    : "var(--success)"
                  : undefined,
                color: cloudUser
                  ? cloudStatus === "error"
                    ? "var(--danger)"
                    : "var(--success)"
                  : undefined,
                gap: "0.35rem",
                padding: "0.42rem 0.65rem",
              }}
            >
              {cloudUser ? <Cloud size={16} /> : <CloudOff size={16} />}
              <span style={{ fontSize: "0.76rem", fontWeight: 700 }}>
                {cloudUser
                  ? cloudStatus === "syncing"
                    ? "ซิงก์..."
                    : "ซิงก์แล้ว"
                  : "ซิงก์"}
              </span>
            </button>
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
            onResumeQuiz={resumeLastQuiz}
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
            cloudSyncUserEmail={cloudUser?.email ?? null}
            cloudSyncStatus={cloudStatus}
            onOpenCloudSync={() => setCloudModalOpen(true)}
            onModeChange={(nextMode) =>
              updateQuizSession((prev) => ({
                ...prev,
                mode: nextMode,
                updatedAt: new Date().toISOString(),
              }))
            }
            onDrillModuleChange={(nextMod) =>
              updateQuizSession((prev) => ({
                ...prev,
                mode: "drill",
                drillModuleId: nextMod,
                drillQuestionId: null,
                updatedAt: new Date().toISOString(),
              }))
            }
            onCheatCategoryChange={(nextCat) =>
              updateQuizSession((prev) => ({
                ...prev,
                mode: "cheatsheet",
                cheatCategory: nextCat,
                cheatIndex: 0,
                cheatQuestionId: null,
                updatedAt: new Date().toISOString(),
              }))
            }
            onUpdateQuizSession={updateQuizSession}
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

      {/* Cloud Sync Modal (Google Sign-In + Firestore Real-time Sync) */}
      {cloudModalOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="ซิงก์ความคืบหน้าข้ามเครื่องอัตโนมัติ"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCloudModalOpen(false);
          }}
        >
          <div className="modal-panel stack-md" style={{ maxWidth: "460px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                {cloudUser ? (
                  <Cloud size={20} style={{ color: "var(--success)" }} />
                ) : (
                  <CloudOff size={20} style={{ color: "var(--primary)" }} />
                )}
                <h2 style={{ margin: 0, fontSize: "1.05rem" }}>ซิงก์ข้ามเครื่องอัตโนมัติ (Cloud Sync)</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setCloudModalOpen(false)}
                aria-label="ปิดหน้าต่างซิงก์คลาวด์"
              >
                <X size={18} />
              </button>
            </div>

            {cloudUser ? (
              <div className="stack-sm">
                <div className="teach-box teach-30s" style={{ margin: 0 }}>
                  <p style={{ margin: "0 0 0.35rem", fontWeight: 700, fontSize: "0.9rem", color: "var(--success)" }}>
                    ✓ เชื่อมต่อบัญชี Google แล้ว
                  </p>
                  <p style={{ margin: "0 0 0.25rem", fontSize: "0.84rem" }}>
                    บัญชี: <strong>{cloudUser.email ?? cloudUser.displayName ?? "Google Account"}</strong>
                  </p>
                  <p style={{ margin: "0 0 0.25rem", fontSize: "0.82rem", color: "var(--ink-secondary)" }}>
                    ตำแหน่งข้อสอบล่าสุด: <strong>{formatQuizResumeLabel(progress.quizSession)}</strong>
                  </p>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                    สถานะ: {cloudStatus === "syncing" ? "กำลังซิงก์..." : `ซิงก์ล่าสุดเวลา ${formatSyncTime(cloudLastSyncIso)}`} · ตอบแล้ว {metrics.questionsAnswered}/{metrics.totalQuestions} ข้อ
                  </p>
                </div>

                <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
                  ทุกครั้งที่ตอบข้อสอบ เปลี่ยนข้อ เปลี่ยนบท ติ๊กอ่านจบ จดโน้ต หรือทำแฟลชการ์ด ระบบจะซิงก์ขึ้นคลาวด์อัตโนมัติ เพียงเปิดอีกเครื่องแล้วล็อกอินบัญชี Google เดียวกันก็ทำต่อจากข้อเดิมได้ทันทีครับ
                </p>

                {cloudError ? (
                  <div className="teach-box teach-trap" role="alert" style={{ margin: 0 }}>
                    <p style={{ margin: 0, fontSize: "0.8rem", wordBreak: "break-word" }}>{cloudError}</p>
                  </div>
                ) : null}

                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", justifyContent: "space-between" }}>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={cloudStatus === "syncing"}
                    onClick={handleManualSyncNow}
                  >
                    <RefreshCw size={15} />
                    {cloudStatus === "syncing" ? "กำลังซิงก์..." : "ซิงก์ตอนนี้"}
                  </button>
                  <button type="button" className="btn-secondary" onClick={handleGoogleSignOut}>
                    <LogOut size={15} />
                    ออกจากระบบ
                  </button>
                </div>
              </div>
            ) : (
              <div className="stack-sm">
                <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--ink-secondary)", lineHeight: 1.6 }}>
                  ล็อกอินด้วยบัญชี Google เดียวกันทั้งบนมือถือและคอมพิวเตอร์ เพื่อซิงก์ <strong>ตำแหน่งบท/ข้อที่ทำค้างอยู่</strong>, ประวัติข้อสอบ {metrics.totalQuestions} ข้อ, ข้อที่เคยผิด, แฟลชการ์ด, อัตนัย และโน้ตส่วนตัวแบบเรียลไทม์อัตโนมัติ
                </p>
                <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                  ข้อมูลที่ทำไว้ในเครื่องนี้ ({metrics.questionsAnswered} ข้อ · {formatQuizResumeLabel(progress.quizSession)}) จะถูกรวมขึ้นคลาวด์ให้อัตโนมัติ ไม่หายครับ
                </p>

                {cloudError ? (
                  <div className="teach-box teach-trap" role="alert" style={{ margin: 0 }}>
                    <p style={{ margin: 0, fontSize: "0.82rem", lineHeight: 1.5 }}>{cloudError}</p>
                  </div>
                ) : null}

                <button
                  type="button"
                  className="btn-primary"
                  disabled={signingIn}
                  onClick={handleGoogleSignIn}
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  <Cloud size={16} />
                  {signingIn ? "กำลังเปิดหน้าต่าง Google..." : "เข้าสู่ระบบด้วย Google เพื่อเปิดซิงก์อัตโนมัติ"}
                </button>

                {(needsStandaloneBrowser || isEmbeddedWebview()) && standaloneBrowserUrl ? (
                  <a
                    href={standaloneBrowserUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary"
                    style={{
                      width: "100%",
                      justifyContent: "center",
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.4rem",
                    }}
                  >
                    <ExternalLink size={15} />
                    Open in Browser to Sign In (เปิดในเบราว์เซอร์หลัก)
                  </a>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}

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
