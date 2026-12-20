"use client";

import {
  CheckCircle2,
  Circle,
  Download,
  FileCheck2,
  MessageSquareText,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";

import { INTERVIEW_QAS } from "@/data/essays-and-interview";
import { EXAM_DAY_CHECKLIST, INTERVIEW_CRITERIA } from "@/data/exam-meta";
import type { FontScale, ReadingTheme, StudyProgressState } from "@/types/study";

interface InterviewToolsTabProps {
  progress: StudyProgressState;
  onToggleChecklistItem: (id: string) => void;
  onChangeTheme: (theme: ReadingTheme) => void;
  onChangeFontScale: (scale: FontScale) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => boolean;
  onResetAll: () => void;
}

export function InterviewToolsTab({
  progress,
  onToggleChecklistItem,
  onChangeTheme,
  onChangeFontScale,
  onExportJson,
  onImportJson,
  onResetAll,
}: InterviewToolsTabProps) {
  const [selectedCriterion, setSelectedCriterion] = useState<number | "all">("all");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleQas =
    selectedCriterion === "all"
      ? INTERVIEW_QAS
      : INTERVIEW_QAS.filter((qa) => qa.criterionId === selectedCriterion);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const ok = onImportJson(text);
      setStatusMessage(ok ? "นำเข้าข้อมูลความคืบหน้าสำเร็จเรียบร้อย!" : "ไฟล์ JSON ไม่ถูกต้อง กรุณาเลือกไฟล์สำรองจากแอปนี้");
    } catch {
      setStatusMessage("ไม่สามารถอ่านไฟล์ได้ กรุณาลองใหม่");
    }
    event.target.value = "";
  };

  return (
    <div className="stack-lg">
      {/* Section 1: Official 6-part Interview Rubric */}
      <section className="stack-md">
        <div className="card">
          <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.2rem" }}>เตรียมสอบสัมภาษณ์ (100 คะแนน)</h1>
          <p style={{ margin: "0 0 0.9rem", fontSize: "0.86rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
            เฉพาะผู้ผ่านข้อเขียน ≥ 60% จึงมีสิทธิ์สัมภาษณ์ · เกณฑ์ผ่านสัมภาษณ์ ≥ 60% ·{" "}
            <strong>หากคะแนนรวมเท่ากัน ผู้ได้คะแนนสัมภาษณ์สูงกว่าจะได้อันดับสูงกว่า!</strong>
          </p>

          <div className="stack-sm">
            {INTERVIEW_CRITERIA.map((cr) => (
              <div key={cr.id} style={{ padding: "0.65rem 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem" }}>
                  <strong style={{ fontSize: "0.92rem" }}>
                    {cr.id}. {cr.title}
                  </strong>
                  <span className="badge badge-primary">{cr.maxScore} คะแนน</span>
                </div>
                <div className="progress-track" style={{ margin: "0.4rem 0" }}>
                  <div className="progress-fill" style={{ width: `${(cr.maxScore / 25) * 100}%` }} />
                </div>
                <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "var(--ink-secondary)", lineHeight: 1.5 }}>
                  {cr.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Interview Q&A Bank */}
        <div className="card stack-md">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <MessageSquareText size={19} style={{ color: "var(--primary)" }} />
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>คลังคำถามสัมภาษณ์ยอดฮิต พมจ.ปัตตานี ({INTERVIEW_QAS.length} ข้อ)</h2>
          </div>

          <div className="chip-row">
            <button
              type="button"
              className={`chip ${selectedCriterion === "all" ? "active" : ""}`}
              onClick={() => setSelectedCriterion("all")}
            >
              ทุกด้าน ({INTERVIEW_QAS.length})
            </button>
            {INTERVIEW_CRITERIA.map((cr) => (
              <button
                key={cr.id}
                type="button"
                className={`chip ${selectedCriterion === cr.id ? "active" : ""}`}
                onClick={() => setSelectedCriterion(cr.id)}
              >
                ด้านที่ {cr.id} ({cr.maxScore} คะแนน)
              </button>
            ))}
          </div>

          <div className="stack-sm">
            {visibleQas.map((qa) => {
              const criterion = INTERVIEW_CRITERIA.find((c) => c.id === qa.criterionId);
              return (
                <details key={qa.id} className="callout" style={{ background: "var(--surface-raised)", border: "1px solid var(--border)" }}>
                  <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.94rem", lineHeight: 1.5 }}>
                    <span className="badge badge-gold" style={{ marginRight: "0.45rem" }}>
                      ด้านที่ {qa.criterionId} · {criterion?.maxScore} คะแนน
                    </span>
                    {qa.question}
                  </summary>
                  <div className="stack-sm reading-body" style={{ marginTop: "0.8rem" }}>
                    <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
                      <strong>กรรมการวัดอะไร:</strong> {qa.intent}
                    </p>
                    <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--primary)", fontWeight: 600 }}>
                      <strong>กรอบตอบแบบมืออาชีพ:</strong> {qa.framework}
                    </p>
                    <div className="callout callout-primary">
                      <strong style={{ fontSize: "0.85rem", color: "var(--primary)" }}>แนวคำตอบตัวอย่าง:</strong>
                      <p style={{ margin: "0.35rem 0 0", fontSize: "0.9rem" }}>{qa.sampleAnswer}</p>
                    </div>
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--danger)", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                      <ShieldAlert size={15} style={{ flexShrink: 0 }} />
                      <span>
                        <strong>ข้อควรเลี่ยง:</strong> {qa.avoidNote}
                      </span>
                    </p>
                  </div>
                </details>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Exam Day & Contract Checklist */}
      <section className="card stack-sm">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <FileCheck2 size={19} style={{ color: "var(--primary)" }} />
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>เช็กลิสต์เอกสาร & การเตรียมตัววันสอบ</h2>
          </div>
          <span className="badge badge-primary">
            {progress.checkedDocItems.length}/{EXAM_DAY_CHECKLIST.length}
          </span>
        </div>

        {EXAM_DAY_CHECKLIST.map((item) => {
          const checked = progress.checkedDocItems.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggleChecklistItem(item.id)}
              style={{
                border: "none",
                background: "transparent",
                padding: "0.55rem 0",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                alignItems: "flex-start",
                gap: "0.65rem",
                textAlign: "left",
                width: "100%",
              }}
            >
              {checked ? (
                <CheckCircle2 size={19} style={{ color: "var(--success)", flexShrink: 0, marginTop: 2 }} />
              ) : (
                <Circle size={19} style={{ color: "var(--ink-muted)", flexShrink: 0, marginTop: 2 }} />
              )}
              <div>
                <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "var(--primary)" }}>{item.group}</div>
                <div
                  style={{
                    fontSize: "0.88rem",
                    lineHeight: 1.5,
                    textDecoration: checked ? "line-through" : "none",
                    opacity: checked ? 0.65 : 1,
                  }}
                >
                  {item.text}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Section 3: Reading Preferences & Offline Backup */}
      <section className="card stack-md">
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Sliders size={18} style={{ color: "var(--primary)" }} />
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>ตั้งค่าการอ่าน & สำรองข้อมูลส่วนตัวในอุปกรณ์</h2>
        </div>

        <div className="grid-2">
          <div>
            <p style={{ margin: "0 0 0.45rem", fontSize: "0.84rem", fontWeight: 700 }}>โทนสีอ่านหนังสือ</p>
            <div className="chip-row">
              {(
                [
                  { id: "paper", label: "กระดาษอุ่น" },
                  { id: "sepia", label: "ถนอมสายตา (Sepia)" },
                  { id: "night", label: "กลางคืน (Dark)" },
                ] as { id: ReadingTheme; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`chip ${progress.theme === t.id ? "active" : ""}`}
                  onClick={() => onChangeTheme(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p style={{ margin: "0 0 0.45rem", fontSize: "0.84rem", fontWeight: 700 }}>ขนาดตัวอักษรเนื้อหา</p>
            <div className="chip-row">
              {(
                [
                  { id: "sm", label: "เล็ก" },
                  { id: "md", label: "กลาง" },
                  { id: "lg", label: "ใหญ่" },
                  { id: "xl", label: "ใหญ่มาก" },
                ] as { id: FontScale; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`chip ${progress.fontScale === s.id ? "active" : ""}`}
                  onClick={() => onChangeFontScale(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <hr className="divider" />

        <div className="stack-sm">
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
            ความคืบหน้าการอ่าน โน้ตส่วนตัว คะแนนข้อสอบ และแฟลชการ์ดถูกเก็บเฉพาะในเครื่องของคุณ (<code>localStorage</code>)
            สามารถส่งออกไฟล์ JSON เพื่อย้ายไปเปิดบนมือถือหรือคอมเครื่องอื่นได้ทันที
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem" }}>
            <button type="button" className="btn-primary" onClick={onExportJson}>
              <Download size={16} />
              ส่งออกความคืบหน้า (JSON)
            </button>
            <button type="button" className="btn-secondary" onClick={() => fileInputRef.current?.click()}>
              <Upload size={16} />
              นำเข้าไฟล์สำรอง (JSON)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              className="btn-secondary"
              style={{ color: "var(--danger)" }}
              onClick={() => {
                if (window.confirm("ต้องการล้างความคืบหน้าและคะแนนฝึกสอบทั้งหมดในเครื่องนี้ใช่หรือไม่?")) {
                  onResetAll();
                  setStatusMessage("รีเซ็ตความคืบหน้าทั้งหมดเรียบร้อยแล้ว");
                }
              }}
            >
              <RotateCcw size={15} />
              ล้างข้อมูลเริ่มต้นใหม่
            </button>
          </div>
          {statusMessage ? (
            <p style={{ margin: "0.35rem 0 0", fontSize: "0.84rem", fontWeight: 600, color: "var(--primary)" }}>
              {statusMessage}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
