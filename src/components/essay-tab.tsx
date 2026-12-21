"use client";

import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  FileEdit,
  Play,
  RotateCcw,
  Square,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ESSAY_PROMPTS } from "@/data/essays-and-interview";
import { OFFICIAL_PROJECT_TEMPLATE } from "@/data/exam-meta";
import type { StudyProgressState } from "@/types/study";

interface EssayTabProps {
  progress: StudyProgressState;
  onUpdateDraft: (essayId: string, text: string) => void;
  onToggleRubricPoint: (essayId: string, pointIndex: number) => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function EssayTab({ progress, onUpdateDraft, onToggleRubricPoint }: EssayTabProps) {
  const [activeId, setActiveId] = useState(ESSAY_PROMPTS[0]?.id ?? "");
  const [copied, setCopied] = useState(false);
  const [showAnswer, setShowAnswer] = useState<Record<string, boolean>>({});
  const [timerRunning, setTimerRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState((ESSAY_PROMPTS[0]?.suggestedMinutes ?? 25) * 60);

  const activeEssay = ESSAY_PROMPTS.find((e) => e.id === activeId) ?? ESSAY_PROMPTS[0];
  const checkedPoints = activeEssay ? (progress.essaySelfChecks[activeEssay.id] ?? []) : [];
  const draft = activeEssay ? (progress.essayDrafts[activeEssay.id] ?? "") : "";

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_PROJECT_TEMPLATE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const selfScorePercent =
    activeEssay && activeEssay.keyPointsToHit.length > 0
      ? Math.round((checkedPoints.length / activeEssay.keyPointsToHit.length) * 100)
      : 0;

  return (
    <div className="stack-lg">
      {/* 1. Copyable 12-Item Official Project Template */}
      <details className="card">
        <summary
          style={{
            listStyle: "none",
            cursor: "pointer",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <FileEdit size={19} style={{ color: "var(--primary)" }} />
            <strong style={{ fontSize: "1.02rem" }}>แม่แบบเขียนโครงการราชการ พมจ.ปัตตานี ครบ 12 หัวข้อ (แตะเปิด / ก๊อปปี้ได้)</strong>
          </div>
          <span className="badge badge-tier-s">พร้อมใช้สอบอัตนัย</span>
        </summary>

        <div className="stack-sm" style={{ marginTop: "0.85rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <span style={{ fontSize: "0.82rem", color: "var(--ink-secondary)" }}>
              ครบหมวดงบดำเนินงาน (ตอบแทน-ใช้สอย-วัสดุ), SMART, Output/Outcome/Impact และ CIPP Model
            </span>
            <button type="button" className="btn-primary" style={{ padding: "0.45rem 0.85rem", fontSize: "0.82rem" }} onClick={() => void handleCopyTemplate()}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "คัดลอกแม่แบบแล้ว!" : "คัดลอกแม่แบบทั้งหมด"}
            </button>
          </div>
          <pre className="code-template">{OFFICIAL_PROJECT_TEMPLATE}</pre>
        </div>
      </details>

      {/* 2. Timed Essay Arena + Self-Scoring Checklist */}
      <section className="card stack-md">
        <div>
          <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.18rem" }}>สนามฝึกเขียนอัตนัย & โครงการ (จับเวลา + ตรวจคะแนนเอง)</h1>
          <p style={{ margin: "0 0 0.8rem", fontSize: "0.86rem", color: "var(--ink-secondary)" }}>
            เลือกโจทย์เก็งอัตนัย {ESSAY_PROMPTS.length} ข้อ กดจับเวลา ฝึกพิมพ์ร่างคำตอบ แล้วติ๊ก Checklist ประเมินคะแนนตัวเองเทียบมาตรฐาน 90+
          </p>
          <div className="chip-row">
            {ESSAY_PROMPTS.map((es, idx) => (
              <button
                key={es.id}
                type="button"
                className={`chip ${activeEssay?.id === es.id ? "active" : ""}`}
                onClick={() => {
                  setActiveId(es.id);
                  setTimerRunning(false);
                  setRemainingSec(es.suggestedMinutes * 60);
                }}
              >
                โจทย์ที่ {idx + 1} (บทที่ {es.moduleId})
              </button>
            ))}
          </div>
        </div>

        {activeEssay ? (
          <div className="stack-md reading-body">
            <div className="teach-box teach-pattani">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.45rem" }}>
                <span className="badge badge-gold">เชื่อมโยงบทที่ {activeEssay.moduleId} · แนะนำ {activeEssay.suggestedMinutes} นาที</span>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                  <span className={`badge ${remainingSec < 180 ? "badge-danger" : "badge-primary"}`} style={{ fontSize: "0.85rem" }}>
                    <Clock size={14} /> {formatClock(remainingSec)}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: "0.32rem 0.65rem", fontSize: "0.78rem" }}
                    onClick={() => setTimerRunning((r) => !r)}
                  >
                    {timerRunning ? <Square size={12} /> : <Play size={12} />}
                    {timerRunning ? "หยุด" : "จับเวลา"}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ height: "30px", minWidth: "30px", padding: "0 0.4rem" }}
                    onClick={() => {
                      setTimerRunning(false);
                      setRemainingSec(activeEssay.suggestedMinutes * 60);
                    }}
                    title="รีเซ็ตเวลา"
                  >
                    <RotateCcw size={13} />
                  </button>
                </div>
              </div>
              <h2 style={{ margin: "0 0 0.4rem", fontSize: "1.12rem" }}>{activeEssay.title}</h2>
              <p style={{ margin: "0 0 0.45rem", fontSize: "0.94rem" }}>
                <strong>สถานการณ์:</strong> {activeEssay.scenario}
              </p>
              <p style={{ margin: 0, fontWeight: 700, color: "var(--primary)" }}>คำสั่ง: {activeEssay.prompt}</p>
            </div>

            <div>
              <label htmlFor={`essay-draft-${activeEssay.id}`} style={{ display: "block", fontSize: "0.86rem", fontWeight: 700, marginBottom: "0.4rem" }}>
                กล่องฝึกพิมพ์คำตอบของคุณ (บันทึกอัตโนมัติ · {draft.length} ตัวอักษร)
              </label>
              <textarea
                id={`essay-draft-${activeEssay.id}`}
                className="text-area"
                style={{ minHeight: "150px", lineHeight: 1.7 }}
                placeholder="วางโครง 1, 2, 3 แล้วลองเขียนคำตอบจริงเหมือนอยู่ในห้องสอบ..."
                value={draft}
                onChange={(e) => onUpdateDraft(activeEssay.id, e.target.value)}
              />
            </div>

            {/* Interactive Self-Scoring Checklist */}
            <div className="teach-box teach-mnemonic stack-sm">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                <h3 className="teach-title" style={{ color: "var(--gold)", margin: 0 }}>
                  Checklist ตรวจให้คะแนนตัวเอง (ติ๊กประเด็นที่คุณเขียนครบแล้ว)
                </h3>
                <span className={`badge ${selfScorePercent >= 80 ? "badge-success" : "badge-gold"}`} style={{ fontSize: "0.84rem" }}>
                  คะแนนประเมินตน: {checkedPoints.length}/{activeEssay.keyPointsToHit.length} ({selfScorePercent}%)
                </span>
              </div>

              {activeEssay.keyPointsToHit.map((pt, i) => {
                const checked = checkedPoints.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onToggleRubricPoint(activeEssay.id, i)}
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: "0.3rem 0",
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.55rem",
                      textAlign: "left",
                      width: "100%",
                    }}
                  >
                    {checked ? (
                      <CheckCircle2 size={18} style={{ color: "var(--success)", flexShrink: 0, marginTop: 3 }} />
                    ) : (
                      <Circle size={18} style={{ color: "var(--ink-muted)", flexShrink: 0, marginTop: 3 }} />
                    )}
                    <span style={{ fontSize: "0.9rem", lineHeight: 1.6, textDecoration: checked ? "line-through" : "none", opacity: checked ? 0.72 : 1 }}>
                      {pt}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setShowAnswer((prev) => ({ ...prev, [activeEssay.id]: !prev[activeEssay.id] }))}
              >
                <BookOpenCheck size={16} />
                {showAnswer[activeEssay.id] ? "ซ่อนตัวอย่างคำตอบมาตรฐาน" : "ดูโครงสร้าง + ตัวอย่างคำตอบระดับ 90+"}
              </button>
            </div>

            {showAnswer[activeEssay.id] ? (
              <div className="teach-box teach-30s stack-sm">
                <div>
                  <strong style={{ color: "var(--primary)" }}>โครงสร้างคำตอบมาตรฐาน:</strong>
                  <ul className="reading-list" style={{ marginBottom: 0 }}>
                    {activeEssay.sampleOutline.map((o, idx) => (
                      <li key={idx}>{o}</li>
                    ))}
                  </ul>
                </div>
                <hr className="divider" />
                <div>
                  <strong style={{ color: "var(--primary)" }}>ตัวอย่างคำตอบระดับอันดับ 1:</strong>
                  <p style={{ whiteSpace: "pre-line", marginTop: "0.45rem", marginBottom: 0 }}>{activeEssay.modelAnswer}</p>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
