import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_EXCERPT_CHARS, RealSourceProvider, USER_AGENT } from "./real.js";
import { cleanExtract, type FetchFn, wikipediaArticleTitle } from "./wikipedia.js";

/** Faux `fetch` : note chaque appel et renvoie la réponse prévue, sans toucher au réseau. */
function fakeFetch(body: unknown, options: { status?: number; isHtml?: boolean } = {}) {
  const calls: { url: string; userAgent: string | null }[] = [];
  const fn: FetchFn = async (input, init) => {
    calls.push({ url: String(input), userAgent: new Headers(init?.headers).get("User-Agent") });
    const text = options.isHtml ? String(body) : JSON.stringify(body);
    const response = new Response(text, { status: options.status ?? 200 });
    // `Response.url` est vide quand on la crée à la main : on lui donne l'URL demandée, comme un vrai fetch.
    Object.defineProperty(response, "url", { value: String(input) });
    return response;
  };
  return { fn, calls };
}

/** Réponse type de l'API pour un article qui existe. */
function apiAnswer(title: string, extract: string) {
  return { batchcomplete: true, query: { pages: [{ pageid: 1, ns: 0, title, extract }] } };
}

describe("wikipediaArticleTitle", () => {
  it("reconnaît un article et décode son titre", () => {
    assert.equal(wikipediaArticleTitle("https://fr.wikipedia.org/wiki/Math%C3%A9matiques"), "Mathématiques");
    assert.equal(wikipediaArticleTitle("https://fr.wikipedia.org/wiki/R%C3%A9volution_fran%C3%A7aise#Causes"), "Révolution française");
  });

  it("ignore ce qui n'est pas un article Wikipédia", () => {
    assert.equal(wikipediaArticleTitle("https://git-scm.com/book/fr/v2"), undefined);
    assert.equal(wikipediaArticleTitle("https://fr.wikipedia.org/w/index.php?title=X"), undefined);
    assert.equal(wikipediaArticleTitle("https://fr.wikipedia.org/wiki/"), undefined);
  });
});

describe("cleanExtract", () => {
  it("retire les « == » des titres de section et les lignes vides en trop", () => {
    assert.equal(cleanExtract("Intro.\n\n\n== Histoire ==\nTexte.\n\n\n\n=== Antiquité ===\nSuite."), "Intro.\n\nHistoire\nTexte.\n\nAntiquité\nSuite.");
  });
});

describe("RealSourceProvider + Wikipédia", () => {
  it("lit un article par l'API, cite l'URL lisible et s'identifie", async () => {
    const { fn, calls } = fakeFetch(apiAnswer("Mathématiques", "Les mathématiques sont un ensemble de connaissances."));
    const page = await new RealSourceProvider(fn).fetchPage("https://fr.wikipedia.org/wiki/Math%C3%A9matiques");

    assert.equal(calls.length, 1, "un seul appel par page");
    assert.match(calls[0].url, /^https:\/\/fr\.wikipedia\.org\/w\/api\.php\?/);
    assert.match(calls[0].url, /explaintext=1/);
    assert.equal(calls[0].userAgent, USER_AGENT);
    assert.deepEqual(page, {
      url: "https://fr.wikipedia.org/wiki/Math%C3%A9matiques",
      title: "Mathématiques",
      excerpt: "Les mathématiques sont un ensemble de connaissances.",
    });
  });

  it("cite le titre final après une redirection (ex. Maths -> Mathématiques)", async () => {
    const { fn } = fakeFetch(apiAnswer("Mathématiques", "Texte."));
    const page = await new RealSourceProvider(fn).fetchPage("https://fr.wikipedia.org/wiki/Maths");
    assert.equal(page.title, "Mathématiques");
    assert.equal(page.url, "https://fr.wikipedia.org/wiki/Math%C3%A9matiques");
  });

  it(`plafonne l'extrait à ${MAX_EXCERPT_CHARS} caractères`, async () => {
    const { fn } = fakeFetch(apiAnswer("Long", "a".repeat(MAX_EXCERPT_CHARS * 2)));
    const page = await new RealSourceProvider(fn).fetchPage("https://fr.wikipedia.org/wiki/Long");
    assert.equal(page.excerpt.length, MAX_EXCERPT_CHARS);
  });

  it("donne une erreur claire pour une page inexistante", async () => {
    const { fn } = fakeFetch({ query: { pages: [{ ns: 0, title: "Zzz", missing: true }] } });
    await assert.rejects(new RealSourceProvider(fn).fetchPage("https://fr.wikipedia.org/wiki/Zzz"), /Article Wikipédia introuvable : « Zzz »/);
  });

  it("donne une erreur claire si l'API répond en erreur", async () => {
    const { fn } = fakeFetch({}, { status: 503 });
    await assert.rejects(new RealSourceProvider(fn).fetchPage("https://fr.wikipedia.org/wiki/X"), /L'API Wikipédia a répondu 503/);
  });

  it("garde la lecture HTML pour les autres sites", async () => {
    const { fn, calls } = fakeFetch("<title>Pro Git</title><main><p>Démarrage rapide</p></main>", { isHtml: true });
    const page = await new RealSourceProvider(fn).fetchPage("https://git-scm.com/book/fr/v2");
    assert.equal(calls[0].url, "https://git-scm.com/book/fr/v2");
    assert.equal(page.excerpt, "Démarrage rapide");
  });
});
