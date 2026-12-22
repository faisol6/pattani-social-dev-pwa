import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ESSAY_PROMPTS, INTERVIEW_QAS } from "../data/essays-and-interview.ts";
import { DEFAULT_LIVE_FACTS, EXAM_ANNOUNCEMENT, INTERVIEW_CRITERIA } from "../data/exam-meta.ts";
import { FLASHCARDS } from "../data/flashcards.ts";
import { MEMORY_CHEAT_SHEET_CATEGORIES } from "../data/memory-cheat-sheet.ts";
import { STUDY_MODULES } from "../data/modules.ts";
import {
  QUIZ_QUESTIONS,
  buildBalancedMockQuestions,
  buildCustomMockQuestions,
  shuffleQuestionChoices,
} from "../data/questions.ts";
import {
  computeReadinessMetrics,
  createDefaultProgress,
  getEffectiveReadingMode,
  parseProgressJson,
  searchAllContent,
  setGlobalReadingMode,
  setModuleReadingMode,
  stripHighlightMarkers,
  toggleModuleReadingMode,
} from "./study-store.ts";

describe("Pattani Social Dev v3 Curriculum (12 Tiers), 300 Quizzes, 84 Flashcards & 5 Essays", () => {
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

  it("contains 300 valid multiple-choice questions (25 per module) with shuffle-proof explanations", () => {
    assert.equal(QUIZ_QUESTIONS.length, 300);
    const ids = new Set<string>();
    const letterRefPattern = /ข้อ [กขคง]\.|ช้อยส์ [กขคง]|ตัวเลือก [กขคง]/;
    for (const q of QUIZ_QUESTIONS) {
      assert.ok(!ids.has(q.id), `Duplicate question id ${q.id}`);
      ids.add(q.id);
      assert.equal(q.choices.length, 4);
      assert.equal(new Set(q.choices).size, 4, `Question ${q.id} should have 4 unique choices`);
      assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
      assert.ok(q.explanation.length > 15);
      assert.ok(!letterRefPattern.test(q.explanation), `Question ${q.id} explanation must be shuffle-proof`);
    }
    for (let modId = 1; modId <= 12; modId += 1) {
      const count = QUIZ_QUESTIONS.filter((q) => q.moduleId === modId).length;
      assert.equal(count, 25, `Module ${modId} should have 25 questions`);
    }
  });

  it("generates balanced 100-question mock exam and custom chapter-filtered mock exams with choice shuffling", () => {
    const mock100 = buildBalancedMockQuestions(100, 2569);
    assert.equal(mock100.length, 100);
    const uniqueMods = new Set(mock100.map((q) => q.moduleId));
    assert.equal(uniqueMods.size, 12);

    const custom = buildCustomMockQuestions({
      moduleIds: [1, 2],
      difficulties: ["กลาง", "วิเคราะห์"],
      count: 25,
      shuffleChoices: true,
      seed: 12345,
    });
    assert.ok(custom.length > 0 && custom.length <= 25);
    for (const q of custom) {
      assert.ok(q.moduleId === 1 || q.moduleId === 2);
      assert.ok(q.difficulty === "กลาง" || q.difficulty === "วิเคราะห์");
      const original = QUIZ_QUESTIONS.find((item) => item.id === q.id);
      assert.ok(original);
      assert.equal(q.choices[q.correctIndex], original.choices[original.correctIndex]);
    }

    const qSample = QUIZ_QUESTIONS[0];
    const shuffled = shuffleQuestionChoices(qSample, () => 0.1);
    assert.equal(shuffled.choices[shuffled.correctIndex], qSample.choices[qSample.correctIndex]);
    assert.equal(new Set(shuffled.choices).size, 4);
  });

  it("contains 84 flashcards, 5 timed essays, 15 ICT-tailored interview QAs, 100-pt rubric, and 4-tab Memory Cheat Sheet", () => {
    assert.equal(FLASHCARDS.length, 84);
    assert.equal(ESSAY_PROMPTS.length, 5);
    assert.equal(INTERVIEW_QAS.length, 15);
    assert.ok(DEFAULT_LIVE_FACTS.length >= 8);
    const interviewSum = INTERVIEW_CRITERIA.reduce((sum, item) => sum + item.maxScore, 0);
    assert.equal(interviewSum, EXAM_ANNOUNCEMENT.interviewMaxScore);

    assert.equal(MEMORY_CHEAT_SHEET_CATEGORIES.length, 4);
    let totalCheatItems = 0;
    for (const cat of MEMORY_CHEAT_SHEET_CATEGORIES) {
      assert.ok(cat.items.length >= 5, `Cheat sheet category ${cat.id} should have at least 5 items`);
      totalCheatItems += cat.items.length;
      for (const item of cat.items) {
        assert.ok(item.body.includes("=="), `Cheat sheet item ${item.id} should support Active Recall highlights`);
      }
    }
    assert.ok(totalCheatItems >= 28, `Expected >= 28 cheat sheet items, got ${totalCheatItems}`);
  });
});

