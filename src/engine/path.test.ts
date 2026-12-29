import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MockSourceProvider } from "../sources/mock.ts";
import { MockTutor } from "../tutor/mock.ts";
import type { Turn } from "../tutor/types.ts";
import { structureAnswer } from "./answer.ts";
import { parsePathStep, PATH_LIMITS, runPathStep, type PathStep } from "./path.ts";

/** Joue une étape comme le ferait la route web : un tuteur neuf à chaque appel. */
async function step(topic: string, history: Turn[], message = ""): Promise<Turn[]> {
  const parsed = parsePathStep({ topic, history, message });
  assert.ok(!("error" in parsed), "error" in parsed ? parsed.error : "");
  const { text: answer } = await runPathStep(new MockTutor(new MockSourceProvider()), parsed as PathStep);
  const user: Turn[] = history.length > 0 ? [{ role: "user", text: message }] : [];
  return [...history, ...user, { role: "tutor", text: answer }];
}

describe("Parcours web (tuteur neuf à chaque message)", () => {
  it("garde le fil d'une leçon à l'autre grâce à l'historique", async () => {
    let history = await step("git", []);
    assert.match(history.at(-1)!.text, /Parcours « Git/);
    history = await step("git", history, "suivant");
    assert.match(history.at(-1)!.text, /Leçon 1\//);
    history = await step("git", history, "suivant");
    assert.match(history.at(-1)!.text, /Leçon 2\//);
  });

  it("cite une source à chaque étape (plan et leçons)", async () => {
    let history = await step("maths", []);
    for (let i = 0; i < 3; i++) history = await step("maths", history, "suivant");
    for (const turn of history.filter((t) => t.role === "tutor")) {
      assert.ok(structureAnswer(turn.text).sources.length > 0, turn.text);
    }
  });

  it("annonce la fin du parcours après la dernière leçon", async () => {
    let history = await step("aws", []);
    let last = "";
    for (let i = 0; i < 10 && !last.includes("terminé"); i++) {
      history = await step("aws", history, "suivant");
      last = history.at(-1)!.text;
    }
    assert.match(last, /Parcours terminé/);
  });
});

describe("parsePathStep (fil envoyé par le navigateur)", () => {
  const plan: Turn = { role: "tutor", text: "plan" };

  it("refuse un sujet hors liste", () => {
    assert.ok("error" in parsePathStep({ topic: "cuisine", history: [] }));
  });

  it("refuse un fil qui n'alterne pas tuteur / visiteur", () => {
    const bad = [plan, { role: "tutor", text: "x" }, plan];
    assert.ok("error" in parsePathStep({ topic: "git", history: bad, message: "suivant" }));
  });

  it("refuse un fil qui finit par le visiteur", () => {
    const bad = [plan, { role: "user", text: "suivant" }];
    assert.ok("error" in parsePathStep({ topic: "git", history: bad, message: "suivant" }));
  });

  it("refuse un fil trop long ou un message trop long", () => {
    const long = Array.from({ length: PATH_LIMITS.maxTurns + 1 }, (_, i) => ({
      role: i % 2 === 0 ? "tutor" : "user",
      text: "x",
    }));
    assert.ok("error" in parsePathStep({ topic: "git", history: long, message: "ok" }));
    const message = "x".repeat(PATH_LIMITS.maxMessageLength + 1);
    assert.ok("error" in parsePathStep({ topic: "git", history: [plan], message }));
  });

  it("coupe une leçon trop longue au lieu de bloquer le parcours", () => {
    const long: Turn = { role: "tutor", text: "x".repeat(PATH_LIMITS.maxTurnLength + 100) };
    const parsed = parsePathStep({ topic: "git", history: [long], message: "suivant" });
    assert.ok(!("error" in parsed));
    assert.equal((parsed as PathStep).history[0].text.length, PATH_LIMITS.maxTurnLength);
  });

  it("exige un message pour continuer, pas pour démarrer", () => {
    assert.ok("error" in parsePathStep({ topic: "git", history: [plan], message: " " }));
    assert.deepEqual(parsePathStep({ topic: "git" }), { topic: "git", history: [], message: "" });
  });
});
