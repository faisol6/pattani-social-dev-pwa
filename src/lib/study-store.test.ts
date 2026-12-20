import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ESSAY_PROMPTS, INTERVIEW_QAS } from "../data/essays-and-interview.ts";
import { DEFAULT_LIVE_FACTS, EXAM_ANNOUNCEMENT, INTERVIEW_CRITERIA } from "../data/exam-meta.ts";
import { FLASHCARDS } from "../data/flashcards.ts";
import { STUDY_MODULES } from "../data/modules.ts";
import { QUIZ_QUESTIONS, buildBalancedMockQuestions } from "../data/questions.ts";
import {
  computeReadinessMetrics,
  createDefaultProgress,
  parseProgressJson,
  searchAllContent,
  stripHighlightMarkers,
} from "./study-store.ts";

describe("Pattani Social Dev v2 Curriculum (12 Tiers), 120 Quizzes & 72 Flashcards", () => {
  it("contains all 12 Tier S/A/B modules with 5 teaching sections and keyword highlights", () => {
    assert.equal(STUDY_MODULES.length, 12);
    assert.deepEqual(
      STUDY_MODULES.map((m) => m.id),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    );
    assert.equal(STUDY_MODULES.filter((m) => m.tier === "S").length, 4);
    assert.equal(STUDY_MODULES.filter((m) => m.tier === "A").length, 6);
    assert.equal(STUDY_MODULES.filter((m) => m.tier === "B").length, 2);

    for (const mod of STUDY_MODULES) {
      assert.ok(mod.quick30s.length >= 3, `Module ${mod.id} should have 30s summary`);
      assert.ok(mod.quick30s.some((s) => s.includes("==")), `Module ${mod.id} should contain ==highlights==`);
      assert.ok(mod.memoryTricks.length >= 2);
      assert.ok(mod.examTraps.length >= 2);
      assert.ok(mod.pattaniContext.length > 20);
    }
  });

  it("contains 120 valid multiple-choice questions (10 per module)", () => {
    assert.equal(QUIZ_QUESTIONS.length, 120);
    const ids = new Set<string>();
    for (const q of QUIZ_QUESTIONS) {
      assert.ok(!ids.has(q.id), `Duplicate question id ${q.id}`);
      ids.add(q.id);
      assert.equal(q.choices.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
      assert.ok(q.explanation.length > 15);
    }
    for (let modId = 1; modId <= 12; modId += 1) {
      const count = QUIZ_QUESTIONS.filter((q) => q.moduleId === modId).length;
      assert.equal(count, 10, `Module ${modId} should have 10 questions`);
    }
  });

  it("generates balanced 100-question mock exam covering all 12 modules", () => {
    const mock100 = buildBalancedMockQuestions(100, 2569);
    assert.equal(mock100.length, 100);
    const uniqueMods = new Set(mock100.map((q) => q.moduleId));
    assert.equal(uniqueMods.size, 12);
  });

  it("contains 72 flashcards, 4+ timed essays, 15 ICT-tailored interview QAs, and 100-pt rubric", () => {
    assert.equal(FLASHCARDS.length, 72);
    assert.ok(ESSAY_PROMPTS.length >= 4);
    assert.equal(INTERVIEW_QAS.length, 15);
    assert.ok(DEFAULT_LIVE_FACTS.length >= 8);
    const interviewSum = INTERVIEW_CRITERIA.reduce((sum, item) => sum + item.maxScore, 0);
    assert.equal(interviewSum, EXAM_ANNOUNCEMENT.interviewMaxScore);
  });
});

describe("Study Store v2 Persistence, Highlights, Readiness & Search", () => {
  it("strips ==keyword== markers cleanly for TTS and search", () => {
    assert.equal(stripHighlightMarkers("อายุ ==ไม่ต่ำกว่า 18 ปี== และ ==ไม่เกิน 4 ปี=="), "อายุ ไม่ต่ำกว่า 18 ปี และ ไม่เกิน 4 ปี");
  });

  it("parses v2 progress and migrates v1 masteredFlashcardIds safely", () => {
    const v1Sample = JSON.stringify({
      version: 1,
      completedModuleIds: [1, 3],
      masteredFlashcardIds: ["fc-1-1", "fc-3-1"],
      theme: "sepia",
    });
    const migrated = parseProgressJson(v1Sample);
    assert.ok(migrated);
    assert.equal(migrated.flashcardRatings["fc-1-1"], "mastered");
    assert.equal(migrated.theme, "sepia");
  });

  it("computes spaced flashcard stats and searches across all 12 modules", () => {
    const state = createDefaultProgress();
    state.flashcardRatings = { "fc-1-1": "mastered", "fc-1-2": "unsure", "fc-1-3": "forgot" };
    const metrics = computeReadinessMetrics(state);
    assert.equal(metrics.flashcardsMastered, 1);
    assert.equal(metrics.flashcardsUnsure, 1);
    assert.equal(metrics.flashcardsForgot, 1);

    assert.ok(searchAllContent("PDPA").length >= 2);
    assert.ok(searchAllContent("เศวต").length >= 2);
    assert.ok(searchAllContent("Transect Walk").length >= 2);
  });
});
