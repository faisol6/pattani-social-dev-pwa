"use client";

import { Layers, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";

import { HighlightText } from "@/components/highlight-text";
import { FLASHCARDS } from "@/data/flashcards";
import { STUDY_MODULES } from "@/data/modules";
import type { FlashcardRating, StudyProgressState } from "@/types/study";

interface FlashcardsTabProps {
  progress: StudyProgressState;
  onRateFlashcard: (cardId: string, rating: FlashcardRating) => void;
}

const PRIORITY_ORDER: Record<FlashcardRating | "unseen", number> = {
  forgot: 0,
  unsure: 1,
  unseen: 2,
  mastered: 3,
};

export function FlashcardsTab({ progress, onRateFlashcard }: FlashcardsTabProps) {
  const [filterMode, setFilterMode] = useState<"queue" | "all" | number>("queue");
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const stats = useMemo(() => {
    let mastered = 0;
    let unsure = 0;
    let forgot = 0;
    for (const c of FLASHCARDS) {
      const r = progress.flashcardRatings[c.id];
      if (r === "mastered") mastered += 1;
      else if (r === "unsure") unsure += 1;
      else if (r === "forgot") forgot += 1;
    }
    return { mastered, unsure, forgot, unseen: FLASHCARDS.length - mastered - unsure - forgot };
  }, [progress.flashcardRatings]);

  const deck = useMemo(() => {
    let list = FLASHCARDS;
    if (filterMode === "queue") {
      list = FLASHCARDS.filter((c) => progress.flashcardRatings[c.id] !== "mastered");
      if (list.length === 0) list = FLASHCARDS;
    } else if (typeof filterMode === "number") {
      list = FLASHCARDS.filter((c) => c.moduleId === filterMode);
    }
    return [...list].sort((a, b) => {
      const ra = progress.flashcardRatings[a.id] ?? "unseen";
      const rb = progress.flashcardRatings[b.id] ?? "unseen";
      return PRIORITY_ORDER[ra] - PRIORITY_ORDER[rb];
    });
  }, [filterMode, progress.flashcardRatings]);

  const safeIdx = deck.length > 0 ? Math.min(cardIdx, deck.length - 1) : 0;
  const card = deck[safeIdx];
  const currentRating = card ? progress.flashcardRatings[card.id] : undefined;

  const handleRate = (rating: FlashcardRating) => {
    if (!card) return;
    onRateFlashcard(card.id, rating);
    setFlipped(false);
    // Advance smoothly to next card in spaced queue
    if (filterMode === "queue" && rating === "mastered") {
      setCardIdx(0);
    } else {
      setCardIdx((i) => (deck.length > 1 ? (i + 1) % deck.length : 0));
    }
  };

  return (
    <div className="stack-md">
      <section className="card stack-sm">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <Layers size={19} style={{ color: "var(--primary)" }} />
            <h1 style={{ margin: 0, fontSize: "1.15rem" }}>แฟลชการ์ดระบบจำระยะยาว ({FLASHCARDS.length} ใบ)</h1>
          </div>
          <div className="chip-row">
            <span className="badge badge-success">จำแม่น {stats.mastered}</span>
            <span className="badge badge-gold">ลังเล {stats.unsure}</span>
            <span className="badge badge-danger">ลืมสนิท {stats.forgot}</span>
            <span className="badge badge-neutral">ยังไม่ดู {stats.unseen}</span>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center", justifyContent: "space-between" }}>
          <div className="chip-row">
            <button
              type="button"
              className={`chip ${filterMode === "queue" ? "active" : ""}`}
              onClick={() => {
                setFilterMode("queue");
                setCardIdx(0);
                setFlipped(false);
              }}
            >
              คิววนทวนอัตโนมัติ (ลืม + ลังเลก่อน)
            </button>
            <button
              type="button"
              className={`chip ${filterMode === "all" ? "active" : ""}`}
              onClick={() => {
                setFilterMode("all");
                setCardIdx(0);
                setFlipped(false);
              }}
            >
              ทั้งหมด {FLASHCARDS.length} ใบ
            </button>
          </div>
          <select
            aria-label="กรองแฟลชการ์ดตามบท"
            className="text-input"
            style={{ width: "auto", padding: "0.42rem 0.72rem", fontSize: "0.84rem" }}
            value={typeof filterMode === "number" ? String(filterMode) : ""}
            onChange={(e) => {
              const v = e.target.value;
              setFilterMode(v ? Number(v) : "queue");
              setCardIdx(0);
              setFlipped(false);
            }}
          >
            <option value="">เลือกดูเฉพาะบท...</option>
            {STUDY_MODULES.map((m) => (
              <option key={m.id} value={m.id}>
                บทที่ {m.id}: {m.shortTitle}
              </option>
            ))}
          </select>
        </div>
      </section>

      {card ? (
        <div className="stack-sm">
          <button type="button" className="flashcard-stage" onClick={() => setFlipped((f) => !f)}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", flexWrap: "wrap", gap: "0.4rem" }}>
              <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                <span className="badge badge-primary">
                  บทที่ {card.moduleId} · {card.tag}
                </span>
                {currentRating === "forgot" ? <span className="badge badge-danger">เคยลืมสนิท</span> : null}
                {currentRating === "unsure" ? <span className="badge badge-gold">เคยลังเล</span> : null}
                {currentRating === "mastered" ? <span className="badge badge-success">จำแม่นแล้ว</span> : null}
              </div>
              <span className="badge badge-neutral">
                {safeIdx + 1} / {deck.length} · {flipped ? "คำตอบ" : "แตะการ์ดเพื่อเฉลย"}
              </span>
            </div>

            <div className="reading-body" style={{ fontSize: flipped ? "1.05rem" : "1.18rem", fontWeight: flipped ? 500 : 700 }}>
              {flipped ? <HighlightText text={card.back} /> : card.front}
            </div>

            <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
              {flipped ? "ประเมินความจำของคุณด้านล่าง เพื่อให้ระบบจัดคิวทวนซ้ำอัตโนมัติ" : "ลองตอบในใจก่อนแตะพลิกดูเฉลย"}
            </div>
          </button>

          {/* 3-Level Spaced Repetition Controls */}
          <div className="grid-3">
            <button
              type="button"
              className="btn-secondary"
              style={{ borderColor: "var(--danger)", color: "var(--danger)", background: "var(--danger-soft)" }}
              onClick={() => handleRate("forgot")}
            >
              ลืมสนิท (วนถามซ้ำ)
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ borderColor: "var(--gold)", color: "var(--gold)", background: "var(--gold-soft)" }}
              onClick={() => handleRate("unsure")}
            >
              ลังเล (ทวนอีกรอบ)
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ background: "var(--success)" }}
              onClick={() => handleRate("mastered")}
            >
              จำแม่นแล้ว
            </button>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setFlipped(false);
                setCardIdx((i) => (i > 0 ? i - 1 : deck.length - 1));
              }}
            >
              ← ใบก่อนหน้า
            </button>
            <button type="button" className="btn-ghost" onClick={() => setFlipped((f) => !f)}>
              <RotateCcw size={14} />
              พลิกการ์ด
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setFlipped(false);
                setCardIdx((i) => (i + 1) % deck.length);
              }}
            >
              ข้ามไปใบถัดไป →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
