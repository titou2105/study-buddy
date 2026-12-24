import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MockSourceProvider } from "../sources/mock.ts";
import { ClaudeTutor, type AnswerLimits, type ClaudeTutorOptions } from "../tutor/claude.ts";
import type { Turn } from "../tutor/types.ts";
import { createEngine, type EngineConfig } from "./index.ts";
import {
  askOnline,
  historyForClaude,
  ONLINE_LIMITS,
  readOnlineConfig,
  runPathStepOnline,
  type OnlineDeps,
} from "./online.ts";
import { DAILY_QUESTION_LIMIT, MemoryQuotaCounter, type QuotaCounter } from "./quota.ts";

const REAL: EngineConfig = { llm: "claude", sources: "real", model: "claude-haiku-5-5" };
const QUESTION = "Comment faire un rebase avec git ?";
const REAL_ANSWER = "Je ne sais pas : réponse du faux modèle.";

/** Un serveur d'essai : vrai code du tuteur Claude, mais faux modèle et pages fictives, donc aucun appel payant. */
function setup(counter: QuotaCounter = new MemoryQuotaCounter(), modelError?: Error) {
  const modelCalls: { max_tokens: number; messages: { role: string; content: unknown }[] }[] = [];
  const counterErrors: unknown[] = [];
  const clock = { now: new Date("2026-12-24T11:00:00Z") };
  const client = {
    beta: {
      messages: {
        create: async (params: (typeof modelCalls)[number]) => {
          modelCalls.push(structuredClone({ max_tokens: params.max_tokens, messages: params.messages }));
          if (modelError) throw modelError;
          return {
            model: REAL.model,
            stop_reason: "end_turn",
            usage: { input_tokens: 1, output_tokens: 1 },
            content: [{ type: "text", text: REAL_ANSWER }],
          };
        },
      },
    },
  } as unknown as ClaudeTutorOptions["client"];
  const deps: OnlineDeps = {
    counter,
    now: () => clock.now,
    onCounterError: (error) => counterErrors.push(error),
    createTutor: (config, limits) =>
      config.llm === "claude"
        ? new ClaudeTutor(new MockSourceProvider(), { client, limits })
        : createEngine(config),
  };
  return { deps, modelCalls, counterErrors, clock };
}

describe("askOnline (quota contrôlé avant le modèle)", () => {
  it("sous le quota et pile au quota : le vrai tuteur répond, sans avertissement", async () => {
    const { deps, modelCalls } = setup();
    for (let i = 0; i < DAILY_QUESTION_LIMIT; i++) {
      assert.deepEqual(await askOnline(REAL, QUESTION, deps), { text: REAL_ANSWER });
    }
    assert.equal(modelCalls.length, DAILY_QUESTION_LIMIT);
  });

  it("au-delà : message clair, réponse de démo, modèle jamais appelé ; le lendemain, il revient", async () => {
    const { deps, modelCalls, clock } = setup();
    for (let i = 0; i < DAILY_QUESTION_LIMIT; i++) await askOnline(REAL, QUESTION, deps);

    const beyond = await askOnline(REAL, QUESTION, deps);
    assert.match(beyond.text, /^\[mock\]/);
    assert.match(beyond.notice ?? "", /20 questions du jour.*minuit.*démo/);
    assert.equal(modelCalls.length, DAILY_QUESTION_LIMIT);

    clock.now = new Date("2026-12-24T23:00:00Z"); // minuit à Paris
    assert.deepEqual(await askOnline(REAL, QUESTION, deps), { text: REAL_ANSWER });
  });

  it("compteur en panne : démo et avertissement, modèle jamais appelé", async () => {
    const failure = new Error("compteur injoignable");
    const { deps, modelCalls, counterErrors } = setup({ increment: () => Promise.reject(failure) });
    const answer = await askOnline(REAL, QUESTION, deps);
    assert.match(answer.text, /^\[mock\]/);
    assert.match(answer.notice ?? "", /indisponible.*démo/);
    assert.equal(modelCalls.length, 0);
    assert.deepEqual(counterErrors, [failure]);
  });

  it("un modèle en erreur consomme quand même le quota", async () => {
    const { deps, modelCalls } = setup(new MemoryQuotaCounter(), new Error("API en panne"));
    for (let i = 0; i < DAILY_QUESTION_LIMIT; i++) await assert.rejects(askOnline(REAL, QUESTION, deps));
    assert.ok((await askOnline(REAL, QUESTION, deps)).notice);
    assert.equal(modelCalls.length, DAILY_QUESTION_LIMIT);
  });

  it("en démo, ne touche ni au compteur ni au modèle", async () => {
    const { deps, modelCalls, counterErrors } = setup({ increment: () => Promise.reject(new Error("non")) });
    const answer = await askOnline({ ...REAL, llm: "mock" }, QUESTION, deps);
    assert.match(answer.text, /^\[mock\]/);
    assert.equal(answer.notice, undefined);
    assert.equal(modelCalls.length + counterErrors.length, 0);
  });

  it("plafonne la réponse et le nombre d'allers-retours", async () => {
    const { deps, modelCalls } = setup();
    await askOnline(REAL, QUESTION, deps);
    assert.equal(modelCalls[0].max_tokens, ONLINE_LIMITS.maxTokens);

    let rounds = 0;
    const limits: AnswerLimits = { maxTokens: 100, maxToolRounds: 2 };
    const looping = {
      beta: {
        messages: {
          create: async () => ({
            model: REAL.model,
            stop_reason: "tool_use",
            usage: { input_tokens: 1, output_tokens: 1 },
            content: [{ type: "tool_use", id: `t${rounds++}`, name: "lire_doc_officielle", input: { url: "x" } }],
          }),
        },
      },
    } as unknown as ClaudeTutorOptions["client"];
    await new ClaudeTutor(new MockSourceProvider(), { client: looping, limits }).ask(QUESTION);
    assert.equal(rounds, 2);
  });
});

