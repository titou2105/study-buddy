import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAllowedUrl } from "../config/subjects.ts";
import { MockSourceProvider } from "../sources/mock.ts";
import type { SourceProvider } from "../sources/types.ts";
import { ClaudeTutor, DEFAULT_MODEL, resolveModel, type ClaudeTutorOptions } from "./claude.ts";
import { MockTutor } from "./mock.ts";

/** Extrait l'URL de la ligne « Source : <titre> — <url> ». */
function citedUrl(answer: string): string | undefined {
  return answer.match(/^Source : .+ — (\S+)$/m)?.[1];
}

describe("MockTutor", () => {
  const questions = [
    "Comment faire un rebase avec git ?",
    "C'est quoi S3 sur AWS ?",
    "Explique-moi une dérivée en maths",
    "Raconte-moi la Révolution française",
  ];

  for (const question of questions) {
    it(`cite une source autorisée : « ${question} »`, async () => {
      const tutor = new MockTutor(new MockSourceProvider());
      const url = citedUrl(await tutor.ask(question));
      assert.ok(url, "la réponse ne contient pas de ligne « Source : … »");
      assert.equal(isAllowedUrl(url), true, url);
    });
  }

  it("refuse poliment une question hors sujet et propose les sujets", async () => {
    const tutor = new MockTutor(new MockSourceProvider());
    const answer = await tutor.ask("Quelle est la recette des crêpes ?");
    assert.match(answer, /Hors sujet : désolé/);
    assert.match(answer, /Git et workflow développeur/);
    assert.equal(citedUrl(answer), undefined);
  });

  it("dit « je ne sais pas » quand aucune page n'est lisible, sans planter", async () => {
    const failing: SourceProvider = {
      fetchPage: () => Promise.reject(new Error("site en panne")),
    };
    const answer = await new MockTutor(failing).ask("Comment faire un rebase avec git ?");
    assert.match(answer, /Je ne sais pas/);
    assert.equal(citedUrl(answer), undefined);
  });

  it("déroule un parcours leçon par leçon", async () => {
    const tutor = new MockTutor(new MockSourceProvider());
    assert.match((await tutor.startPath("git")).text, /Parcours/);
    assert.match(await tutor.ask("suivant"), /Leçon 1\//);
    assert.match(await tutor.ask("suivant"), /Leçon 2\//);
  });
});

describe("resolveModel (choix du modèle Claude)", () => {
  it("prend Haiku 5.5 par défaut", () => {
    assert.equal(DEFAULT_MODEL, "claude-haiku-5-5");
    assert.equal(resolveModel(undefined), DEFAULT_MODEL);
  });

  it("traite CLAUDE_MODEL vide comme non renseigné", () => {
    assert.equal(resolveModel(""), DEFAULT_MODEL);
    assert.equal(resolveModel("   "), DEFAULT_MODEL);
  });

  it("respecte un modèle choisi dans CLAUDE_MODEL", () => {
    assert.equal(resolveModel("claude-sonnet-5-5"), "claude-sonnet-5-5");
  });
});

describe("ClaudeTutor face aux erreurs (US-1.2, sans réseau)", () => {
  // Le point de départ du sujet Git : une adresse que le tuteur a le droit d'ouvrir d'emblée (US-2.10).
  const PAGE = "https://git-scm.com/book/fr/v2";
  const usage = { input_tokens: 10, output_tokens: 5 };

  /** Faux client : renvoie les réponses prévues, dans l'ordre, et garde les messages reçus. */
  function fakeClient(responses: object[]) {
    const calls: { messages: unknown[] }[] = [];
    const client = {
      beta: {
        messages: {
          create: async (params: { messages: unknown[] }) => {
            calls.push({ messages: structuredClone(params.messages) });
            const next = responses.shift();
            if (next instanceof Error) throw next;
            return { model: "claude-haiku-5-5", usage, ...next };
          },
        },
      },
    } as unknown as ClaudeTutorOptions["client"];
    return { client, calls };
  }

  it("un site en erreur repart vers l'IA comme erreur d'outil, sans planter", async () => {
    const { client, calls } = fakeClient([
      {
        stop_reason: "tool_use",
        content: [{ type: "tool_use", id: "t1", name: "lire_doc_officielle", input: { url: PAGE } }],
      },
      { stop_reason: "end_turn", content: [{ type: "text", text: "Je ne sais pas : la page est en panne." }] },
    ]);
    const failing: SourceProvider = { fetchPage: () => Promise.reject(new Error("La page a répondu 500")) };
    const answer = await new ClaudeTutor(failing, { client }).ask("C'est quoi un rebase ?");

    assert.match(answer, /Je ne sais pas/);
    const toolTurn = calls[1].messages.at(-1) as { content: { is_error?: boolean; content: string }[] };
    assert.equal(toolTurn.content[0].is_error, true);
    assert.match(toolTurn.content[0].content, /500/);
  });

  it("relance l'erreur de l'API vers l'interface (qui la traduit)", async () => {
    const { client } = fakeClient([new Error("réseau coupé")]);
    await assert.rejects(new ClaudeTutor(new MockSourceProvider(), { client }).ask("Bonjour"), /réseau coupé/);
  });
});

describe("ClaudeTutor ne devine plus les adresses (US-2.10, sans réseau)", () => {
  const START = "https://git-scm.com/book/fr/v2";
  const CHAPTER = "https://git-scm.com/book/fr/v2/Les-bases-de-Git-Enregistrer-des-modifications-dans-le-d%c3%a9p%c3%b4t";
  const usage = { input_tokens: 10, output_tokens: 5 };

  /** Faux client : demande les lectures prévues (une par tour), puis répond un texte final. */
  function clientReading(inputs: object[]) {
    const calls: { messages: unknown[] }[] = [];
    const responses: object[] = [
      ...inputs.map((input, i) => ({
        stop_reason: "tool_use",
        content: [{ type: "tool_use", id: `t${i}`, name: "lire_doc_officielle", input }],
      })),
      { stop_reason: "end_turn", content: [{ type: "text", text: "Je ne sais pas : test." }] },
    ];
    const client = {
      beta: {
        messages: {
          create: async (params: { messages: unknown[] }) => {
            calls.push({ messages: structuredClone(params.messages) });
            return { model: "claude-haiku-5-5", usage, ...responses.shift() };
          },
        },
      },
    } as unknown as ClaudeTutorOptions["client"];
    return { client, calls };
  }

  /** Fausse source qui note les lectures ; le sommaire donne un lien vers le chapitre. */
  function bookSource() {
    const fetched: { url: string; search?: string }[] = [];
    const sources: SourceProvider = {
      fetchPage: async (url, options) => {
        fetched.push({ url, search: options?.search });
        const links = url === START ? [{ title: "Enregistrer des modifications", url: CHAPTER }] : [];
        return { url, title: "Pro Git", excerpt: "texte", links };
      },
    };
    return { sources, fetched };
  }

  /** Contenu du résultat d'outil envoyé à l'IA au tour `round`. */
  function toolResult(calls: { messages: unknown[] }[], round: number) {
    return (calls[round].messages.at(-1) as { content: { is_error?: boolean; content: string }[] }).content[0];
  }

  it("refuse une adresse devinée sans la télécharger, et explique quoi faire", async () => {
    const { client, calls } = clientReading([{ url: "https://git-scm.com/book/fr/v2/Git-Bases-Devinee" }]);
    const { sources, fetched } = bookSource();
    const refused: string[] = [];
    const onGuessRefused = (url: string) => refused.push(url);
    await new ClaudeTutor(sources, { client, onGuessRefused }).ask("À quoi sert .gitignore ?");

    assert.deepEqual(fetched, []);
    assert.deepEqual(refused, ["https://git-scm.com/book/fr/v2/Git-Bases-Devinee"]);
    assert.equal(toolResult(calls, 1).is_error, true);
    assert.match(toolResult(calls, 1).content, /Adresse inconnue/);
  });

  it("ouvre un lien trouvé dans une page lue, même encodé autrement, et transmet le mot cherché", async () => {
    const { client, calls } = clientReading([
      { url: START, cherche: "gitignore" },
      { url: CHAPTER.replaceAll("%c3%a9", "%C3%A9"), cherche: "gitignore" },
    ]);
    const { sources, fetched } = bookSource();
    await new ClaudeTutor(sources, { client }).ask("À quoi sert .gitignore ?");

    assert.equal(fetched.length, 2);
    assert.deepEqual(fetched.map((f) => f.search), ["gitignore", "gitignore"]);
    assert.equal(toolResult(calls, 2).is_error, undefined);
  });

  it("compte comme devinée une adresse mal encodée, sans planter", async () => {
    const { client } = clientReading([{ url: "https://git-scm.com/book/fr/v2/100%-faux" }]);
    const { sources, fetched } = bookSource();
    const refused: string[] = [];
    await new ClaudeTutor(sources, { client, onGuessRefused: (u) => refused.push(u) }).ask("Question ?");
    assert.deepEqual(fetched, []);
    assert.equal(refused.length, 1);
  });

  it("ouvre directement un article Wikipédia par son titre", async () => {
    const { client } = clientReading([{ url: "https://fr.wikipedia.org/wiki/D%C3%A9riv%C3%A9e" }]);
    const { sources, fetched } = bookSource();
    await new ClaudeTutor(sources, { client }).ask("Qu'est-ce qu'une dérivée ?");
    assert.equal(fetched.length, 1);
  });
});
