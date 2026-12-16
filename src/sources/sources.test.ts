import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAllowedUrl, SUBJECTS } from "../config/subjects.ts";
import { MockSourceProvider } from "./mock.ts";
import { excerptAround } from "./excerpt.ts";
import { extractLinks, MAX_LINKS } from "./links.ts";
import { htmlToExcerpt, MAX_EXCERPT_CHARS, RealSourceProvider } from "./real.ts";

describe("htmlToExcerpt (extraits propres)", () => {
  it("ne laisse pas fuir le HTML caché dans un attribut (cas Wikipédia)", () => {
    // Reproduit la fuite observée : un attribut data-mw qui contient lui-même du HTML avec des « > ».
    const html =
      `<main><span data-mw='{"html":"<div>[[Fichier:Cadenas.svg|15px]]</div>"}'/>` +
      "<p>Les mathématiques sont un ensemble de connaissances.</p></main>";
    assert.equal(htmlToExcerpt(html), "Les mathématiques sont un ensemble de connaissances.");
  });

  it("garde seulement le contenu de <main> quand il existe (cas Lumni)", () => {
    const html =
      "<body><div class='menu'>Maternelle CP CE1</div>" +
      "<main><h1>Révisions</h1><p>Le contenu.</p></main><div>Mentions légales</div></body>";
    assert.equal(htmlToExcerpt(html), "Révisions Le contenu.");
  });

  it("commence à l'élément id=\"main\" quand il n'y a pas de <main> (cas du livre Git)", () => {
    const html =
      "<body><div id='book-chapters'>1. Démarrage rapide 2. Les bases</div>" +
      "<div id=\"main\"><h2>Rebaser</h2><p>Rejouer des commits.</p></div><footer>Pied</footer></body>";
    assert.equal(htmlToExcerpt(html), "Rebaser Rejouer des commits.");
  });

  it("garde toute la page quand il n'y a ni <main> ni id=\"main\"", () => {
    assert.equal(htmlToExcerpt("<body><h1>Pro Git</h1><p>Démarrage rapide</p></body>"), "Pro Git Démarrage rapide");
  });

  it("retire les blocs de bruit, les commentaires et décode les entités", () => {
    const html =
      "<main><nav>Menu</nav><aside>Pub</aside><form><button>OK</button></form>" +
      "<!-- note --><script>alert(1)</script><p>Vid&eacute;os d&#039;histoire</p></main>";
    assert.equal(htmlToExcerpt(html), "Vidéos d'histoire");
  });

  it(`plafonne l'extrait à ${MAX_EXCERPT_CHARS} caractères`, () => {
    const html = `<main><p>${"a".repeat(MAX_EXCERPT_CHARS * 2)}</p></main>`;
    assert.equal(htmlToExcerpt(html).length, MAX_EXCERPT_CHARS);
  });
});

describe("excerptAround (extrait près du mot cherché, US-2.10)", () => {
  const text = `${"intro ".repeat(2000)}Le fichier gitignore liste les fichiers à ignorer. ${"suite ".repeat(2000)}`;

  it("sans mot cherché : part du début", () => {
    assert.equal(excerptAround(text, undefined), text.slice(0, MAX_EXCERPT_CHARS));
  });

  it("avec un mot présent loin dans la page : l'extrait le contient, avec un peu de contexte avant", () => {
    const excerpt = excerptAround(text, "GITIGNORE");
    assert.match(excerpt, /^… intro /);
    assert.match(excerpt, /Le fichier gitignore liste/);
    assert.ok(excerpt.length <= MAX_EXCERPT_CHARS + 2);
  });

  it("avec un mot absent : revient au début", () => {
    assert.equal(excerptAround(text, "rebase"), text.slice(0, MAX_EXCERPT_CHARS));
  });
});