describe("runPathStepOnline (le parcours partage le même quota)", () => {
  it("questions et étapes de parcours puisent dans le même carnet", async () => {
    const { deps, modelCalls } = setup();
    for (let i = 0; i < DAILY_QUESTION_LIMIT; i++) await askOnline(REAL, QUESTION, deps);
    const step = await runPathStepOnline(REAL, { topic: "git", history: [], message: "" }, deps);
    assert.match(step.text, /^\[mock\]/);
    assert.ok(step.notice);
    assert.equal(modelCalls.length, DAILY_QUESTION_LIMIT);
  });

  it("n'envoie pas les réponses de démo à Claude", async () => {
    const { deps, modelCalls } = setup();
    const history: Turn[] = [
      { role: "tutor", text: "Vrai plan" },
      { role: "user", text: "suivant" },
      { role: "tutor", text: "[mock] Leçon 1/3" },
    ];
    await runPathStepOnline(REAL, { topic: "git", history, message: "suivant" }, deps);
    const sent = JSON.stringify(modelCalls[0].messages);
    assert.match(sent, /Vrai plan/);
    assert.doesNotMatch(sent, /\[mock\]/);
  });
});

describe("historyForClaude (fil raccourci)", () => {
  const pair = (n: number): Turn[] => [
    { role: "user", text: `q${n}`.padEnd(10) },
    { role: "tutor", text: `r${n}`.padEnd(10) },
  ];
  const plan: Turn = { role: "tutor", text: "plan".padEnd(10) };

  it("garde le plan et les derniers échanges qui tiennent", () => {
    assert.deepEqual(historyForClaude([plan, ...pair(1), ...pair(2), ...pair(3)], 50), [plan, ...pair(2), ...pair(3)]);
  });

  it("repart de zéro si le plan vient de la démo", () => {
    assert.deepEqual(historyForClaude([{ role: "tutor", text: "[mock] Parcours" }, ...pair(1)]), []);
  });
});

describe("readOnlineConfig (démo par défaut, vrai tuteur sur réglage explicite)", () => {
  const complete = {
    ONLINE_TUTOR: "on",
    LLM_PROVIDER: "claude",
    SOURCE_PROVIDER: "real",
    ANTHROPIC_API_KEY: "cle-de-test",
    QUOTA_COUNTER: "memory",
  };

  it("sans réglage, ou avec la clé mais sans ONLINE_TUTOR : démo", () => {
    assert.equal(readOnlineConfig({}).engine.llm, "mock");
    assert.equal(readOnlineConfig({ ...complete, ONLINE_TUTOR: undefined }).engine.llm, "mock");
    assert.equal(readOnlineConfig({ ...complete, ONLINE_TUTOR: "true" }).engine.llm, "mock");
  });

  it("tout réglé : vrai tuteur", () => {
    assert.deepEqual(readOnlineConfig(complete), { engine: REAL, missing: [] });
  });

  it("un seul réglage oublié : démo, et on dit lequel sans montrer de valeur", () => {
    for (const name of ["LLM_PROVIDER", "SOURCE_PROVIDER", "ANTHROPIC_API_KEY", "QUOTA_COUNTER"]) {
      const { engine, missing } = readOnlineConfig({ ...complete, [name]: "" });
      assert.deepEqual([engine.llm, engine.sources], ["mock", "mock"], name);
      assert.equal(missing.length, 1);
      assert.ok(missing[0].startsWith(name));
      assert.doesNotMatch(missing[0], /cle-de-test/);
    }
  });

  it("refuse le compteur en mémoire sur Vercel", () => {
    assert.equal(readOnlineConfig({ ...complete, VERCEL: "1" }).engine.llm, "mock");
  });
});
