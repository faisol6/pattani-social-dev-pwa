"use client";

import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Copy,
  FileEdit,
  Flame,
  Gem,
  Play,
  RotateCcw,
  Square,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  ESSAY_DECODER_PROTOCOL,
  ESSAY_FIVE_PATTERNS,
  ESSAY_POWER_PHRASES,
  ESSAY_PROMPTS,
} from "@/data/essays-and-interview";
import { OFFICIAL_PROJECT_TEMPLATE } from "@/data/exam-meta";
import type { EssayPatternId, StudyProgressState } from "@/types/study";

interface EssayTabProps {
  progress: StudyProgressState;
  onUpdateDraft: (essayId: string, text: string) => void;
  onToggleRubricPoint: (essayId: string, pointIndex: number) => void;
}

type EssayBootcampMode = "arena" | "frameworks" | "phrases" | "template";

const PATTERN_FILTERS: { id: EssayPatternId | "all"; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "project", label: "โครงการ" },
  { id: "case-study", label: "กรณีศึกษา/กม." },
  { id: "policy", label: "นโยบาย" },
  { id: "comparison", label: "เปรียบเทียบ" },
  { id: "memo", label: "บันทึกข้อความ" },
];

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function estimateWordCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const spaced = trimmed.split(/\s+/).filter(Boolean).length;
  // Thai has few spaces; blend whitespace tokens and ~4-char average Thai word estimate
  const compactChars = trimmed.replace(/\s+/g, "").length;
  return Math.max(spaced, Math.round(compactChars / 4.2));
}

