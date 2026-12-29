import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SUBJECTS } from "../config/subjects.ts";
import { MOCK_PATHS } from "../mocks/pages.ts";
import { MockSourceProvider } from "../sources/mock.ts";
import type { SourceProvider } from "../sources/types.ts";
import { ClaudeTutor, type ClaudeTutorOptions } from "./claude.ts";
import { MockTutor } from "./mock.ts";

const START = "https://git-scm.com/book/fr/v2";
const LESSONS = "1. Les bases — créer un dépôt (chapitre : Les bases de Git)";
const PLAN = `${LESSONS}\n\nSource : Pro Git — ${START}\n\nTape « suivant » pour commencer la leçon 1.`;

const read = (url: string) => ({
  stop_reason: "tool_use",
  content: [{ type: "tool_use", id: "t", name: "lire_doc_officielle", input: { url } }],
});
const say = (text: string) => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });

/** Vrai code du tuteur, faux modèle : il joue les réponses prévues, sans aucun appel payant. */
function tutorPlaying(...responses: (object | Error)[]) {
  const sent: string[] = [];
  const client = {
    beta: {
      messages: {
        create: async (params: { messages: unknown[] }) => {
          sent.push(JSON.stringify(params.messages));
          const next = responses.shift();
          if (next instanceof Error) throw next;
          return { model: "claude-haiku-5-5", usage: { input_tokens: 1, output_tokens: 1 }, ...next };
        },
      },
    },
  } as unknown as ClaudeTutorOptions["client"];
  const sources: SourceProvider = {
    fetchPage: async (url) => ({ url, title: "Pro Git", excerpt: "sommaire", links: [] }),
  };
  return { tutor: new ClaudeTutor(sources, { client }), sent };
}

describe("ClaudeTutor : plan de parcours (US-5.1, sans réseau)", () => {
  it("accepte un plan qui cite la page lue, puis passe en mode parcours", async () => {
    const { tutor } = tutorPlaying(read(START), say(PLAN), say("Bravo, c'est juste !"));
    assert.deepEqual(await tutor.startPath("git"), { accepted: true, text: PLAN });
    // En parcours, un échange court n'a pas à citer de source.
    assert.equal(await tutor.ask("un commit ?"), "Bravo, c'est juste !");
  });

  const refused: [string, object[]][] = [
    ["sans source", [read(START), say(LESSONS)]],
    ["qui cite une page jamais lue", [say(PLAN)]],
    ["qui cite une page inventée", [read(START), say(`${PLAN}\nSource : https://git-scm.com/invente`)]],
  ];
  for (const [name, responses] of refused) {
    it(`refuse un plan ${name}`, async () => {
      const start = await tutorPlaying(...responses).tutor.startPath("git");
      assert.equal(start.accepted, false);
      assert.match(start.text, /^Je ne sais pas/);
    });
  }

  it("refuse un plan qui cite une page lue avant, mais pas pendant cette réponse", async () => {
    const answer = `Un commit est une version.\nSource : Pro Git — ${START}`;
    const { tutor, sent } = tutorPlaying(read(START), say(answer), say(PLAN));
    assert.equal(await tutor.ask("C'est quoi un commit ?"), answer);
    assert.equal((await tutor.startPath("git")).accepted, false);
    assert.doesNotMatch(sent[2], /C'est quoi un commit/, "le parcours part d'une conversation neuve");
  });

  it("ne prend pas un « je ne sais pas » pour un plan, même s'il cite une page lue", async () => {
    for (const refusal of ["Je ne sais pas", "**Je ne sais pas**"]) {
      const answer = `${refusal} : sommaire illisible.\nSource : Pro Git — ${START}`;
      const { tutor } = tutorPlaying(read(START), say(answer));
      assert.deepEqual(await tutor.startPath("git"), { accepted: false, text: answer });
    }
  });

  it("après un refus, quitte le parcours et oublie l'essai", async () => {
    const { tutor, sent } = tutorPlaying(say(LESSONS), say("Bravo, c'est juste !"));
    await tutor.startPath("git");
    // De retour en question libre : une réponse sans source est bloquée.
    assert.match(await tutor.ask("un commit ?"), /^Je ne sais pas/);
    assert.doesNotMatch(sent[1], /mode parcours/);
  });

  it("après une erreur de l'API, quitte aussi le parcours", async () => {
    const { tutor, sent } = tutorPlaying(new Error("réseau coupé"), say("Bravo !"));
    await assert.rejects(tutor.startPath("git"), /réseau coupé/);
    assert.match(await tutor.ask("un commit ?"), /^Je ne sais pas/);
    assert.doesNotMatch(sent[1], /mode parcours/);
  });
});

describe("MockTutor : plan de parcours (US-5.1)", () => {
  for (const { id } of SUBJECTS) {
    it(`${id} : 5 leçons d'une ligne avec objectif et chapitre, la source, l'invitation, aucune leçon`, async () => {
      const { accepted, text } = await new MockTutor(new MockSourceProvider()).startPath(id);
      assert.equal(accepted, true);
      const lessons = text.split("\n").filter((line) => /^\d\. .+ — .+ \(chapitre : .+\)$/.test(line));
      assert.deepEqual(lessons.map((line) => line[0]), ["1", "2", "3", "4", "5"]);
      assert.equal(MOCK_PATHS[id].length, 5);
      assert.match(text, /^Source : .+ — https:\/\/\S+$/m);
      assert.match(text, /Tape « suivant » pour commencer la leçon 1\.$/);
      assert.doesNotMatch(text, /Leçon \d\/5/);
    });
  }

  it("refuse le plan quand la page est illisible, et quitte le parcours précédent", async () => {
    let broken = false;
    const pages = new MockSourceProvider();
    const sources: SourceProvider = {
      fetchPage: (url) => (broken ? Promise.reject(new Error("site en panne")) : pages.fetchPage(url)),
    };
    const tutor = new MockTutor(sources);
    await tutor.startPath("aws");
    broken = true;
    const start = await tutor.startPath("git");
    assert.equal(start.accepted, false);
    assert.match(start.text, /Je ne sais pas/);
    broken = false;
    assert.match(await tutor.ask("suivant"), /Hors sujet/);
  });

  it("refuse un sujet inconnu", async () => {
    assert.equal((await new MockTutor(new MockSourceProvider()).startPath("cuisine")).accepted, false);
  });
});
