import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DAILY_QUESTION_LIMIT, reserveQuestion } from "./quota.ts";
import { readUpstashSettings, UpstashQuotaCounter } from "./upstash-quota.ts";

const SETTINGS = { url: "https://exemple.upstash.io", token: "jeton-de-test" };
const NOON = new Date("2026-12-24T11:00:00Z");

/** Un faux Upstash : il tient les comptes en mémoire, sans réseau. */
function fakeUpstash() {
  const totals = new Map<string, number>();
  const calls: { url: string; init: RequestInit; commands: (string | number)[][] }[] = [];
  const request = (async (url: string, init: RequestInit) => {
    const commands = JSON.parse(String(init.body)) as (string | number)[][];
    calls.push({ url, init, commands });
    const key = String(commands[0][1]);
    totals.set(key, (totals.get(key) ?? 0) + 1);
    return Response.json([{ result: totals.get(key) }, { result: 1 }]);
  }) as unknown as typeof fetch;
  return { request, calls };
}

const replying = (response: () => Response) => (async () => response()) as unknown as typeof fetch;

describe("UpstashQuotaCounter (compteur partagé)", () => {
  it("ajoute 1 sous la clé du jour, avec une date d'effacement", async () => {
    const { request, calls } = fakeUpstash();
    const counter = new UpstashQuotaCounter(SETTINGS, request);
    assert.equal(await counter.increment("2026-12-24"), 1);
    assert.equal(await counter.increment("2026-12-24"), 2);
    assert.equal(await counter.increment("2026-12-25"), 1);
    assert.equal(calls[0].url, "https://exemple.upstash.io/pipeline");
    assert.equal(calls[0].init.method, "POST");
    assert.deepEqual(calls[0].commands, [
      ["INCR", "study-buddy:quota:2026-12-24"],
      ["EXPIRE", "study-buddy:quota:2026-12-24", 172_800],
    ]);
  });

  it("met le jeton dans l'en-tête, jamais dans l'adresse", async () => {
    const { request, calls } = fakeUpstash();
    await new UpstashQuotaCounter(SETTINGS, request).increment("2026-12-24");
    assert.equal(new Headers(calls[0].init.headers).get("authorization"), "Bearer jeton-de-test");
    assert.doesNotMatch(calls[0].url, /jeton/);
  });

  it("deux copies du serveur partagent le même quota", async () => {
    const { request } = fakeUpstash();
    const servers = [new UpstashQuotaCounter(SETTINGS, request), new UpstashQuotaCounter(SETTINGS, request)];
    const all = await Promise.all(
      Array.from({ length: DAILY_QUESTION_LIMIT + 5 }, (_, i) => reserveQuestion(servers[i % 2], NOON)),
    );
    assert.equal(all.filter((r) => r.status === "granted").length, DAILY_QUESTION_LIMIT);
  });

  it("refus, erreur Redis, réponse illisible ou réseau coupé : aucun ticket, et le jeton n'apparaît pas", async () => {
    const failures: (typeof fetch)[] = [
      replying(() => Response.json({ error: "WRONGPASS" }, { status: 401 })),
      replying(() => Response.json([{ error: "ERR max requests limit exceeded" }, { result: 0 }])),
      replying(() => Response.json([{ result: "1" }])),
      replying(() => Response.json(null)),
      replying(() => new Response("<html>")),
      (() => Promise.reject(new TypeError("fetch failed"))) as unknown as typeof fetch,
    ];
    for (const request of failures) {
      const reservation = await reserveQuestion(new UpstashQuotaCounter(SETTINGS, request), NOON);
      assert.equal(reservation.status, "unavailable");
      assert.ok(reservation.status === "unavailable");
      assert.doesNotMatch(String(reservation.error), /jeton/);
    }
  });
});

describe("readUpstashSettings", () => {
  it("accepte les noms de Vercel et ceux d'Upstash, et nettoie la copie", () => {
    assert.deepEqual(readUpstashSettings({ KV_REST_API_URL: SETTINGS.url, KV_REST_API_TOKEN: SETTINGS.token }), SETTINGS);
    assert.deepEqual(
      readUpstashSettings({ UPSTASH_REDIS_REST_URL: ` ${SETTINGS.url}/ `, UPSTASH_REDIS_REST_TOKEN: `${SETTINGS.token}\n` }),
      SETTINGS,
    );
  });

  it("refuse une paire incomplète, mélangée, sans HTTPS ou avec un jeton mal copié", () => {
    const read = (url?: string, token?: string) => readUpstashSettings({ KV_REST_API_URL: url, KV_REST_API_TOKEN: token });
    assert.equal(read(), undefined);
    assert.equal(read(SETTINGS.url), undefined);
    assert.equal(read(undefined, SETTINGS.token), undefined);
    assert.equal(read("http://exemple.upstash.io", SETTINGS.token), undefined);
    assert.equal(read("https://user:secret@exemple.upstash.io", SETTINGS.token), undefined);
    assert.equal(read(SETTINGS.url, "jeton\nde test"), undefined);
    assert.equal(
      readUpstashSettings({ UPSTASH_REDIS_REST_URL: SETTINGS.url, KV_REST_API_TOKEN: SETTINGS.token }),
      undefined,
    );
  });
});
