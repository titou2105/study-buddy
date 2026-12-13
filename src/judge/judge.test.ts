import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FetchRecord } from "../sources/recording.ts";
import type { DocPage } from "../sources/types.ts";
import { buildJudgePrompt, ClaudeJudge, parseVerdict } from "./claude.ts";
import { citedPages, createJudge } from "./index.ts";
import { MockJudge } from "./mock.ts";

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
  it("accepte une note connue", () => {
    assert.deepEqual(parseVerdict({ note: "partielle", justification: " Un fait manque. " }), {
      note: "partielle",
      justification: "Un fait manque.",
    });
  });

  it("refuse une note inconnue ou absente", () => {
    assert.throws(() => parseVerdict({ note: "plutôt bien" }), /illisible/);
    assert.throws(() => parseVerdict(undefined), /illisible/);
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
