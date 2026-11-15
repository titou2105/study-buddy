import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guessSubject, isAllowedUrl, SUBJECTS } from "./subjects.js";

describe("isAllowedUrl (liste blanche des sources)", () => {
  it("accepte la page d'entrée de chaque sujet", () => {
    for (const subject of SUBJECTS) {
      assert.equal(isAllowedUrl(subject.startUrl), true, subject.startUrl);
    }
  });

  it("accepte un sous-domaine d'un domaine autorisé", () => {
    assert.equal(isAllowedUrl("https://www.git-scm.com/docs/git-rebase"), true);
  });

  it("refuse un domaine hors liste", () => {
    assert.equal(isAllowedUrl("https://example.com/git"), false);
  });

  it("refuse le http (non chiffré)", () => {
    assert.equal(isAllowedUrl("http://git-scm.com/book/fr/v2"), false);
  });

  it("refuse les domaines qui imitent un domaine autorisé", () => {
    // Piège classique : un simple « contient git-scm.com » laisserait passer ces deux-là.
    assert.equal(isAllowedUrl("https://evilgit-scm.com/"), false);
    assert.equal(isAllowedUrl("https://git-scm.com.evil.example/"), false);
  });

  it("refuse une URL mal formée", () => {
    assert.equal(isAllowedUrl("pas une url"), false);
    assert.equal(isAllowedUrl(""), false);
  });
});

describe("guessSubject", () => {
  it("reconnaît un sujet à partir d'un mot-clé", () => {
    assert.equal(guessSubject("Comment faire un rebase ?")?.id, "git");
  });

  it("reconnaît un sujet à partir de son id", () => {
    assert.equal(guessSubject("  aws ")?.id, "aws");
  });

  it("ne devine rien pour une question hors sujet", () => {
    assert.equal(guessSubject("Quelle est la recette des crêpes ?"), undefined);
  });
});
