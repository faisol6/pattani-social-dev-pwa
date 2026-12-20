"use client";

import {
  AlertCircle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Clock,
  FileEdit,
  Layers,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ESSAY_PROMPTS } from "@/data/essays-and-interview";
import { FLASHCARDS } from "@/data/flashcards";
import { STUDY_MODULES } from "@/data/modules";
import { QUIZ_QUESTIONS, buildBalancedMockQuestions, getQuestionsByModule } from "@/data/questions";
import type { MockExamRecord, QuizQuestion, StudyProgressState } from "@/types/study";

export type PracticeSubMode = "drill" | "mock" | "mistakes" | "flashcards" | "essay";

interface PracticeTabProps {
  mode: PracticeSubMode;
  drillModuleId: number;
  progress: StudyProgressState;
  onModeChange: (mode: PracticeSubMode) => void;
  onDrillModuleChange: (moduleId: number) => void;
  onRecordAnswer: (questionId: string, selectedIndex: number, isCorrect: boolean) => void;
  onSaveMockRecord: (record: MockExamRecord) => void;
  onToggleFlashcardMastered: (cardId: string) => void;
  onOpenModule: (moduleId: number) => void;
}

const CHOICE_LABELS = ["ก", "ข", "ค", "ง"];

function formatTimer(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PracticeTab({
  mode,
  drillModuleId,
  progress,
  onModeChange,
  onDrillModuleChange,
  onRecordAnswer,
  onSaveMockRecord,
  onToggleFlashcardMastered,
  onOpenModule,
}: PracticeTabProps) {
  const [drillState, setDrillState] = useState<{ modId: number; idx: number; selected: number | null }>({
    modId: drillModuleId,
    idx: 0,
    selected: null,
  });

  const drillIdx = drillState.modId === drillModuleId ? drillState.idx : 0;
  const drillSelected = drillState.modId === drillModuleId ? drillState.selected : null;

  // Mock Exam state
  const [mockQuestions, setMockQuestions] = useState<QuizQuestion[]>([]);
  const [mockAnswers, setMockAnswers] = useState<Record<string, number>>({});
  const [mockIdx, setMockIdx] = useState<number>(0);
  const [mockRemainingSec, setMockRemainingSec] = useState<number>(0);
  const [mockTotalSec, setMockTotalSec] = useState<number>(0);
  const [mockLabel, setMockLabel] = useState<string>("");
  const [mockSubmitted, setMockSubmitted] = useState<boolean>(false);

  // Mistake review state
  const [mistakeIdx, setMistakeIdx] = useState<number>(0);
  const [mistakeSelected, setMistakeSelected] = useState<number | null>(null);

  // Flashcards state
  const [cardFilterMod, setCardFilterMod] = useState<number | "all" | "unmastered">("all");
  const [cardIdx, setCardIdx] = useState<number>(0);
  const [cardFlipped, setCardFlipped] = useState<boolean>(false);

  // Essay state
  const [activeEssayId, setActiveEssayId] = useState<string>(ESSAY_PROMPTS[0]?.id ?? "");
  const [essayDrafts, setEssayDrafts] = useState<Record<string, string>>({});
  const [showEssayAnswer, setShowEssayAnswer] = useState<Record<string, boolean>>({});

  // Derived sets
  const drillList = useMemo(() => getQuestionsByModule(drillModuleId), [drillModuleId]);
  const currentDrill = drillList[drillIdx] ?? drillList[0];

  const mistakeQuestions = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => progress.mistakeQuestionIds.includes(q.id)),
    [progress.mistakeQuestionIds],
  );
  const safeMistakeIdx = mistakeQuestions.length > 0 ? Math.min(mistakeIdx, mistakeQuestions.length - 1) : 0;
  const currentMistake = mistakeQuestions[safeMistakeIdx];

  const filteredCards = useMemo(() => {
    if (cardFilterMod === "all") return FLASHCARDS;
    if (cardFilterMod === "unmastered") {
      return FLASHCARDS.filter((c) => !progress.masteredFlashcardIds.includes(c.id));
    }
    return FLASHCARDS.filter((c) => c.moduleId === cardFilterMod);
  }, [cardFilterMod, progress.masteredFlashcardIds]);
  const safeCardIdx = filteredCards.length > 0 ? Math.min(cardIdx, filteredCards.length - 1) : 0;
  const currentCard = filteredCards[safeCardIdx];

  const activeEssay = ESSAY_PROMPTS.find((e) => e.id === activeEssayId) ?? ESSAY_PROMPTS[0];

  const startMock = (count: number, minutes: number, label: string) => {
    const qs = buildBalancedMockQuestions(count);
    setMockQuestions(qs);
    setMockAnswers({});
    setMockIdx(0);
    setMockRemainingSec(minutes * 60);
    setMockTotalSec(minutes * 60);
    setMockLabel(label);
    setMockSubmitted(false);
  };

  const finishMock = useCallback(() => {
    if (mockSubmitted || mockQuestions.length === 0) return;
    let correctCount = 0;
    const byModule: Record<number, { correct: number; total: number }> = {};

    for (const q of mockQuestions) {
      const chosen = mockAnswers[q.id];
      const isCorrect = chosen === q.correctIndex;
      if (isCorrect) correctCount += 1;
      if (chosen !== undefined) {
        onRecordAnswer(q.id, chosen, isCorrect);
      }
      const bucket = byModule[q.moduleId] ?? { correct: 0, total: 0 };
      bucket.total += 1;
      if (isCorrect) bucket.correct += 1;
      byModule[q.moduleId] = bucket;
    }

    const scorePercent = Math.round((correctCount / mockQuestions.length) * 100);
    onSaveMockRecord({
      id: `mock-${Date.now()}`,
      takenAt: new Date().toISOString(),
      modeLabel: mockLabel,
      totalQuestions: mockQuestions.length,
      correctCount,
      scorePercent,
      durationSec: Math.max(1, mockTotalSec - mockRemainingSec),
      byModule,
    });
    setMockSubmitted(true);
  }, [mockAnswers, mockLabel, mockQuestions, mockRemainingSec, mockSubmitted, mockTotalSec, onRecordAnswer, onSaveMockRecord]);

  const finishMockRef = useRef(finishMock);
  useEffect(() => {
    finishMockRef.current = finishMock;
  }, [finishMock]);

  // Countdown timer for active Mock Exam; auto-submits cleanly inside interval callback when reaching 0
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

  return (
    <div className="stack-md">
      {/* Sub-mode switcher */}
      <div className="card" style={{ padding: "0.95rem 1rem" }}>
        <div className="chip-row">
          <button type="button" className={`chip ${mode === "drill" ? "active" : ""}`} onClick={() => onModeChange("drill")}>
            ฝึกทำทีละบท (110 ข้อ)
          </button>
          <button type="button" className={`chip ${mode === "mock" ? "active" : ""}`} onClick={() => onModeChange("mock")}>
            จำลองสอบจับเวลา
          </button>
          <button type="button" className={`chip ${mode === "mistakes" ? "active" : ""}`} onClick={() => onModeChange("mistakes")}>
            ทวนข้อที่ผิด ({progress.mistakeQuestionIds.length})
          </button>
          <button type="button" className={`chip ${mode === "flashcards" ? "active" : ""}`} onClick={() => onModeChange("flashcards")}>
            แฟลชการ์ด (66)
          </button>
          <button type="button" className={`chip ${mode === "essay" ? "active" : ""}`} onClick={() => onModeChange("essay")}>
            เก็งอัตนัย (6 เคส)
          </button>
        </div>
      </div>

      {/* ===== MODE 1: TOPIC DRILL ===== */}
      {mode === "drill" ? (
        <div className="stack-md">
          <div className="card" style={{ padding: "0.9rem 1rem" }}>
            <label htmlFor="drill-mod-select" style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "var(--ink-muted)", marginBottom: "0.4rem" }}>
              เลือกบทที่ต้องการฝึกทำข้อสอบ (บทละ 10 ข้อ พร้อมเฉลยละเอียดทันที)
            </label>
            <select
              id="drill-mod-select"
              className="text-input"
              value={drillModuleId}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                onDrillModuleChange(nextId);
                setDrillState({ modId: nextId, idx: 0, selected: null });
              }}
            >
              {STUDY_MODULES.map((m) => (
                <option key={m.id} value={m.id}>
                  บทที่ {m.id}: {m.shortTitle}
                </option>
              ))}
            </select>
          </div>

          {currentDrill ? (
            <section className="card stack-md">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                  <span className="badge badge-primary">
                    ข้อที่ {drillIdx + 1} / {drillList.length}
                  </span>
                  <span className="badge badge-neutral">ระดับ: {currentDrill.difficulty}</span>
                </div>
                <button type="button" className="btn-ghost" onClick={() => onOpenModule(currentDrill.moduleId)}>
                  เปิดอ่านเนื้อหาบทที่ {currentDrill.moduleId}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.55 }}>{currentDrill.question}</h2>

              <div className="stack-sm">
                {currentDrill.choices.map((choice, cIdx) => {
                  const answered = drillSelected !== null;
                  const isSelected = drillSelected === cIdx;
                  const isCorrect = cIdx === currentDrill.correctIndex;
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
                        setDrillState({ modId: drillModuleId, idx: drillIdx, selected: cIdx });
                        onRecordAnswer(currentDrill.id, cIdx, cIdx === currentDrill.correctIndex);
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

              {drillSelected !== null ? (
                <div className={`callout ${drillSelected === currentDrill.correctIndex ? "callout-primary" : "callout-danger"}`}>
                  <p className="callout-title" style={{ color: drillSelected === currentDrill.correctIndex ? "var(--success)" : "var(--danger)" }}>
                    {drillSelected === currentDrill.correctIndex ? "ตอบถูกต้อง!" : `เฉลยที่ถูกต้องคือข้อ ${CHOICE_LABELS[currentDrill.correctIndex]}`}
                  </p>
                  <p style={{ margin: "0 0 0.4rem", fontSize: "0.9rem", lineHeight: 1.65 }}>{currentDrill.explanation}</p>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 600 }}>
                    อ้างอิง: {currentDrill.reference}
                  </p>
                </div>
              ) : null}

              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={drillIdx === 0}
                  onClick={() => setDrillState({ modId: drillModuleId, idx: Math.max(0, drillIdx - 1), selected: null })}
                >
                  ข้อก่อนหน้า
                </button>
                {drillIdx < drillList.length - 1 ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setDrillState({ modId: drillModuleId, idx: drillIdx + 1, selected: null })}
                  >
                    ข้อถัดไป
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      const nextMod = drillModuleId < 11 ? drillModuleId + 1 : 1;
                      onDrillModuleChange(nextMod);
                      setDrillState({ modId: nextMod, idx: 0, selected: null });
                    }}
                  >
                    ฝึกต่อบทที่ {drillModuleId < 11 ? drillModuleId + 1 : 1}
                  </button>
                )}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* ===== MODE 2: TIMED MOCK EXAM ===== */}
      {mode === "mock" ? (
        <div className="stack-md">
          {mockQuestions.length === 0 ? (
            <>
              <section className="card stack-md">
                <div>
                  <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.2rem" }}>จำลองสอบข้อเขียนจับเวลาจริง</h1>
                  <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--ink-secondary)", lineHeight: 1.6 }}>
                    สุ่มข้อสอบแบบถ่วงน้ำหนักครบทั้ง 11 หัวข้อตามประกาศ พมจ.ปัตตานี พร้อมจับเวลาจริงและวิเคราะห์คะแนนรายหมวดเทียบเกณฑ์ผ่าน 60%
                  </p>
                </div>
                <div className="grid-3">
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.45rem" }}
                    onClick={() => startMock(33, 35, "ชุดเร่งด่วน 33 ข้อ (บทละ 3 ข้อ)")}
                  >
                    <span className="badge badge-primary">35 นาที</span>
                    <strong style={{ fontSize: "1rem" }}>ชุดเร่งด่วน 33 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>ครบทุก 11 บท (บทละ 3 ข้อ) เหมาะสำหรับทวนบนมือถือ</span>
                  </button>
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.45rem" }}
                    onClick={() => startMock(60, 60, "ชุดมาตรฐาน 60 ข้อ")}
                  >
                    <span className="badge badge-gold">60 นาที</span>
                    <strong style={{ fontSize: "1rem" }}>ชุดมาตรฐาน 60 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>ทดสอบความอึดและความแม่นยำรอบด้าน</span>
                  </button>
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.45rem" }}
                    onClick={() => startMock(100, 120, "ชุดเต็มสนามจริง 100 ข้อ")}
                  >
                    <span className="badge badge-success">120 นาที</span>
                    <strong style={{ fontSize: "1rem" }}>ชุดเต็ม 100 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>จำลอง 100 คะแนนเต็มเสมือนเข้าห้องสอบจริง</span>
                  </button>
                </div>
              </section>

              {progress.mockHistory.length > 0 ? (
                <section className="card stack-sm">
                  <h2 className="section-title">ประวัติคะแนนจำลองสอบล่าสุด</h2>
                  {progress.mockHistory.slice(0, 6).map((rec) => {
                    const passed = rec.scorePercent >= 60;
                    return (
                      <div
                        key={rec.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "0.5rem",
                          padding: "0.65rem 0",
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{rec.modeLabel}</div>
                          <div style={{ fontSize: "0.76rem", color: "var(--ink-muted)" }}>
                            ตอบถูก {rec.correctCount}/{rec.totalQuestions} ข้อ · ใช้เวลา {formatTimer(rec.durationSec)}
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
                <span className="badge badge-primary">
                  ข้อ {mockIdx + 1} / {mockQuestions.length} · ตอบแล้ว {Object.keys(mockAnswers).length}
                </span>
                <span className={`badge ${mockRemainingSec < 180 ? "badge-danger" : "badge-gold"}`} style={{ fontSize: "0.84rem" }}>
                  <Clock size={14} /> {formatTimer(mockRemainingSec)}
                </span>
              </div>

              <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.55 }}>{mockQuestions[mockIdx].question}</h2>

              <div className="stack-sm">
                {mockQuestions[mockIdx].choices.map((c, idx) => {
                  const chosen = mockAnswers[mockQuestions[mockIdx].id] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`choice-btn ${chosen ? "selected" : ""}`}
                      onClick={() =>
                        setMockAnswers((prev) => ({ ...prev, [mockQuestions[mockIdx].id]: idx }))
                      }
                    >
                      <span className="choice-letter">{CHOICE_LABELS[idx]}</span>
                      <span>{c}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={mockIdx === 0}
                  onClick={() => setMockIdx((i) => Math.max(0, i - 1))}
                >
                  ก่อนหน้า
                </button>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  {mockIdx < mockQuestions.length - 1 ? (
                    <button type="button" className="btn-primary" onClick={() => setMockIdx((i) => i + 1)}>
                      ข้อถัดไป
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ background: "var(--success)" }}
                    onClick={finishMock}
                  >
                    ส่งกระดาษคำตอบ
                  </button>
                </div>
              </div>
            </section>
          ) : (
            /* Mock Exam Result Report */
            (() => {
              const correctCount = mockQuestions.filter((q) => mockAnswers[q.id] === q.correctIndex).length;
              const pct = Math.round((correctCount / mockQuestions.length) * 100);
              const passed = pct >= 60;
              return (
                <div className="stack-md">
                  <section className="card" style={{ textAlign: "center", padding: "1.5rem 1rem" }}>
                    <span className={`badge ${passed ? "badge-success" : "badge-danger"}`} style={{ fontSize: "0.86rem" }}>
                      {passed ? "ผ่านเกณฑ์ ≥ 60% (มีสิทธิ์เข้าสัมภาษณ์!)" : "ยังไม่ถึงเกณฑ์ 60% — ลุยทวนจุดอ่อนกันต่อ"}
                    </span>
                    <div style={{ fontSize: "2.4rem", fontWeight: 700, margin: "0.55rem 0 0.2rem", color: passed ? "var(--success)" : "var(--danger)" }}>
                      {pct}%
                    </div>
                    <p style={{ margin: "0 0 1rem", color: "var(--ink-secondary)", fontSize: "0.9rem" }}>
                      ตอบถูก {correctCount} จาก {mockQuestions.length} ข้อ · {mockLabel}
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
                      กลับไปเลือกชุดสอบใหม่
                    </button>
                  </section>

                  <section className="card stack-sm">
                    <h3 style={{ margin: 0, fontSize: "1rem" }}>เฉลยละเอียดทุกข้อในชุดนี้</h3>
                    {mockQuestions.map((q, idx) => {
                      const chosen = mockAnswers[q.id];
                      const ok = chosen === q.correctIndex;
                      return (
                        <div key={q.id} style={{ padding: "0.8rem 0", borderBottom: "1px solid var(--border)" }}>
                          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", marginBottom: "0.25rem" }}>
                            <span className={`badge ${ok ? "badge-success" : "badge-danger"}`}>
                              ข้อ {idx + 1} · {ok ? "ถูก" : "ผิด"}
                            </span>
                            <span className="badge badge-neutral">บทที่ {q.moduleId}</span>
                          </div>
                          <p style={{ margin: "0 0 0.35rem", fontWeight: 600, fontSize: "0.92rem" }}>{q.question}</p>
                          <p style={{ margin: "0 0 0.25rem", fontSize: "0.84rem", color: "var(--success)", fontWeight: 600 }}>
                            เฉลย: {CHOICE_LABELS[q.correctIndex]}. {q.choices[q.correctIndex]}
                          </p>
                          {!ok && chosen !== undefined ? (
                            <p style={{ margin: "0 0 0.25rem", fontSize: "0.82rem", color: "var(--danger)" }}>
                              คุณเลือก: {CHOICE_LABELS[chosen]}. {q.choices[chosen]}
                            </p>
                          ) : null}
                          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
                            {q.explanation}
                          </p>
                        </div>
                      );
                    })}
                  </section>
                </div>
              );
            })()
          )}
        </div>
      ) : null}

      {/* ===== MODE 3: MISTAKE BANK ===== */}
      {mode === "mistakes" ? (
        mistakeQuestions.length === 0 ? (
          <section className="card" style={{ textAlign: "center", padding: "2.2rem 1rem" }}>
            <CheckCircle2 size={36} style={{ color: "var(--success)", marginBottom: "0.5rem" }} />
            <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.1rem" }}>เยี่ยมมาก! ไม่มีข้อผิดค้างในคลังทบทวน</h2>
            <p style={{ margin: "0 0 1rem", fontSize: "0.88rem", color: "var(--ink-secondary)" }}>
              ทุกครั้งที่ทำข้อสอบผิด ระบบจะเก็บไว้ที่นี่ให้อัตโนมัติ และจะลบออกเมื่อคุณกลับมาตอบถูก
            </p>
            <button type="button" className="btn-primary" onClick={() => onModeChange("drill")}>
              ไปฝึกทำข้อสอบเพิ่ม
            </button>
          </section>
        ) : currentMistake ? (
          <section className="card stack-md">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <span className="badge badge-danger">
                <AlertCircle size={13} /> ข้อที่เคยผิด {safeMistakeIdx + 1} / {mistakeQuestions.length} (บทที่ {currentMistake.moduleId})
              </span>
              <button type="button" className="btn-ghost" onClick={() => onOpenModule(currentMistake.moduleId)}>
                กลับไปอ่านบทที่ {currentMistake.moduleId}
              </button>
            </div>
            <h2 style={{ margin: 0, fontSize: "1.05rem", lineHeight: 1.55 }}>{currentMistake.question}</h2>
            <div className="stack-sm">
              {currentMistake.choices.map((c, idx) => {
                const answered = mistakeSelected !== null;
                let cls = "choice-btn";
                if (answered) {
                  if (idx === currentMistake.correctIndex) cls += " correct";
                  else if (idx === mistakeSelected) cls += " wrong";
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    className={cls}
                    onClick={() => {
                      setMistakeSelected(idx);
                      onRecordAnswer(currentMistake.id, idx, idx === currentMistake.correctIndex);
                    }}
                  >
                    <span className="choice-letter">{CHOICE_LABELS[idx]}</span>
                    <span>{c}</span>
                  </button>
                );
              })}
            </div>
            {mistakeSelected !== null ? (
              <div className="callout callout-primary">
                <p style={{ margin: "0 0 0.35rem", fontWeight: 700 }}>
                  {mistakeSelected === currentMistake.correctIndex
                    ? "ตอบถูกแล้ว! ข้อนี้ถูกเคลียร์ออกจากคลังข้อผิดเรียบร้อย"
                    : `คำตอบที่ถูกต้องคือข้อ ${CHOICE_LABELS[currentMistake.correctIndex]}`}
                </p>
                <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.6 }}>{currentMistake.explanation}</p>
              </div>
            ) : null}
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setMistakeSelected(null);
                  setMistakeIdx((i) => (mistakeQuestions.length > 1 ? (i + 1) % mistakeQuestions.length : 0));
                }}
              >
                ข้อถัดไป
              </button>
            </div>
          </section>
        ) : null
      ) : null}

      {/* ===== MODE 4: FLASHCARDS ===== */}
      {mode === "flashcards" ? (
        <div className="stack-md">
          <div className="card" style={{ padding: "0.9rem 1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.55rem" }}>
              <strong style={{ fontSize: "0.9rem", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <Layers size={16} style={{ color: "var(--primary)" }} />
                แฟลชการ์ดจำแม่น ({progress.masteredFlashcardIds.length}/{FLASHCARDS.length} ใบ)
              </strong>
              <select
                aria-label="กรองแฟลชการ์ดตามบท"
                className="text-input"
                style={{ width: "auto", padding: "0.42rem 0.7rem", fontSize: "0.84rem" }}
                value={String(cardFilterMod)}
                onChange={(e) => {
                  const v = e.target.value;
                  setCardFilterMod(v === "all" || v === "unmastered" ? v : Number(v));
                  setCardIdx(0);
                  setCardFlipped(false);
                }}
              >
                <option value="all">ทุกบท (66 ใบ)</option>
                <option value="unmastered">เฉพาะใบที่ยังจำไม่แม่น</option>
                {STUDY_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    บทที่ {m.id}: {m.shortTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {currentCard ? (
            <div className="stack-sm">
              <button
                type="button"
                className="flashcard-stage"
                onClick={() => setCardFlipped((f) => !f)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                  <span className="badge badge-primary">
                    บทที่ {currentCard.moduleId} · {currentCard.tag}
                  </span>
                  <span className="badge badge-neutral">
                    {safeCardIdx + 1} / {filteredCards.length} · {cardFlipped ? "คำตอบ" : "แตะการ์ดเพื่อดูเฉลย"}
                  </span>
                </div>

                <div style={{ fontSize: cardFlipped ? "1rem" : "1.14rem", fontWeight: cardFlipped ? 500 : 700, lineHeight: 1.68 }}>
                  {cardFlipped ? currentCard.back : currentCard.front}
                </div>

                <div style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                  {cardFlipped ? "แตะอีกครั้งเพื่อพลิกกลับหน้าคำถาม" : "ลองนึกคำตอบในใจก่อนแตะพลิกการ์ด"}
                </div>
              </button>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setCardFlipped(false);
                    setCardIdx((i) => (i > 0 ? i - 1 : filteredCards.length - 1));
                  }}
                >
                  ใบก่อนหน้า
                </button>
                <button
                  type="button"
                  className={progress.masteredFlashcardIds.includes(currentCard.id) ? "btn-primary" : "btn-secondary"}
                  style={{
                    background: progress.masteredFlashcardIds.includes(currentCard.id) ? "var(--success)" : undefined,
                  }}
                  onClick={() => onToggleFlashcardMastered(currentCard.id)}
                >
                  <Check size={16} />
                  {progress.masteredFlashcardIds.includes(currentCard.id) ? "จำได้แม่นแล้ว" : "ติ๊กจำได้แม่น"}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setCardFlipped(false);
                    setCardIdx((i) => (i + 1) % filteredCards.length);
                  }}
                >
                  ใบถัดไป
                </button>
              </div>
            </div>
          ) : (
            <div className="card" style={{ textAlign: "center", padding: "2rem 1rem" }}>
              คุณจำแฟลชการ์ดครบทุกใบในหมวดนี้แล้ว!
            </div>
          )}
        </div>
      ) : null}

      {/* ===== MODE 5: ESSAY / อัตนัย STUDIO ===== */}
      {mode === "essay" ? (
        <div className="stack-md">
          <div className="card" style={{ padding: "0.95rem 1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", marginBottom: "0.5rem" }}>
              <FileEdit size={18} style={{ color: "var(--primary)" }} />
              <strong style={{ fontSize: "0.95rem" }}>เก็งข้อสอบอัตนัย / วิเคราะห์สถานการณ์จริง จ.ปัตตานี</strong>
            </div>
            <div className="chip-row">
              {ESSAY_PROMPTS.map((es, idx) => (
                <button
                  key={es.id}
                  type="button"
                  className={`chip ${activeEssay?.id === es.id ? "active" : ""}`}
                  onClick={() => setActiveEssayId(es.id)}
                >
                  โจทย์ที่ {idx + 1} (บทที่ {es.moduleId})
                </button>
              ))}
            </div>
          </div>

          {activeEssay ? (
            <section className="card stack-md reading-body">
              <div>
                <span className="badge badge-gold">เชื่อมโยงบทที่ {activeEssay.moduleId}</span>
                <h2 style={{ margin: "0.4rem 0 0.35rem", fontSize: "1.12rem" }}>{activeEssay.title}</h2>
                <div className="callout" style={{ marginBottom: "0.75rem" }}>
                  <p style={{ margin: 0, fontSize: "0.92rem" }}>
                    <strong>สถานการณ์:</strong> {activeEssay.scenario}
                  </p>
                </div>
                <p style={{ margin: 0, fontWeight: 700, color: "var(--primary)" }}>คำสั่ง: {activeEssay.prompt}</p>
              </div>

              <div>
                <label htmlFor={`draft-${activeEssay.id}`} style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, marginBottom: "0.4rem" }}>
                  ลองวางโครงหรือฝึกเขียนคำตอบของคุณก่อนดูแนวเฉลย:
                </label>
                <textarea
                  id={`draft-${activeEssay.id}`}
                  className="text-area"
                  style={{ minHeight: "120px" }}
                  placeholder="พิมพ์ประเด็นหลัก 1, 2, 3 ที่คุณจะตอบ..."
                  value={essayDrafts[activeEssay.id] ?? ""}
                  onChange={(e) => setEssayDrafts((prev) => ({ ...prev, [activeEssay.id]: e.target.value }))}
                />
              </div>

              <div className="callout callout-gold">
                <h3 className="callout-title" style={{ color: "var(--gold)" }}>
                  <Target size={16} />
                  ประเด็นทองคำที่กรรมการตรวจให้คะแนน (Rubric Checklist)
                </h3>
                <ul className="reading-list" style={{ marginBottom: 0 }}>
                  {activeEssay.keyPointsToHit.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    setShowEssayAnswer((prev) => ({ ...prev, [activeEssay.id]: !prev[activeEssay.id] }))
                  }
                >
                  <BookOpenCheck size={16} />
                  {showEssayAnswer[activeEssay.id] ? "ซ่อนตัวอย่างคำตอบมาตรฐาน" : "ดูโครงสร้าง + ตัวอย่างคำตอบมาตรฐาน"}
                </button>
              </div>

              {showEssayAnswer[activeEssay.id] ? (
                <div className="callout callout-primary stack-sm">
                  <div>
                    <strong style={{ color: "var(--primary)" }}>โครงสร้างการเขียนตอบ:</strong>
                    <ul className="reading-list" style={{ marginBottom: 0 }}>
                      {activeEssay.sampleOutline.map((o, i) => (
                        <li key={i}>{o}</li>
                      ))}
                    </ul>
                  </div>
                  <hr className="divider" />
                  <div>
                    <strong style={{ color: "var(--primary)" }}>ตัวอย่างคำตอบระดับคะแนนสูง:</strong>
                    <p style={{ whiteSpace: "pre-line", marginTop: "0.45rem", marginBottom: 0 }}>
                      {activeEssay.modelAnswer}
                    </p>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
