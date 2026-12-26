"use client";

import { AlertTriangle, BookOpen, Brain, Check, Eye, EyeOff, MapPin, RotateCcw } from "lucide-react";
import { useState } from "react";

import { HighlightText } from "@/components/highlight-text";
import type {
  StudyModule,
  VisualChartPoint,
  VisualDiagramCard,
  VisualNotePage,
  VisualStructureDiagram,
  VisualTreeKind,
  VisualTreeNode,
} from "@/types/study";

interface VisualNoteViewProps {
  module: StudyModule;
  note: VisualNotePage;
  activeRecall: boolean;
  revealAll: boolean;
  onSwitchToTextbook: () => void;
}

const CHART_COLORS = [
  "var(--visual-blue)",
  "var(--primary)",
  "var(--gold)",
  "var(--success)",
  "var(--danger)",
];

const KIND_META: Record<VisualTreeKind, { pill: string; badgeClass: string }> = {
  "org-tree": { pill: "🌳 ผังโครงสร้าง", badgeClass: "vtree-kind-org" },
  flow: { pill: "🔄 ผังลำดับขั้น", badgeClass: "vtree-kind-flow" },
  decision: { pill: "🔀 ผังตัดสินใจ", badgeClass: "vtree-kind-decision" },
};

function collectMaskableIds(node: VisualTreeNode): string[] {
  const ids: string[] = [];
  if (!node.keepVisible) {
    ids.push(node.id);
  }
  if (node.children) {
    for (const child of node.children) {
      ids.push(...collectMaskableIds(child));
    }
  }
  return ids;
}

