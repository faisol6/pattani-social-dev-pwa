"use client";

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardList,
  Compass,
  Play,
  Target,
} from "lucide-react";

import { EXAM_ANNOUNCEMENT, JOB_DUTIES, STUDY_SPRINT_7_DAYS } from "@/data/exam-meta";
import { getModuleById } from "@/data/modules";
import type { ReadinessMetrics } from "@/lib/study-store";
import type { StudyProgressState } from "@/types/study";

interface OverviewTabProps {
  progress: StudyProgressState;
  metrics: ReadinessMetrics;
  onOpenModule: (moduleId: number) => void;
  onOpenPractice: (mode: "drill" | "mock" | "mistakes" | "flashcards" | "essay", moduleId?: number) => void;
  onToggleSprintDay: (day: number) => void;
}

export function OverviewTab({
  progress,
  metrics,
  onOpenModule,
  onOpenPractice,
  onToggleSprintDay,
}: OverviewTabProps) {
  const resumeMod = getModuleById(progress.lastReadModuleId ?? 1);
  const nextUnread = metrics.moduleBreakdown.find((m) => !m.isCompleted);
  const targetModId = progress.lastReadModuleId ?? nextUnread?.moduleId ?? 1;
  const targetMod = getModuleById(targetModId) ?? resumeMod;

  return (
    <div className="stack-md">
      {/* Official Exam Hero Card */}
      <section className="card-hero">
        <p className="hero-kicker">
          ประกาศจังหวัดปัตตานี · สนง.พมจ.ปัตตานี · ตำแหน่งเลขที่ {EXAM_ANNOUNCEMENT.positionNumber}
        </p>
        <h1 className="hero-title">เตรียมสอบ {EXAM_ANNOUNCEMENT.positionTitle}</h1>
        <p className="hero-meta">
          {EXAM_ANNOUNCEMENT.workGroup} · ค่าตอบแทน {EXAM_ANNOUNCEMENT.salaryBaht.toLocaleString("th-TH")} บาท/เดือน ·
          เกณฑ์ผ่านไม่ต่ำกว่าร้อยละ {EXAM_ANNOUNCEMENT.passThresholdPercent} ทั้งข้อเขียน (100) และสัมภาษณ์ (100)
        </p>

        <div style={{ marginTop: "1rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.82rem",
              fontWeight: 600,
              marginBottom: "0.35rem",
            }}
          >
            <span>ความพร้อมโดยรวมของคุณ</span>
            <span>{metrics.readinessScore}%</span>
          </div>
          <div className="progress-track" style={{ background: "rgba(255,255,255,0.22)" }}>
            <div className="progress-fill on-dark" style={{ width: `${metrics.readinessScore}%` }} />
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", marginTop: "1.05rem" }}>
          {targetMod ? (
            <button
              type="button"
              onClick={() => onOpenModule(targetMod.id)}
              style={{
                border: "none",
                borderRadius: "12px",
                background: "#faf6ee",
                color: "#0f4246",
                padding: "0.62rem 1rem",
                fontWeight: 700,
                fontSize: "0.88rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <Play size={15} />
              {progress.lastReadModuleId ? `อ่านต่อ บทที่ ${targetMod.id}` : `เริ่มอ่าน บทที่ ${targetMod.id}`}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onOpenPractice("mock")}
            style={{
              border: "1px solid rgba(255,255,255,0.34)",
              borderRadius: "12px",
              background: "rgba(255,255,255,0.12)",
              color: "#ffffff",
              padding: "0.62rem 0.95rem",
              fontWeight: 600,
              fontSize: "0.88rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
            }}
          >
            <Target size={15} />
            จำลองสอบจับเวลา
          </button>
        </div>
      </section>

      {/* Key Metrics Grid */}
      <section className="grid-3" aria-label="สถิติการเตรียมสอบ">
        <div className="stat-tile">
          <span className="stat-label">เนื้อหาครบ 11 บท</span>
          <span className="stat-value">
            {metrics.modulesCompleted}/{metrics.totalModules}
          </span>
          <span className="stat-hint">บทที่อ่านจบแล้ว</span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">ความแม่นยำข้อสอบ</span>
          <span className="stat-value">
            {metrics.questionsAnswered > 0 ? `${metrics.overallAccuracy}%` : "—"}
          </span>
          <span className="stat-hint">
            ทำแล้ว {metrics.questionsAnswered}/{metrics.totalQuestions} ข้อ
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-label">แฟลชการ์ดจำแม่น</span>
          <span className="stat-value">
            {metrics.flashcardsMastered}/{metrics.totalFlashcards}
          </span>
          <span className="stat-hint">
            {progress.mistakeQuestionIds.length > 0
              ? `มี ${progress.mistakeQuestionIds.length} ข้อควรทวน`
              : "คลังข้อผิดว่างอยู่"}
          </span>
        </div>
      </section>

      {/* Mistake Review Alert (if any) */}
      {progress.mistakeQuestionIds.length > 0 ? (
        <section className="callout callout-danger" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <AlertTriangle size={20} style={{ color: "var(--danger)", flexShrink: 0 }} />
            <div>
              <strong style={{ fontSize: "0.92rem" }}>
                มีข้อสอบที่เคยตอบผิด {progress.mistakeQuestionIds.length} ข้อ รอทบทวน
              </strong>
              <p style={{ margin: "0.15rem 0 0", fontSize: "0.82rem", color: "var(--ink-secondary)" }}>
                การปิดจุดอ่อนจากข้อที่เคยพลาดช่วยดันคะแนนให้ทะลุ 60% ได้เร็วที่สุด
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenPractice("mistakes")}
            className="btn-primary"
            style={{ background: "var(--danger)", color: "#fff", padding: "0.52rem 0.9rem", fontSize: "0.84rem" }}
          >
            ทวนข้อที่ผิดทันที
          </button>
        </section>
      ) : null}

      {/* Weak Topics / Next Priorities */}
      <section>
        <div className="section-header">
          <h2 className="section-title">บทแนะนำให้โฟกัสตอนนี้</h2>
          <span className="section-sub">จัดลำดับจากความคืบหน้าและคะแนน</span>
        </div>
        <div className="stack-sm">
          {metrics.weakModules.map((item) => (
            <div
              key={item.moduleId}
              className="card"
              style={{
                padding: "0.85rem 1rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                  <span className="badge badge-primary">บทที่ {item.moduleId}</span>
                  {item.accuracyPercent !== null ? (
                    <span className={`badge ${item.accuracyPercent >= 60 ? "badge-success" : "badge-danger"}`}>
                      แม่นยำ {item.accuracyPercent}%
                    </span>
                  ) : (
                    <span className="badge badge-neutral">ยังไม่เคยทำข้อสอบ</span>
                  )}
                </div>
                <p style={{ margin: "0.35rem 0 0", fontWeight: 700, fontSize: "0.94rem" }}>{item.shortTitle}</p>
              </div>
              <div style={{ display: "flex", gap: "0.35rem", flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: "0.45rem 0.75rem", fontSize: "0.82rem" }}
                  onClick={() => onOpenModule(item.moduleId)}
                >
                  <BookOpen size={14} />
                  อ่าน
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: "0.45rem 0.75rem", fontSize: "0.82rem" }}
                  onClick={() => onOpenPractice("drill", item.moduleId)}
                >
                  ฝึกทำ
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7-Day Sprint Plan */}
      <section>
        <div className="section-header">
          <h2 className="section-title">แผนอ่านเร่งรัด 7 วัน จบครบทุกสนาม</h2>
          <span className="section-sub">
            {progress.completedSprintDays.length}/{STUDY_SPRINT_7_DAYS.length} วัน
          </span>
        </div>
        <div className="stack-sm">
          {STUDY_SPRINT_7_DAYS.map((sprint) => {
            const done = progress.completedSprintDays.includes(sprint.day);
            return (
              <div key={sprint.day} className="card" style={{ padding: "0.95rem 1rem" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.75rem" }}>
                  <button
                    type="button"
                    onClick={() => onToggleSprintDay(sprint.day)}
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      textAlign: "left",
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.65rem",
                      flex: 1,
                    }}
                  >
                    {done ? (
                      <CheckCircle2 size={20} style={{ color: "var(--success)", flexShrink: 0, marginTop: 2 }} />
                    ) : (
                      <Circle size={20} style={{ color: "var(--ink-muted)", flexShrink: 0, marginTop: 2 }} />
                    )}
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                        <span className={`badge ${done ? "badge-success" : "badge-gold"}`}>วันที่ {sprint.day}</span>
                        <strong
                          style={{
                            fontSize: "0.93rem",
                            textDecoration: done ? "line-through" : "none",
                            opacity: done ? 0.7 : 1,
                          }}
                        >
                          {sprint.title}
                        </strong>
                      </div>
                      <p style={{ margin: "0.3rem 0 0", fontSize: "0.82rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
                        {sprint.goal}
                      </p>
                    </div>
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.38rem", marginTop: "0.7rem", paddingLeft: "1.9rem" }}>
                  {sprint.focusModules.slice(0, 4).map((mId) => (
                    <button
                      key={mId}
                      type="button"
                      className="chip"
                      style={{ padding: "0.26rem 0.65rem", fontSize: "0.76rem" }}
                      onClick={() => onOpenModule(mId)}
                    >
                      เปิดบทที่ {mId} <ArrowRight size={11} style={{ display: "inline", verticalAlign: "middle" }} />
                    </button>
                  ))}
                  {sprint.day === 7 ? (
                    <button
                      type="button"
                      className="chip active"
                      style={{ padding: "0.26rem 0.7rem", fontSize: "0.76rem" }}
                      onClick={() => onOpenPractice("mock")}
                    >
                      เริ่ม Mock Exam จับเวลา
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Official Announcement Summary & Job Duties */}
      <section className="grid-2">
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.65rem" }}>
            <Calendar size={18} style={{ color: "var(--primary)" }} />
            <h3 style={{ margin: 0, fontSize: "0.96rem" }}>กำหนดการ & ข้อมูลประกาศจริง</h3>
          </div>
          <ul className="reading-list" style={{ fontSize: "0.86rem", margin: 0 }}>
            <li>
              <strong>เปิดรับสมัคร:</strong> {EXAM_ANNOUNCEMENT.applicationWindow} (ไม่เสียค่าธรรมเนียม)
            </li>
            <li>
              <strong>ประกาศรายชื่อผู้มีสิทธิ์สอบ & วันสอบ:</strong> {EXAM_ANNOUNCEMENT.eligibleListDeadline} ทาง{" "}
              <a
                href={EXAM_ANNOUNCEMENT.officialWebsite}
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--primary)", fontWeight: 600 }}
              >
                pattani.m-society.go.th
              </a>
            </li>
            <li>
              <strong>ผู้ลงนามประกาศ:</strong> {EXAM_ANNOUNCEMENT.signedBy} (พมจ.ปัตตานี)
            </li>
            <li>
              <strong>ระยะเวลาสัญญาจ้าง:</strong> สิ้นสุด {EXAM_ANNOUNCEMENT.contractEnd} · ขึ้นบัญชี 2 ปี
            </li>
            <li>
              <strong>เกณฑ์ตัดสิน:</strong> สอบข้อเขียน ≥ 60% จึงมีสิทธิ์สัมภาษณ์ และต้องได้ ≥ 60% ทั้ง 2 รอบ (คะแนนเท่ากันดูคะแนนสัมภาษณ์สูงกว่า)
            </li>
          </ul>
        </div>

        <details className="card">
          <summary
            style={{
              fontWeight: 700,
              fontSize: "0.96rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              cursor: "pointer",
              listStyle: "none",
            }}
          >
            <ClipboardList size={18} style={{ color: "var(--primary)" }} />
            <span>ลักษณะงานที่ปฏิบัติจริง 10 ข้อ (แตะเพื่อขยาย)</span>
          </summary>
          <ol className="reading-list" style={{ fontSize: "0.84rem", marginTop: "0.7rem" }}>
            {JOB_DUTIES.map((duty, idx) => (
              <li key={idx}>{duty}</li>
            ))}
          </ol>
        </details>
      </section>

      {/* Quick Practice Modes Strip */}
      <section className="card" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <Compass size={20} style={{ color: "var(--primary)" }} />
          <div>
            <strong style={{ fontSize: "0.92rem" }}>ประกาศระบุสอบได้ทั้ง &ldquo;ปรนัย / อัตนัย&rdquo;</strong>
            <p style={{ margin: "0.15rem 0 0", fontSize: "0.82rem", color: "var(--ink-secondary)" }}>
              ฝึกวางโครงคำตอบอัตนัยกรณีศึกษาพื้นที่ จ.ปัตตานี และทวนแฟลชการ์ด 66 ใบได้ในแท็บฝึกสอบ
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
          <button type="button" className="btn-secondary" onClick={() => onOpenPractice("flashcards")}>
            เปิดแฟลชการ์ด
          </button>
          <button type="button" className="btn-primary" onClick={() => onOpenPractice("essay")}>
            ฝึกเก็งอัตนัย
          </button>
        </div>
      </section>
    </div>
  );
}
