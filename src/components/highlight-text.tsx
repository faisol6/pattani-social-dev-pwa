"use client";

import { useState } from "react";

interface HighlightTextProps {
  text: string;
  activeRecall?: boolean;
  revealAll?: boolean;
}

function renderInlineFormatting(segment: string, keyPrefix: string) {
  const tokens = segment.split(/(\*\*[^*]+?\*\*|`[^`]+?`)/g);
  return tokens.map((tok, i) => {
    const key = `${keyPrefix}-${i}`;
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return <strong key={key}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code key={key} className="formula-chip">
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <span key={key}>{tok}</span>;
  });
}

/**
 * Renders ==highlighted keywords== as bold rose-tinted study pills,
 * **bold** as strong text, and `formulas` as clean inline formula chips.
 * When activeRecall is enabled, hides each ==keyword== behind a tap-to-reveal cloze pill!
 */
export function HighlightText({ text, activeRecall = false, revealAll = false }: HighlightTextProps) {
  const [revealedKeys, setRevealedKeys] = useState<Record<number, boolean>>({});
  const parts = text.split(/(==.+?==)/g);

  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("==") && part.endsWith("==")) {
          const inner = part.slice(2, -2).replace(/`([^`]+?)`/g, "$1").replace(/\*\*([^*]+?)\*\*/g, "$1");
          if (!activeRecall) {
            return (
              <mark key={idx} className="kw-hl">
                {inner}
              </mark>
            );
          }
          const isOpen = revealAll || Boolean(revealedKeys[idx]);
          return (
            <button
              key={idx}
              type="button"
              className={`kw-cloze ${isOpen ? "revealed" : ""}`}
              onClick={() =>
                setRevealedKeys((prev) => ({
                  ...prev,
                  [idx]: !prev[idx],
                }))
              }
              title={isOpen ? "แตะเพื่อซ่อน" : "แตะเพื่อเฉลยคำสำคัญ"}
            >
              {isOpen ? inner : "แตะเพื่อเฉลย"}
            </button>
          );
        }
        return <span key={idx}>{renderInlineFormatting(part, String(idx))}</span>;
      })}
    </>
  );
}
