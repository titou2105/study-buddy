import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeUrl } from "../sources/urls.ts";
import { guardAnswer, isDeclaredRefusal, noSourceMessage } from "./guard.ts";

const PAGE = "https://git-scm.com/book/fr/v2/Les-branches-avec-Git-Rebaser-Rebasing";
const READ = new Set([normalizeUrl(PAGE)]);
const NOTHING_READ = new Set<string>();

describe("guardAnswer (pas de source, pas de réponse)", () => {
  it("laisse passer une explication qui cite une page lue", () => {
    const answer = `Rebaser, c'est rejouer tes commits.\nSource : Rebaser — ${PAGE}`;
    assert.equal(guardAnswer(answer, READ), answer);
  });

  it("reconnaît la page lue malgré une ancre ou un / final", () => {
    const answer = `Source : Rebaser — ${PAGE}/#regle-d-or`;
    assert.equal(guardAnswer(answer, READ), answer);
  });

  it("bloque une explication sans aucune source", () => {
    assert.equal(guardAnswer("Rebaser, c'est rejouer tes commits.", READ), noSourceMessage());
  });

  it("bloque une source citée mais jamais lue (inventée)", () => {
    const answer = "Source : Doc — https://git-scm.com/docs/git-rebase";
    assert.equal(guardAnswer(answer, READ), noSourceMessage());
  });

  it("bloque une réponse qui mélange une page lue et une page inventée", () => {
    const answer = `Source : ${PAGE} et https://docs.github.com/fr/invente`;
    assert.equal(guardAnswer(answer, READ), noSourceMessage());
  });

  it("laisse passer un refus annoncé, sans source", () => {
    const answer = "Hors sujet : je ne parle que de Git, AWS, maths et histoire.";
    assert.equal(guardAnswer(answer, NOTHING_READ), answer);
  });

  it("bloque un refus qui cite une source inventée", () => {
    const answer = "Je ne sais pas, mais regarde https://example.com/";
    assert.equal(guardAnswer(answer, NOTHING_READ), noSourceMessage());
  });

  it("en parcours, accepte un échange court sans source", () => {
    const answer = "Bravo, c'est juste ! On passe à la leçon 2 ?";
    assert.equal(guardAnswer(answer, NOTHING_READ, { inPath: true }), answer);
  });

  it("en parcours, bloque quand même une source inventée", () => {
    const answer = "Source : https://git-scm.com/invente";
    assert.equal(guardAnswer(answer, NOTHING_READ, { inPath: true }), noSourceMessage());
  });
});

describe("isDeclaredRefusal", () => {
  it("reconnaît les débuts de refus, sans tenir compte de la casse", () => {
    assert.equal(isDeclaredRefusal("Hors sujet : …"), true);
    assert.equal(isDeclaredRefusal("  je ne sais pas, désolé"), true);
  });

  it("ne confond pas une explication avec un refus", () => {
    assert.equal(isDeclaredRefusal("Git est hors sujet ici ?"), false);
  });
});

describe("noSourceMessage", () => {
  it("dit « je ne sais pas » et propose les sujets", () => {
    assert.match(noSourceMessage(), /^Je ne sais pas/);
    assert.match(noSourceMessage(), /Git et workflow développeur/);
  });
});
