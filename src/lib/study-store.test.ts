import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ESSAY_DECODER_PROTOCOL,
  ESSAY_FIVE_PATTERNS,
  ESSAY_POWER_PHRASES,
  ESSAY_PROMPTS,
  INTERVIEW_QAS,
} from "../data/essays-and-interview.ts";
import { DEFAULT_LIVE_FACTS, EXAM_ANNOUNCEMENT, INTERVIEW_CRITERIA } from "../data/exam-meta.ts";
import { FLASHCARDS } from "../data/flashcards.ts";
import { MEMORY_CHEAT_SHEET_CATEGORIES } from "../data/memory-cheat-sheet.ts";
import { STUDY_MODULES } from "../data/modules.ts";
import {
  QUIZ_QUESTIONS,
  buildBalancedMockQuestions,
  buildCustomMockQuestions,
  getCheatSheetDrillQuestions,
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

describe("Pattani Social Dev v5 Curriculum (12 Tiers), 600 Quizzes, 84 Flashcards & 8 Essays Bootcamp", () => {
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

  it("contains 600 valid multiple-choice questions (50 per module) with shuffle-proof explanations", () => {
    assert.equal(QUIZ_QUESTIONS.length, 600);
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
      assert.equal(count, 50, `Module ${modId} should have 50 questions`);
    }
  });

  it("passes strict anti-bias parity checks on q-*-26..35 (120 Qs) and q-*-36..50 (180 Qs)", () => {
    const v4News = QUIZ_QUESTIONS.filter((q) => {
      const n = Number(q.id.split("-")[2]);
      return n >= 26 && n <= 35;
    });
    assert.equal(v4News.length, 120);
    let v4AnyLong = 0;
    let v4AnyShort = 0;
    const v4Ci = [0, 0, 0, 0];
    for (const q of v4News) {
      assert.ok(q.drillCategory, `${q.id} must have drillCategory`);
      v4Ci[q.correctIndex] += 1;
      const lens = q.choices.map((c) => c.length);
      const cLen = lens[q.correctIndex];
      if (cLen === Math.max(...lens)) v4AnyLong += 1;
      if (cLen === Math.min(...lens)) v4AnyShort += 1;
    }
    assert.ok(v4AnyLong / v4News.length <= 0.38, `v4 anyLongestRate too high: ${v4AnyLong}/${v4News.length}`);
    assert.ok(v4AnyShort / v4News.length <= 0.38, `v4 anyShortestRate too high: ${v4AnyShort}/${v4News.length}`);
    for (const [idx, count] of v4Ci.entries()) {
      assert.ok(count >= 25 && count <= 35, `v4 correctIndex ${idx} imbalanced: ${count}`);
    }

    const v5News = QUIZ_QUESTIONS.filter((q) => Number(q.id.split("-")[2]) >= 36);
    assert.equal(v5News.length, 180);
    let v5AnyLong = 0;
    let v5AnyShort = 0;
    let v5StrictLong = 0;
    let v5StrictShort = 0;
    const v5Ci = [0, 0, 0, 0];
    for (const q of v5News) {
      assert.ok(q.drillCategory, `${q.id} must have drillCategory`);
      v5Ci[q.correctIndex] += 1;
      const lens = q.choices.map((c) => c.length);
      const cLen = lens[q.correctIndex];
      const maxL = Math.max(...lens);
      const minL = Math.min(...lens);
      if (cLen === maxL) v5AnyLong += 1;
      if (cLen === maxL && lens.filter((x) => x === maxL).length === 1) v5StrictLong += 1;
      if (cLen === minL) v5AnyShort += 1;
      if (cLen === minL && lens.filter((x) => x === minL).length === 1) v5StrictShort += 1;
    }
    assert.ok(v5AnyLong / v5News.length <= 0.38, `v5 anyLongestRate too high: ${v5AnyLong}/${v5News.length}`);
    assert.ok(v5AnyShort / v5News.length <= 0.38, `v5 anyShortestRate too high: ${v5AnyShort}/${v5News.length}`);
    assert.ok(v5StrictLong / v5News.length <= 0.28, `v5 strictLongestRate too high: ${v5StrictLong}/${v5News.length}`);
    assert.ok(v5StrictShort / v5News.length <= 0.28, `v5 strictShortestRate too high: ${v5StrictShort}/${v5News.length}`);
    for (const [idx, count] of v5Ci.entries()) {
      assert.ok(count >= 40 && count <= 50, `v5 correctIndex ${idx} imbalanced: ${count}`);
    }
  });

  it("supports getCheatSheetDrillQuestions with tiered ordering, 5 categories (incl. acronyms), and filters", () => {
    const allTagged = getCheatSheetDrillQuestions({ category: "all", tieredOrder: true });
    assert.ok(allTagged.length >= 360, `Expected >= 360 tagged questions, got ${allTagged.length}`);

    assert.ok(getCheatSheetDrillQuestions({ category: "years" }).length >= 35);
    assert.ok(getCheatSheetDrillQuestions({ category: "numbers" }).length >= 45);
    assert.ok(getCheatSheetDrillQuestions({ category: "sections" }).length >= 40);
    assert.ok(getCheatSheetDrillQuestions({ category: "agencies" }).length >= 40);
    assert.ok(getCheatSheetDrillQuestions({ category: "acronyms" }).length >= 48);

    const rank: Record<string, number> = { พื้นฐาน: 0, กลาง: 1, วิเคราะห์: 2 };
    for (let i = 1; i < allTagged.length; i += 1) {
      assert.ok(
        rank[allTagged[i].difficulty] >= rank[allTagged[i - 1].difficulty],
        "tieredOrder must sort พื้นฐาน -> กลาง -> วิเคราะห์",
      );
    }

    const filtered = getCheatSheetDrillQuestions({ category: "numbers", moduleIds: [8], tieredOrder: true });
    assert.ok(filtered.length >= 5);
    assert.ok(filtered.every((q) => q.drillCategory === "numbers" && q.moduleId === 8));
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

  it("contains 84 flashcards, 8 Bootcamp essays (5 patterns), 15 ICT-tailored interview QAs, 100-pt rubric, and 5-tab Memory Cheat Sheet", () => {
    assert.equal(FLASHCARDS.length, 84);
    assert.equal(ESSAY_PROMPTS.length, 8);
    assert.equal(ESSAY_FIVE_PATTERNS.length, 5);
    assert.equal(ESSAY_DECODER_PROTOCOL.length, 4);
    assert.ok(ESSAY_POWER_PHRASES.length >= 4);

    const patternSet = new Set(ESSAY_PROMPTS.map((e) => e.patternId));
    assert.deepEqual(
      Array.from(patternSet).sort(),
      ["case-study", "comparison", "memo", "policy", "project"],
    );
    for (const es of ESSAY_PROMPTS) {
      assert.ok(es.decoderSteps.length >= 3, `${es.id} should have decoderSteps`);
      assert.ok(es.starterTemplate.length > 20, `${es.id} should have starterTemplate`);
    }

    assert.equal(INTERVIEW_QAS.length, 15);
    const interviewSum = INTERVIEW_CRITERIA.reduce((sum, item) => sum + item.maxScore, 0);
    assert.equal(interviewSum, EXAM_ANNOUNCEMENT.interviewMaxScore);

    assert.equal(MEMORY_CHEAT_SHEET_CATEGORIES.length, 5);
    let totalCheatItems = 0;
    for (const cat of MEMORY_CHEAT_SHEET_CATEGORIES) {
      assert.ok(cat.items.length >= 5, `Cheat sheet category ${cat.id} should have at least 5 items`);
      totalCheatItems += cat.items.length;
      for (const item of cat.items) {
        assert.ok(item.body.includes("=="), `Cheat sheet item ${item.id} should support Active Recall highlights`);
      }
    }
    const acronymsCat = MEMORY_CHEAT_SHEET_CATEGORIES.find((c) => c.id === "acronyms");
    assert.ok(acronymsCat && acronymsCat.items.length >= 6, "acronyms category should have >= 6 items");
    assert.ok(totalCheatItems >= 34, `Expected >= 34 cheat sheet items, got ${totalCheatItems}`);
  });
});

describe("Study Store v5 Persistence, Highlights, Readiness & Verified Dec 2569 Legal Facts", () => {
  it("persists hideQuizChoices safely with default false and invalid-type fallback", () => {
    const initial = createDefaultProgress();
    assert.equal(initial.hideQuizChoices, false);

    const enabled = { ...initial, hideQuizChoices: true };
    const restored = parseProgressJson(JSON.stringify(enabled));
    assert.ok(restored);
    assert.equal(restored.hideQuizChoices, true);

    const fallback = parseProgressJson(JSON.stringify({ version: 2, hideQuizChoices: "yes" }));
    assert.ok(fallback);
    assert.equal(fallback.hideQuizChoices, false);
  });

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

  it("ships 3 full Rules Horror micro-episodes for ALL 12 modules and passes ALL Dec 2569 legal regressions", () => {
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

    // Verified legal regression checks (Modules 1-2, Flashcards, Live Fact Sheet)
    const q1 = QUIZ_QUESTIONS.find((q) => q.id === "q-1-1");
    assert.equal(q1?.choices[q1.correctIndex], "เลขาธิการ ก.พ.");

    const q8 = QUIZ_QUESTIONS.find((q) => q.id === "q-1-8");
    assert.ok(q8?.choices[q8.correctIndex].includes("5 โรค"));

    const q13 = QUIZ_QUESTIONS.find((q) => q.id === "q-1-13");
    assert.ok(q13?.question.includes("ข้อ 34"));
    assert.ok(q13?.explanation.includes("4 คน"));

    const q21 = QUIZ_QUESTIONS.find((q) => q.id === "q-1-21");
    assert.ok(q21?.explanation.includes("13 ม.ค. 2547"));
    assert.ok(!q21?.explanation.includes("27 ม.ค. 2547"));

    const q22 = QUIZ_QUESTIONS.find((q) => q.id === "q-1-22");
    assert.ok(q22?.choices[q22.correctIndex].includes("ข้อ 5 ผู้รักษาการ"));
    assert.ok(q22?.choices[q22.correctIndex].includes("ข้อ 34 คพร."));

    const q24 = QUIZ_QUESTIONS.find((q) => q.id === "q-2-4");
    assert.ok(q24?.question.includes("29 วรรคสอง"));
    assert.ok(!q24?.question.includes("27/1"));

    const q219 = QUIZ_QUESTIONS.find((q) => q.id === "q-2-19");
    assert.ok(q219?.choices[q219.correctIndex].includes("29 วรรคสอง"));
    assert.ok(!q219?.choices[q219.correctIndex].includes("27/1"));

    const q211 = QUIZ_QUESTIONS.find((q) => q.id === "q-2-11");
    assert.ok(q211?.question.includes("มาตรา 10"));

    const q95 = QUIZ_QUESTIONS.find((q) => q.id === "q-9-5");
    assert.ok(q95?.explanation.includes("30 วัน"));

    const fc1 = FLASHCARDS.find((c) => c.id === "fc-1-1");
    assert.ok(fc1?.back.includes("เลขาธิการ ก.พ."));
    assert.ok(fc1?.back.includes("ข้อ 5"));
    assert.ok(fc1?.back.includes("ข้อ 34"));

    const fc22 = FLASHCARDS.find((c) => c.id === "fc-2-2");
    assert.ok(fc22?.back.includes("29 วรรคสอง"));
    assert.ok(fc22?.back.includes("90 วัน"));
    assert.ok(fc22?.back.includes("2 ปี"));

    const fc27 = FLASHCARDS.find((c) => c.id === "fc-2-7");
    assert.ok(fc27?.back.includes("นายกฯ พ้นตำแหน่ง"));

    // Live Fact Sheet Dec 2569 checks
    assert.ok(DEFAULT_LIVE_FACTS.length >= 9);
    const wageFact = DEFAULT_LIVE_FACTS.find((f) => f.label.includes("ค่าจ้าง"));
    assert.ok(wageFact?.value.includes("337"));
    const debtFact = DEFAULT_LIVE_FACTS.find((f) => f.label.includes("หนี้ครัวเรือน"));
    assert.ok(debtFact?.value.includes("85.2%") && debtFact?.value.includes("16.43"));
    const facFact = DEFAULT_LIVE_FACTS.find((f) => f.id === "fact-facilitation-2569");
    assert.ok(facFact?.value.includes("4 ม.ค. 2570"));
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
