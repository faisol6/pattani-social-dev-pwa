"use client";

import { ArrowRight, Brain, ChevronDown, ChevronUp, Eye, EyeOff, Sparkles, Zap } from "lucide-react";
import { useState } from "react";

import { HighlightText } from "@/components/highlight-text";
import {
  MEMORY_CHEAT_SHEET_CATEGORIES,
  type CheatSheetCategoryId,
} from "@/data/memory-cheat-sheet";

interface MemoryCheatSheetProps {
  open: boolean;
  onToggleOpen: () => void;
  onOpenModule: (moduleId: number) => void;
  onPracticeCheatSheet?: (category: CheatSheetCategoryId) => void;
}

export function MemoryCheatSheet({ open, onToggleOpen, onOpenModule, onPracticeCheatSheet }: MemoryCheatSheetProps) {
  const [activeTab, setActiveTab] = useState<CheatSheetCategoryId>("years");
  const [activeRecall, setActiveRecall] = useState(false);
  const [revealAll, setRevealAll] = useState(false);

  const currentCategory =
    MEMORY_CHEAT_SHEET_CATEGORIES.find((c) => c.id === activeTab) ?? MEMORY_CHEAT_SHEET_CATEGORIES[0];

  const totalItems = MEMORY_CHEAT_SHEET_CATEGORIES.reduce((sum, cat) => sum + cat.items.length, 0);

  return (
    <section
      id="memory-cheat-sheet"
      className="card stack-sm"
      style={{
        padding: "1rem 1.05rem",
        borderColor: open ? "var(--primary)" : undefined,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.6rem",
        }}
      >
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          style={{
            border: "none",
            background: "transparent",
            padding: 0,
            margin: 0,
            textAlign: "left",
            display: "flex",
            alignItems: "center",
            gap: "0.55rem",
            flex: 1,
            minWidth: "220px",
            cursor: "pointer",
          }}
        >
          <span
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "10px",
              background: "var(--gold-soft)",
              color: "var(--gold)",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <Brain size={18} />
          </span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
              <strong style={{ fontSize: "0.98rem", color: "var(--ink)" }}>
                คัมภีร์สูตรจำ มาตรา · ตัวเลข · พ.ศ. · ชื่อย่อ · อังกฤษ (ครบ 14 บท)
              </strong>
              <span className="badge badge-gold">{totalItems} สูตรลัด</span>
            </div>
            <p style={{ margin: "0.14rem 0 0", fontSize: "0.8rem", color: "var(--ink-secondary)" }}>
              จัดกลุ่มปี พ.ศ. + บันไดตัวเลขวัน/ปี + มาตราหัวใจ + แยกหน่วยงาน + ชื่อย่อ ↔ ชื่อเต็ม พร้อมโหมดปิดคำทายเอง (Active Recall)
            </p>
          </div>
        </button>

        <button
          type="button"
          className={open ? "btn-secondary" : "btn-primary"}
          style={{ padding: "0.45rem 0.85rem", fontSize: "0.82rem" }}
          onClick={onToggleOpen}
        >
          {open ? (
            <>
              <ChevronUp size={15} />
              ซ่อนสูตรจำ
            </>
          ) : (
            <>
              <ChevronDown size={15} />
              เปิดสูตรจำ
            </>
          )}
        </button>
      </div>

      {open ? (
        <div className="stack-sm" style={{ paddingTop: "0.45rem", borderTop: "1px solid var(--border)" }}>
          {/* Category Tabs + Active Recall Controls */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <div className="chip-row">
              {MEMORY_CHEAT_SHEET_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`chip ${activeTab === cat.id ? "active" : ""}`}
                  onClick={() => setActiveTab(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className={activeRecall ? "btn-primary" : "btn-secondary"}
                style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem" }}
                onClick={() => {
                  setActiveRecall((prev) => !prev);
                  setRevealAll(false);
                }}
              >
                {activeRecall ? <EyeOff size={14} /> : <Eye size={14} />}
                {activeRecall ? "กำลังปิดตัวเลขทายเอง" : "โหมดปิดคำทายเอง"}
              </button>
              {activeRecall ? (
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ fontSize: "0.8rem" }}
                  onClick={() => setRevealAll((prev) => !prev)}
                >
                  {revealAll ? "ซ่อนทั้งหมด" : "เปิดเฉลยทั้งหมด"}
                </button>
              ) : null}
              {onPracticeCheatSheet ? (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: "0.4rem 0.78rem", fontSize: "0.8rem" }}
                  onClick={() => onPracticeCheatSheet(activeTab)}
                >
                  <Zap size={14} />
                  ฝึกทำโจทย์หมวดนี้
                </button>
              ) : null}
            </div>
          </div>

          {/* Strategy Hint */}
          <div className="teach-box teach-mnemonic" style={{ padding: "0.7rem 0.85rem" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: "0.45rem", fontSize: "0.84rem", lineHeight: 1.55 }}>
              <Sparkles size={16} style={{ color: "var(--gold)", flexShrink: 0, marginTop: "0.15rem" }} />
              <div>
                <strong style={{ color: "var(--ink)" }}>{currentCategory.subtitle}</strong>
                <div style={{ color: "var(--ink-secondary)", marginTop: "0.15rem" }}>
                  {currentCategory.strategyTip}
                </div>
              </div>
            </div>
          </div>

          {/* Cheat Sheet Cards */}
          <div style={{ display: "grid", gap: "0.65rem", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
            {currentCategory.items.map((item) => (
              <div
                key={item.id}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: "14px",
                  padding: "0.85rem 0.95rem",
                  background: "var(--surface-raised)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.42rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                  <span className="badge badge-primary">{item.badge}</span>
                  {item.moduleId ? (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: "0.15rem 0.4rem", fontSize: "0.75rem" }}
                      onClick={() => onOpenModule(item.moduleId!)}
                    >
                      บทที่ {item.moduleId} <ArrowRight size={12} />
                    </button>
                  ) : null}
                </div>

                <div style={{ fontWeight: 700, fontSize: "0.94rem", color: "var(--ink)", lineHeight: 1.4 }}>
                  {item.title}
                </div>

                <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.65, color: "var(--ink)" }}>
                  <HighlightText text={item.body} activeRecall={activeRecall} revealAll={revealAll} />
                </p>

                {item.tip ? (
                  <p
                    style={{
                      margin: "0.15rem 0 0",
                      paddingTop: "0.4rem",
                      borderTop: "1px dashed var(--border)",
                      fontSize: "0.8rem",
                      color: "var(--ink-secondary)",
                      lineHeight: 1.5,
                    }}
                  >
                    💡 <HighlightText text={item.tip} activeRecall={activeRecall} revealAll={revealAll} />
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
