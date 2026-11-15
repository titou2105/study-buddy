import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAllowedUrl, SUBJECTS } from "../config/subjects.js";
import { MockSourceProvider } from "./mock.js";
import { RealSourceProvider } from "./real.js";

describe("RealSourceProvider", () => {
  it("refuse une URL hors liste blanche, sans appeler le réseau", async () => {
    // Le refus a lieu avant tout fetch : ce test passe même hors connexion.
    await assert.rejects(new RealSourceProvider().fetchPage("https://example.com/"), /URL refusée/);
  });

  it("refuse une URL en http", async () => {
    await assert.rejects(new RealSourceProvider().fetchPage("http://git-scm.com/"), /URL refusée/);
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
