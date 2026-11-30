import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAllowedUrl } from "../config/subjects.ts";
import { MockSourceProvider } from "../sources/mock.ts";
import type { SourceProvider } from "../sources/types.ts";
import { DEFAULT_MODEL, resolveModel } from "./claude.ts";
import { MockTutor } from "./mock.ts";

/** Extrait l'URL de la ligne « Source : <titre> — <url> ». */
function citedUrl(answer: string): string | undefined {
  return answer.match(/^Source : .+ — (\S+)$/m)?.[1];
}

describe("MockTutor", () => {
  const questions = [
    "Comment faire un rebase avec git ?",
    "C'est quoi S3 sur AWS ?",
    "Explique-moi une dérivée en maths",
    "Raconte-moi la Révolution française",
  ];

  for (const question of questions) {
    it(`cite une source autorisée : « ${question} »`, async () => {
      const tutor = new MockTutor(new MockSourceProvider());
      const url = citedUrl(await tutor.ask(question));
      assert.ok(url, "la réponse ne contient pas de ligne « Source : … »");
      assert.equal(isAllowedUrl(url), true, url);
    });
  }

  it("refuse poliment une question hors sujet et propose les sujets", async () => {
    const tutor = new MockTutor(new MockSourceProvider());
    const answer = await tutor.ask("Quelle est la recette des crêpes ?");
    assert.match(answer, /Hors sujet : désolé/);
    assert.match(answer, /Git et workflow développeur/);
    assert.equal(citedUrl(answer), undefined);
  });

  it("dit « je ne sais pas » quand aucune page n'est lisible, sans planter", async () => {
    const failing: SourceProvider = {
      fetchPage: () => Promise.reject(new Error("site en panne")),
    };
    const answer = await new MockTutor(failing).ask("Comment faire un rebase avec git ?");
    assert.match(answer, /Je ne sais pas/);
    assert.equal(citedUrl(answer), undefined);
  });

  it("déroule un parcours leçon par leçon", async () => {
    const tutor = new MockTutor(new MockSourceProvider());
    assert.match(await tutor.startPath("git"), /Parcours/);
    assert.match(await tutor.ask("suivant"), /Leçon 1\//);
    assert.match(await tutor.ask("suivant"), /Leçon 2\//);
  });
});

describe("resolveModel (choix du modèle Claude)", () => {
  it("prend Haiku 5.5 par défaut", () => {
    assert.equal(DEFAULT_MODEL, "claude-haiku-5-5");
    assert.equal(resolveModel(undefined), DEFAULT_MODEL);
  });

  it("traite CLAUDE_MODEL vide comme non renseigné", () => {
    assert.equal(resolveModel(""), DEFAULT_MODEL);
    assert.equal(resolveModel("   "), DEFAULT_MODEL);
  });

  it("respecte un modèle choisi dans CLAUDE_MODEL", () => {
    assert.equal(resolveModel("claude-sonnet-5-5"), "claude-sonnet-5-5");
  });
});
