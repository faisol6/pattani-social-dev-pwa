"use client";

import { Check, Edit3, Radio, RotateCcw } from "lucide-react";
import { useState } from "react";

import { DEFAULT_LIVE_FACTS } from "@/data/exam-meta";

interface LiveFactSheetProps {
  customFacts: Record<string, string>;
  onSaveFact: (id: string, value: string) => void;
  onResetFacts: () => void;
}

export function LiveFactSheet({ customFacts, onSaveFact, onResetFacts }: LiveFactSheetProps) {
  const [editing, setEditing] = useState(false);

  return (
    <details className="card" open>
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
          <Radio size={18} style={{ color: "var(--kw-ink)" }} />
          <strong style={{ fontSize: "0.98rem" }}>Live Fact Sheet อัปเดตก่อนเข้าห้องสอบ (ณ ธันวาคม 2569)</strong>
        </div>
        <span className="badge badge-tier-s">กดแก้ไขบันทึกเองได้</span>
      </summary>

      <div style={{ marginTop: "0.85rem" }} className="stack-sm">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <span style={{ fontSize: "0.8rem", color: "var(--ink-secondary)" }}>
            ตรวจสอบข้อมูลจริงล่าสุดแล้ว (ผู้ว่าฯ ปัตตานี 1 ธ.ค. 69 · ค่าแรงปัตตานี 337 บ. · หนี้ครัวเรือน Q2/69 85.2% GDP · พ.ร.บ.อำนวยความสะดวกฯ 2569) — แก้ไขเก็บลงเครื่องได้ทันที
          </span>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button
              type="button"
              className={editing ? "btn-primary" : "btn-secondary"}
              style={{ padding: "0.38rem 0.75rem", fontSize: "0.8rem" }}
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? <Check size={14} /> : <Edit3 size={14} />}
              {editing ? "เสร็จสิ้นการแก้" : "แก้ไขตัวเลข/ชื่อ"}
            </button>
            {Object.keys(customFacts).length > 0 ? (
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: "0.38rem 0.7rem", fontSize: "0.8rem" }}
                onClick={onResetFacts}
                title="คืนค่าข้อมูลตั้งต้น ณ ธ.ค. 2569"
              >
                <RotateCcw size={14} />
                คืนค่าล่าสุด
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid-2">
          {DEFAULT_LIVE_FACTS.map((item) => {
            const val = customFacts[item.id] ?? item.value;
            return (
              <div
                key={item.id}
                style={{
                  background: "var(--bg-subtle)",
                  borderRadius: "12px",
                  padding: "0.72rem 0.85rem",
                  border: "1px solid var(--border)",
                }}
              >
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ink-muted)" }}>{item.label}</div>
                {editing ? (
                  <input
                    type="text"
                    className="text-input"
                    style={{ marginTop: "0.3rem", padding: "0.45rem 0.65rem", fontSize: "0.86rem" }}
                    value={val}
                    onChange={(e) => onSaveFact(item.id, e.target.value)}
                  />
                ) : (
                  <div style={{ marginTop: "0.22rem", fontSize: "0.93rem", fontWeight: 700, color: "var(--primary)" }}>
                    <mark className="kw-hl">{val}</mark>
                  </div>
                )}
                <div style={{ marginTop: "0.24rem", fontSize: "0.74rem", color: "var(--ink-secondary)", lineHeight: 1.45 }}>
                  {item.note}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </details>
  );
}
