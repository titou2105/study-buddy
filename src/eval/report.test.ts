import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MockJudge } from "../judge/mock.ts";
import { renderReport } from "./report.ts";
import { countNotes, runEval, type EvalRun } from "./runner.ts";

const MOCK_CONFIG = { llm: "mock", sources: "mock", model: "claude-haiku-5-5" } as const;

describe("runEval (mock)", () => {
  it("passe les 20 questions et juge les réponses sourcées, gratuitement", async () => {
    const run = await runEval(MOCK_CONFIG, new MockJudge());
    assert.equal(run.results.length, 20);
    assert.ok(run.results.every((r) => r.ok));
    assert.deepEqual(countNotes(run), [
      ["fidèle", 18],
      ["non jugée", 2],
    ]);
    assert.equal(run.tutor.model, "mock");
  });
});

describe("renderReport", () => {
  it("en mock : bandeau d'avertissement, résumé et rien à signaler", async () => {
    const report = renderReport(await runEval(MOCK_CONFIG, new MockJudge()));
    for (const part of ["Mock run, not a real measurement", "20/20 questions passed (100%)", "18 faithful, 2 not judged", "$0 (mock)", "Nothing to report"]) {
      assert.ok(report.includes(part), part);
    }
  });

  it("en réel : coût total, pas de bandeau, détail des échecs et des notes imparfaites", () => {
    const run: EvalRun = {
      date: new Date("2026-12-13T10:00:00Z"),
      config: { llm: "claude", sources: "real", model: "claude-haiku-5-5" },
      tutor: { model: "claude-haiku-5-5", usage: { inputTokens: 1_000_000, outputTokens: 0 } },
      judge: { model: "claude-haiku-5-5", usage: { inputTokens: 0, outputTokens: 1_000_000 } },
      results: [
        {
          question: { id: "git-01", subject: "git", question: "C'est quoi | un commit ?" },
          ok: true,
          checks: [{ name: "source citée", ok: true }],
          note: "partielle",
          justification: "La date n'est pas dans la page.",
          fetchErrors: [],
        },
        {
          question: { id: "git-02", subject: "git", question: "Une branche ?" },
          ok: false,
          checks: [{ name: "source citée", ok: false, detail: "aucune URL dans la réponse" }],
          note: "non jugée",
          fetchErrors: ["https://git-scm.com/404"],
        },
      ],
    };
    const report = renderReport(run);
    assert.ok(!report.includes("Mock run"));
    for (const part of [
      "| Date | 2026-12-13 |",
      "1/2 questions passed (50%)",
      "≈ $0.6000 (2,000,000 tokens)", // 1 M en entrée à 0,10 $ + 1 M en sortie à 0,50 $
      "C'est quoi \\| un commit ?",
      "Judge: **partial** — La date n'est pas dans la page.",
      '❌ check "source citée": aucune URL dans la réponse',
      "page error (not blocking): https://git-scm.com/404",
    ]) {
      assert.ok(report.includes(part), part);
    }
  });
});
