import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DAILY_QUESTION_LIMIT, MemoryQuotaCounter, quotaDay, reserveQuestion, type QuotaCounter } from "./quota.ts";

const NOON = new Date("2026-12-24T11:00:00Z");

/** Compteur qui renvoie toujours ce total. */
const counterAt = (count: number): QuotaCounter => ({ increment: async () => count });

describe("reserveQuestion (un ticket avant chaque appel à Claude)", () => {
  it("accorde sous le quota et pile au quota, refuse juste après", async () => {
    assert.equal((await reserveQuestion(counterAt(1), NOON)).status, "granted");
    assert.equal((await reserveQuestion(counterAt(DAILY_QUESTION_LIMIT), NOON)).status, "granted");
    assert.equal((await reserveQuestion(counterAt(DAILY_QUESTION_LIMIT + 1), NOON)).status, "exhausted");
  });

  it("n'accorde rien si le compteur est en panne, trop lent ou absurde", async () => {
    const broken: QuotaCounter = { increment: () => Promise.reject(new Error("panne")) };
    const throwing: QuotaCounter = { increment: () => { throw new Error("panne"); } };
    const silent: QuotaCounter = { increment: () => new Promise(() => {}) };
    for (const counter of [broken, throwing, silent, counterAt(NaN), counterAt(0), counterAt(-3)]) {
      assert.equal((await reserveQuestion(counter, NOON, 10)).status, "unavailable");
    }
  });

  it("n'accorde que le quota à des visiteurs simultanés", async () => {
    const counter = new MemoryQuotaCounter();
    const all = await Promise.all(
      Array.from({ length: DAILY_QUESTION_LIMIT + 5 }, () => reserveQuestion(counter, NOON)),
    );
    assert.equal(all.filter((r) => r.status === "granted").length, DAILY_QUESTION_LIMIT);
  });
});

describe("quotaDay (le jour change à minuit à Paris)", () => {
  it("en hiver, bascule à 23 h UTC", () => {
    assert.equal(quotaDay(new Date("2026-12-24T22:59:59Z")), "2026-12-24");
    assert.equal(quotaDay(new Date("2026-12-24T23:00:00Z")), "2026-12-25");
  });

  it("en été, bascule à 22 h UTC", () => {
    assert.equal(quotaDay(new Date("2026-07-14T21:59:59Z")), "2026-07-14");
    assert.equal(quotaDay(new Date("2026-07-14T22:00:00Z")), "2026-07-15");
  });
});
