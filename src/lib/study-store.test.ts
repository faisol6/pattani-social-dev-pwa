import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ESSAY_PROMPTS, INTERVIEW_QAS } from "../data/essays-and-interview.ts";
import { EXAM_ANNOUNCEMENT, INTERVIEW_CRITERIA } from "../data/exam-meta.ts";
import { FLASHCARDS } from "../data/flashcards.ts";
import { STUDY_MODULES } from "../data/modules.ts";
import { QUIZ_QUESTIONS, buildBalancedMockQuestions } from "../data/questions.ts";
import { computeReadinessMetrics, createDefaultProgress, parseProgressJson, searchAllContent } from "./study-store.ts";

describe("Pattani Social Dev Exam Curriculum & Question Bank Integrity", () => {
  it("contains all 11 official written exam modules in exact order", () => {
    assert.equal(STUDY_MODULES.length, 11);
    assert.deepEqual(
      STUDY_MODULES.map((m) => m.id),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    );
    for (const mod of STUDY_MODULES) {
      assert.ok(mod.executiveSummary.length >= 3, `Module ${mod.id} should have rich summary`);
      assert.ok(mod.sections.length >= 2, `Module ${mod.id} should have multiple sections`);
      assert.ok(mod.pattaniContext.length > 20, `Module ${mod.id} should include Pattani context`);
    }
  });

  it("contains 110 valid multiple-choice questions (10 per module)", () => {
    assert.equal(QUIZ_QUESTIONS.length, 110);
    const ids = new Set<string>();
    for (const q of QUIZ_QUESTIONS) {
      assert.ok(!ids.has(q.id), `Duplicate question id ${q.id}`);
      ids.add(q.id);
      assert.equal(q.choices.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
      assert.ok(q.explanation.length > 15);
    }
    for (let modId = 1; modId <= 11; modId += 1) {
      const count = QUIZ_QUESTIONS.filter((q) => q.moduleId === modId).length;
      assert.equal(count, 10, `Module ${modId} should have 10 questions`);
    }
  });

  it("generates balanced mock exams covering all 11 modules", () => {
    const mock33 = buildBalancedMockQuestions(33, 42);
    assert.equal(mock33.length, 33);
    const uniqueMods = new Set(mock33.map((q) => q.moduleId));
    assert.equal(uniqueMods.size, 11);
  });

  it("contains 66 flashcards, essay prompts, and 100-point interview criteria", () => {
    assert.equal(FLASHCARDS.length, 66);
    assert.ok(ESSAY_PROMPTS.length >= 6);
    assert.ok(INTERVIEW_QAS.length >= 12);
    const interviewSum = INTERVIEW_CRITERIA.reduce((sum, item) => sum + item.maxScore, 0);
    assert.equal(interviewSum, EXAM_ANNOUNCEMENT.interviewMaxScore);
  });
});

describe("Study Store Persistence, Readiness, and Search", () => {
  it("parses and sanitizes exported progress JSON safely", () => {
    const base = createDefaultProgress();
    base.completedModuleIds = [1, 2, 2];
    base.theme = "sepia";
    base.moduleNotes = { 1: "จำผู้รักษาการ = เลขาธิการ ก.พ." };

    const parsed = parseProgressJson(JSON.stringify(base));
    assert.ok(parsed);
    assert.deepEqual(parsed.completedModuleIds, [1, 2]);
    assert.equal(parsed.theme, "sepia");
    assert.equal(parsed.moduleNotes[1], "จำผู้รักษาการ = เลขาธิการ ก.พ.");
    assert.equal(parseProgressJson("{invalid-json"), null);
  });

  it("computes readiness score and identifies weak modules accurately", () => {
    const state = createDefaultProgress();
    state.completedModuleIds = [1, 2];
    state.answeredQuestions["q-1-1"] = { selectedIndex: 2, isCorrect: true, updatedAt: "2026-12-20T00:00:00Z" };
    state.answeredQuestions["q-1-2"] = { selectedIndex: 0, isCorrect: false, updatedAt: "2026-12-20T00:00:00Z" };
    const metrics = computeReadinessMetrics(state);
    assert.equal(metrics.modulesCompleted, 2);
    assert.equal(metrics.questionsAnswered, 2);
    assert.equal(metrics.questionsCorrect, 1);
    assert.equal(metrics.overallAccuracy, 50);
    assert.ok(metrics.readinessScore > 0);
    assert.ok(metrics.weakModules.length > 0);
  });

  it("searches Thai study terms across modules, questions, and flashcards", () => {
    const sarabanHits = searchAllContent("ตราครุฑ");
    assert.ok(sarabanHits.length >= 2);
    const policyHits = searchAllContent("MSO-LogBook");
    assert.ok(policyHits.length >= 2);
  });
});