describe("extractLinks (liens à suivre au lieu de deviner, US-2.10)", () => {
  const PAGE = "https://git-scm.com/book/fr/v2/Les-bases-de-Git-Enregistrer";

  it("résout les liens relatifs, garde la liste blanche, retire ancres, doublons, fichiers et la page elle-même", () => {
    const html = [
      `<a href="/book/fr/v2/Les-branches-avec-Git-Rebaser">Rebaser <b>Rebasing</b></a>`,
      `<a href="/book/fr/v2/Les-branches-avec-Git-Rebaser#exemple">Doublon avec ancre</a>`,
      `<a href="https://example.com/">Site hors liste</a>`,
      `<a href="/application.min.css">Style</a>`,
      `<a href="#haut">Haut de page</a>`,
      `<a href="mailto:x@y.z">Courriel</a>`,
      `<a href="${PAGE}">Cette page</a>`,
      `<a href='https://docs.github.com/fr/pull-requests' title="Pull requests"><img/></a>`,
    ].join("");
    assert.deepEqual(extractLinks(html, PAGE), [
      { title: "Rebaser Rebasing", url: "https://git-scm.com/book/fr/v2/Les-branches-avec-Git-Rebaser" },
      { title: "Pull requests", url: "https://docs.github.com/fr/pull-requests" },
    ]);
  });

  it("compte une même page une seule fois malgré un paramètre de suivi (cas AWS)", () => {
    const html = `<a href="/s3/?icmpid=a">S3</a><a href="/s3/?icmpid=b">S3 encore</a>`;
    assert.equal(extractLinks(html, "https://docs.aws.amazon.com/").length, 1);
  });

  it("classe d'abord les liens qui contiennent le mot cherché, puis ceux du même livre", () => {
    const html = [
      `<a href="/book/en/v2/Git-Basics">Anglais</a>`,
      `<a href="/book/fr/v2/Demarrage-rapide">Démarrage rapide</a>`,
      `<a href="/book/fr/v2/Ignorer-des-fichiers">Ignorer des fichiers (gitignore)</a>`,
    ].join("");
    const titles = extractLinks(html, PAGE, "gitignore").map((l) => l.title);
    assert.deepEqual(titles, ["Ignorer des fichiers (gitignore)", "Démarrage rapide", "Anglais"]);
  });

  it(`plafonne à ${MAX_LINKS} liens`, () => {
    const html = Array.from({ length: MAX_LINKS + 20 }, (_, i) => `<a href="/book/fr/v2/p${i}">p${i}</a>`).join("");
    assert.equal(extractLinks(html, PAGE).length, MAX_LINKS);
  });
});

describe("RealSourceProvider", () => {
  it("refuse une URL hors liste blanche, sans appeler le réseau", async () => {
    // Le refus a lieu avant tout fetch : ce test passe même hors connexion.
    await assert.rejects(new RealSourceProvider().fetchPage("https://example.com/"), /URL refusée/);
  });

  it("refuse une URL en http", async () => {
    await assert.rejects(new RealSourceProvider().fetchPage("http://git-scm.com/"), /URL refusée/);
  });

  // US-1.2 : un site en erreur donne un message lisible (l'IA essaiera une autre page), jamais un plantage.
  it("site injoignable (réseau coupé) : message lisible", async () => {
    const offline = () => Promise.reject(new TypeError("fetch failed"));
    await assert.rejects(
      new RealSourceProvider(offline).fetchPage("https://git-scm.com/book/fr/v2"),
      /Site injoignable/,
    );
  });

  it("page HTML : renvoie ses liens et un extrait centré sur le mot cherché", async () => {
    const html =
      `<html><title>Pro Git</title><body><div id="main"><p>${"intro ".repeat(1500)}gitignore ici</p>` +
      `<a href="/book/fr/v2/Rebaser">Rebaser</a></div></body></html>`;
    const ok = async (url: string | URL | Request) =>
      Object.defineProperty(new Response(html, { status: 200 }), "url", { value: String(url) });
    const page = await new RealSourceProvider(ok).fetchPage("https://git-scm.com/book/fr/v2", { search: "gitignore" });
    assert.match(page.excerpt, /gitignore ici/);
    assert.deepEqual(page.links, [{ title: "Rebaser", url: "https://git-scm.com/book/fr/v2/Rebaser" }]);
  });

  it("site en erreur (500) : message avec le code", async () => {
    // Une vraie Response n'a pas d'URL : on lui donne celle demandée, comme le ferait fetch.
    const failing = async (url: string | URL | Request) =>
      Object.defineProperty(new Response("oups", { status: 500 }), "url", { value: String(url) });
    await assert.rejects(
      new RealSourceProvider(failing).fetchPage("https://git-scm.com/book/fr/v2"),
      /a répondu 500/,
    );
  });
});

describe("MockSourceProvider", () => {
  const sources = new MockSourceProvider();

  it("renvoie, pour chaque sujet, une page sur un domaine autorisé", async () => {
    for (const subject of SUBJECTS) {
      const page = await sources.fetchPage(subject.startUrl);
      assert.ok(page.title, `titre manquant pour ${subject.id}`);
      assert.ok(page.excerpt, `extrait manquant pour ${subject.id}`);
      assert.equal(isAllowedUrl(page.url), true, page.url);
    }
  });

  it("échoue clairement quand aucune page mock ne correspond", async () => {
    await assert.rejects(sources.fetchPage("https://example.com/"), /Aucune page mock/);
  });
});
