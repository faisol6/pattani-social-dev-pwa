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
  formatQuizResumeLabel,
  getEffectiveReadingMode,
  hasMeaningfulProgress,
  mergeProgressStates,
  parseProgressJson,
  searchAllContent,
  setGlobalReadingMode,
  setModuleReadingMode,
  stripHighlightMarkers,
  toggleModuleReadingMode,
} from "./study-store.ts";

describe("Pattani Social Dev v10 Curriculum (14 Modules / 13 Official Subjects), 790 Quizzes & 8 Essays Bootcamp", () => {
  it("contains all 14 Tier S/A/B modules with 5 teaching sections and keyword highlights", () => {
    assert.equal(STUDY_MODULES.length, 14);
    assert.deepEqual(
      STUDY_MODULES.map((m) => m.id),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    );
    assert.equal(STUDY_MODULES.filter((m) => m.tier === "S").length, 6);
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

  it("contains 790 valid multiple-choice questions across all 14 modules with shuffle-proof explanations", () => {
    assert.equal(QUIZ_QUESTIONS.length, 790);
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
    const expectedByModule: Record<number, number> = {
      1: 53, 2: 55, 3: 53, 4: 55, 5: 53, 6: 51, 7: 52,
      8: 50, 9: 53, 10: 52, 11: 53, 12: 50, 13: 80, 14: 80,
    };
    for (let modId = 1; modId <= 14; modId += 1) {
      const count = QUIZ_QUESTIONS.filter((q) => q.moduleId === modId).length;
      const expected = expectedByModule[modId];
      assert.equal(count, expected, `Module ${modId} should have ${expected} questions`);
    }
  });

  it("passes strict anti-bias parity checks on v4 (120 Qs), v5+ (210 Qs), and v9 (160 Qs)", () => {
    const v4News = QUIZ_QUESTIONS.filter((q) => {
      const n = Number(q.id.split("-")[2]);
      return q.moduleId <= 12 && n >= 26 && n <= 35;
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

    const v5News = QUIZ_QUESTIONS.filter((q) => q.moduleId <= 12 && Number(q.id.split("-")[2]) >= 36);
    assert.equal(v5News.length, 210);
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
      assert.ok(count >= 45 && count <= 60, `v5 correctIndex ${idx} imbalanced: ${count}`);
    }

    const v9News = QUIZ_QUESTIONS.filter((q) => q.moduleId >= 13);
    assert.equal(v9News.length, 160);
    let v9NonEqCount = 0;
    let v9NonEqLong = 0;
    let v9NonEqShort = 0;
    let v9StrictLong = 0;
    let v9StrictShort = 0;
    const v9Ci = [0, 0, 0, 0];
    for (const q of v9News) {
      v9Ci[q.correctIndex] += 1;
      const lens = q.choices.map((c) => c.length);
      const cLen = lens[q.correctIndex];
      const maxL = Math.max(...lens);
      const minL = Math.min(...lens);
      if (maxL !== minL) {
        v9NonEqCount += 1;
        if (cLen === maxL) v9NonEqLong += 1;
        if (cLen === minL) v9NonEqShort += 1;
      }
      if (cLen === maxL && lens.filter((x) => x === maxL).length === 1) v9StrictLong += 1;
      if (cLen === minL && lens.filter((x) => x === minL).length === 1) v9StrictShort += 1;
    }
    assert.ok(v9NonEqLong / v9NonEqCount <= 0.38, `v9 nonEqualLongRate too high: ${v9NonEqLong}/${v9NonEqCount}`);
    assert.ok(v9NonEqShort / v9NonEqCount <= 0.38, `v9 nonEqualShortRate too high: ${v9NonEqShort}/${v9NonEqCount}`);
    assert.ok(v9StrictLong / v9News.length <= 0.28, `v9 strictLongestRate too high: ${v9StrictLong}/${v9News.length}`);
    assert.ok(v9StrictShort / v9News.length <= 0.28, `v9 strictShortestRate too high: ${v9StrictShort}/${v9News.length}`);
    for (const [idx, count] of v9Ci.entries()) {
      assert.ok(count >= 36 && count <= 44, `v9 correctIndex ${idx} imbalanced: ${count}`);
    }
  });

  it("enforces v9 zero-duplicate questions per module and 14-module micro-detail coverage", () => {
    const seg = new Intl.Segmenter("th", { granularity: "word" });
    const stop = new Set([
      "ข้อใด", "ต่อไปนี้", "กล่าว", "ถูกต้อง", "ไม่ถูกต้อง", "ตาม", "แห่ง", "ของ", "และ", "หรือ",
      "ใน", "ที่", "เป็น", "มี", "ได้", "ไม่", "ให้", "กับ", "จาก", "โดย", "เพื่อ", "คือ", "กี่",
      "ใด", "พ.ศ.", "ฉบับ", "เรื่อง", "การ", "ความ", "ผู้", "งาน", "แบบ", "ระดับ", "กรณี", "หาก",
      "เมื่อ", "ส่วน", "มาก", "ที่สุด", "ไว้", "อย่าง", "ซึ่ง", "ต้อง", "ทั้ง", "ทุก", "รวม", "แต่",
      "ว่า", "จะ", "มา", "ไป", "อยู่", "แล้ว", "นั้น", "นี้",
    ]);
    const norm = (s: string) => s.toLowerCase().replace(/[\s·•,.\-()[\]"'“”‘’?:\/+]/g, "");
    const thaiTokens = (s: string) => {
      const out = new Set<string>();
      for (const item of seg.segment(s.toLowerCase())) {
        if (!item.isWordLike) continue;
        const w = item.segment.trim();
        if (w.length < 2 || stop.has(w)) continue;
        out.add(w);
      }
      return out;
    };
    const jaccard = (a: Set<string>, b: Set<string>) => {
      if (a.size === 0 || b.size === 0) return 0;
      let inter = 0;
      for (const t of a) if (b.has(t)) inter += 1;
      return inter / (a.size + b.size - inter);
    };

    for (let modId = 1; modId <= 14; modId += 1) {
      const modQs = QUIZ_QUESTIONS.filter((q) => q.moduleId === modId);
      const seenCorrectAnswers = new Map<string, string>();
      for (const q of modQs) {
        const key = norm(q.choices[q.correctIndex]);
        assert.ok(
          !seenCorrectAnswers.has(key),
          `Module ${modId} has exact duplicate correct answer between ${seenCorrectAnswers.get(key)} and ${q.id}`,
        );
        seenCorrectAnswers.set(key, q.id);
      }
      for (let i = 0; i < modQs.length; i += 1) {
        for (let j = i + 1; j < modQs.length; j += 1) {
          const a = modQs[i];
          const b = modQs[j];
          const qaSim = jaccard(
            thaiTokens(`${a.question} ${a.choices[a.correctIndex]}`),
            thaiTokens(`${b.question} ${b.choices[b.correctIndex]}`),
          );
          const ansSim = jaccard(
            thaiTokens(a.choices[a.correctIndex]),
            thaiTokens(b.choices[b.correctIndex]),
          );
          assert.ok(
            !(qaSim >= 0.52 && ansSim >= 0.52),
            `Module ${modId} high semantic overlap between ${a.id} and ${b.id} (qa=${qaSim.toFixed(2)}, ans=${ansSim.toFixed(2)})`,
          );
        }
      }
    }

    const microChecks: Array<[number, string[]]> = [
      [1, ["150 วันทำการ", "ข้อ 29", "ข้อ 30", "15,000", "เกินกว่า 7 วัน", "ร้อยละ 6"]],
      [2, ["มาตรา 18", "2563", "ม.33–36", "ศูนย์รับคำขออนุญาต"]],
      [3, ["แจ้งเวียน", "ปน 0019", "รับรองรายงาน", "มุมบนด้านขวา", "ระดับกองขึ้นไป"]],
      [4, ["บ้านเพื่อคนไทย", "Universal Design", "1 ตำบล 1 ผู้บริบาล", "ฌาปนกิจสงเคราะห์", "บุตรบุญธรรม", "ภูมิลำเนาเดิม", "ความไม่สงบ", "ศูนย์รับบริจาค"]],
      [5, ["People-Centered", "ความลับ", "Secondary Methods", "Bronfenbrenner", "Biestek"]],
      [6, ["จปฐ.", "30,000", "นันทนาการ", "6 เดือน"]],
      [7, ["รอมฎอน", "AIC", "Control (C)", "Arnstein"]],
      [8, ["260", "LD", "ADL", "เศษ 50"]],
      [9, ["ปรับเป็นพินัย", "6/1", "ผู้แสดงความสามารถ", "ม.22", "1598/19", "2539"]],
      [10, ["PDCA", "Dashboard", "Formative", "ค่าครุภัณฑ์", "RBM"]],
      [11, ["13,446", "25 ไตรมาส", "Leave No One Behind", "Gini", "279 มาตรา", "BCG"]],
      [12, ["XLOOKUP", "Privacy Notice", "Data Controller"]],
      [13, ["จุดร้อยละ", "Contrapositive", "บูรณาการ", "เวนน์-ออยเลอร์", "ฮาร์มอนิก", "โอเปอเรชัน", "สดมภ์", "ผสม", "จับมือ", "89/144", "1,250", "1,080"]],
      [14, ["vulnerable", "empowerment", "Despite", "Neither", "silver economy", "digital divide", "Would you mind", "under the weather", "February", "the largest", "exacerbate", "disparity", "did they launch", "submitted"]],
    ];
    for (const [modId, keywords] of microChecks) {
      const blob = QUIZ_QUESTIONS.filter((q) => q.moduleId === modId)
        .map((q) => `${q.question} ${q.choices.join(" ")} ${q.explanation}`)
        .join(" ");
      for (const kw of keywords) {
        assert.ok(blob.includes(kw), `Module ${modId} quiz bank missing micro-detail: ${kw}`);
      }
    }

    const m14Mod = STUDY_MODULES.find((m) => m.id === 14);
    const m14VocabSec = m14Mod?.sections.find((s) => s.id === "m14-s6");
    assert.ok(m14VocabSec?.table && m14VocabSec.table.rows.length === 60, "Module 14 should ship 60-word vocab survival table");
    assert.ok((m14Mod?.visualNote?.secondaryDiagramCards?.length ?? 0) >= 4, "Module 14 visualNote should include 4-card vocab pack");
    const m14TextBlob = JSON.stringify(m14Mod);
    for (const kw of [
      "Modal Verbs",
      "Articles",
      "an hour",
      "a university",
      "was",
      "were",
      "Present Simple",
      "Past Simple",
      "Present Perfect",
      "contribute",
      "improve",
      "require",
      "although",
      "however",
      "Vocabulary in Context",
    ]) {
      assert.ok(m14TextBlob.includes(kw), `Module 14 textbook missing essential English topic: ${kw}`);
    }
    const m14Qs = QUIZ_QUESTIONS.filter((q) => q.moduleId === 14);
    assert.ok(m14Qs.every((q) => q.explanation.includes("📖 ศัพท์ข้อนี้:")), "All 80 Module 14 explanations must include Thai vocab glosses");
  });

  it("supports getCheatSheetDrillQuestions with tiered ordering, 5 categories (incl. acronyms), and filters", () => {
    const allTagged = getCheatSheetDrillQuestions({ category: "all", tieredOrder: true });
    assert.ok(allTagged.length >= 410, `Expected >= 410 tagged questions, got ${allTagged.length}`);

    assert.ok(getCheatSheetDrillQuestions({ category: "years" }).length >= 35);
    assert.ok(getCheatSheetDrillQuestions({ category: "numbers" }).length >= 65);
    assert.ok(getCheatSheetDrillQuestions({ category: "sections" }).length >= 60);
    assert.ok(getCheatSheetDrillQuestions({ category: "agencies" }).length >= 40);
    assert.ok(getCheatSheetDrillQuestions({ category: "acronyms" }).length >= 60);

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

  it("generates balanced 100-question mock exam across 14 modules and official 13-subject mock exams", () => {
    const mock100 = buildBalancedMockQuestions(100, 2569);
    assert.equal(mock100.length, 100);
    const uniqueMods = new Set(mock100.map((q) => q.moduleId));
    assert.equal(uniqueMods.size, 14);

    const official13 = buildCustomMockQuestions({
      moduleIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14],
      count: 100,
      shuffleChoices: true,
      seed: 2570,
    });
    assert.equal(official13.length, 100);
    assert.equal(new Set(official13.map((q) => q.moduleId)).size, 13);
    assert.ok(official13.every((q) => q.moduleId !== 12));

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

  it("contains 8 Bootcamp essays (5 patterns), 15 ICT-tailored interview QAs, 100-pt rubric, and 5-tab Memory Cheat Sheet", () => {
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
    assert.ok(acronymsCat && acronymsCat.items.length >= 7, "acronyms category should have >= 7 items incl. English");
    assert.ok(totalCheatItems >= 36, `Expected >= 36 cheat sheet items, got ${totalCheatItems}`);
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

  it("computes module+quiz readiness metrics and searches across all 14 modules including analytical & English", () => {
    const state = createDefaultProgress();
    state.completedModuleIds = [1, 13];
    state.answeredQuestions = {
      "q-1-1": { selectedIndex: 0, isCorrect: true, updatedAt: "2026-12-25T05:00:00.000Z" },
      "q-13-1": { selectedIndex: 1, isCorrect: true, updatedAt: "2026-12-25T05:01:00.000Z" },
    };
    const metrics = computeReadinessMetrics(state);
    assert.equal(metrics.totalModules, 14);
    assert.equal(metrics.totalQuestions, 790);
    assert.equal(metrics.modulesCompleted, 2);
    assert.equal(metrics.questionsCorrect, 2);
    assert.ok(metrics.readinessScore > 0);

    assert.ok(searchAllContent("PDPA").length >= 2);
    assert.ok(searchAllContent("เศวต").length >= 2);
    assert.ok(searchAllContent("Transect Walk").length >= 2);
    assert.ok(searchAllContent("AIC").length >= 2);
    assert.ok(searchAllContent("วิชาชีพสังคมสงเคราะห์").length >= 2);
    assert.ok(searchAllContent("17,500").length >= 2);
    assert.ok(searchAllContent("รายงานการประชุม").length >= 2);
    assert.ok(searchAllContent("ฌาปนกิจสงเคราะห์").length >= 2);
    assert.ok(searchAllContent("บุตรบุญธรรม").length >= 2);
    assert.ok(searchAllContent("Smart Drive").length >= 2);
    assert.ok(searchAllContent("เงื่อนไขสัญลักษณ์").length >= 2);
    assert.ok(searchAllContent("If-Clause").length >= 2);
    assert.ok(searchAllContent("vulnerable").length >= 2);
    assert.ok(searchAllContent("อนุกรม").length >= 2);
    assert.ok(searchAllContent("องค์กรแห่งการเรียนรู้").length >= 1);
    assert.ok(searchAllContent("ม.52").length >= 1);
    assert.ok(searchAllContent("ประมาทเลินเล่ออย่างร้ายแรง").length >= 2);
    assert.ok(searchAllContent("9 ต.ค. 2546").length >= 2);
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

  it("ships 3 full Rules Horror micro-episodes for ALL 14 modules and passes ALL Dec 2569 legal & exam checks", () => {
    for (let modId = 1; modId <= 14; modId += 1) {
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

    // Verified legal regression checks (Modules 1-2, 9, Live Fact Sheet, Dec 25 Schedule)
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

    // Verified Dec 25, 2569 official exam schedule
    assert.equal(EXAM_ANNOUNCEMENT.writtenExamDateIso, "2027-01-16");
    assert.equal(EXAM_ANNOUNCEMENT.candidateSeatNumber, "1504");
    assert.equal(EXAM_ANNOUNCEMENT.totalApplicants, 660);

    // Live Fact Sheet Dec 2569 checks
    assert.ok(DEFAULT_LIVE_FACTS.length >= 10);
    const examFact = DEFAULT_LIVE_FACTS.find((f) => f.id === "fact-exam-schedule");
    assert.ok(examFact?.value.includes("1504") && examFact?.value.includes("P305"));
    const wageFact = DEFAULT_LIVE_FACTS.find((f) => f.label.includes("ค่าจ้าง"));
    assert.ok(wageFact?.value.includes("337"));
    const debtFact = DEFAULT_LIVE_FACTS.find((f) => f.label.includes("หนี้ครัวเรือน"));
    assert.ok(debtFact?.value.includes("85.2%") && debtFact?.value.includes("16.43"));
    const facFact = DEFAULT_LIVE_FACTS.find((f) => f.id === "fact-facilitation-2569");
    assert.ok(facFact?.value.includes("4 ม.ค. 2570"));
  });

  it("ships 1-page Visual Notes for ALL 14 modules (1-14) and persists visual reading mode", () => {
    for (let modId = 1; modId <= 14; modId += 1) {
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

    const m13Visual = setModuleReadingMode(base, 13, "visual");
    assert.equal(getEffectiveReadingMode(m13Visual, 13), "visual");
    assert.equal(getEffectiveReadingMode(m13Visual, 1), "textbook");

    const restored = parseProgressJson(JSON.stringify(m13Visual));
    assert.ok(restored);
    assert.equal(getEffectiveReadingMode(restored, 13), "visual");
    assert.equal(getEffectiveReadingMode(restored, 1), "textbook");
  });

  it("ships 23+ verified GoodNotes structure/flow/decision diagrams across ALL 14 modules", () => {
    interface TreeNodeLike {
      id: string;
      role?: string;
      label: string;
      note?: string;
      keepVisible?: boolean;
      children?: TreeNodeLike[];
    }
    const collectNodes = (node: TreeNodeLike): TreeNodeLike[] => [
      node,
      ...(node.children ?? []).flatMap((c) => collectNodes(c)),
    ];

    let totalDiagrams = 0;
    const seenKinds = new Set<string>();
    const blobByModule: Record<number, string> = {};

    for (let modId = 1; modId <= 14; modId += 1) {
      const diagrams = STUDY_MODULES.find((m) => m.id === modId)?.visualNote?.structureDiagrams ?? [];
      assert.ok(diagrams.length >= 1, `Module ${modId} must have at least 1 structure diagram`);
      totalDiagrams += diagrams.length;

      const modTexts: string[] = [];
      for (const d of diagrams) {
        seenKinds.add(d.kind);
        const nodes = collectNodes(d.root);
        const ids = new Set(nodes.map((n) => n.id));
        assert.equal(ids.size, nodes.length, `Diagram ${d.id} must have unique node IDs`);
        const maskableCount = nodes.filter((n) => !n.keepVisible).length;
        assert.ok(maskableCount >= 3, `Diagram ${d.id} must have >= 3 maskable nodes, got ${maskableCount}`);
        const rawText = [
          d.title,
          d.subtitle ?? "",
          ...nodes.flatMap((n) => [n.role ?? "", n.label, n.note ?? ""]),
        ].join(" ");
        assert.ok(rawText.includes("=="), `Diagram ${d.id} must include ==highlights==`);
        modTexts.push(rawText);
      }
      blobByModule[modId] = modTexts.join(" ");
    }

    assert.ok(totalDiagrams >= 22, `Expected >= 22 diagrams, got ${totalDiagrams}`);
    assert.deepEqual(Array.from(seenKinds).sort(), ["decision", "flow", "org-tree"]);

    const requiredFacts: Array<[number, string[]]> = [
      [1, ["เลขาธิการ ก.พ.", "10 คน", "4 คน", "2 ปี", "กห.", "กค.", "รง.", "ก.ถ."]],
      [4, ["นิกร โสมกลาง", "โชคชัย วิเชียรชัยยะ", "ปาหนัน บัวสาม", "ดย.", "ผส.", "สค.", "พก.", "พส.", "กคช.", "สธค.", "พอช."]],
      [8, ["123,005", "151→2"]],
      [9, ["กผส.", "กพช.", "ก.ส.ค.", "สทพ.", "วลพ.", "กคด."]],
    ];
    for (const [modId, terms] of requiredFacts) {
      for (const term of terms) {
        assert.ok(
          blobByModule[modId].includes(term),
          `Module ${modId} structure diagrams missing verified fact: ${term}`,
        );
      }
    }
  });

  it("persists quizSession cursor (incl. Modules 13 & 14) across reloads and merges cross-device progress safely", () => {
    const phone = createDefaultProgress();
    phone.updatedAt = "2026-12-25T10:00:00.000Z";
    phone.completedModuleIds = [1];
    phone.answeredQuestions = {
      "q-4-1": { selectedIndex: 0, isCorrect: true, updatedAt: "2026-12-25T09:50:00.000Z" },
      "q-4-2": { selectedIndex: 1, isCorrect: false, updatedAt: "2026-12-25T09:55:00.000Z" },
    };
    phone.mistakeQuestionIds = ["q-4-2"];
    phone.quizSession = {
      ...phone.quizSession,
      mode: "drill",
      drillModuleId: 13,
      drillIndexByModule: { 4: 22, 13: 9 },
      drillQuestionId: "q-13-10",
      updatedAt: "2026-12-25T10:00:00.000Z",
    };

    const parsedPhone = parseProgressJson(JSON.stringify(phone));
    assert.ok(parsedPhone);
    assert.equal(parsedPhone.quizSession.drillModuleId, 13);
    assert.equal(parsedPhone.quizSession.drillIndexByModule[13], 9);
    assert.equal(parsedPhone.quizSession.drillQuestionId, "q-13-10");
    assert.equal(formatQuizResumeLabel(parsedPhone.quizSession), "บทที่ 13 · ข้อที่ 10");
    assert.equal(hasMeaningfulProgress(parsedPhone), true);
    assert.equal(hasMeaningfulProgress(createDefaultProgress()), false);

    const laptop = createDefaultProgress();
    laptop.updatedAt = "2026-12-25T10:15:00.000Z";
    laptop.completedModuleIds = [2];
    laptop.answeredQuestions = {
      "q-4-2": { selectedIndex: 2, isCorrect: true, updatedAt: "2026-12-25T10:10:00.000Z" },
      "q-14-1": { selectedIndex: 0, isCorrect: true, updatedAt: "2026-12-25T10:14:00.000Z" },
    };
    laptop.quizSession = {
      ...laptop.quizSession,
      mode: "drill",
      drillModuleId: 14,
      drillIndexByModule: { 2: 5, 14: 18 },
      drillQuestionId: "q-14-19",
      updatedAt: "2026-12-25T10:15:00.000Z",
    };

    const merged = mergeProgressStates(parsedPhone, laptop);
    assert.deepEqual(merged.completedModuleIds.sort((a, b) => a - b), [1, 2]);
    assert.equal(merged.answeredQuestions["q-4-1"]?.isCorrect, true);
    assert.equal(merged.answeredQuestions["q-4-2"]?.isCorrect, true);
    assert.equal(merged.answeredQuestions["q-14-1"]?.isCorrect, true);
    assert.ok(!merged.mistakeQuestionIds.includes("q-4-2"));
    assert.equal(merged.quizSession.drillModuleId, 14);
    assert.equal(merged.quizSession.drillIndexByModule[13], 9);
    assert.equal(merged.quizSession.drillIndexByModule[14], 18);
    assert.equal(merged.quizSession.drillIndexByModule[2], 5);
    assert.equal(merged.quizSession.drillQuestionId, "q-14-19");
  });
});
