import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAllowedUrl } from "../config/subjects.ts";
import { DEFAULT_MODEL, ClaudeTutor } from "../tutor/claude.ts";
import { MockTutor } from "../tutor/mock.ts";
import { createEngine, readEngineConfig, type SourceProvider } from "./index.ts";

/** Extrait l'URL de la ligne « Source : <titre> — <url> ». */
function citedUrl(answer: string): string | undefined {
  return answer.match(/^Source : .+ — (\S+)$/m)?.[1];
}

describe("readEngineConfig (variables d'environnement → config du moteur)", () => {
  it("sans variable : tout en mock, Haiku par défaut", () => {
    assert.deepEqual(readEngineConfig({}), { llm: "mock", sources: "mock", model: DEFAULT_MODEL });
  });

  it("lit le mode réel et garde Haiku si CLAUDE_MODEL est vide", () => {
    const config = readEngineConfig({ LLM_PROVIDER: "claude", SOURCE_PROVIDER: "real", CLAUDE_MODEL: " " });
    assert.deepEqual(config, { llm: "claude", sources: "real", model: DEFAULT_MODEL });
  });

  it("retombe sur mock pour une valeur inconnue", () => {
    const config = readEngineConfig({ LLM_PROVIDER: "gpt", SOURCE_PROVIDER: "web" });
    assert.equal(config.llm, "mock");
    assert.equal(config.sources, "mock");
  });
});

describe("createEngine (le moteur partagé terminal + web)", () => {
  const mockConfig = readEngineConfig({});

  it("répond avec une source autorisée, sans rien écrire à l'écran", async (t) => {
    // Preuve que le moteur marche sans terminal : aucun appel à console pendant une question.
    const log = t.mock.method(console, "log");
    const error = t.mock.method(console, "error");

    const answer = await createEngine(mockConfig).ask("Comment faire un rebase avec git ?");

    const url = citedUrl(answer);
    assert.ok(url, "la réponse ne contient pas de ligne « Source : … »");
    assert.equal(isAllowedUrl(url), true, url);
    assert.equal(log.mock.callCount(), 0);
    assert.equal(error.mock.callCount(), 0);
  });

  it("utilise la source injectée (ex. le mouchard du jeu de test)", async () => {
    const failing: SourceProvider = { fetchPage: () => Promise.reject(new Error("site en panne")) };
    const answer = await createEngine(mockConfig, { sources: failing }).ask("Comment faire un rebase avec git ?");
    assert.match(answer, /Je ne sais pas/);
  });

  it("choisit le tuteur selon la config", (t) => {
    assert.ok(createEngine(mockConfig) instanceof MockTutor);
    // Le SDK exige une clé à la construction ; une fausse suffit, aucun appel réseau n'est fait ici.
    const previous = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "cle-de-test";
    t.after(() => {
      if (previous === undefined) delete process.env.ANTHROPIC_API_KEY;
      else process.env.ANTHROPIC_API_KEY = previous;
    });
    assert.ok(createEngine({ ...mockConfig, llm: "claude" }) instanceof ClaudeTutor);
  });
});
