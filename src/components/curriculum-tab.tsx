"use client";

import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Brain,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lightbulb,
  MapPin,
  PenLine,
  Play,
  Target,
} from "lucide-react";
import { useMemo, useState } from "react";

import { HighlightText } from "@/components/highlight-text";
import { LiveFactSheet } from "@/components/live-fact-sheet";
import { MemoryCheatSheet } from "@/components/memory-cheat-sheet";
import { VisualNoteView } from "@/components/visual-note-view";
import { EXAM_ANNOUNCEMENT } from "@/data/exam-meta";
import { STUDY_MODULES } from "@/data/modules";
import {
  formatQuizResumeLabel,
  getEffectiveReadingMode,
  stripHighlightMarkers,
  type ReadinessMetrics,
} from "@/lib/study-store";
import type { CheatSheetCategoryId, ModuleTier, ReadingMode, StudyModule, StudyProgressState } from "@/types/study";

interface CurriculumTabProps {
  selectedModuleId: number | null;
  progress: StudyProgressState;
  metrics: ReadinessMetrics;
  onSelectModule: (moduleId: number | null) => void;
  onToggleComplete: (moduleId: number) => void;
  onToggleBookmark: (moduleId: number) => void;
  onUpdateNote: (moduleId: number, note: string) => void;
  onStartModuleQuiz: (moduleId: number) => void;
  onResumeQuiz: () => void;
  onPracticeCheatSheet: (category: CheatSheetCategoryId) => void;
  onSaveLiveFact: (id: string, value: string) => void;
  onResetLiveFacts: () => void;
  onQuickJumpMock: () => void;
  onSetGlobalReadingMode: (mode: ReadingMode) => void;
  onSetModuleReadingMode: (moduleId: number, mode: ReadingMode) => void;
}