function VisualTreeNodeItem({
  node,
  effectiveRecall,
  revealedIds,
  onToggleReveal,
}: {
  node: VisualTreeNode;
  effectiveRecall: boolean;
  revealedIds: Record<string, boolean>;
  onToggleReveal: (id: string) => void;
}) {
  const toneClass = `vtree-tone-${node.tone ?? "leaf"}`;
  const isMaskable = effectiveRecall && !node.keepVisible;
  const isRevealed = Boolean(revealedIds[node.id]);

  return (
    <div className="vtree-node-wrap">
      {isMaskable ? (
        <button
          type="button"
          className={`vtree-node vtree-node-btn ${toneClass} ${isRevealed ? "is-revealed" : "is-masked"}`}
          onClick={() => onToggleReveal(node.id)}
          aria-expanded={isRevealed}
        >
          <div className="vtree-node-top">
            {node.role ? <span className="vtree-role-pill">{node.role}</span> : null}
            {isRevealed ? (
              <span className="vtree-revealed-tag">
                <Check size={11} /> เฉลยแล้ว
              </span>
            ) : null}
          </div>
          {!isRevealed ? (
            <span className="vtree-masked-pill">
              <Eye size={13} /> แตะเพื่อเฉลยกิ่งนี้
            </span>
          ) : (
            <>
              <span className="vtree-label">
                <HighlightText text={node.label} activeRecall={false} />
              </span>
              {node.note ? (
                <span className="vtree-note">
                  <HighlightText text={node.note} activeRecall={false} />
                </span>
              ) : null}
            </>
          )}
        </button>
      ) : (
        <div className={`vtree-node ${toneClass}`}>
          {node.role ? <div className="vtree-role-pill">{node.role}</div> : null}
          <div className="vtree-label">
            <HighlightText text={node.label} activeRecall={false} />
          </div>
          {node.note ? (
            <div className="vtree-note">
              <HighlightText text={node.note} activeRecall={false} />
            </div>
          ) : null}
        </div>
      )}

      {node.children && node.children.length === 1 ? (
        <>
          <div className="vtree-arrow-down" aria-hidden="true">
            <span className="vtree-arrow-stem" />
            <span className="vtree-arrow-head">↓</span>
          </div>
          <VisualTreeNodeItem
            node={node.children[0]}
            effectiveRecall={effectiveRecall}
            revealedIds={revealedIds}
            onToggleReveal={onToggleReveal}
          />
        </>
      ) : null}

      {node.children && node.children.length > 1 ? (
        <div className="vtree-children-branch">
          {node.children.map((child) => (
            <div key={child.id} className="vtree-branch-item">
              <VisualTreeNodeItem
                node={child}
                effectiveRecall={effectiveRecall}
                revealedIds={revealedIds}
                onToggleReveal={onToggleReveal}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function VisualStructureCard({
  diagram,
  activeRecall,
  revealAll,
}: {
  diagram: VisualStructureDiagram;
  activeRecall: boolean;
  revealAll: boolean;
}) {
  const [localRecall, setLocalRecall] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const maskableIds = collectMaskableIds(diagram.root);
  const globalForcedRecall = activeRecall && !revealAll;
  const effectiveRecall = localRecall || globalForcedRecall;
  const revealedCount = maskableIds.filter((id) => revealedIds[id]).length;
  const allRevealed = maskableIds.length > 0 && revealedCount === maskableIds.length;
  const meta = KIND_META[diagram.kind];

  const handleToggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRevealAll = () => {
    const next: Record<string, boolean> = {};
    for (const id of maskableIds) next[id] = true;
    setRevealedIds(next);
  };

  const handleResetMask = () => {
    setRevealedIds({});
  };

  return (
    <article className="vtree-card">
      <div className="vtree-card-head">
        <div className="vtree-head-info">
          <div className="vtree-head-meta">
            <span className={`vtree-kind-pill ${meta.badgeClass}`}>{meta.pill}</span>
          </div>
          <h4 className="vtree-title">{diagram.title}</h4>
          {diagram.subtitle ? <p className="vtree-subtitle">{diagram.subtitle}</p> : null}
        </div>
        <div className="vtree-head-controls">
          {!effectiveRecall ? (
            <button
              type="button"
              className="vtree-ctrl-btn vtree-ctrl-primary"
              onClick={() => {
                setLocalRecall(true);
                setRevealedIds({});
              }}
            >
              <Brain size={14} /> 🧠 ปิดทายทีละกิ่ง
            </button>
          ) : (
            <>
              <span className="vtree-progress-chip">
                เฉลยแล้ว {revealedCount}/{maskableIds.length}
              </span>
              {!allRevealed ? (
                <button type="button" className="vtree-ctrl-btn" onClick={handleRevealAll}>
                  <Eye size={13} /> เฉลยทั้งหมด
                </button>
              ) : (
                <button type="button" className="vtree-ctrl-btn" onClick={handleResetMask}>
                  <RotateCcw size={13} /> ซ่อนทายใหม่
                </button>
              )}
              {localRecall && !globalForcedRecall ? (
                <button
                  type="button"
                  className="vtree-ctrl-btn"
                  onClick={() => {
                    setLocalRecall(false);
                    setRevealedIds({});
                  }}
                >
                  <EyeOff size={13} /> ปิดโหมดทาย
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>

      {effectiveRecall && !allRevealed ? (
        <div className="vtree-hint-strip">
          <Eye size={13} /> แตะทีละกล่องจากบนลงล่างเพื่อเปิดเฉลย (โครงตำแหน่งยังอยู่ช่วยจำ!)
        </div>
      ) : null}

      <div className="vtree-body">
        <VisualTreeNodeItem
          node={diagram.root}
          effectiveRecall={effectiveRecall}
          revealedIds={revealedIds}
          onToggleReveal={handleToggleReveal}
        />
      </div>
    </article>
  );
}

function DiagramGrid({
  cards,
  activeRecall,
  revealAll,
}: {
  cards: VisualDiagramCard[];
  activeRecall: boolean;
  revealAll: boolean;
}) {
  const colsClass =
    cards.length === 7
      ? "visual-card-grid visual-card-grid-7"
      : cards.length === 6
        ? "visual-card-grid visual-card-grid-3"
        : cards.length === 5
          ? "visual-card-grid visual-card-grid-3"
          : "visual-card-grid";

  return (
    <div className={colsClass}>
      {cards.map((card, idx) => (
        <div key={idx} className="visual-subcard">
          <div className="visual-subcard-head">
            <span className="visual-subcard-title">{card.badge}</span>
            {card.subtitle ? <span className="visual-subcard-sub">{card.subtitle}</span> : null}
          </div>
          <ul className="visual-bullet-list">
            {card.bullets.map((bullet, bIdx) => (
              <li key={bIdx}>
                <HighlightText text={bullet} activeRecall={activeRecall} revealAll={revealAll} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function VisualGraph({
  kind,
  points,
  xAxisLabel,
  yAxisLabel,
  activeRecall,
  revealAll,
}: {
  kind: "bar" | "ladder";
  points: VisualChartPoint[];
  xAxisLabel: string;
  yAxisLabel: string;
  activeRecall: boolean;
  revealAll: boolean;
}) {
  const [revealedIdx, setRevealedIdx] = useState<Record<number, boolean>>({});
  const maxVal = Math.max(...points.map((p) => p.value), 1);

  const svgWidth = 680;
  const svgHeight = 210;
  const padLeft = 52;
  const padRight = 28;
  const padTop = 36;
  const padBottom = 56;
  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;
  const baselineY = padTop + chartH;

  const togglePoint = (idx: number) => {
    if (!activeRecall || revealAll) return;
    setRevealedIdx((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const getDisplayText = (pt: VisualChartPoint, idx: number) => {
    if (!activeRecall || revealAll || revealedIdx[idx]) return pt.displayValue;
    return "???";
  };

  const stepW = chartW / Math.max(points.length, 1);

  return (
    <div className="visual-graph-wrap">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="visual-graph-svg"
        role="img"
        aria-label={`กราฟสรุป ${xAxisLabel}`}
      >
        {/* Subtle horizontal guide line */}
        <line
          x1={padLeft}
          y1={padTop + chartH * 0.5}
          x2={svgWidth - padRight}
          y2={padTop + chartH * 0.5}
          stroke="var(--border)"
          strokeDasharray="4 4"
          strokeWidth={1}
        />
        {/* Axes */}
        <line x1={padLeft} y1={padTop - 8} x2={padLeft} y2={baselineY} stroke="var(--border-strong)" strokeWidth={2} />
        <line x1={padLeft} y1={baselineY} x2={svgWidth - padRight} y2={baselineY} stroke="var(--border-strong)" strokeWidth={2} />

        <text x={padLeft - 6} y={padTop - 16} fontSize={12} fill="var(--ink-muted)" textAnchor="start">
          {yAxisLabel}
        </text>
        <text x={svgWidth - padRight} y={svgHeight - 6} fontSize={12} fill="var(--ink-muted)" textAnchor="end">
          {xAxisLabel} →
        </text>

        {kind === "bar" ? (
          points.map((pt, idx) => {
            const barW = Math.min(72, stepW * 0.62);
            const cx = padLeft + stepW * idx + stepW / 2;
            const barH = Math.max(14, (pt.value / maxVal) * (chartH - 6));
            const y = baselineY - barH;
            const color = CHART_COLORS[idx % CHART_COLORS.length];
            const isMasked = activeRecall && !revealAll && !revealedIdx[idx];
            return (
              <g
                key={idx}
                onClick={() => togglePoint(idx)}
                style={{ cursor: activeRecall && !revealAll ? "pointer" : "default" }}
              >
                <rect x={cx - barW / 2} y={y} width={barW} height={barH} rx={6} fill={color} fillOpacity={0.9} />
                {isMasked ? (
                  <rect x={cx - 24} y={y - 23} width={48} height={18} rx={5} fill="var(--danger)" />
                ) : null}
                <text
                  x={cx}
                  y={y - 9}
                  fontSize={13}
                  fontWeight={700}
                  fill={isMasked ? "#ffffff" : "var(--danger)"}
                  textAnchor="middle"
                >
                  {getDisplayText(pt, idx)}
                </text>
                <text x={cx} y={baselineY + 18} fontSize={12} fontWeight={600} fill="var(--ink)" textAnchor="middle">
                  {pt.label}
                </text>
                {pt.sublabel ? (
                  <text x={cx} y={baselineY + 34} fontSize={11} fill="var(--ink-muted)" textAnchor="middle">
                    {pt.sublabel}
                  </text>
                ) : null}
              </g>
            );
          })
        ) : (
          <>
            <polyline
              fill="none"
              stroke="var(--danger)"
              strokeWidth={3}
              strokeDasharray="6 4"
              strokeOpacity={0.75}
              points={points
                .map((pt, idx) => {
                  const cx = padLeft + stepW * idx + stepW / 2;
                  const cy = baselineY - Math.max(20, (pt.value / maxVal) * (chartH - 12));
                  return `${cx},${cy}`;
                })
                .join(" ")}
            />
            {points.map((pt, idx) => {
              const cx = padLeft + stepW * idx + stepW / 2;
              const cy = baselineY - Math.max(20, (pt.value / maxVal) * (chartH - 12));
              const color = CHART_COLORS[idx % CHART_COLORS.length];
              const isMasked = activeRecall && !revealAll && !revealedIdx[idx];
              return (
                <g
                  key={idx}
                  onClick={() => togglePoint(idx)}
                  style={{ cursor: activeRecall && !revealAll ? "pointer" : "default" }}
                >
                  <line x1={cx} y1={cy} x2={cx} y2={baselineY} stroke="var(--border)" strokeDasharray="3 3" strokeWidth={1.2} />
                  <circle cx={cx} cy={cy} r={8} fill={color} stroke="var(--surface)" strokeWidth={2} />
                  {isMasked ? (
                    <rect x={cx - 26} y={cy - 28} width={52} height={18} rx={5} fill="var(--danger)" />
                  ) : null}
                  <text
                    x={cx}
                    y={cy - 14}
                    fontSize={13}
                    fontWeight={700}
                    fill={isMasked ? "#ffffff" : "var(--danger)"}
                    textAnchor="middle"
                  >
                    {getDisplayText(pt, idx)}
                  </text>
                  <text x={cx} y={baselineY + 18} fontSize={12} fontWeight={600} fill="var(--ink)" textAnchor="middle">
                    {pt.label}
                  </text>
                  {pt.sublabel ? (
                    <text x={cx} y={baselineY + 34} fontSize={11} fill="var(--ink-muted)" textAnchor="middle">
                      {pt.sublabel}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </>
        )}
      </svg>
      {activeRecall && !revealAll ? (
        <div className="visual-graph-hint">
          <Eye size={13} /> แตะที่จุดหรือแท่งกราฟเพื่อเปิดเฉลยตัวเลขสีแดงทีละจุด
        </div>
      ) : null}
    </div>
  );
}

export function VisualNoteView({
  module,
  note,
  activeRecall,
  revealAll,
  onSwitchToTextbook,
}: VisualNoteViewProps) {
  return (
    <div className="visual-note-view stack-md">
      {/* Notebook Header */}
      <section className="visual-sheet stack-md">
        <div className="visual-sheet-header">
          <div style={{ flex: 1, minWidth: "220px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem", marginBottom: "0.35rem" }}>
              <span className="visual-page-pill">📒 โน้ตภาพ 1 หน้า · บทที่ {module.id}</span>
              <span className="visual-legend-strip">
                <span><i className="dot-black" /> โครงหลัก</span>
                <span><i className="dot-red" /> ตัวเลข/กับดัก</span>
                <span><i className="dot-blue" /> เคสจริง</span>
              </span>
            </div>
            <h2 className="visual-tagline">
              <HighlightText text={note.tagline} activeRecall={activeRecall} revealAll={revealAll} />
            </h2>
          </div>

          <div className="visual-meta-right">
            <div>
              <HighlightText text={note.metaRightTop} activeRecall={activeRecall} revealAll={revealAll} />
            </div>
            <div className="visual-meta-sub">
              <HighlightText text={note.metaRightBottom} activeRecall={activeRecall} revealAll={revealAll} />
            </div>
            <button type="button" className="btn-ghost visual-textbook-link" onClick={onSwitchToTextbook}>
              <BookOpen size={13} /> อ่านตำราเต็ม (ไม่ตัดทอน)
            </button>
          </div>
        </div>

        {/* GOODNOTES STRUCTURE / FLOW / DECISION DIAGRAMS */}
        {note.structureDiagrams && note.structureDiagrams.length > 0 ? (
          <div className="visual-section stack-sm">
            <div className="vtree-section-head-wrap">
              <div className="visual-section-head">
                <span className="visual-step-dot vtree-step-pill">ผัง</span>
                <h3 className="visual-section-title">ผังโครงสร้าง &amp; ลำดับความเชื่อมโยง (GoodNotes Mode)</h3>
              </div>
              <span className="vtree-legend">
                <span><i className="dot-blue" /> หัวข้อ/ตำแหน่ง</span>
                <span><i className="dot-green" /> หน่วย/กิ่งย่อย</span>
                <span><i className="dot-red" /> ตัวเลข/กับดัก</span>
              </span>
            </div>
            <div className="vtree-list">
              {note.structureDiagrams.map((diagram) => (
                <VisualStructureCard
                  key={`${diagram.id}-${activeRecall}-${revealAll}`}
                  diagram={diagram}
                  activeRecall={activeRecall}
                  revealAll={revealAll}
                />
              ))}
            </div>
          </div>
        ) : null}

        {/* SECTION 1: DIAGRAM */}
        <div className="visual-section stack-sm">
          <div className="visual-section-head">
            <span className="visual-step-dot">1</span>
            <h3 className="visual-section-title">{note.diagramTitle}</h3>
          </div>
          <DiagramGrid cards={note.diagramCards} activeRecall={activeRecall} revealAll={revealAll} />
        </div>

        {/* OPTIONAL SECONDARY DIAGRAM */}
        {note.secondaryDiagramCards && note.secondaryDiagramCards.length > 0 ? (
          <div className="visual-section stack-sm">
            <div className="visual-section-head">
              <span className="visual-step-dot">1B</span>
              <h3 className="visual-section-title">
                <HighlightText
                  text={note.secondaryDiagramTitle ?? "ผังสรุปเชื่อมโยง"}
                  activeRecall={activeRecall}
                  revealAll={revealAll}
                />
              </h3>
            </div>
            <DiagramGrid cards={note.secondaryDiagramCards} activeRecall={activeRecall} revealAll={revealAll} />
          </div>
        ) : null}

        {/* SECTION 2: GRAPH */}
        <div className="visual-section stack-sm">
          <div className="visual-section-head">
            <span className="visual-step-dot">2</span>
            <h3 className="visual-section-title">{note.graphTitle}</h3>
          </div>
          <VisualGraph
            key={`${module.id}-${activeRecall}-${revealAll}`}
            kind={note.graphKind}
            points={note.graphPoints}
            xAxisLabel={note.graphXAxisLabel}
            yAxisLabel={note.graphYAxisLabel}
            activeRecall={activeRecall}
            revealAll={revealAll}
          />
        </div>

        {/* SECTION 3: REAL-LIFE PATTANI EXAMPLE */}
        <div className="visual-section stack-sm">
          <div className="visual-section-head">
            <span className="visual-step-dot">3</span>
            <h3 className="visual-section-title">ตัวอย่างจริง (1 เรื่องเดียว จำติดหัวทั้งบท)</h3>
          </div>
          <div className="visual-example-box">
            <div className="visual-example-title">
              <MapPin size={15} />
              <span>{note.exampleTitle}</span>
            </div>
            <ul className="visual-bullet-list">
              {note.exampleBullets.map((b, idx) => (
                <li key={idx}>
                  <HighlightText text={b} activeRecall={activeRecall} revealAll={revealAll} />
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* TRAP ONE-LINER */}
        <div className="visual-trap-strip">
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: "0.1rem" }} />
          <span>
            <strong>กับดักห้ามพลาด:</strong>{" "}
            <HighlightText text={note.trapOneLiner} activeRecall={activeRecall} revealAll={revealAll} />
          </span>
        </div>
      </section>
    </div>
  );
}
