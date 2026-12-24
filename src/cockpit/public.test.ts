import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { buildPublicCockpit, findForbidden, listExcluded, readSection, type Backlog } from "./public.ts";
import { PUBLIC_SELECTION } from "./selection.ts";
import type { PublicSelection } from "./types.ts";

const VISION = "# Vision\n\n### Promesse\nUne ligne\nqui continue.\n\n- **un**\n- deux\n\n1. premier\n\n### Privé\nSecret.\n";

/** Un petit backlog dont chaque objet porte aussi un champ interne, qui ne doit jamais sortir. */
function sampleBacklog(): Backlog {
  return {
    project: { name: "Projet", tagline: "Accroche", updatedAt: "2026-01-02", repo: "INTERNE" },
    milestones: [{ id: "M1", title: "Jalon", goal: "But", targetDate: null, estimate: "INTERNE" }],
    epics: [{ id: "E1", milestone: "M1", title: "Epic", description: "Desc", outcome: "INTERNE" }],
    stories: [
      { id: "US-1.1", epic: "E1", title: "Une", story: "Histoire", criteria: ["ok"], size: "S", status: "done", doneAt: "2026-01-01", note: "INTERNE" },
      { id: "US-1.2", epic: "E1", title: "Deux", story: "INTERNE", criteria: [], size: "M", status: "todo" },
    ],
    decisions: [
      { id: "D1", question: "Quoi ?", status: "decided", decision: "Ça", related: ["INTERNE"] },
      { id: "D2", question: "INTERNE ?", status: "open" },
    ],
    risks: [{ id: "R1", risk: "Risque", mitigation: "Parade", impact: "INTERNE" }],
  } as unknown as Backlog;
}

function sampleSelection(): PublicSelection {
  return {
    visionSections: ["Promesse"],
    milestones: { M1: {} },
    epics: { E1: {} },
    stories: { "US-1.1": {} },
    decisions: { D1: {} },
    risks: { R1: {} },
  };
}

describe("buildPublicCockpit", () => {
  it("ne publie que les éléments choisis et les champs prévus", () => {
    const cockpit = buildPublicCockpit(sampleBacklog(), VISION, sampleSelection());
    assert.doesNotMatch(JSON.stringify(cockpit), /INTERNE|Secret/);
    assert.deepEqual(cockpit.milestones[0].epics[0].stories.map((s) => s.id), ["US-1.1"]);
    assert.deepEqual(Object.keys(cockpit.milestones[0]), ["id", "title", "goal", "epics"]);
  });

  it("remplace un texte quand la sélection en donne un autre", () => {
    const selection = { ...sampleSelection(), stories: { "US-1.1": { story: "Version publique" } } };
    const [story] = buildPublicCockpit(sampleBacklog(), VISION, selection).milestones[0].epics[0].stories;
    assert.equal(story.story, "Version publique");
    assert.equal(story.title, "Une");
  });

  it("refuse de générer si un contenu interdit passe la sélection", () => {
    const backlog = sampleBacklog();
    backlog.stories[0].story = "Écris à quelqu.un@example.com";
    assert.throws(() => buildPublicCockpit(backlog, VISION, sampleSelection()), /adresse e-mail/);
  });

  it("repère un chemin Windows dans le contenu généré, pas seulement en texte brut", () => {
    const backlog = sampleBacklog();
    backlog.stories[0].criteria = ["voir ~\\projets\\autre"];
    assert.throws(() => buildPublicCockpit(backlog, VISION, sampleSelection()), /chemin du PC/);
  });

  it("refuse une décision ouverte, un id disparu et une US dont l'EPIC est privé", () => {
    const build = (change: Partial<PublicSelection>) => () =>
      buildPublicCockpit(sampleBacklog(), VISION, { ...sampleSelection(), ...change });
    assert.throws(build({ decisions: { D2: {} } }), /pas encore tranchée/);
    assert.throws(build({ stories: { "US-9.9": {} } }), /absent.*US-9\.9/);
    assert.throws(build({ epics: {} }), /US-1\.1/);
  });

  it("liste ce qui n'est pas publié", () => {
    assert.deepEqual(listExcluded(sampleBacklog(), sampleSelection()), ["US-1.2", "D2"]);
  });
});

describe("findForbidden", () => {
  const forbidden = [
    "moi@example.com",
    "C:\\dossier\\fichier",
    "C:/dossier",
    "~/projets/autre",
    "moins de 5 $ par mois",
    "$0.09",
    "3 €",
    "10 euros",
    "5 dollars",
    "quelques centimes",
    "dans le budget",
    "sk-ant-abcdef123456",
    "la clé est dans .env",
    "ANTHROPIC_API_KEY",
    "github_pat_abc",
    "le mot de passe",
    "le format du harnais",
    "⚠️ à relire",
  ];
  for (const text of forbidden) it(`bloque « ${text} »`, () => assert.equal(findForbidden(text).length, 1));

  it("laisse passer un texte ordinaire, une adresse web et l'environnement", () => {
    assert.deepEqual(findForbidden("Voir https://git-scm.com : 20 questions, environ 5 leçons."), []);
  });
});

describe("readSection", () => {
  it("lit paragraphes et listes, et s'arrête au titre suivant", () => {
    assert.deepEqual(readSection(VISION, "Promesse").blocks, [
      { kind: "paragraph", text: "Une ligne qui continue." },
      { kind: "bullets", items: ["**un**", "deux"] },
      { kind: "numbers", items: ["premier"] },
    ]);
  });

  it("refuse une section absente ou une mise en forme non prévue", () => {
    assert.throws(() => readSection(VISION, "Absente"), /introuvable/);
    assert.throws(() => readSection("### T\n| a | b |", "T"), /non prévue/);
    assert.throws(() => readSection("### T\n<!-- à revoir -->", "T"), /non prévue/);
  });
});

describe("cockpit public du projet", () => {
  it("est à jour avec le backlog et la vision (sinon : npm run cockpit:public)", () => {
    const backlog = JSON.parse(readFileSync("docs/cockpit/backlog.json", "utf8")) as Backlog;
    const expected = buildPublicCockpit(backlog, readFileSync("docs/product.md", "utf8"), PUBLIC_SELECTION);
    const published = JSON.parse(readFileSync("web/src/content/cockpit.json", "utf8"));
    assert.deepEqual(published, expected, "Cockpit public périmé : lance « npm run cockpit:public »");
  });
});
