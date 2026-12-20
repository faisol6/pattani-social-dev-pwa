"use client";

import {
  CheckCircle2,
  Circle,
  Download,
  FileCheck2,
  MessageSquareText,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Sliders,
  Sparkles,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";

import { INTERVIEW_QAS } from "@/data/essays-and-interview";
import { CANDIDATE_PROFILE, EXAM_DAY_CHECKLIST, INTERVIEW_CRITERIA } from "@/data/exam-meta";
import type { FontScale, InterviewQA, ReadingTheme, StudyProgressState } from "@/types/study";

interface InterviewTabProps {
  progress: StudyProgressState;
  onToggleChecklistItem: (id: string) => void;
  onChangeTheme: (theme: ReadingTheme) => void;
  onChangeFontScale: (scale: FontScale) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => boolean;
  onResetAll: () => void;
}

export function InterviewTab({
  progress,
  onToggleChecklistItem,
  onChangeTheme,
  onChangeFontScale,
  onExportJson,
  onImportJson,
  onResetAll,
}: InterviewTabProps) {
  const [selectedCriterion, setSelectedCriterion] = useState<number | "all">("all");
  const [randomQa, setRandomQa] = useState<InterviewQA | null>(null);
  const [showRandomAnswer, setShowRandomAnswer] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleQas =
    selectedCriterion === "all"
      ? INTERVIEW_QAS
      : INTERVIEW_QAS.filter((qa) => qa.criterionId === selectedCriterion);

  const pickRandomQuestion = () => {
    const pool = INTERVIEW_QAS.filter((q) => q.id !== randomQa?.id);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? INTERVIEW_QAS[0];
    setRandomQa(chosen);
    setShowRandomAnswer(false);
  };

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
      {/* Candidate Competitive Edge Banner */}
      <section className="teach-box teach-30s stack-sm">
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <Sparkles size={18} style={{ color: "var(--primary)" }} />
          <strong style={{ fontSize: "1rem", color: "var(--primary)" }}>กลยุทธ์ปั้นคะแนนสัมภาษณ์ 90+ (ฉบับโปรไฟล์ของคุณโดยเฉพาะ)</strong>
        </div>
        <div className="chip-row">
          <span className="badge badge-primary">{CANDIDATE_PROFILE.degree}</span>
          <span className="badge badge-tier-s">{CANDIDATE_PROFILE.experience}</span>
          <span className="badge badge-gold">{CANDIDATE_PROFILE.localStrength}</span>
        </div>
        <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.65 }}>
          คะแนนรวมเท่ากัน <strong>ตัดสินอันดับที่คะแนนสัมภาษณ์!</strong> แนวคำตอบ STAR ทั้ง 15 ข้อด้านล่างถูกปรับแต่งให้ดึงจุดแข็งด้าน{" "}
          <mark className="kw-hl">ฐานข้อมูล / ซอฟต์แวร์ / AI / PDPA</mark> ผสานกับ <mark className="kw-hl">ความเข้าใจพหุวัฒนธรรมปัตตานี</mark> ให้ต่างจากผู้สมัครทั่วไปอย่างชัดเจน
        </p>
      </section>

      {/* Random Mock Interviewer */}
      <section className="card stack-md">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: "1.06rem" }}>โหมดสุ่มคำถามสัมภาษณ์ปราบเซียน (ซ้อมพูดจริง)</h2>
            <p style={{ margin: "0.2rem 0 0", fontSize: "0.83rem", color: "var(--ink-secondary)" }}>
              กดสุ่ม 1 ข้อ ลองพูดตอบออกเสียงให้จบใน 1–2 นาที แล้วค่อยกดเปิดแนวตอบ STAR เช็กประเด็น
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={pickRandomQuestion}>
            <Shuffle size={16} />
            {randomQa ? "สุ่มคำถามถัดไป" : "เริ่มสุ่มคำถามสัมภาษณ์"}
          </button>
        </div>

        {randomQa ? (
          <div className="teach-box teach-pattani stack-sm reading-body">
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              <span className="badge badge-tier-s">
                เกณฑ์ด้านที่ {randomQa.criterionId} ({INTERVIEW_CRITERIA.find((c) => c.id === randomQa.criterionId)?.maxScore} คะแนน)
              </span>
              <span className="badge badge-neutral">{randomQa.intent}</span>
            </div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: "1.08rem" }}>&ldquo;{randomQa.question}&rdquo;</p>
            <div>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: "0.45rem 0.85rem", fontSize: "0.84rem" }}
                onClick={() => setShowRandomAnswer((v) => !v)}
              >
                {showRandomAnswer ? "ซ่อนแนวคำตอบ" : "เปิดดูกรอบ STAR & ตัวอย่างคำตอบ"}
              </button>
            </div>
            {showRandomAnswer ? (
              <div className="stack-sm">
                <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--primary)", fontWeight: 700 }}>
                  กรอบตอบ: {randomQa.framework}
                </p>
                <p style={{ margin: 0, fontSize: "0.94rem" }}>{randomQa.sampleAnswer}</p>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--danger)" }}>
                  <strong>ห้ามตอบแบบนี้:</strong> {randomQa.avoidNote}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Official 6 Criteria Weight Breakdown */}
      <section className="card stack-sm">
        <h1 style={{ margin: 0, fontSize: "1.15rem" }}>เกณฑ์คะแนนสัมภาษณ์จริง 6 ด้าน (เต็ม 100 คะแนน · เรียงตามน้ำหนัก)</h1>
        {INTERVIEW_CRITERIA.map((cr) => (
          <div key={cr.id} style={{ padding: "0.65rem 0", borderBottom: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.5rem" }}>
              <strong style={{ fontSize: "0.94rem" }}>
                ด้านที่ {cr.id}: {cr.title}
              </strong>
              <span className={`badge ${cr.maxScore >= 20 ? "badge-tier-s" : "badge-primary"}`}>{cr.maxScore} คะแนน</span>
            </div>
            <div className="progress-track" style={{ margin: "0.4rem 0" }}>
              <div className="progress-fill" style={{ width: `${(cr.maxScore / 25) * 100}%` }} />
            </div>
            <p style={{ margin: "0.2rem 0 0", fontSize: "0.84rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
              {cr.description}
            </p>
          </div>
        ))}
      </section>

      {/* Full 15 STAR Interview Q&A Bank */}
      <section className="card stack-md">
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <MessageSquareText size={19} style={{ color: "var(--primary)" }} />
          <h2 style={{ margin: 0, fontSize: "1.06rem" }}>คลังคำถามสัมภาษณ์ครบทั้ง {INTERVIEW_QAS.length} ข้อ (พร้อมแนวตอบ STAR สาย ICT + ปัตตานี)</h2>
        </div>

        <div className="chip-row">
          <button type="button" className={`chip ${selectedCriterion === "all" ? "active" : ""}`} onClick={() => setSelectedCriterion("all")}>
            ทั้งหมด ({INTERVIEW_QAS.length})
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
          {visibleQas.map((qa, idx) => {
            const cr = INTERVIEW_CRITERIA.find((c) => c.id === qa.criterionId);
            return (
              <details key={qa.id} className="teach-box" style={{ background: "var(--surface-raised)" }}>
                <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.55 }}>
                  <span className="badge badge-gold" style={{ marginRight: "0.45rem" }}>
                    #{idx + 1} · ด้าน {qa.criterionId} ({cr?.maxScore} คะแนน)
                  </span>
                  {qa.question}
                </summary>
                <div className="stack-sm reading-body" style={{ marginTop: "0.8rem" }}>
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--ink-secondary)" }}>
                    <strong>กรรมการกำลังวัด:</strong> {qa.intent}
                  </p>
                  <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--primary)", fontWeight: 700 }}>
                    <strong>กรอบคำตอบ:</strong> {qa.framework}
                  </p>
                  <div className="teach-box teach-30s">
                    <strong style={{ fontSize: "0.86rem", color: "var(--primary)" }}>แนวคำตอบ STAR แนะนำ:</strong>
                    <p style={{ margin: "0.35rem 0 0", fontSize: "0.94rem" }}>{qa.sampleAnswer}</p>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--danger)", display: "flex", alignItems: "center", gap: "0.35rem" }}>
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
      </section>

      {/* Exam Day Checklist */}
      <section className="card stack-sm">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <FileCheck2 size={18} style={{ color: "var(--primary)" }} />
            <h2 style={{ margin: 0, fontSize: "1.02rem" }}>เช็กลิสต์เอกสาร & วันสอบ / วันทำสัญญา</h2>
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
                padding: "0.5rem 0",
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
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--primary)" }}>{item.group}</div>
                <div style={{ fontSize: "0.88rem", lineHeight: 1.5, textDecoration: checked ? "line-through" : "none", opacity: checked ? 0.65 : 1 }}>
                  {item.text}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Theme, Font Size & Offline JSON Backup */}
      <section className="card stack-md">
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <Sliders size={18} style={{ color: "var(--primary)" }} />
          <h2 style={{ margin: 0, fontSize: "1.02rem" }}>ตั้งค่าธีมอ่านสบายตา & สำรองข้อมูลส่วนตัว</h2>
        </div>

        <div className="grid-2">
          <div>
            <p style={{ margin: "0 0 0.45rem", fontSize: "0.84rem", fontWeight: 700 }}>โทนสีอ่านหนังสือ</p>
            <div className="chip-row">
              {(
                [
                  { id: "paper", label: "กระดาษครีม (สว่าง)" },
                  { id: "sepia", label: "ถนอมสายตา (Sepia)" },
                  { id: "night", label: "กลางคืน (Dark)" },
                ] as { id: ReadingTheme; label: string }[]
              ).map((t) => (
                <button key={t.id} type="button" className={`chip ${progress.theme === t.id ? "active" : ""}`} onClick={() => onChangeTheme(t.id)}>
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
                <button key={s.id} type="button" className={`chip ${progress.fontScale === s.id ? "active" : ""}`} onClick={() => onChangeFontScale(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <hr className="divider" />

        <div className="stack-sm">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem" }}>
            <button type="button" className="btn-primary" onClick={onExportJson}>
              <Download size={16} />
              ส่งออกความคืบหน้า (JSON)
            </button>
            <button type="button" className="btn-secondary" onClick={() => fileInputRef.current?.click()}>
              <Upload size={16} />
              นำเข้าไฟล์สำรอง (JSON)
            </button>
            <input ref={fileInputRef} type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => void handleFileChange(e)} />
            <button
              type="button"
              className="btn-secondary"
              style={{ color: "var(--danger)" }}
              onClick={() => {
                if (window.confirm("ต้องการล้างความคืบหน้าและคะแนนทั้งหมดในเครื่องนี้ใช่หรือไม่?")) {
                  onResetAll();
                  setStatusMessage("รีเซ็ตความคืบหน้าทั้งหมดเรียบร้อยแล้ว");
                }
              }}
            >
              <RotateCcw size={15} />
              ล้างข้อมูลเริ่มใหม่
            </button>
          </div>
          {statusMessage ? (
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.84rem", fontWeight: 700, color: "var(--primary)" }}>{statusMessage}</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
