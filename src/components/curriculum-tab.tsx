"use client";

import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Lightbulb,
  MapPin,
  PenLine,
  Sparkles,
  Target,
} from "lucide-react";
import { useMemo, useState } from "react";

import { STUDY_MODULES } from "@/data/modules";
import type { ModuleCategory, StudyModule, StudyProgressState } from "@/types/study";

interface CurriculumTabProps {
  selectedModuleId: number | null;
  progress: StudyProgressState;
  onSelectModule: (moduleId: number | null) => void;
  onToggleComplete: (moduleId: number) => void;
  onToggleBookmark: (moduleId: number) => void;
  onUpdateNote: (moduleId: number, note: string) => void;
  onStartModuleQuiz: (moduleId: number) => void;
}

const CATEGORY_FILTERS: { id: "all" | "bookmarked" | ModuleCategory; label: string }[] = [
  { id: "all", label: "ทั้งหมด 11 บท" },
  { id: "law", label: "กฎหมาย & ระเบียบ" },
  { id: "policy", label: "พม. & บริบทปัจจุบัน" },
  { id: "social", label: "งานพัฒนาสังคม" },
  { id: "ops", label: "แผนงาน & สารบรรณ" },
  { id: "bookmarked", label: "ที่บุ๊กมาร์กไว้" },
];

