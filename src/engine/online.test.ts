import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SUBJECTS } from "../config/subjects.ts";
import { MockSourceProvider } from "../sources/mock.ts";
import { ClaudeTutor, type AnswerLimits, type ClaudeTutorOptions } from "../tutor/claude.ts";
import type { Turn } from "../tutor/types.ts";
import type { EngineConfig } from "./index.ts";
import {
  askOnline,
  createQuotaCounter,
  historyForClaude,
  ONLINE_LIMITS,
  readOnlineConfig,
  runPathStepOnline,
  type OnlineDeps,
} from "./online.ts";
import { DAILY_QUESTION_LIMIT, MemoryQuotaCounter, type QuotaCounter } from "./quota.ts";
import { UpstashQuotaCounter } from "./upstash-quota.ts";

const REAL: EngineConfig = { llm: "claude", sources: "real", model: "claude-haiku-5-5" };
const QUESTION = "Comment faire un rebase avec git ?";
const REAL_ANSWER = "Je ne sais pas : réponse du faux modèle.";

/** Un serveur d'essai : vrai code du tuteur Claude, mais faux modèle et pages fictives, donc aucun appel payant. */
function setup(counter: QuotaCounter = new MemoryQuotaCounter(), modelError?: Error, script: object[] = []) {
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
            ...script.shift(), // réponses prévues d'abord, puis toujours REAL_ANSWER
          };
        },
      },
    },
  } as unknown as ClaudeTutorOptions["client"];
  const deps: OnlineDeps = {
    counter,
    now: () => clock.now,
    onCounterError: (error) => counterErrors.push(error),
    client,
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

  it("le repli en démo ne va pas sur le réseau", async (t) => {
    const network = t.mock.method(globalThis, "fetch", () => Promise.reject(new Error("réseau interdit")));
    const { deps } = setup({ increment: () => Promise.reject(new Error("panne")) });
    assert.match((await askOnline(REAL, QUESTION, deps)).text, /D'après la doc officielle/);
    assert.equal(network.mock.callCount(), 0);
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
    const limits: AnswerLimits = { maxTokens: 100, maxToolRounds: 2, maxPages: 8 };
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

  it("plafonne les pages ouvertes par réponse, même demandées d'un seul coup, et repart à neuf ensuite", async () => {
    const page = SUBJECTS[0].startUrl;
    const asked = ONLINE_LIMITS.maxPages + 5;
    const toolResults: { is_error?: boolean }[][] = [];
    const greedy = {
      beta: {
        messages: {
          create: async ({ messages }: { messages: { content: unknown }[] }) => {
            const last = messages.at(-1)?.content;
            const done = Array.isArray(last);
            if (done) toolResults.push(last);
            return {
              model: REAL.model,
              stop_reason: done ? "end_turn" : "tool_use",
              usage: { input_tokens: 1, output_tokens: 1 },
              content: done
                ? [{ type: "text", text: REAL_ANSWER }]
                : Array.from({ length: asked }, (_, i) => ({
                    type: "tool_use",
                    id: `p${i}`,
                    name: "lire_doc_officielle",
                    input: { url: page },
                  })),
            };
          },
        },
      },
    } as unknown as ClaudeTutorOptions["client"];
    let opened = 0;
    const tutor = new ClaudeTutor(new MockSourceProvider(), {
      client: greedy,
      limits: ONLINE_LIMITS,
      onSourceRead: () => opened++,
    });

    assert.equal(await tutor.ask(QUESTION), REAL_ANSWER);
    assert.equal(opened, ONLINE_LIMITS.maxPages);
    // Chaque demande reçoit une réponse : les pages en trop reviennent en erreur, sans texte à facturer.
    assert.equal(toolResults[0].length, asked);
    assert.equal(toolResults[0].filter((r) => r.is_error).length, 5);

    await tutor.ask(QUESTION);
    assert.equal(opened, 2 * ONLINE_LIMITS.maxPages);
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

describe("parcours commencé en démo, puis retour du vrai tuteur", () => {
  it("redémarre une seule fois avec un vrai plan, puis avance", async (t) => {
    // Le faux modèle lit la page de départ, puis donne un plan qui la cite ; le réseau est remplacé.
    const start = SUBJECTS[0].startUrl;
    const realPlan = `1. Les bases — créer un dépôt\n\nSource : Pro Git — ${start}`;
    t.mock.method(globalThis, "fetch", async () =>
      Object.defineProperty(new Response("<title>Pro Git</title>"), "url", { value: start }),
    );
    const { deps, modelCalls } = setup(undefined, undefined, [
      {
        stop_reason: "tool_use",
        content: [{ type: "tool_use", id: "t1", name: "lire_doc_officielle", input: { url: start } }],
      },
      { content: [{ type: "text", text: realPlan }] },
    ]);
    const history: Turn[] = [{ role: "tutor", text: "[mock] Parcours" }];

    const plan = await runPathStepOnline(REAL, { topic: "git", history, message: "suivant" }, deps);
    history.push({ role: "user", text: "suivant" }, { role: "tutor", text: plan.text });
    await runPathStepOnline(REAL, { topic: "git", history, message: "leçon une" }, deps);

    assert.deepEqual(plan, { text: realPlan });
    const second = JSON.stringify(modelCalls[2].messages);
    assert.ok(second.includes("créer un dépôt"), "le vrai plan est renvoyé à Claude");
    assert.ok(second.includes("leçon une"), "le message du visiteur n'est pas ignoré");
    assert.doesNotMatch(second, /\[mock\]/);
  });
});

describe("plan refusé en ligne (US-5.1)", () => {
  it("le signale à la page, au démarrage comme au retour du vrai tuteur", async () => {
    const { deps } = setup();
    const refused = { text: REAL_ANSWER, planRefused: true };
    assert.deepEqual(await runPathStepOnline(REAL, { topic: "git", history: [], message: "" }, deps), refused);
    const history: Turn[] = [{ role: "tutor", text: "[mock] Parcours" }];
    assert.deepEqual(await runPathStepOnline(REAL, { topic: "git", history, message: "suivant" }, deps), refused);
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

  it("est vide sans vrai plan, sinon part du premier vrai plan", () => {
    const demo: Turn = { role: "tutor", text: "[mock] Parcours" };
    const next: Turn = { role: "user", text: "suivant" };
    assert.deepEqual(historyForClaude([demo]), []);
    assert.deepEqual(historyForClaude([demo, next, demo]), []);
    assert.deepEqual(historyForClaude([demo, next, plan, ...pair(1)]), [plan, ...pair(1)]);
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

  it("sur Vercel, accepte Upstash seulement avec son adresse et son jeton", () => {
    const vercel = { ...complete, VERCEL: "1", QUOTA_COUNTER: "upstash" };
    const keys = { KV_REST_API_URL: "https://exemple.upstash.io", KV_REST_API_TOKEN: "jeton-de-test" };
    assert.deepEqual(readOnlineConfig({ ...vercel, ...keys }), { engine: REAL, missing: [] });
    const incomplete = readOnlineConfig({ ...vercel, ...keys, KV_REST_API_URL: "" });
    assert.equal(incomplete.engine.llm, "mock");
    assert.match(incomplete.missing.join(), /^KV_REST_API_URL/);
    assert.doesNotMatch(incomplete.missing.join(), /jeton-de-test/);
    // Poser la base sans choisir le compteur ne suffit pas.
    assert.equal(readOnlineConfig({ ...vercel, ...keys, QUOTA_COUNTER: "" }).engine.llm, "mock");
  });

  it("crée le compteur choisi", () => {
    const keys = { KV_REST_API_URL: "https://exemple.upstash.io", KV_REST_API_TOKEN: "jeton-de-test" };
    assert.ok(createQuotaCounter({ ...keys, QUOTA_COUNTER: "upstash" }) instanceof UpstashQuotaCounter);
    assert.ok(createQuotaCounter({ QUOTA_COUNTER: "memory" }) instanceof MemoryQuotaCounter);
    assert.ok(createQuotaCounter({}) instanceof MemoryQuotaCounter);
  });
});
