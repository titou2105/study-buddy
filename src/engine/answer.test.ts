import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEngine, readEngineConfig, structureAnswer } from "./index.ts";

describe("structureAnswer (réponse → texte + sources, pour le web)", () => {
  it("extrait la source citée sur la ligne « Source : »", () => {
    const result = structureAnswer("Utilise git revert.\n\nSource : Git — https://git-scm.com/docs/git-revert\n");
    assert.deepEqual(result, {
      text: "Utilise git revert.\n\nSource : Git — https://git-scm.com/docs/git-revert",
      sources: ["https://git-scm.com/docs/git-revert"],
    });
  });

  it("garde l'ordre et retire les doublons (ancre, / final)", () => {
    const answer =
      "Voir https://git-scm.com/docs/git-reset puis https://git-scm.com/book/fr/v2. " +
      "Rappel : https://git-scm.com/docs/git-reset#_options et https://git-scm.com/book/fr/v2/";
    assert.deepEqual(structureAnswer(answer).sources, [
      "https://git-scm.com/docs/git-reset",
      "https://git-scm.com/book/fr/v2",
    ]);
  });

  it("une réponse sans source (« je ne sais pas ») a une liste vide", () => {
    assert.deepEqual(structureAnswer("Je ne sais pas : pas de source fiable.").sources, []);
  });

  it("marche sur une vraie réponse du moteur en mock", async () => {
    const tutor = createEngine(readEngineConfig({}));
    const { sources } = structureAnswer(await tutor.ask("Comment créer une branche git ?"));
    assert.equal(sources.length, 1);
    assert.match(sources[0], /^https:\/\/git-scm\.com\//);
  });
});
