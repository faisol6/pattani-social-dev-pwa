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
  Square,
  Target,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { HighlightText } from "@/components/highlight-text";
import { LiveFactSheet } from "@/components/live-fact-sheet";
import { EXAM_ANNOUNCEMENT } from "@/data/exam-meta";
import { STUDY_MODULES } from "@/data/modules";
import { stripHighlightMarkers, type ReadinessMetrics } from "@/lib/study-store";
import type { ModuleTier, StudyModule, StudyProgressState } from "@/types/study";

interface CurriculumTabProps {
  selectedModuleId: number | null;
  progress: StudyProgressState;
  metrics: ReadinessMetrics;
  onSelectModule: (moduleId: number | null) => void;
  onToggleComplete: (moduleId: number) => void;
  onToggleBookmark: (moduleId: number) => void;
  onUpdateNote: (moduleId: number, note: string) => void;
  onStartModuleQuiz: (moduleId: number) => void;
  onSaveLiveFact: (id: string, value: string) => void;
  onResetLiveFacts: () => void;
  onQuickJumpMock: () => void;
}

const TTS_RATES = [0.9, 1.0, 1.25, 1.5];

export function CurriculumTab({
  selectedModuleId,
  progress,
  metrics,
  onSelectModule,
  onToggleComplete,
  onToggleBookmark,
  onUpdateNote,
  onStartModuleQuiz,
  onSaveLiveFact,
  onResetLiveFacts,
  onQuickJumpMock,
}: CurriculumTabProps) {
  const [tierFilter, setTierFilter] = useState<"all" | ModuleTier | "bookmarked">("all");
  const [localSearch, setLocalSearch] = useState("");
  const [activeRecall, setActiveRecall] = useState(false);
  const [revealAll, setRevealAll] = useState(false);
  const [ttsRate, setTtsRate] = useState<number>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const activeModule: StudyModule | undefined = useMemo(
    () => STUDY_MODULES.find((m) => m.id === selectedModuleId),
    [selectedModuleId],
  );

  // Stop speech when leaving chapter or unmounting
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [selectedModuleId]);

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakModule = (mod: StudyModule, rate: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();

    const chunks: string[] = [
      `บทที่ ${mod.id} ${mod.shortTitle}.`,
      "แก่นเข้าใจใน 30 วินาที.",
      ...mod.quick30s.map(stripHighlightMarkers),
      ...mod.sections.flatMap((s) => [s.heading, ...s.points.map(stripHighlightMarkers)]),
      "สูตรจำเร็ว.",
      ...mod.memoryTricks.map(stripHighlightMarkers),
      "กับดักข้อสอบที่คนส่วนใหญ่พลาด.",
      ...mod.examTraps.map(stripHighlightMarkers),
      "กรณีศึกษาจังหวัดปัตตานี.",
      stripHighlightMarkers(mod.pattaniContext),
    ];

    const voices = window.speechSynthesis.getVoices();
    const thVoice = voices.find((v) => v.lang.toLowerCase().includes("th"));

    let idx = 0;
    const speakNext = () => {
      if (idx >= chunks.length) {
        setIsSpeaking(false);
        return;
      }
      const utter = new SpeechSynthesisUtterance(chunks[idx]);
      utter.lang = "th-TH";
      utter.rate = rate;
      if (thVoice) utter.voice = thVoice;
      utter.onend = () => {
        idx += 1;
        speakNext();
      };
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    };

    setIsSpeaking(true);
    speakNext();
  };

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

    return (
      <article className="stack-md">
        {/* Top Controls */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "0.48rem 0.85rem" }}
            onClick={() => {
              stopSpeech();
              onSelectModule(null);
            }}
          >
            <ArrowLeft size={16} />
            สารบัญ 12 บท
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

        {/* Active Recall + Thai TTS Bar */}
        <section className="tts-bar" aria-label="เครื่องมือช่วยจำและอ่านออกเสียง">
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

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.38rem" }}>
            <button
              type="button"
              className={isSpeaking ? "btn-primary" : "btn-secondary"}
              style={{
                padding: "0.45rem 0.8rem",
                fontSize: "0.82rem",
                background: isSpeaking ? "var(--danger)" : undefined,
              }}
              onClick={() => (isSpeaking ? stopSpeech() : speakModule(activeModule, ttsRate))}
            >
              {isSpeaking ? <Square size={14} /> : <Volume2 size={15} />}
              {isSpeaking ? "หยุดอ่าน" : "อ่านออกเสียงไทย (TTS)"}
            </button>
            <div style={{ display: "inline-flex", gap: "0.22rem" }}>
              {TTS_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  className={`chip ${ttsRate === rate ? "active" : ""}`}
                  style={{ padding: "0.28rem 0.52rem", fontSize: "0.75rem" }}
                  onClick={() => {
                    setTtsRate(rate);
                    if (isSpeaking) speakModule(activeModule, rate);
                  }}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter Header + Key Numbers */}
        <header className="card">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.55rem" }}>
            <span className={`badge ${tierBadgeClass(activeModule.tier)}`}>{activeModule.tierLabel}</span>
            <span className="badge badge-primary">บทที่ {activeModule.id} / 12</span>
            <span className="badge badge-neutral">
              <Clock size={12} /> ~{activeModule.estimatedMinutes} นาที
            </span>
          </div>
          <h1 style={{ margin: "0 0 0.45rem", fontSize: "1.32rem", lineHeight: 1.38 }}>{activeModule.officialTitle}</h1>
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
        </header>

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
            <ul className="reading-list">
              {sec.points.map((pt, idx) => (
                <li key={idx}>
                  <HighlightText text={pt} activeRecall={activeRecall} revealAll={revealAll} />
                </li>
              ))}
            </ul>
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
        <section className="card" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
          <div>
            <strong style={{ fontSize: "0.96rem" }}>อ่านจบบทที่ {activeModule.id} แล้ว ลองวัดความแม่นเลย!</strong>
            <p style={{ margin: "0.18rem 0 0", fontSize: "0.84rem", color: "var(--ink-secondary)" }}>
              ข้อสอบดักหลอกท้ายบท 10 ข้อ พร้อมเฉลยละเอียดว่าทำไมช้อยส์อื่นผิด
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
              onClick={() => {
                stopSpeech();
                onStartModuleQuiz(activeModule.id);
              }}
            >
              <Target size={16} />
              ทำข้อสอบบทที่ {activeModule.id} (10 ข้อ)
            </button>
          </div>
        </section>

        <nav style={{ display: "flex", justifyContent: "space-between", gap: "0.65rem" }}>
          {prevMod ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                stopSpeech();
                onSelectModule(prevMod.id);
              }}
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
              onClick={() => {
                stopSpeech();
                onSelectModule(nextMod.id);
              }}
            >
              บทถัดไป: บทที่ {nextMod.id}
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                stopSpeech();
                onSelectModule(null);
              }}
            >
              ครบทั้ง 12 บทแล้ว
            </button>
          )}
        </nav>
      </article>
    );
  }

  // ===== MODULE DIRECTORY + HERO + LIVE FACT SHEET =====
  const resumeId = progress.lastReadModuleId ?? 1;

  return (
    <div className="stack-md">
      {/* Hero Banner */}
      <section className="card-hero">
        <p className="hero-kicker">
          เป้าอันดับ 1 · พมจ.ปัตตานี · ตำแหน่งนักพัฒนาสังคม (เลขที่ {EXAM_ANNOUNCEMENT.positionNumber})
        </p>
        <h1 className="hero-title">คัมภีร์เตรียมสอบครบ 12 บท (Tier S / A / B)</h1>
        <p className="hero-meta">
          เงินเดือน {EXAM_ANNOUNCEMENT.salaryBaht.toLocaleString("th-TH")} บ. · เป้าข้อเขียน 90+ และสัมภาษณ์ 90+ (เกณฑ์ผ่าน 60% ทั้ง 2 รอบ) · ไฮไลต์คำสำคัญ + Active Recall + TTS อ่านออกเสียงไทย
        </p>

        <div style={{ marginTop: "0.95rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", fontWeight: 600, marginBottom: "0.35rem" }}>
            <span>
              ความพร้อมโดยรวม ({metrics.modulesCompleted}/12 บท · ข้อสอบ {metrics.questionsAnswered}/120 · การ์ดจำแม่น {metrics.flashcardsMastered}/72)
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
            จำลองสอบ 100 ข้อ
          </button>
        </div>
      </section>

      {/* Editable Live Fact Sheet */}
      <LiveFactSheet
        customFacts={progress.customLiveFacts}
        onSaveFact={onSaveLiveFact}
        onResetFacts={onResetLiveFacts}
      />

      {/* Filter & Inline Search */}
      <section className="card stack-sm" style={{ padding: "1rem 1.05rem" }}>
        <div className="chip-row">
          <button type="button" className={`chip ${tierFilter === "all" ? "active" : ""}`} onClick={() => setTierFilter("all")}>
            ทั้งหมด (12 บท)
          </button>
          <button type="button" className={`chip ${tierFilter === "S" ? "active" : ""}`} onClick={() => setTierFilter("S")}>
            🔥 Tier S เก็บเต็ม (1–4)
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
          placeholder="กรองชื่อบทหรือคำสำคัญ เช่น สารบรรณ, มาตรา 33, PDPA, PRA, บ้านเมืองที่ดี..."
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
        />
      </section>

      {/* 12 Module Cards */}
      <div className="stack-sm">
        {filteredModules.map((mod) => {
          const done = progress.completedModuleIds.includes(mod.id);
          const bookmarked = progress.bookmarkedModuleIds.includes(mod.id);
          const modStat = metrics.moduleBreakdown.find((m) => m.moduleId === mod.id);
          return (
            <button key={mod.id} type="button" className="module-card" onClick={() => onSelectModule(mod.id)}>
              <div className={`module-num ${done ? "done" : ""}`}>
                {done ? <CheckCircle2 size={20} /> : mod.id}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.38rem", marginBottom: "0.28rem" }}>
                  <span className={`badge ${tierBadgeClass(mod.tier)}`}>{mod.tierLabel}</span>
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
              <ArrowRight size={18} style={{ color: "var(--ink-muted)", flexShrink: 0, marginTop: "0.5rem" }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