export function CurriculumTab({
  selectedModuleId,
  progress,
  onSelectModule,
  onToggleComplete,
  onToggleBookmark,
  onUpdateNote,
  onStartModuleQuiz,
}: CurriculumTabProps) {
  const [filter, setFilter] = useState<"all" | "bookmarked" | ModuleCategory>("all");

  const activeModule: StudyModule | undefined = useMemo(
    () => STUDY_MODULES.find((m) => m.id === selectedModuleId),
    [selectedModuleId],
  );

  const filteredModules = useMemo(() => {
    if (filter === "all") return STUDY_MODULES;
    if (filter === "bookmarked") {
      return STUDY_MODULES.filter((m) => progress.bookmarkedModuleIds.includes(m.id));
    }
    return STUDY_MODULES.filter((m) => m.category === filter);
  }, [filter, progress.bookmarkedModuleIds]);

  // ===== FULL MODULE READER VIEW =====
  if (activeModule) {
    const isDone = progress.completedModuleIds.includes(activeModule.id);
    const isBookmarked = progress.bookmarkedModuleIds.includes(activeModule.id);
    const prevMod = STUDY_MODULES.find((m) => m.id === activeModule.id - 1);
    const nextMod = STUDY_MODULES.find((m) => m.id === activeModule.id + 1);
    const noteValue = progress.moduleNotes[activeModule.id] ?? "";

    return (
      <article className="stack-md">
        {/* Reader Top Action Bar */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem",
          }}
        >
          <button type="button" className="btn-secondary" onClick={() => onSelectModule(null)} style={{ padding: "0.48rem 0.85rem" }}>
            <ArrowLeft size={16} />
            สารบัญ 11 บท
          </button>
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onToggleBookmark(activeModule.id)}
              aria-pressed={isBookmarked}
              title="บุ๊กมาร์กบทนี้"
            >
              <Bookmark
                size={16}
                fill={isBookmarked ? "var(--gold)" : "none"}
                style={{ color: isBookmarked ? "var(--gold)" : "var(--ink-secondary)" }}
              />
              <span>{isBookmarked ? "บันทึกแล้ว" : "บุ๊กมาร์ก"}</span>
            </button>
            <button
              type="button"
              className={isDone ? "btn-primary" : "btn-secondary"}
              style={{
                padding: "0.48rem 0.85rem",
                fontSize: "0.84rem",
                background: isDone ? "var(--success)" : undefined,
              }}
              onClick={() => onToggleComplete(activeModule.id)}
            >
              <CheckCircle2 size={16} />
              {isDone ? "อ่านจบแล้ว" : "ทำเครื่องหมายว่าอ่านจบ"}
            </button>
          </div>
        </div>

        {/* Module Header Card */}
        <header className="card">
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", marginBottom: "0.55rem" }}>
            <span className="badge badge-primary">หัวข้อสอบที่ {activeModule.id} / 11</span>
            <span className="badge badge-neutral">{activeModule.categoryLabel}</span>
            <span className="badge badge-gold">ออกสอบ: {activeModule.examWeight}</span>
            <span className="badge badge-neutral">
              <Clock size={12} /> ~{activeModule.estimatedMinutes} นาที
            </span>
          </div>
          <h1 style={{ margin: "0 0 0.45rem", fontSize: "1.32rem", lineHeight: 1.35 }}>
            {activeModule.officialTitle}
          </h1>

          {/* Key Numbers Grid */}
          <div className="grid-3" style={{ marginTop: "0.95rem" }}>
            {activeModule.keyNumbers.map((kn, idx) => (
              <div
                key={idx}
                style={{
                  background: "var(--bg-subtle)",
                  borderRadius: "12px",
                  padding: "0.7rem 0.8rem",
                }}
              >
                <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)", fontWeight: 600 }}>
                  {kn.label}
                </div>
                <div style={{ fontSize: "1.02rem", fontWeight: 700, color: "var(--primary)", marginTop: "0.15rem" }}>
                  {kn.value}
                </div>
                {kn.note ? (
                  <div style={{ fontSize: "0.72rem", color: "var(--ink-secondary)", marginTop: "0.15rem", lineHeight: 1.4 }}>
                    {kn.note}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </header>

        {/* Executive Summary */}
        <section className="callout callout-primary reading-body">
          <h2 className="callout-title" style={{ color: "var(--primary)" }}>
            <Sparkles size={17} />
            แก่นสำคัญต้องจำก่อนเข้าห้องสอบ
          </h2>
          <ul className="reading-list" style={{ marginBottom: 0 }}>
            {activeModule.executiveSummary.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>

        {/* Detailed Study Sections */}
        {activeModule.sections.map((sec) => (
          <section key={sec.id} className="card reading-body">
            <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.08rem", lineHeight: 1.4, color: "var(--ink)" }}>
              {sec.heading}
            </h2>
            {sec.lawRef ? (
              <p style={{ margin: "0 0 0.65rem", fontSize: "0.78rem", fontWeight: 600, color: "var(--primary)" }}>
                อ้างอิง: {sec.lawRef}
              </p>
            ) : null}
            <ul className="reading-list">
              {sec.points.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
            {sec.table ? (
              <div style={{ marginTop: "0.8rem" }}>
                <p style={{ margin: "0 0 0.4rem", fontWeight: 700, fontSize: "0.9rem" }}>{sec.table.title}</p>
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
                            <td key={cIdx} style={cIdx === 0 ? { fontWeight: 600 } : undefined}>
                              {cell}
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

        {/* Memory Tricks & Exam Traps */}
        <div className="grid-2">
          <section className="callout callout-gold reading-body">
            <h2 className="callout-title" style={{ color: "var(--gold)" }}>
              <Lightbulb size={17} />
              สูตรจำเร็ว (Memory Tricks)
            </h2>
            <ul className="reading-list" style={{ marginBottom: 0 }}>
              {activeModule.memoryTricks.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </section>

          <section className="callout callout-danger reading-body">
            <h2 className="callout-title" style={{ color: "var(--danger)" }}>
              <AlertOctagon size={17} />
              จุดหลอกข้อสอบที่พบบ่อย
            </h2>
            <ul className="reading-list" style={{ marginBottom: 0 }}>
              {activeModule.examTraps.map((trap, i) => (
                <li key={i}>{trap}</li>
              ))}
            </ul>
          </section>
        </div>

        {/* Pattani Context */}
        <section className="card reading-body">
          <h2 className="callout-title" style={{ color: "var(--primary)" }}>
            <MapPin size={17} />
            เชื่อมโยงบริบทเฉพาะจังหวัดปัตตานี & พมจ.ปัตตานี (สำคัญมากสำหรับอัตนัย & สัมภาษณ์)
          </h2>
          <p style={{ margin: 0 }}>{activeModule.pattaniContext}</p>
        </section>

        {/* Personal Note Box */}
        <section className="card">
          <label
            htmlFor={`note-mod-${activeModule.id}`}
            style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontWeight: 700, fontSize: "0.92rem", marginBottom: "0.5rem" }}
          >
            <PenLine size={16} style={{ color: "var(--primary)" }} />
            โน้ตย่อส่วนตัวสำหรับบทที่ {activeModule.id} (บันทึกอัตโนมัติในเครื่อง)
          </label>
          <textarea
            id={`note-mod-${activeModule.id}`}
            className="text-area notes-box"
            placeholder="จดประเด็นที่ยังจำไม่ได้ หรือคีย์เวิร์ดที่อยากทวนก่อนเข้าห้องสอบ..."
            value={noteValue}
            onChange={(e) => onUpdateNote(activeModule.id, e.target.value)}
          />
        </section>

        {/* End of Chapter Actions */}
        <section
          className="card"
          style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}
        >
          <div>
            <strong style={{ fontSize: "0.96rem" }}>อ่านจบบทที่ {activeModule.id} แล้ว ทดสอบความแม่นยำเลยไหม?</strong>
            <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "var(--ink-secondary)" }}>
              มีข้อสอบท้ายบท 10 ข้อพร้อมเฉลยละเอียดอ้างอิงกฎหมาย
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onToggleComplete(activeModule.id)}
            >
              <CheckCircle2 size={16} />
              {isDone ? "ยกเลิกสถานะอ่านจบ" : "ติ๊กอ่านจบแล้ว"}
            </button>
            <button type="button" className="btn-primary" onClick={() => onStartModuleQuiz(activeModule.id)}>
              <Target size={16} />
              ทำข้อสอบบทที่ {activeModule.id} (10 ข้อ)
            </button>
          </div>
        </section>

        {/* Prev / Next Navigation */}
        <nav style={{ display: "flex", justifyContent: "space-between", gap: "0.65rem" }} aria-label="เปลี่ยนบทเรียน">
          {prevMod ? (
            <button type="button" className="btn-secondary" onClick={() => onSelectModule(prevMod.id)}>
              <ArrowLeft size={16} />
              บทที่ {prevMod.id}
            </button>
          ) : (
            <span />
          )}
          {nextMod ? (
            <button type="button" className="btn-primary" onClick={() => onSelectModule(nextMod.id)}>
              บทถัดไป: บทที่ {nextMod.id}
              <ArrowRight size={16} />
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={() => onSelectModule(null)}>
              ครบทั้ง 11 บทแล้ว
            </button>
          )}
        </nav>
      </article>
    );
  }

  // ===== MODULE DIRECTORY VIEW =====
  return (
    <div className="stack-md">
      <div className="card" style={{ padding: "1rem 1.1rem" }}>
        <h1 style={{ margin: "0 0 0.3rem", fontSize: "1.2rem" }}>เนื้อหาสอบข้อเขียนครบ 11 หัวข้อ</h1>
        <p style={{ margin: "0 0 0.85rem", fontSize: "0.85rem", color: "var(--ink-secondary)" }}>
          จัดทำตรงตามหลักสูตรสอบตำแหน่งนักพัฒนาสังคม พมจ.ปัตตานี (อัปเดตกฎหมายและนโยบาย พม. ล่าสุด ธ.ค. 2569)
        </p>
        <div className="chip-row">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`chip ${filter === cat.id ? "active" : ""}`}
              onClick={() => setFilter(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {filteredModules.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "2rem 1rem", color: "var(--ink-muted)" }}>
          ยังไม่มีบทที่คุณบุ๊กมาร์กไว้ — กดปุ่มบุ๊กมาร์กขณะอ่านเพื่อเก็บไว้ทวนด่วนได้
        </div>
      ) : (
        <div className="stack-sm">
          {filteredModules.map((mod) => {
            const done = progress.completedModuleIds.includes(mod.id);
            const bookmarked = progress.bookmarkedModuleIds.includes(mod.id);
            const hasNote = Boolean(progress.moduleNotes[mod.id]?.trim());
            return (
              <button
                key={mod.id}
                type="button"
                className="module-card"
                onClick={() => onSelectModule(mod.id)}
              >
                <div className={`module-num ${done ? "done" : ""}`}>
                  {done ? <CheckCircle2 size={20} /> : mod.id}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem", marginBottom: "0.28rem" }}>
                    <span className="badge badge-neutral">{mod.categoryLabel}</span>
                    <span className={`badge ${mod.examWeight === "สูงมาก" ? "badge-gold" : "badge-primary"}`}>
                      ออกสอบ: {mod.examWeight}
                    </span>
                    {bookmarked ? <span className="badge badge-gold">บุ๊กมาร์ก</span> : null}
                    {hasNote ? <span className="badge badge-neutral">มีโน้ต</span> : null}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "0.98rem", lineHeight: 1.38, color: "var(--ink)" }}>
                    {mod.shortTitle}
                  </div>
                  <p
                    style={{
                      margin: "0.25rem 0 0",
                      fontSize: "0.82rem",
                      color: "var(--ink-secondary)",
                      lineHeight: 1.5,
                    }}
                  >
                    {mod.executiveSummary[0]}
                  </p>
                </div>
                <ArrowRight size={18} style={{ color: "var(--ink-muted)", flexShrink: 0, marginTop: "0.5rem" }} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
