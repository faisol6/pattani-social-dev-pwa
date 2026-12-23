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

describe("Pattani Social Dev v4 Curriculum (12 Tiers), 420 Quizzes, 84 Flashcards & 8 Essays Bootcamp", () => {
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

  it("contains 420 valid multiple-choice questions (35 per module) with shuffle-proof explanations", () => {
    assert.equal(QUIZ_QUESTIONS.length, 420);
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
      assert.equal(count, 35, `Module ${modId} should have 35 questions`);
    }
  });

  it("passes strict anti-bias parity checks on the 120 new Cheat-Sheet Drill questions (q-*-26..35)", () => {
    const news = QUIZ_QUESTIONS.filter((q) => Number(q.id.split("-")[2]) >= 26);
    assert.equal(news.length, 120);
    let anyLongest = 0;
    let anyShortest = 0;
    const ciCounts = [0, 0, 0, 0];
    for (const q of news) {
      assert.ok(q.drillCategory, `${q.id} must have drillCategory`);
      ciCounts[q.correctIndex] += 1;
      const lens = q.choices.map((c) => c.length);
      const cLen = lens[q.correctIndex];
      if (cLen === Math.max(...lens)) anyLongest += 1;
      if (cLen === Math.min(...lens)) anyShortest += 1;
    }
    assert.ok(anyLongest / news.length <= 0.38, `anyLongestRate too high: ${anyLongest}/${news.length}`);
    assert.ok(anyShortest / news.length <= 0.38, `anyShortestRate too high: ${anyShortest}/${news.length}`);
    for (const [idx, count] of ciCounts.entries()) {
      assert.ok(count >= 25 && count <= 35, `correctIndex ${idx} imbalanced: ${count}`);
    }
  });

  it("supports getCheatSheetDrillQuestions with tiered ordering and filters", () => {
    const allTagged = getCheatSheetDrillQuestions({ category: "all", tieredOrder: true });
    assert.ok(allTagged.length >= 160, `Expected >= 160 tagged questions, got ${allTagged.length}`);

    assert.ok(getCheatSheetDrillQuestions({ category: "years" }).length >= 35);
    assert.ok(getCheatSheetDrillQuestions({ category: "numbers" }).length >= 45);
    assert.ok(getCheatSheetDrillQuestions({ category: "sections" }).length >= 40);
    assert.ok(getCheatSheetDrillQuestions({ category: "agencies" }).length >= 40);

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

  it("contains 84 flashcards, 8 Bootcamp essays (5 patterns), 15 ICT-tailored interview QAs, 100-pt rubric, and 4-tab Memory Cheat Sheet", () => {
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

describe("Study Store v4 Persistence, Highlights, Readiness & Verified Dec 2569 Legal Facts", () => {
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