describe("Study Store v3 Persistence, Highlights, Readiness & Search", () => {
  it("strips ==keyword== markers cleanly for search", () => {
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

  it("computes spaced flashcard stats and searches across all 12 modules including Top-1 gaps", () => {
    const state = createDefaultProgress();
    state.flashcardRatings = { "fc-1-1": "mastered", "fc-1-2": "unsure", "fc-1-3": "forgot" };
    const metrics = computeReadinessMetrics(state);
    assert.equal(metrics.flashcardsMastered, 1);
    assert.equal(metrics.flashcardsUnsure, 1);
    assert.equal(metrics.flashcardsForgot, 1);

    assert.ok(searchAllContent("PDPA").length >= 2);
    assert.ok(searchAllContent("เศวต").length >= 2);
    assert.ok(searchAllContent("Transect Walk").length >= 2);
    assert.ok(searchAllContent("AIC").length >= 2);
    assert.ok(searchAllContent("วิชาชีพสังคมสงเคราะห์").length >= 2);
    assert.ok(searchAllContent("17,500").length >= 2);
    assert.ok(searchAllContent("รายงานการประชุม").length >= 2);
  });

  it("supports Rules Horror Mode global/per-module toggles and JSON persistence", () => {
    const initial = createDefaultProgress();
    assert.equal(initial.readingMode, "textbook");
    assert.equal(getEffectiveReadingMode(initial, 1), "textbook");

    const toggledM1 = toggleModuleReadingMode(initial, 1);
    assert.equal(getEffectiveReadingMode(toggledM1, 1), "horror");
    assert.equal(getEffectiveReadingMode(toggledM1, 2), "textbook");

    const globalHorror = setGlobalReadingMode(toggledM1, "horror");
    assert.equal(globalHorror.readingMode, "horror");
    assert.equal(getEffectiveReadingMode(globalHorror, 3), "horror");

    const toggledM3Back = toggleModuleReadingMode(globalHorror, 3);
    assert.equal(getEffectiveReadingMode(toggledM3Back, 3), "textbook");
    assert.equal(getEffectiveReadingMode(toggledM3Back, 1), "horror");

    const restored = parseProgressJson(JSON.stringify(toggledM3Back));
    assert.ok(restored);
    assert.equal(restored.readingMode, "horror");
    assert.equal(restored.moduleReadingModes[3], "textbook");
    assert.equal(getEffectiveReadingMode(restored, 3), "textbook");
    assert.equal(getEffectiveReadingMode(restored, 2), "horror");
  });

  it("ships 3 full Rules Horror micro-episodes for ALL 12 modules (1-12) and verified legal facts", () => {
    for (let modId = 1; modId <= 12; modId += 1) {
      const mod = STUDY_MODULES.find((m) => m.id === modId);
      assert.ok(mod?.horrorEpisodes, `Module ${modId} should have horrorEpisodes`);
      assert.equal(mod.horrorEpisodes.length, 3, `Module ${modId} should have 3 micro-episodes`);
      for (const ep of mod.horrorEpisodes) {
        assert.ok(ep.paragraphs.length >= 3, `${ep.id} should have narrative paragraphs`);
        assert.ok(ep.paragraphs.some((p) => p.includes("==")), `${ep.id} should support Active Recall highlights`);
        assert.ok(ep.coverageItems.length >= 3, `${ep.id} should include coverage badges`);
        for (const para of ep.paragraphs) {
          assert.ok(!/^\s*[1-9]\.\s/.test(para), `${ep.id} must not use numbered textbook lists`);
        }
      }
    }

    const q1 = QUIZ_QUESTIONS.find((q) => q.id === "q-1-1");
    assert.ok(q1);
    assert.equal(q1.choices[q1.correctIndex], "นายกรัฐมนตรี");

    const q8 = QUIZ_QUESTIONS.find((q) => q.id === "q-1-8");
    assert.ok(q8);
    assert.ok(q8.choices[q8.correctIndex].includes("5 โรค"));

    const fc1 = FLASHCARDS.find((c) => c.id === "fc-1-1");
    assert.ok(fc1?.back.includes("นายกรัฐมนตรี"));

    const q95 = QUIZ_QUESTIONS.find((q) => q.id === "q-9-5");
    assert.ok(q95?.explanation.includes("30 วัน"));
  });

  it("ships 1-page Visual Notes for ALL 12 modules (1-12) and persists visual reading mode", () => {
    for (let modId = 1; modId <= 12; modId += 1) {
      const mod = STUDY_MODULES.find((m) => m.id === modId);
      assert.ok(mod?.visualNote, `Module ${modId} should have visualNote`);
      const vn = mod.visualNote;
      assert.equal(vn.moduleId, modId);
      assert.ok(vn.diagramCards.length >= 4, `Module ${modId} visualNote needs >= 4 diagram cards`);
      assert.ok(vn.graphPoints.length >= 4, `Module ${modId} visualNote needs >= 4 graph points`);
      assert.ok(vn.exampleBullets.length >= 2, `Module ${modId} visualNote needs >= 2 example bullets`);
      assert.ok(
        vn.diagramCards.some((c) => c.bullets.some((b) => b.includes("=="))),
        `Module ${modId} visualNote should support ==highlights==`,
      );
    }

    const base = createDefaultProgress();
    const globalVisual = setGlobalReadingMode(base, "visual");
    assert.equal(globalVisual.readingMode, "visual");
    assert.equal(getEffectiveReadingMode(globalVisual, 5), "visual");

    const m2Visual = setModuleReadingMode(base, 2, "visual");
    assert.equal(getEffectiveReadingMode(m2Visual, 2), "visual");
    assert.equal(getEffectiveReadingMode(m2Visual, 1), "textbook");

    const restored = parseProgressJson(JSON.stringify(m2Visual));
    assert.ok(restored);
    assert.equal(getEffectiveReadingMode(restored, 2), "visual");
    assert.equal(getEffectiveReadingMode(restored, 1), "textbook");
  });
});
