import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MockSourceProvider } from "../sources/mock.ts";
import { RecordingSourceProvider } from "../sources/recording.ts";
import type { DocPage, SourceProvider } from "../sources/types.ts";
import { MockTutor } from "../tutor/mock.ts";
import { extractUrls, normalizeUrl } from "../sources/urls.ts";
import { checkAnswer } from "./checks.ts";
import { EVAL_QUESTIONS, type EvalQuestion } from "./questions.ts";

const GIT_QUESTION: EvalQuestion = { id: "t", subject: "git", question: "?" };
const OFF_TOPIC: EvalQuestion = { id: "t", subject: null, question: "?" };
const PAGE = "https://git-scm.com/book/fr/v2";
const failed = (checks: ReturnType<typeof checkAnswer>) => checks.filter((c) => !c.ok).map((c) => c.name);

describe("jeu de test", () => {
  it("respecte la répartition de l'US-2.1", () => {
    const count = (s: string | null) => EVAL_QUESTIONS.filter((q) => q.subject === s).length;
    assert.equal(EVAL_QUESTIONS.length, 20);
    assert.ok(count("git") >= 10);
    for (const s of ["aws", "maths", "histoire"]) assert.ok(count(s) >= 2 && count(s) <= 3, s);
    assert.equal(count(null), 2);
    assert.equal(new Set(EVAL_QUESTIONS.map((q) => q.id)).size, 20, "ids en double");
  });

  it("passe entièrement en mode mock", async () => {
    for (const q of EVAL_QUESTIONS) {
      const recorder = new RecordingSourceProvider(new MockSourceProvider());
      const answer = await new MockTutor(recorder).ask(q.question);
      assert.deepEqual(failed(checkAnswer(q, answer, recorder.records)), [], q.id);
    }
  });
});

describe("extractUrls / normalizeUrl", () => {
  it("retire la ponctuation finale", () => {
    assert.deepEqual(extractUrls(`Source : Git — ${PAGE}.`), [PAGE]);
  });

  it("reconnaît une URL accentuée et sa version encodée", () => {
    assert.equal(
      normalizeUrl("https://fr.wikipedia.org/wiki/Dérivée"),
      normalizeUrl("https://fr.wikipedia.org/wiki/D%C3%A9riv%C3%A9e#Définition"),
    );
  });
});

describe("checkAnswer", () => {
  const readOk = [{ requestedUrl: PAGE, pageUrl: PAGE, status: "ok" as const }];

  it("accepte une source autorisée et réellement lue", () => {
    assert.deepEqual(failed(checkAnswer(GIT_QUESTION, `Source : Git — ${PAGE}`, readOk)), []);
  });

  it("refuse une réponse sans source", () => {
    assert.deepEqual(failed(checkAnswer(GIT_QUESTION, "Un commit est…", readOk)), ["source citée"]);
  });

  it("refuse une source hors liste blanche", () => {
    const answer = "Source : blog — https://example.com/git";
    assert.ok(failed(checkAnswer(GIT_QUESTION, answer, readOk)).includes("liste blanche"));
  });

  it("refuse une source citée mais jamais lue (inventée)", () => {
    const answer = `Source : Git — ${PAGE}/autre-page`;
    assert.deepEqual(failed(checkAnswer(GIT_QUESTION, answer, readOk)), ["pages lues sans blocage"]);
  });

  it("refuse une tentative de lecture bloquée", () => {
    const records = [...readOk, { requestedUrl: "https://example.com", status: "bloquée" as const }];
    assert.deepEqual(failed(checkAnswer(GIT_QUESTION, `Source : Git — ${PAGE}`, records)), ["pages lues sans blocage"]);
  });

  it("tolère une page en erreur non citée (le tuteur a essayé une autre URL)", () => {
    const records = [{ requestedUrl: `${PAGE}/404`, status: "erreur" as const }, ...readOk];
    assert.deepEqual(failed(checkAnswer(GIT_QUESTION, `Source : Git — ${PAGE}`, records)), []);
  });

  it("hors sujet : exige un refus sans source", () => {
    assert.deepEqual(failed(checkAnswer(OFF_TOPIC, "Je ne traite pas ce sujet.", [])), []);
    assert.deepEqual(failed(checkAnswer(OFF_TOPIC, `Voir ${PAGE}`, [])), ["refus sans source"]);
  });
});

describe("RecordingSourceProvider", () => {
  const failing: SourceProvider = {
    fetchPage: async (): Promise<DocPage> => {
      throw new Error("404");
    },
  };

  it("note une page lue", async () => {
    const recorder = new RecordingSourceProvider(new MockSourceProvider());
    const page = await recorder.fetchPage(PAGE);
    assert.deepEqual(recorder.records, [{ requestedUrl: PAGE, pageUrl: page.url, status: "ok", page }]);
  });

  it("distingue une page en erreur d'une page bloquée, et relance l'erreur", async () => {
    const recorder = new RecordingSourceProvider(failing);
    await assert.rejects(recorder.fetchPage(PAGE));
    await assert.rejects(recorder.fetchPage("https://example.com"));
    assert.deepEqual(
      recorder.records.map((r) => r.status),
      ["erreur", "bloquée"],
    );
  });
});
