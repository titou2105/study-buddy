import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MockSourceProvider } from "../sources/mock.ts";
import { usageOf } from "./claude.ts";
import { addUsage, estimateCost, formatUsage, MOCK_MODEL, NO_USAGE, type TokenUsage } from "./cost.ts";
import { MockTutor } from "./mock.ts";

/** Les nombres français utilisent une espace insécable comme séparateur de milliers : on la remplace pour comparer. */
const plain = (text: string): string => text.replace(/\s/g, " ");

describe("estimateCost", () => {
  it("applique le tarif de Haiku 5.5 (0,10 $ en entrée, 0,50 $ en sortie par million)", () => {
    const cost = estimateCost("claude-haiku-5-5", { inputTokens: 1_000_000, outputTokens: 1_000_000 });
    assert.ok(cost !== undefined && Math.abs(cost - 0.6) < 1e-9);
  });

  it("une question typique coûte une fraction de centime", () => {
    const cost = estimateCost("claude-haiku-5-5", { inputTokens: 8_000, outputTokens: 600 });
    assert.ok(cost !== undefined && Math.abs(cost - 0.0011) < 1e-9);
  });

  it("ne devine pas le prix d'un modèle inconnu", () => {
    assert.equal(estimateCost("modele-inconnu", { inputTokens: 10, outputTokens: 10 }), undefined);
  });
});

describe("addUsage", () => {
  it("additionne entrée et sortie séparément", () => {
    const a: TokenUsage = { inputTokens: 100, outputTokens: 20 };
    assert.deepEqual(addUsage(addUsage(NO_USAGE, a), a), { inputTokens: 200, outputTokens: 40 });
  });
});

describe("formatUsage", () => {
  it("affiche tokens et coût en dollars", () => {
    const line = plain(formatUsage("claude-haiku-5-5", { inputTokens: 8_000, outputTokens: 600 }));
    assert.equal(line, "8 600 tokens (entrée 8 000, sortie 600) — ≈ 0,0011 $");
  });

  it("n'affiche pas « 0,0000 $ » pour un coût minuscule", () => {
    assert.match(formatUsage("claude-haiku-5-5", { inputTokens: 10, outputTokens: 0 }), /< 0,0001 \$/);
  });

  it("dit que le mock est gratuit", () => {
    assert.match(formatUsage(MOCK_MODEL, { inputTokens: 5, outputTokens: 5 }), /gratuit \(mock\)$/);
  });

  it("signale un modèle sans prix connu", () => {
    assert.match(formatUsage("modele-inconnu", NO_USAGE), /coût inconnu pour le modèle modele-inconnu/);
  });
});

describe("usageOf", () => {
  it("compte les tokens de cache comme de l'entrée, et tolère leur absence", () => {
    const full = usageOf({
      input_tokens: 100,
      output_tokens: 30,
      cache_creation_input_tokens: 10,
      cache_read_input_tokens: 5,
    } as Parameters<typeof usageOf>[0]);
    assert.deepEqual(full, { inputTokens: 115, outputTokens: 30 });

    const bare = usageOf({
      input_tokens: 100,
      output_tokens: 30,
      cache_creation_input_tokens: null,
      cache_read_input_tokens: null,
    } as Parameters<typeof usageOf>[0]);
    assert.deepEqual(bare, { inputTokens: 100, outputTokens: 30 });
  });
});

describe("MockTutor et les coûts", () => {
  it("signale une consommation gratuite après chaque réponse", async () => {
    const reports: { usage: TokenUsage; model: string }[] = [];
    const tutor = new MockTutor(new MockSourceProvider(), { onUsage: (usage, model) => reports.push({ usage, model }) });

    await tutor.ask("Comment faire un rebase avec git ?");
    await tutor.startPath("git");

    assert.equal(reports.length, 2);
    for (const { usage, model } of reports) {
      assert.equal(model, MOCK_MODEL);
      assert.ok(usage.inputTokens > 0 && usage.outputTokens > 0);
    }
  });
});