export function CurriculumTab({
  selectedModuleId,
  progress,
  metrics,
  onSelectModule,
  onToggleComplete,
  onToggleBookmark,
  onUpdateNote,
  onStartModuleQuiz,
  onResumeQuiz,
  onPracticeCheatSheet,
  onSaveLiveFact,
  onResetLiveFacts,
  onQuickJumpMock,
  onSetGlobalReadingMode,
  onSetModuleReadingMode,
}: CurriculumTabProps) {
  const [tierFilter, setTierFilter] = useState<"all" | ModuleTier | "bookmarked">("all");
  const [localSearch, setLocalSearch] = useState("");
  const [activeRecall, setActiveRecall] = useState(false);
  const [revealAll, setRevealAll] = useState(false);
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);

  const activeModule: StudyModule | undefined = useMemo(
    () => STUDY_MODULES.find((m) => m.id === selectedModuleId),
    [selectedModuleId],
  );

  const filteredModules = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return STUDY_MODULES.filter((mod) => {
      if (tierFilter === "bookmarked" && !progress.bookmarkedModuleIds.includes(mod.id)) return false;
      if ((tierFilter === "S" || tierFilter === "A" || tierFilter === "B") && mod.tier !== tierFilter) return false;
      if (!q) return true;
      const blob = stripHighlightMarkers(
        [mod.shortTitle, mod.officialTitle, ...mod.quick30s, ...mod.sections.map((s) => s.heading)].join(" "),
      ).toLowerCase();
      return blob.includes(q);
    });
  }, [tierFilter, localSearch, progress.bookmarkedModuleIds]);

  const tierBadgeClass = (tier: ModuleTier) =>
    tier === "S" ? "badge-tier-s" : tier === "A" ? "badge-tier-a" : "badge-tier-b";

  // ===== FULL MODULE READER VIEW =====
  if (activeModule) {
    const isDone = progress.completedModuleIds.includes(activeModule.id);
    const isBookmarked = progress.bookmarkedModuleIds.includes(activeModule.id);
    const prevMod = STUDY_MODULES.find((m) => m.id === activeModule.id - 1);
    const nextMod = STUDY_MODULES.find((m) => m.id === activeModule.id + 1);
    const noteValue = progress.moduleNotes[activeModule.id] ?? "";
    const effectiveMode = getEffectiveReadingMode(progress, activeModule.id);
    const isHorror = effectiveMode === "horror";
    const isVisual = effectiveMode === "visual";
    const horrorEpisodes = activeModule.horrorEpisodes ?? [];
    const visualNote = activeModule.visualNote;
    const cycleMode = (mode: ReadingMode): ReadingMode =>
      mode === "textbook" ? "visual" : mode === "visual" ? "horror" : "textbook";

    return (
      <article className="stack-md">
        {/* Top Controls */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "0.48rem 0.85rem" }}
            onClick={() => onSelectModule(null)}
          >
            <ArrowLeft size={16} />
            สารบัญ {STUDY_MODULES.length} บท
          </button>
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onToggleBookmark(activeModule.id)}
              aria-pressed={isBookmarked}
            >
              <Bookmark size={16} fill={isBookmarked ? "var(--gold)" : "none"} style={{ color: isBookmarked ? "var(--gold)" : "var(--ink-secondary)" }} />
              <span>{isBookmarked ? "บันทึกแล้ว" : "บุ๊กมาร์ก"}</span>
            </button>
            <button
              type="button"
              className={isDone ? "btn-primary" : "btn-secondary"}
              style={{ padding: "0.48rem 0.85rem", fontSize: "0.84rem", background: isDone ? "var(--success)" : undefined }}
              onClick={() => onToggleComplete(activeModule.id)}
            >
              <CheckCircle2 size={16} />
              {isDone ? "อ่านจบแล้ว" : "ติ๊กอ่านจบ"}
            </button>
          </div>
        </div>

        {/* Reading Mode + Active Recall Bar */}
        <section className="tts-bar" aria-label="สลับโหมดการอ่านและโหมดปิดคำสำคัญ">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
            <div className="mode-toggle-group" role="group" aria-label="สลับโหมดการอ่านของบทนี้">
              <button
                type="button"
                className={`mode-toggle-btn ${effectiveMode === "textbook" ? "active" : ""}`}
                onClick={() => onSetModuleReadingMode(activeModule.id, "textbook")}
                aria-pressed={effectiveMode === "textbook"}
              >
                📖 ตำราเต็ม
              </button>
              <button
                type="button"
                className={`mode-toggle-btn ${isVisual ? "active-visual" : ""}`}
                onClick={() => onSetModuleReadingMode(activeModule.id, "visual")}
                aria-pressed={isVisual}
              >
                📒 โน้ตภาพ 1 หน้า
              </button>
              <button
                type="button"
                className={`mode-toggle-btn ${isHorror ? "active-horror" : ""}`}
                onClick={() => onSetModuleReadingMode(activeModule.id, "horror")}
                aria-pressed={isHorror}
              >
                👻 กฎสยองขวัญ
              </button>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
            <button
              type="button"
              className={activeRecall ? "btn-primary" : "btn-secondary"}
              style={{ padding: "0.45rem 0.8rem", fontSize: "0.82rem" }}
              onClick={() => {
                setActiveRecall((v) => !v);
                setRevealAll(false);
              }}
            >
              {activeRecall ? <EyeOff size={15} /> : <Eye size={15} />}
              {activeRecall ? "โหมดปิดคำสำคัญ: เปิดอยู่" : "โหมดปิดคำสำคัญ (Active Recall)"}
            </button>
            {activeRecall ? (
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: "0.8rem" }}
                onClick={() => setRevealAll((v) => !v)}
              >
                {revealAll ? "ซ่อนทั้งหมดอีกครั้ง" : "เฉลยทุกคำ"}
              </button>
            ) : null}
          </div>
        </section>

        {/* Chapter Header + Key Numbers */}
        <header className="card">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.45rem", marginBottom: "0.55rem" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              <span className={`badge ${tierBadgeClass(activeModule.tier)}`}>{activeModule.tierLabel}</span>
              <span className="badge badge-primary">บทที่ {activeModule.id} / {STUDY_MODULES.length}</span>
              <span className="badge badge-neutral">
                <Clock size={12} /> ~{activeModule.estimatedMinutes} นาที
              </span>
            </div>
            <button
              type="button"
              className={`mode-pill-mini ${isHorror ? "is-horror" : isVisual ? "is-visual" : ""}`}
              onClick={() => onSetModuleReadingMode(activeModule.id, cycleMode(effectiveMode))}
              title="สลับโหมดการอ่านเฉพาะบทนี้"
            >
              {isHorror ? "👻 กำลังอ่าน: กฎสยองขวัญ" : isVisual ? "📒 กำลังอ่าน: โน้ตภาพ 1 หน้า" : "📖 กำลังอ่าน: ตำราเต็ม"}
            </button>
          </div>
          <h1 style={{ margin: "0 0 0.45rem", fontSize: "1.32rem", lineHeight: 1.38 }}>{activeModule.officialTitle}</h1>
          {!isVisual ? (
            <div className="grid-3" style={{ marginTop: "0.95rem" }}>
              {activeModule.keyNumbers.map((kn, idx) => (
                <div key={idx} style={{ background: "var(--bg-subtle)", borderRadius: "12px", padding: "0.72rem 0.82rem" }}>
                  <div style={{ fontSize: "0.74rem", color: "var(--ink-muted)", fontWeight: 700 }}>{kn.label}</div>
                  <div style={{ fontSize: "1.04rem", fontWeight: 700, color: "var(--primary)", marginTop: "0.15rem" }}>
                    {kn.value}
                  </div>
                  {kn.note ? (
                    <div style={{ fontSize: "0.74rem", color: "var(--ink-secondary)", marginTop: "0.14rem", lineHeight: 1.45 }}>
                      {kn.note}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </header>

        {/* ===== VISUAL NOTE 1-PAGE VIEW ===== */}
        {isVisual && visualNote ? (
          <VisualNoteView
            module={activeModule}
            note={visualNote}
            activeRecall={activeRecall}
            revealAll={revealAll}
            onSwitchToTextbook={() => onSetModuleReadingMode(activeModule.id, "textbook")}
          />
        ) : isHorror ? (
          horrorEpisodes.length > 0 ? (
            <div className="stack-md">
              <section className="horror-banner">
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem", marginBottom: "0.35rem" }}>
                  <span className="horror-ep-badge">👻 โหมดกฎสยองขวัญ (Rules Horror Mode)</span>
                  <span className="horror-time-badge">ครบ 3 ตอนสั้น · เก็บตัวเลขและกับดักครบ 100%</span>
                </div>
                <p style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.65, color: "#dfd6d0" }}>
                  เรื่องเล่าเอาชีวิตรอดเวรดึก ณ ศาลากลางจังหวัดปัตตานี — สังเกตสิ่งผิดปกติในฉาก (ช้อยส์หลอกของข้อสอบ) แล้วจำกฎที่ถูกต้องเพื่อรอดถึงเช้า! เปิดปุ่ม Active Recall ด้านบนเพื่อซ่อนคำสำคัญและแตะเฉลยทีละจุดได้ทันที
                </p>
              </section>

              {horrorEpisodes.map((ep) => (
                <section key={ep.id} className="horror-card reading-body">
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem", marginBottom: "0.6rem" }}>
                    <span className="horror-ep-badge">ตอนที่ {ep.episodeNumber} / 3</span>
                    <span className="horror-time-badge">{ep.locationTime}</span>
                  </div>
                  <h2 style={{ margin: "0 0 0.8rem", fontSize: "1.12rem", lineHeight: 1.42, color: "#fef3c7" }}>
                    {ep.title}
                  </h2>
                  <div className="horror-prose">
                    {ep.paragraphs.map((para, pIdx) => (
                      <p key={pIdx}>
                        <HighlightText text={para} activeRecall={activeRecall} revealAll={revealAll} />
                      </p>
                    ))}
                  </div>
                  <div className="horror-coverage">
                    <div className="horror-coverage-title">✅ เก็บครบในตอนนี้:</div>
                    <div className="horror-coverage-list">
                      {ep.coverageItems.map((item, cIdx) => (
                        <span key={cIdx} className="horror-coverage-tag">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="horror-placeholder stack-sm">
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.45rem" }}>
                <span className="horror-ep-badge">👻 โหมดกฎสยองขวัญ · บทที่ {activeModule.id}</span>
                <span className="horror-time-badge">รอเติมเต็มในรอบถัดไป</span>
              </div>
              <h2 style={{ margin: 0, fontSize: "1.08rem", color: "#fde68a" }}>
                เรื่องเล่าเวรดึกของบทที่ {activeModule.id} กำลังเตรียมลงสนาม (รอบนี้จัดเต็มครบ 12 ตอนใน Tier S บทที่ 1–4 แล้ว)
              </h2>
              <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.65, color: "#dfd6d0" }}>
                เพื่อให้เนื้อหาทุกมาตราและกับดักข้อสอบครบ 100% โดยไม่ตัดทอน ตอนนี้สามารถสลับกลับไปอ่านแบบตำราเต็มของบทที่ {activeModule.id} ได้ทันที หรือลองเข้าโหมดกฎสยองขวัญในบทที่ 1–4 ก่อนได้เลย
              </p>
              <div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onSetModuleReadingMode(activeModule.id, "textbook")}
                >
                  สลับไปอ่าน 📖 ตำราเต็ม ของบทที่ {activeModule.id}
                </button>
              </div>
            </section>
          )
        ) : (
          <>
            {/* BOX 1: 💡 แก่นเข้าใจใน 30 วิ */}
            <section className="teach-box teach-30s reading-body">
              <h2 className="teach-title" style={{ color: "var(--primary)" }}>
                <Lightbulb size={18} />
                1) แก่นเข้าใจใน 30 วิ (ภาษาคนเข้าใจทันที)
              </h2>
              <ul className="reading-list" style={{ marginBottom: 0 }}>
                {activeModule.quick30s.map((line, i) => (
                  <li key={i}>
                    <HighlightText text={line} activeRecall={activeRecall} revealAll={revealAll} />
                  </li>
                ))}
              </ul>
            </section>

            {/* BOX 2: 📊 เนื้อหาเจาะลึกครบทุกเม็ด */}
            {activeModule.sections.map((sec) => (
              <section key={sec.id} className="card reading-body">
                <h2 style={{ margin: "0 0 0.3rem", fontSize: "1.08rem", lineHeight: 1.4 }}>
                  📊 {sec.heading}
                </h2>
                {sec.lawRef ? (
                  <p style={{ margin: "0 0 0.65rem", fontSize: "0.8rem", fontWeight: 700, color: "var(--primary)" }}>
                    อ้างอิง: {sec.lawRef}
                  </p>
                ) : null}
                {sec.points.length > 0 ? (
                  <ul className="reading-list">
                    {sec.points.map((pt, idx) => (
                      <li key={idx}>
                        <HighlightText text={pt} activeRecall={activeRecall} revealAll={revealAll} />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {sec.workedCards && sec.workedCards.length > 0 ? (
                  <div className="worked-cards-stack">
                    {sec.workedCards.map((card, cIdx) => (
                      <article key={cIdx} className="worked-card">
                        <h3 className="worked-card-title">
                          <HighlightText text={card.title} activeRecall={activeRecall} revealAll={revealAll} />
                        </h3>
                        <p className="worked-card-rule">
                          <HighlightText text={card.rule} activeRecall={activeRecall} revealAll={revealAll} />
                        </p>
                        {card.bullets && card.bullets.length > 0 ? (
                          <ul className="worked-card-bullets">
                            {card.bullets.map((b, bIdx) => (
                              <li key={bIdx}>
                                <HighlightText text={b} activeRecall={activeRecall} revealAll={revealAll} />
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <div className="worked-card-example">
                          <div className="worked-example-head">
                            💡{" "}
                            <HighlightText text={card.example} activeRecall={activeRecall} revealAll={revealAll} />
                          </div>
                          <ol className="worked-steps">
                            {card.steps.map((st, sIdx) => (
                              <li key={sIdx}>
                                <HighlightText text={st} activeRecall={activeRecall} revealAll={revealAll} />
                              </li>
                            ))}
                          </ol>
                          <div className="worked-answer">
                            ✅{" "}
                            <HighlightText text={card.answer} activeRecall={activeRecall} revealAll={revealAll} />
                          </div>
                        </div>
                        {card.tip ? (
                          <div className="worked-card-tip">
                            ⚠️{" "}
                            <HighlightText text={card.tip} activeRecall={activeRecall} revealAll={revealAll} />
                          </div>
                        ) : null}
                      </article>
                    ))}
                  </div>
                ) : null}
                {sec.table ? (
                  <div style={{ marginTop: "0.85rem" }}>
                    <p style={{ margin: "0 0 0.4rem", fontWeight: 700, fontSize: "0.94rem" }}>{sec.table.title}</p>
                    <div className="table-wrap">
                      <table className="study-table">
                        <thead>
                          <tr>
                            {sec.table.headers.map((h, i) => (
                              <th key={i}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sec.table.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} style={cIdx === 0 ? { fontWeight: 700 } : undefined}>
                                  <HighlightText text={cell} activeRecall={activeRecall} revealAll={revealAll} />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </section>
            ))}

            {/* BOX 3 & BOX 4: 🧠 สูตรจำ & 🚨 กับดักข้อสอบ */}
            <div className="grid-2">
              <section className="teach-box teach-mnemonic reading-body">
                <h2 className="teach-title" style={{ color: "var(--gold)" }}>
                  <Brain size={18} />
                  3) สูตรจำ & กลอนช่วยจำ (Mnemonics)
                </h2>
                <ul className="reading-list" style={{ marginBottom: 0 }}>
                  {activeModule.memoryTricks.map((t, i) => (
                    <li key={i}>
                      <HighlightText text={t} activeRecall={activeRecall} revealAll={revealAll} />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="teach-box teach-trap reading-body">
                <h2 className="teach-title" style={{ color: "var(--danger)" }}>
                  <AlertOctagon size={18} />
                  4) กับดักข้อสอบที่คน 90% พลาด
                </h2>
                <ul className="reading-list" style={{ marginBottom: 0 }}>
                  {activeModule.examTraps.map((trap, i) => (
                    <li key={i}>
                      <HighlightText text={trap} activeRecall={activeRecall} revealAll={revealAll} />
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* BOX 5: 📌 กรณีศึกษาจริง พมจ.ปัตตานี */}
            <section className="teach-box teach-pattani reading-body">
              <h2 className="teach-title" style={{ color: "var(--primary)" }}>
                <MapPin size={18} />
                5) กรณีศึกษาและจุดเชื่อมโยงจริงในบริบท พมจ.ปัตตานี
              </h2>
              <p style={{ margin: 0 }}>
                <HighlightText text={activeModule.pattaniContext} activeRecall={activeRecall} revealAll={revealAll} />
              </p>
            </section>
          </>
        )}

        {/* Personal Study Note */}
        <section className="card">
          <label
            htmlFor={`note-mod-${activeModule.id}`}
            style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontWeight: 700, fontSize: "0.94rem", marginBottom: "0.5rem" }}
          >
            <PenLine size={16} style={{ color: "var(--primary)" }} />
            โน้ตย่อส่วนตัวสำหรับบทที่ {activeModule.id} (บันทึกในเครื่องอัตโนมัติ)
          </label>
          <textarea
            id={`note-mod-${activeModule.id}`}
            className="text-area"
            style={{ minHeight: "88px" }}
            placeholder="จดประเด็นที่อยากทวนซ้ำก่อนเข้าห้องสอบ..."
            value={noteValue}
            onChange={(e) => onUpdateNote(activeModule.id, e.target.value)}
          />
        </section>

        {/* Chapter Footer CTA */}
        {(() => {
          const modQuizCount =
            metrics.moduleBreakdown.find((b) => b.moduleId === activeModule.id)?.totalQuestions ?? 20;
          return (
            <section className="card" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
              <div>
                <strong style={{ fontSize: "0.96rem" }}>อ่านจบบทที่ {activeModule.id} แล้ว ลองวัดความแม่นเลย!</strong>
                <p style={{ margin: "0.18rem 0 0", fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
                  ข้อสอบดักหลอกสนามจริงท้ายบท {modQuizCount} ข้อ พร้อมเฉลยละเอียดว่าทำไมช้อยส์อื่นผิด
                </p>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button type="button" className="btn-secondary" onClick={() => onToggleComplete(activeModule.id)}>
                  <CheckCircle2 size={16} />
                  {isDone ? "ยกเลิกอ่านจบ" : "ติ๊กอ่านจบแล้ว"}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onStartModuleQuiz(activeModule.id)}
                >
                  <Target size={16} />
                  ทำข้อสอบบทที่ {activeModule.id} ({modQuizCount} ข้อ)
                </button>
              </div>
            </section>
          );
        })()}

        <nav style={{ display: "flex", justifyContent: "space-between", gap: "0.65rem" }}>
          {prevMod ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onSelectModule(prevMod.id)}
            >
              <ArrowLeft size={16} />
              บทที่ {prevMod.id}
            </button>
          ) : (
            <span />
          )}
          {nextMod ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => onSelectModule(nextMod.id)}
            >
              บทถัดไป: บทที่ {nextMod.id}
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => onSelectModule(null)}
            >
              ครบทั้ง {STUDY_MODULES.length} บทแล้ว
            </button>
          )}
        </nav>
      </article>
    );
  }

  // ===== MODULE DIRECTORY + HERO + LIVE FACT SHEET =====
  const resumeId = progress.lastReadModuleId ?? 1;
  const todayBangkokIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const examMs = Date.parse(`${EXAM_ANNOUNCEMENT.writtenExamDateIso}T00:00:00+07:00`);
  const todayMs = Date.parse(`${todayBangkokIso}T00:00:00+07:00`);
  const daysUntilExam = Math.max(0, Math.round((examMs - todayMs) / 86_400_000));

  return (
    <div className="stack-md">
      {/* Hero Banner */}
      <section className="card-hero">
        <p className="hero-kicker">
          เป้าอันดับ 1 · พมจ.ปัตตานี · ตำแหน่งนักพัฒนาสังคม (เลขที่ {EXAM_ANNOUNCEMENT.positionNumber})
        </p>
        <h1 className="hero-title">คัมภีร์เตรียมสอบครบ 13 หัวข้อจริง + โบนัส ({metrics.totalModules} บท)</h1>
        <p className="hero-meta">
          เงินเดือน {EXAM_ANNOUNCEMENT.salaryBaht.toLocaleString("th-TH")} บ. · เป้าข้อเขียน 90+ และสัมภาษณ์ 90+ (เกณฑ์ผ่าน 60% ทั้ง 2 รอบ) · ตำราเต็ม + โน้ตภาพ 1 หน้า + กฎสยองขวัญ + Active Recall
        </p>

        {/* Exam Countdown & Verified Seat Card */}
        <div
          style={{
            marginTop: "0.85rem",
            borderRadius: "14px",
            background: "rgba(255,255,255,0.13)",
            border: "1px solid rgba(255,255,255,0.28)",
            padding: "0.75rem 0.9rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.3rem",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.45rem" }}>
            <strong style={{ fontSize: "0.95rem", color: "#fff8d6" }}>
              {daysUntilExam > 0 ? `นับถอยหลัง ${daysUntilExam} วัน` : "วันสอบจริงวันนี้!"} · {EXAM_ANNOUNCEMENT.writtenExamDateThai} ({EXAM_ANNOUNCEMENT.writtenExamTime})
            </strong>
            <span
              style={{
                background: "#faf6ee",
                color: "#0b4648",
                fontWeight: 700,
                fontSize: "0.74rem",
                borderRadius: "999px",
                padding: "0.18rem 0.62rem",
              }}
            >
              คู่แข่ง {EXAM_ANNOUNCEMENT.totalApplicants} คน · ปรนัย 100%
            </span>
          </div>
          <div style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.94)", lineHeight: 1.5 }}>
            {EXAM_ANNOUNCEMENT.writtenExamVenue} · เลขประจำตัวสอบ <strong>{EXAM_ANNOUNCEMENT.candidateSeatNumber}</strong> · {EXAM_ANNOUNCEMENT.candidateRoom}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.65rem", fontSize: "0.77rem", color: "rgba(255,255,255,0.88)" }}>
            <span>ตรวจตัวสะกดชื่อ: &ldquo;{EXAM_ANNOUNCEMENT.candidateRegisteredName}&rdquo; (แก้ภายใน {EXAM_ANNOUNCEMENT.nameCorrectionDeadline})</span>
            <a
              href={EXAM_ANNOUNCEMENT.announcementPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#ffe99a", fontWeight: 700, textDecoration: "underline" }}
            >
              เปิดประกาศ PDF ทางการ
            </a>
          </div>
        </div>

        <div style={{ marginTop: "0.95rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", fontWeight: 600, marginBottom: "0.35rem" }}>
            <span>
              ความพร้อมโดยรวม ({metrics.modulesCompleted}/{metrics.totalModules} บท · ทำข้อสอบถูก {metrics.questionsCorrect}/{metrics.totalQuestions} ข้อ)
            </span>
            <span>{metrics.readinessScore}%</span>
          </div>
          <div className="progress-track" style={{ background: "rgba(255,255,255,0.22)" }}>
            <div className="progress-fill on-dark" style={{ width: `${metrics.readinessScore}%` }} />
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", marginTop: "1rem" }}>
          <button
            type="button"
            onClick={() => onSelectModule(resumeId)}
            style={{
              border: "none",
              borderRadius: "12px",
              background: "#faf6ee",
              color: "#0b4648",
              padding: "0.6rem 1rem",
              fontWeight: 700,
              fontSize: "0.88rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
            }}
          >
            <Play size={15} />
            {progress.lastReadModuleId ? `อ่านต่อ บทที่ ${resumeId}` : "เริ่มอ่าน Tier S บทที่ 1"}
          </button>
          {progress.quizSession.updatedAt ? (
            <button
              type="button"
              onClick={onResumeQuiz}
              style={{
                border: "1px solid rgba(250,246,238,0.65)",
                borderRadius: "12px",
                background: "rgba(250,246,238,0.18)",
                color: "#ffffff",
                padding: "0.6rem 0.95rem",
                fontWeight: 700,
                fontSize: "0.88rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <Play size={15} />
              ทำข้อสอบต่อ ({formatQuizResumeLabel(progress.quizSession)})
            </button>
          ) : null}
          <button
            type="button"
            onClick={onQuickJumpMock}
            style={{
              border: "1px solid rgba(255,255,255,0.34)",
              borderRadius: "12px",
              background: "rgba(255,255,255,0.12)",
              color: "#ffffff",
              padding: "0.6rem 0.95rem",
              fontWeight: 600,
              fontSize: "0.88rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
            }}
          >
            <Target size={15} />
            จำลองสอบ / เลือกบทเอง
          </button>
          <button
            type="button"
            onClick={() => {
              setCheatSheetOpen(true);
              window.setTimeout(() => {
                document.getElementById("memory-cheat-sheet")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }, 40);
            }}
            style={{
              border: "1px solid rgba(255,255,255,0.34)",
              borderRadius: "12px",
              background: "rgba(255,255,255,0.12)",
              color: "#ffffff",
              padding: "0.6rem 0.95rem",
              fontWeight: 600,
              fontSize: "0.88rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
            }}
          >
            <Brain size={15} />
            สูตรจำ มาตรา·ตัวเลข·อังกฤษ
          </button>
        </div>
      </section>

      {/* Editable Live Fact Sheet */}
      <LiveFactSheet
        customFacts={progress.customLiveFacts}
        onSaveFact={onSaveLiveFact}
        onResetFacts={onResetLiveFacts}
      />

      {/* Interactive Memory Cheat Sheet (พ.ศ. / ตัวเลข / มาตรา / หน่วยงาน / อังกฤษ) */}
      <MemoryCheatSheet
        open={cheatSheetOpen}
        onToggleOpen={() => setCheatSheetOpen((prev) => !prev)}
        onOpenModule={onSelectModule}
        onPracticeCheatSheet={onPracticeCheatSheet}
      />

      {/* Global Mode Toggle + Filter & Inline Search */}
      <section className="card stack-sm" style={{ padding: "1rem 1.05rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.55rem" }}>
          <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--ink-secondary)" }}>
            โหมดการอ่านทั้งคลังเนื้อหา:
          </div>
          <div className="mode-toggle-group" role="group" aria-label="สลับโหมดการอ่านระดับทั้งแอป">
            <button
              type="button"
              className={`mode-toggle-btn ${progress.readingMode === "textbook" ? "active" : ""}`}
              onClick={() => onSetGlobalReadingMode("textbook")}
              aria-pressed={progress.readingMode === "textbook"}
            >
              📖 ตำราเต็ม
            </button>
            <button
              type="button"
              className={`mode-toggle-btn ${progress.readingMode === "visual" ? "active-visual" : ""}`}
              onClick={() => onSetGlobalReadingMode("visual")}
              aria-pressed={progress.readingMode === "visual"}
            >
              📒 โน้ตภาพ 1 หน้า
            </button>
            <button
              type="button"
              className={`mode-toggle-btn ${progress.readingMode === "horror" ? "active-horror" : ""}`}
              onClick={() => onSetGlobalReadingMode("horror")}
              aria-pressed={progress.readingMode === "horror"}
            >
              👻 กฎสยองขวัญ
            </button>
          </div>
        </div>

        <div className="chip-row">
          <button type="button" className={`chip ${tierFilter === "all" ? "active" : ""}`} onClick={() => setTierFilter("all")}>
            ทั้งหมด ({STUDY_MODULES.length} บท)
          </button>
          <button type="button" className={`chip ${tierFilter === "S" ? "active" : ""}`} onClick={() => setTierFilter("S")}>
            🔥 Tier S เก็บเต็ม+ตัดเชือก (1–4, 13–14)
          </button>
          <button type="button" className={`chip ${tierFilter === "A" ? "active" : ""}`} onClick={() => setTierFilter("A")}>
            ⚡ Tier A งานสังคม & กฎหมาย (5–10)
          </button>
          <button type="button" className={`chip ${tierFilter === "B" ? "active" : ""}`} onClick={() => setTierFilter("B")}>
            🌐 Tier B ภาพใหญ่ & โบนัส (11–12)
          </button>
          <button type="button" className={`chip ${tierFilter === "bookmarked" ? "active" : ""}`} onClick={() => setTierFilter("bookmarked")}>
            บุ๊กมาร์ก ({progress.bookmarkedModuleIds.length})
          </button>
        </div>
        <input
          type="search"
          className="text-input"
          placeholder="กรองชื่อบทหรือคำสำคัญ เช่น เงื่อนไขสัญลักษณ์, If-Clause, สารบรรณ, มาตรา 33, PDPA..."
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
        />
      </section>

      {/* Module Cards */}
      <div className="stack-sm">
        {filteredModules.map((mod) => {
          const done = progress.completedModuleIds.includes(mod.id);
          const bookmarked = progress.bookmarkedModuleIds.includes(mod.id);
          const modStat = metrics.moduleBreakdown.find((m) => m.moduleId === mod.id);
          const modMode = getEffectiveReadingMode(progress, mod.id);
          const isModHorror = modMode === "horror";
          const isModVisual = modMode === "visual";
          const nextMode: ReadingMode =
            modMode === "textbook" ? "visual" : modMode === "visual" ? "horror" : "textbook";
          const hasHorror = Boolean(mod.horrorEpisodes && mod.horrorEpisodes.length > 0);
          const hasVisual = Boolean(mod.visualNote);

          return (
            <div key={mod.id} className="module-card" style={{ alignItems: "flex-start" }}>
              <button
                type="button"
                onClick={() => onSelectModule(mod.id)}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: 0,
                  margin: 0,
                  textAlign: "left",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "0.85rem",
                  flex: 1,
                  minWidth: 0,
                  cursor: "pointer",
                }}
              >
                <div className={`module-num ${done ? "done" : ""}`}>
                  {done ? <CheckCircle2 size={20} /> : mod.id}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.38rem", marginBottom: "0.28rem" }}>
                    <span className={`badge ${tierBadgeClass(mod.tier)}`}>{mod.tierLabel}</span>
                    {hasVisual ? (
                      <span className="badge badge-neutral" style={{ background: "var(--visual-blue-soft)", color: "var(--visual-blue)" }}>
                        📒 โน้ตภาพ
                      </span>
                    ) : null}
                    {hasHorror ? (
                      <span className="badge badge-neutral" style={{ background: "#231116", color: "#fcd34d" }}>
                        👻 3 ตอนพร้อมอ่าน
                      </span>
                    ) : null}
                    {modStat?.accuracyPercent !== null && modStat ? (
                      <span className={`badge ${modStat.accuracyPercent >= 70 ? "badge-success" : "badge-danger"}`}>
                        ข้อสอบ {modStat.accuracyPercent}%
                      </span>
                    ) : null}
                    {bookmarked ? <span className="badge badge-gold">บุ๊กมาร์ก</span> : null}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "1rem", lineHeight: 1.38, color: "var(--ink)" }}>
                    บทที่ {mod.id}: {mod.shortTitle}
                  </div>
                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.84rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
                    <HighlightText text={mod.quick30s[0]} />
                  </p>
                </div>
              </button>

              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.45rem", flexShrink: 0 }}>
                <button
                  type="button"
                  className={`mode-pill-mini ${isModHorror ? "is-horror" : isModVisual ? "is-visual" : ""}`}
                  onClick={() => onSetModuleReadingMode(mod.id, nextMode)}
                  title={`สลับโหมดบทที่ ${mod.id}`}
                >
                  {isModHorror ? "👻 กฎสยองขวัญ" : isModVisual ? "📒 โน้ตภาพ" : "📖 ตำราเต็ม"}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectModule(mod.id)}
                  aria-label={`เปิดอ่านบทที่ ${mod.id}`}
                  style={{ border: "none", background: "transparent", padding: "0.15rem", cursor: "pointer", color: "var(--ink-muted)" }}
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
