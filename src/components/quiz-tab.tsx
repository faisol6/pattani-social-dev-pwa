"use client";

import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { STUDY_MODULES } from "@/data/modules";
import { QUIZ_QUESTIONS, buildBalancedMockQuestions, getQuestionsByModule } from "@/data/questions";
import type { MockExamRecord, QuizQuestion, StudyProgressState } from "@/types/study";

export type QuizSubMode = "drill" | "mock" | "mistakes";

interface QuizTabProps {
  mode: QuizSubMode;
  drillModuleId: number;
  progress: StudyProgressState;
  onModeChange: (mode: QuizSubMode) => void;
  onDrillModuleChange: (moduleId: number) => void;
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

export function QuizTab({
  mode,
  drillModuleId,
  progress,
  onModeChange,
  onDrillModuleChange,
  onRecordAnswer,
  onSaveMockRecord,
  onOpenModule,
}: QuizTabProps) {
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
  const [lastMockResult, setLastMockResult] = useState<MockExamRecord | null>(null);

  // Mistake revenge state
  const [mistakeIdx, setMistakeIdx] = useState<number>(0);
  const [mistakeSelected, setMistakeSelected] = useState<number | null>(null);

  const drillList = useMemo(() => getQuestionsByModule(drillModuleId), [drillModuleId]);
  const currentDrill = drillList[drillIdx] ?? drillList[0];

  const mistakeQuestions = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => progress.mistakeQuestionIds.includes(q.id)),
    [progress.mistakeQuestionIds],
  );
  const safeMistakeIdx = mistakeQuestions.length > 0 ? Math.min(mistakeIdx, mistakeQuestions.length - 1) : 0;
  const currentMistake = mistakeQuestions[safeMistakeIdx];

  const startMock = (count: number, minutes: number, label: string) => {
    const qs = buildBalancedMockQuestions(count);
    setMockQuestions(qs);
    setMockAnswers({});
    setMockIdx(0);
    setMockRemainingSec(minutes * 60);
    setMockTotalSec(minutes * 60);
    setMockLabel(label);
    setMockSubmitted(false);
    setLastMockResult(null);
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
  }, [mockAnswers, mockLabel, mockQuestions, mockRemainingSec, mockSubmitted, mockTotalSec, onRecordAnswer, onSaveMockRecord]);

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

  return (
    <div className="stack-md">
      {/* Sub-mode switcher */}
      <div className="card" style={{ padding: "0.95rem 1rem" }}>
        <div className="chip-row">
          <button type="button" className={`chip ${mode === "drill" ? "active" : ""}`} onClick={() => onModeChange("drill")}>
            ฝึกทำทีละบท (144 ข้อ)
          </button>
          <button type="button" className={`chip ${mode === "mock" ? "active" : ""}`} onClick={() => onModeChange("mock")}>
            Mock Exam 100 ข้อ (120 นาที)
          </button>
          <button type="button" className={`chip ${mode === "mistakes" ? "active" : ""}`} onClick={() => onModeChange("mistakes")}>
            ล้างแค้นข้อที่เคยผิด ({progress.mistakeQuestionIds.length})
          </button>
        </div>
      </div>

      {/* MODE 1: TOPIC DRILL */}
      {mode === "drill" ? (
        <div className="stack-md">
          <div className="card" style={{ padding: "0.9rem 1rem" }}>
            <label htmlFor="quiz-mod-select" style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--ink-muted)", marginBottom: "0.4rem" }}>
              เลือกบทฝึกทำข้อสอบ (บทละ 12 ข้อ · รวม 144 ข้อระดับดักหลอก)
            </label>
            <select
              id="quiz-mod-select"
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
                  บทที่ {m.id} (Tier {m.tier}): {m.shortTitle}
                </option>
              ))}
            </select>
          </div>

          {currentDrill ? (
            <section className="card stack-md">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                  <span className="badge badge-primary">ข้อที่ {drillIdx + 1} / {drillList.length}</span>
                  <span className="badge badge-neutral">ระดับ: {currentDrill.difficulty}</span>
                </div>
                <button type="button" className="btn-ghost" onClick={() => onOpenModule(currentDrill.moduleId)}>
                  เปิดอ่านเนื้อหาบทที่ {currentDrill.moduleId}
                </button>
              </div>

              <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.58 }}>{currentDrill.question}</h2>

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
                <div className={`teach-box ${drillSelected === currentDrill.correctIndex ? "teach-30s" : "teach-trap"}`}>
                  <p className="teach-title" style={{ color: drillSelected === currentDrill.correctIndex ? "var(--success)" : "var(--danger)" }}>
                    {drillSelected === currentDrill.correctIndex
                      ? "ตอบถูกต้อง! เก็บคะแนนแม่น"
                      : `เฉลยที่ถูกต้องคือข้อ ${CHOICE_LABELS[currentDrill.correctIndex]}`}
                  </p>
                  <p style={{ margin: "0 0 0.4rem", fontSize: "0.92rem", lineHeight: 1.68 }}>{currentDrill.explanation}</p>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>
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
                      const nextMod = drillModuleId < 12 ? drillModuleId + 1 : 1;
                      onDrillModuleChange(nextMod);
                      setDrillState({ modId: nextMod, idx: 0, selected: null });
                    }}
                  >
                    ฝึกต่อบทที่ {drillModuleId < 12 ? drillModuleId + 1 : 1}
                  </button>
                )}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* MODE 2: MOCK EXAM + WEAKNESS BAR CHART */}
      {mode === "mock" ? (
        <div className="stack-md">
          {mockQuestions.length === 0 ? (
            <>
              <section className="card stack-md">
                <div>
                  <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.2rem" }}>จำลองสอบสนามจริง (จับเวลา + กราฟวิเคราะห์จุดอ่อน 12 บท)</h1>
                  <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--ink-secondary)", lineHeight: 1.6 }}>
                    สุ่มข้อสอบสมดุลครบทุกบททั้ง 12 หมวด เมื่อส่งกระดาษคำตอบจะคำนวณเกณฑ์ผ่าน 60% พร้อมกราฟแท่งชี้เป้าบทที่ยังอ่อนให้ทันที
                  </p>
                </div>
                <div className="grid-3">
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.4rem" }}
                    onClick={() => startMock(36, 40, "ชุดอุ่นเครื่อง 36 ข้อ (บทละ 3 ข้อ)")}
                  >
                    <span className="badge badge-primary">40 นาที</span>
                    <strong>ชุดอุ่นเครื่อง 36 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>ครบทั้ง 12 บท (บทละ 3 ข้อ) เหมาะทวนไว</span>
                  </button>
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.4rem" }}
                    onClick={() => startMock(60, 70, "ชุดเข้มข้น 60 ข้อ")}
                  >
                    <span className="badge badge-gold">70 นาที</span>
                    <strong>ชุดเข้มข้น 60 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>ครบ 12 บท (บทละ 5 ข้อ) วัดความแม่น</span>
                  </button>
                  <button
                    type="button"
                    className="module-card"
                    style={{ flexDirection: "column", gap: "0.4rem" }}
                    onClick={() => startMock(100, 120, "Mock Exam เต็มสนาม 100 ข้อ (120 นาที)")}
                  >
                    <span className="badge badge-tier-s">120 นาที · สนามจริง</span>
                    <strong>ชุดเต็ม 100 ข้อ</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>จำลองสอบ 100 คะแนนเต็ม เป้าหมาย 90+</span>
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
                <span className="badge badge-primary">
                  ข้อ {mockIdx + 1} / {mockQuestions.length} · ตอบแล้ว {Object.keys(mockAnswers).length}
                </span>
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

                  {/* 12-Module Weakness Bar Chart */}
                  {rec ? (
                    <section className="card stack-sm">
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                        <BarChart3 size={18} style={{ color: "var(--primary)" }} />
                        <h3 style={{ margin: 0, fontSize: "1rem" }}>กราฟวิเคราะห์จุดอ่อนรายบท (ครบ 12 บท)</h3>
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
                    <h3 style={{ margin: 0, fontSize: "1rem" }}>เฉลยละเอียดทุกข้อ</h3>
                    {mockQuestions.map((q, idx) => {
                      const chosen = mockAnswers[q.id];
                      const ok = chosen === q.correctIndex;
                      return (
                        <div key={q.id} style={{ padding: "0.8rem 0", borderBottom: "1px solid var(--border)" }}>
                          <div style={{ display: "flex", gap: "0.4rem", marginBottom: "0.25rem" }}>
                            <span className={`badge ${ok ? "badge-success" : "badge-danger"}`}>
                              ข้อ {idx + 1} · {ok ? "ถูก" : "ผิด"}
                            </span>
                            <span className="badge badge-neutral">บทที่ {q.moduleId}</span>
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
                    })}
                  </section>
                </div>
              );
            })()
          )}
        </div>
      ) : null}

      {/* MODE 3: MISTAKE REVENGE */}
      {mode === "mistakes" ? (
        mistakeQuestions.length === 0 ? (
          <section className="card" style={{ textAlign: "center", padding: "2.2rem 1rem" }}>
            <CheckCircle2 size={36} style={{ color: "var(--success)", marginBottom: "0.5rem" }} />
            <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.12rem" }}>ยอดเยี่ยม! ไม่มีข้อผิดค้างในโหมดล้างแค้น</h2>
            <p style={{ margin: "0 0 1rem", fontSize: "0.88rem", color: "var(--ink-secondary)" }}>
              ทุกข้อที่คุณตอบผิดจะถูกรวมไว้ที่นี่อัตโนมัติ และหายไปเมื่อคุณกลับมาล้างแค้นตอบถูก!
            </p>
            <button type="button" className="btn-primary" onClick={() => onModeChange("drill")}>
              ไปลุยข้อสอบ 144 ข้อ
            </button>
          </section>
        ) : currentMistake ? (
          <section className="card stack-md">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <span className="badge badge-danger">
                <AlertCircle size={13} /> โหมดล้างแค้น {safeMistakeIdx + 1} / {mistakeQuestions.length} (บทที่ {currentMistake.moduleId})
              </span>
              <button type="button" className="btn-ghost" onClick={() => onOpenModule(currentMistake.moduleId)}>
                กลับไปอ่านบทที่ {currentMistake.moduleId}
              </button>
            </div>
            <h2 style={{ margin: 0, fontSize: "1.06rem", lineHeight: 1.58 }}>{currentMistake.question}</h2>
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
              <div className="teach-box teach-30s">
                <p style={{ margin: "0 0 0.35rem", fontWeight: 700 }}>
                  {mistakeSelected === currentMistake.correctIndex
                    ? "ล้างแค้นสำเร็จ! เคลียร์ข้อนี้ออกจากคลังข้อผิดแล้ว"
                    : `คำตอบที่ถูกต้องคือข้อ ${CHOICE_LABELS[currentMistake.correctIndex]}`}
                </p>
                <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.65 }}>{currentMistake.explanation}</p>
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
    </div>
  );
}