export function EssayTab({ progress, onUpdateDraft, onToggleRubricPoint }: EssayTabProps) {
  const [bootcampMode, setBootcampMode] = useState<EssayBootcampMode>("arena");
  const [patternFilter, setPatternFilter] = useState<EssayPatternId | "all">("all");
  const [activeId, setActiveId] = useState(ESSAY_PROMPTS[0]?.id ?? "");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState<Record<string, boolean>>({});
  const [timerRunning, setTimerRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState((ESSAY_PROMPTS[0]?.suggestedMinutes ?? 25) * 60);

  const filteredEssays = useMemo(
    () => (patternFilter === "all" ? ESSAY_PROMPTS : ESSAY_PROMPTS.filter((e) => e.patternId === patternFilter)),
    [patternFilter],
  );

  const activeEssay =
    filteredEssays.find((e) => e.id === activeId) ?? filteredEssays[0] ?? ESSAY_PROMPTS[0];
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

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleInsertTemplate = () => {
    if (!activeEssay) return;
    const next = draft.trim().length === 0 ? activeEssay.starterTemplate : `${draft}\n\n${activeEssay.starterTemplate}`;
    onUpdateDraft(activeEssay.id, next);
  };

  const selfScorePercent =
    activeEssay && activeEssay.keyPointsToHit.length > 0
      ? Math.round((checkedPoints.length / activeEssay.keyPointsToHit.length) * 100)
      : 0;

  const lineCount = draft.length === 0 ? 0 : draft.split(/\n/).length;
  const approxWords = estimateWordCount(draft);

  return (
    <div className="stack-lg">
      {/* Header + 4-Mode Bootcamp Bar */}
      <section className="card stack-sm" style={{ padding: "1.05rem 1.1rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.22rem", fontSize: "1.2rem" }}>
              ติวอัตนัยเดือด · ทำเองได้ทุกโจทย์ ({ESSAY_PROMPTS.length} โจทย์ · 5 แนว)
            </h1>
            <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
              ถอดรหัสโจทย์แปลกใน 4 ขั้น + คลังคำทองคำ/เลขมาตรา Dec 2569 + แม่แบบโครงการ 12 หัวข้อ + สนามจับเวลาจริง
            </p>
          </div>
          <span className="badge badge-tier-s">เป้าอัตนัย 90+</span>
        </div>

        <div className="chip-row" style={{ marginTop: "0.25rem" }}>
          <button
            type="button"
            className={`chip ${bootcampMode === "arena" ? "active" : ""}`}
            onClick={() => setBootcampMode("arena")}
          >
            ✍️ สนามฝึกเขียนจริง ({ESSAY_PROMPTS.length} โจทย์)
          </button>
          <button
            type="button"
            className={`chip ${bootcampMode === "frameworks" ? "active" : ""}`}
            onClick={() => setBootcampMode("frameworks")}
          >
            🔥 สูตรโกง 5 แนว & ถอดรหัส 4 ขั้น
          </button>
          <button
            type="button"
            className={`chip ${bootcampMode === "phrases" ? "active" : ""}`}
            onClick={() => setBootcampMode("phrases")}
          >
            💎 คลังคำทองคำ & ข้อกฎหมาย
          </button>
          <button
            type="button"
            className={`chip ${bootcampMode === "template" ? "active" : ""}`}
            onClick={() => setBootcampMode("template")}
          >
            📋 แม่แบบโครงการ 12 หัวข้อ
          </button>
        </div>
      </section>

      {/* MODE 1: TIMED WRITING ARENA (8 PROMPTS) */}
      {bootcampMode === "arena" ? (
        <section className="card stack-md">
          <div className="stack-sm">
            <div className="chip-row">
              {PATTERN_FILTERS.map((pf) => {
                const count =
                  pf.id === "all"
                    ? ESSAY_PROMPTS.length
                    : ESSAY_PROMPTS.filter((e) => e.patternId === pf.id).length;
                return (
                  <button
                    key={pf.id}
                    type="button"
                    className={`chip ${patternFilter === pf.id ? "active" : ""}`}
                    onClick={() => {
                      setPatternFilter(pf.id);
                      const first =
                        pf.id === "all"
                          ? ESSAY_PROMPTS[0]
                          : ESSAY_PROMPTS.find((e) => e.patternId === pf.id);
                      if (first) {
                        setActiveId(first.id);
                        setTimerRunning(false);
                        setRemainingSec(first.suggestedMinutes * 60);
                      }
                    }}
                  >
                    {pf.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="chip-row">
              {filteredEssays.map((es) => {
                const num = ESSAY_PROMPTS.findIndex((item) => item.id === es.id) + 1;
                const doneCount = (progress.essaySelfChecks[es.id] ?? []).length;
                return (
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
                    โจทย์ {num} (บท {es.moduleId}) · {doneCount}/{es.keyPointsToHit.length}
                  </button>
                );
              })}
            </div>
          </div>

          {activeEssay ? (
            <div className="stack-md reading-body">
              <div className="teach-box teach-pattani">
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.45rem" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem", alignItems: "center" }}>
                    <span className="badge badge-gold">{activeEssay.patternLabel}</span>
                    <span className="badge badge-neutral">บทที่ {activeEssay.moduleId} · {activeEssay.suggestedMinutes} นาที</span>
                  </div>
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

              {/* Collapsible 4-Step Question Decoder */}
              <details className="teach-box teach-30s" open={false}>
                <summary
                  style={{
                    cursor: "pointer",
                    fontWeight: 700,
                    color: "var(--primary)",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    listStyle: "none",
                  }}
                >
                  <Compass size={16} />
                  <span>🧭 ถอดรหัสโจทย์ข้อนี้ใน 4 ขั้นก่อนเขียน (แตะเพื่อดูวิธีตีโจทย์)</span>
                </summary>
                <ul className="reading-list" style={{ marginTop: "0.55rem", marginBottom: 0 }}>
                  {activeEssay.decoderSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </details>

              {/* Draft Editor + Insert Starter Template */}
              <div className="stack-sm">
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.45rem" }}>
                  <label htmlFor={`essay-draft-${activeEssay.id}`} style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                    กล่องฝึกพิมพ์คำตอบ (บันทึกอัตโนมัติ)
                  </label>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }}>
                    <span className="badge badge-neutral">
                      {draft.length} ตัวอักษร · ~{approxWords} คำ · {lineCount} บรรทัด
                    </span>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: "0.32rem 0.68rem", fontSize: "0.78rem" }}
                      onClick={handleInsertTemplate}
                    >
                      <Zap size={13} />
                      แทรกโครงร่างเริ่มต้นลงกล่องพิมพ์
                    </button>
                  </div>
                </div>
                <textarea
                  id={`essay-draft-${activeEssay.id}`}
                  className="text-area"
                  style={{ minHeight: "190px", lineHeight: 1.7 }}
                  placeholder="ลองกด 'ถอดรหัสโจทย์ใน 4 ขั้น' หรือ 'แทรกโครงร่างเริ่มต้น' แล้วฝึกเขียนให้จบภายในเวลา..."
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
      ) : null}

      {/* MODE 2: 5 UNIVERSAL PATTERNS + 4-STEP UNSEEN-PROMPT DECODER */}
      {bootcampMode === "frameworks" ? (
        <div className="stack-md">
          <section className="card stack-sm">
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <Compass size={19} style={{ color: "var(--primary)" }} />
              <h2 style={{ margin: 0, fontSize: "1.08rem" }}>โปรโตคอล 4 ขั้น ถอดรหัสโจทย์อัตนัยที่ไม่เคยเห็นมาก่อน (25 นาที)</h2>
            </div>
            <div style={{ display: "grid", gap: "0.65rem", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
              {ESSAY_DECODER_PROTOCOL.map((item) => (
                <div
                  key={item.step}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: "14px",
                    padding: "0.85rem",
                    background: "var(--surface-raised)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.35rem", marginBottom: "0.35rem" }}>
                    <span className="badge badge-primary">ขั้นที่ {item.step}</span>
                    <span className="badge badge-gold">{item.timeBudget}</span>
                  </div>
                  <strong style={{ display: "block", fontSize: "0.94rem", marginBottom: "0.28rem" }}>{item.title}</strong>
                  <p style={{ margin: "0 0 0.35rem", fontSize: "0.85rem", lineHeight: 1.55, color: "var(--ink)" }}>{item.action}</p>
                  <p style={{ margin: 0, fontSize: "0.78rem", lineHeight: 1.48, color: "var(--ink-secondary)" }}>💡 {item.example}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="stack-sm">
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <Flame size={19} style={{ color: "var(--danger)" }} />
              <h2 style={{ margin: 0, fontSize: "1.08rem" }}>สูตรโกง 5 แนวโจทย์ครอบคลุมทุกสนามสอบ พมจ.</h2>
            </div>
            {ESSAY_FIVE_PATTERNS.map((pat) => (
              <article key={pat.id} className="card stack-sm" style={{ padding: "1rem 1.1rem" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.45rem" }}>
                  <div>
                    <span className="badge badge-tier-s" style={{ marginBottom: "0.35rem" }}>{pat.badge}</span>
                    <h3 style={{ margin: 0, fontSize: "1.04rem" }}>{pat.title}</h3>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: "0.36rem 0.72rem", fontSize: "0.78rem" }}
                    onClick={() => {
                      setPatternFilter(pat.id);
                      const first = ESSAY_PROMPTS.find((e) => e.patternId === pat.id);
                      if (first) {
                        setActiveId(first.id);
                        setRemainingSec(first.suggestedMinutes * 60);
                      }
                      setTimerRunning(false);
                      setBootcampMode("arena");
                    }}
                  >
                    ✍️ ฝึกโจทย์แนวนี้
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", alignItems: "center" }}>
                  <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 700 }}>คำใบ้ในโจทย์:</span>
                  {pat.triggerKeywords.map((kw) => (
                    <span key={kw} className="badge badge-neutral">{kw}</span>
                  ))}
                </div>

                <div className="teach-box teach-mnemonic" style={{ padding: "0.65rem 0.85rem" }}>
                  <strong style={{ fontSize: "0.86rem", color: "var(--gold)" }}>⚡ {pat.formulaName}</strong>
                </div>

                <ul className="reading-list" style={{ margin: 0 }}>
                  {pat.structureSteps.map((s, i) => (
                    <li key={i} style={{ fontSize: "0.88rem" }}>{s}</li>
                  ))}
                </ul>

                <div style={{ display: "grid", gap: "0.6rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                  <div className="teach-box teach-30s" style={{ padding: "0.65rem 0.8rem" }}>
                    <strong style={{ fontSize: "0.82rem", color: "var(--success)" }}>✅ ควรทำ (Do)</strong>
                    <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.1rem", fontSize: "0.82rem", lineHeight: 1.5 }}>
                      {pat.dos.map((d, i) => <li key={i}>{d}</li>)}
                    </ul>
                  </div>
                  <div className="teach-box teach-trap" style={{ padding: "0.65rem 0.8rem" }}>
                    <strong style={{ fontSize: "0.82rem", color: "var(--danger)" }}>🚨 ห้ามทำ (Don&apos;t)</strong>
                    <ul style={{ margin: "0.3rem 0 0", paddingLeft: "1.1rem", fontSize: "0.82rem", lineHeight: 1.5 }}>
                      {pat.donts.map((d, i) => <li key={i}>{d}</li>)}
                    </ul>
                  </div>
                </div>
              </article>
            ))}
          </section>
        </div>
      ) : null}

      {/* MODE 3: COPYABLE GOLDEN PHRASES & VERIFIED LEGAL BANK */}
      {bootcampMode === "phrases" ? (
        <div className="stack-md">
          {ESSAY_POWER_PHRASES.map((group) => (
            <section key={group.id} className="card stack-sm" style={{ padding: "1rem 1.1rem" }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.4rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <Gem size={18} style={{ color: "var(--primary)" }} />
                  <h2 style={{ margin: 0, fontSize: "1.02rem" }}>{group.title}</h2>
                </div>
                <span className="badge badge-gold">{group.badge}</span>
              </div>

              <div className="stack-sm">
                {group.phrases.map((ph, idx) => {
                  const key = `${group.id}-${idx}`;
                  const isCopied = copiedKey === key;
                  return (
                    <div
                      key={key}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "12px",
                        padding: "0.75rem 0.9rem",
                        background: "var(--surface-raised)",
                      }}
                    >
                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.4rem", marginBottom: "0.35rem" }}>
                        <strong style={{ fontSize: "0.88rem", color: "var(--primary)" }}>{ph.label}</strong>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: "0.28rem 0.62rem", fontSize: "0.76rem" }}
                          onClick={() => void handleCopy(key, ph.text)}
                        >
                          {isCopied ? <Check size={13} /> : <Copy size={13} />}
                          {isCopied ? "คัดลอกแล้ว!" : "คัดลอก"}
                        </button>
                      </div>
                      <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.65 }}>{ph.text}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {/* MODE 4: 12-ITEM OFFICIAL PROJECT TEMPLATE */}
      {bootcampMode === "template" ? (
        <section className="card stack-sm">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <FileEdit size={19} style={{ color: "var(--primary)" }} />
              <h2 style={{ margin: 0, fontSize: "1.05rem" }}>แม่แบบเขียนโครงการราชการ พมจ.ปัตตานี ครบ 12 หัวข้อ</h2>
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: "0.45rem 0.85rem", fontSize: "0.82rem" }}
              onClick={() => void handleCopy("official-template", OFFICIAL_PROJECT_TEMPLATE)}
            >
              {copiedKey === "official-template" ? <Check size={15} /> : <Copy size={15} />}
              {copiedKey === "official-template" ? "คัดลอกแม่แบบแล้ว!" : "คัดลอกแม่แบบทั้งหมด"}
            </button>
          </div>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
            ครบหมวดงบดำเนินงาน (ตอบแทน-ใช้สอย-วัสดุ), SMART, Output/Outcome/Impact และ CIPP Model พร้อมใช้งานในห้องสอบจริง
          </p>
          <pre className="code-template">{OFFICIAL_PROJECT_TEMPLATE}</pre>
        </section>
      ) : null}
    </div>
  );
}
