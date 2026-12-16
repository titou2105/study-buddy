import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FetchRecord } from "../sources/recording.ts";
import type { DocPage } from "../sources/types.ts";
import { buildJudgePrompt, ClaudeJudge, coherentNote, parseVerdict, unsupportedClaims } from "./claude.ts";
import { citedPages, createJudge } from "./index.ts";
import { MockJudge } from "./mock.ts";
import { describeVerdict } from "./types.ts";

const PAGE: DocPage = {
  url: "https://git-scm.com/book/fr/v2/Les-bases-de-Git",
  title: "Les bases de Git",
  excerpt: "Un commit enregistre un instantané du projet.",
};
const OTHER: DocPage = { url: "https://git-scm.com/docs/git-stash", title: "git stash", excerpt: "Met de côté." };
const ok = (page: DocPage, requestedUrl = page.url): FetchRecord => ({ requestedUrl, pageUrl: page.url, status: "ok", page });

describe("citedPages", () => {
  it("garde seulement les pages citées et lues", () => {
    const answer = `Un commit est un instantané.\nSource : Les bases — ${PAGE.url}`;
    assert.deepEqual(citedPages(answer, [ok(PAGE), ok(OTHER)]), [PAGE]);
  });

  it("reconnaît une page citée sous son URL demandée (avant redirection)", () => {
    const requested = "https://git-scm.com/book/fr/v2/bases";
    assert.deepEqual(citedPages(`Source : ${requested}`, [ok(PAGE, requested)]), [PAGE]);
  });

  it("ignore une page citée mais jamais lue", () => {
    const failed: FetchRecord = { requestedUrl: PAGE.url, status: "erreur" };
    assert.deepEqual(citedPages(`Source : ${PAGE.url}`, [failed]), []);
  });

  it("ne compte qu'une fois une page lue deux fois", () => {
    assert.equal(citedPages(`Source : ${PAGE.url}`, [ok(PAGE), ok(PAGE)]).length, 1);
  });
});

describe("parseVerdict", () => {
  it("accepte une note connue et la liste des affirmations non appuyées", () => {
    assert.deepEqual(
      parseVerdict({
        note: "partielle",
        justification: " Un fait est inventé. ",
        affirmations: [
          { texte: "Un commit est un instantané.", appuyee: true },
          { texte: " Git a 3 parents. ", appuyee: false },
        ],
      }),
      { note: "partielle", justification: "Un fait est inventé.", unsupported: ["Git a 3 parents."] },
    );
  });

  it("refuse une note inconnue ou absente", () => {
    assert.throws(() => parseVerdict({ note: "plutôt bien" }), /illisible/);
    assert.throws(() => parseVerdict(undefined), /illisible/);
  });

  it("refuse un verdict sans liste d'affirmations, au lieu de le noter « fidèle »", () => {
    assert.throws(() => parseVerdict({ note: "infidèle", justification: "Inventé." }), /affirmations du juge illisible/);
  });

  it("note « fidèle » une réponse sans affirmation non appuyée, même si le modèle a dit « partielle »", () => {
    // Cas de la relecture du 2026-12-14 : tout est appuyé, mais un oubli avait fait noter « partielle ».
    const verdict = parseVerdict({ note: "partielle", justification: "Tout est appuyé, un cas est omis.", affirmations: [{ texte: "Un commit est un instantané.", appuyee: true }] });
    assert.equal(verdict.note, "fidèle");
  });
});

describe("unsupportedClaims", () => {
  it("garde seulement les affirmations marquées non appuyées", () => {
    const claims = unsupportedClaims([
      { texte: "appuyée", appuyee: true },
      { texte: "inventée", appuyee: false },
    ]);
    assert.deepEqual(claims, ["inventée"]);
  });

  it("ignore une liste absente ou des entrées mal formées", () => {
    assert.deepEqual(unsupportedClaims(undefined), []);
    assert.deepEqual(unsupportedClaims([{ texte: 3, appuyee: false }, null, { texte: " ", appuyee: false }]), []);
  });
});

describe("coherentNote", () => {
  it("ne laisse pas « fidèle » quand une affirmation n'est pas appuyée", () => {
    assert.equal(coherentNote("fidèle", ["inventé"]), "partielle");
  });

  it("garde « partielle » ou « infidèle » quand la liste les justifie", () => {
    assert.equal(coherentNote("partielle", ["inventé"]), "partielle");
    assert.equal(coherentNote("infidèle", ["contredit"]), "infidèle");
  });

  it("ramène « infidèle » à « fidèle » si la liste est vide", () => {
    assert.equal(coherentNote("infidèle", []), "fidèle");
  });
});

describe("describeVerdict", () => {
  it("ajoute les affirmations en cause à la justification", () => {
    const text = describeVerdict({ note: "partielle", justification: "Un fait secondaire.", unsupported: ["A", "B"] });
    assert.equal(text, "Un fait secondaire. Non appuyé : « A » ; « B ».");
  });

  it("laisse la justification seule si tout est appuyé", () => {
    assert.equal(describeVerdict({ note: "fidèle", justification: "Tout est appuyé.", unsupported: [] }), "Tout est appuyé.");
  });
});

describe("buildJudgePrompt", () => {
  it("contient la question, la réponse et chaque page", () => {
    const prompt = buildJudgePrompt({ question: "C'est quoi un commit ?", answer: "Un instantané.", pages: [PAGE, OTHER] });
    for (const part of ["C'est quoi un commit ?", "Un instantané.", PAGE.excerpt, OTHER.url, 'numero="2"']) {
      assert.ok(prompt.includes(part), part);
    }
  });
});

describe("MockJudge", () => {
  it("note fidèle quand il a une page à comparer, gratuitement", async () => {
    const result = await new MockJudge().judge({ question: "?", answer: "!", pages: [PAGE] });
    assert.equal(result.verdict.note, "fidèle");
    assert.deepEqual(result.usage, { inputTokens: 0, outputTokens: 0 });
  });

  it("note infidèle sans page à comparer", async () => {
    const result = await new MockJudge().judge({ question: "?", answer: "!", pages: [] });
    assert.equal(result.verdict.note, "infidèle");
  });
});

describe("createJudge", () => {
  it("suit LLM_PROVIDER : mock par défaut, Claude sinon", () => {
    assert.ok(createJudge({}) instanceof MockJudge);
    const judge = createJudge({ LLM_PROVIDER: "claude" });
    assert.ok(judge instanceof ClaudeJudge);
    assert.equal(judge.model, "claude-haiku-5-5");
  });

  it("JUDGE_MODEL change le modèle du juge", () => {
    const judge = createJudge({ LLM_PROVIDER: "claude", JUDGE_MODEL: "claude-sonnet-5-5" });
    assert.ok(judge instanceof ClaudeJudge);
    assert.equal(judge.model, "claude-sonnet-5-5");
  });
});
