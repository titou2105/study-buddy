import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { FileProgressStore } from "../progress/file.ts";
import { MockSourceProvider } from "../sources/mock.ts";
import { MockTutor } from "../tutor/mock.ts";
import { PATH_LIMITS } from "./path.ts";
import {
  beginPath,
  describePath,
  emptyProgress,
  findLesson,
  findPath,
  formatProgressReport,
  isPathFinished,
  parseProgress,
  pathsToResume,
  recordPathTurn,
  turnsForResume,
  type Progress,
} from "./progress.ts";
import type { Turn } from "../tutor/types.ts";

const NOW = new Date("2026-12-06T20:00:00.000Z");
const LATER = new Date("2026-12-06T20:05:00.000Z");

/** Joue un parcours mock comme le terminal : démarre, puis « suivant » `steps` fois, en sauvant à chaque réponse. */
async function playPath(topic: string, steps: number, start: Progress = emptyProgress()): Promise<Progress> {
  const tutor = new MockTutor(new MockSourceProvider());
  const begun = beginPath(start, topic, await tutor.startPath(topic), NOW);
  assert.ok(begun);
  let progress = begun.progress;
  for (let i = 0; i < steps; i++) {
    progress = recordPathTurn(progress, begun.topic, "suivant", await tutor.ask("suivant"), LATER);
  }
  return progress;
}

async function tempFile(): Promise<string> {
  return join(await mkdtemp(join(tmpdir(), "study-buddy-")), "sous-dossier", "progress.json");
}

describe("Progression des parcours (US-6.1)", () => {
  it("repère la dernière « Leçon N/M » d'une réponse", () => {
    assert.deepEqual(findLesson("[mock] Leçon 2/5 — Les commits"), { current: 2, total: 5 });
    assert.deepEqual(findLesson("Bravo !\n## **Leçon 3 / 5 — Les branches**\n…"), { current: 3, total: 5 });
    // Un rappel du plan plus bas ne fait pas sauter la progression à la dernière leçon.
    assert.deepEqual(findLesson("Leçon 2/5 — Index\n…\nPlan :\nLeçon 5/5 — Remote"), { current: 2, total: 5 });
    assert.equal(findLesson("Avant la Leçon 4/5, révise."), undefined);
    assert.equal(findLesson("Leçon 7/5 — incohérent"), undefined);
    assert.equal(findLesson("Tape « suivant » pour commencer la leçon 1."), undefined);
  });

  it("enregistre la leçon atteinte et le fil après chaque réponse", async () => {
    const progress = await playPath("git", 2);
    const git = progress.paths.git;
    assert.equal(git.currentLesson, 2);
    assert.equal(git.totalLessons, 5);
    assert.equal(git.turns.length, 5); // plan + 2 × (suivant + leçon)
    assert.equal(git.startedAt, NOW.toISOString());
    assert.equal(git.updatedAt, LATER.toISOString());
  });

  it("une question annexe ne fait pas reculer la leçon atteinte", async () => {
    const progress = recordPathTurn(await playPath("git", 2), "git", "c'est quoi un commit ?", "Réponse", LATER);
    assert.equal(progress.paths.git.currentLesson, 2);
    assert.equal(progress.paths.git.turns.length, 7);
  });

  it("garde un parcours par sujet ; relancer un sujet le remet à zéro sans toucher aux autres", async () => {
    let progress = await playPath("git", 2);
    progress = await playPath("maths", 1, progress);
    progress = await playPath("git", 0, progress);
    assert.equal(progress.paths.git.currentLesson, 0);
    assert.equal(progress.paths.git.turns.length, 1);
    assert.equal(progress.paths.maths.currentLesson, 1);
  });

  it("plan refusé : rien n'est enregistré, l'ancien parcours reste intact (US-5.1)", async () => {
    const before = await playPath("git", 2);
    const copy = structuredClone(before);
    assert.equal(beginPath(before, "git", { accepted: false, text: "Je ne sais pas" }, LATER), undefined);
    assert.deepEqual(before, copy);
  });

  it("ne sauve rien pour un sujet inconnu", () => {
    assert.equal(beginPath(emptyProgress(), "cuisine", { accepted: true, text: "plan" }, NOW), undefined);
  });

  it("ignore un sujet abîmé mais garde les autres ; refuse un format inconnu", async () => {
    const progress = await playPath("git", 1);
    const damaged = { ...progress, paths: { ...progress.paths, aws: { topic: "aws", turns: "?" } } };
    assert.deepEqual(Object.keys(parseProgress(damaged)!.paths), ["git"]);
    assert.equal(parseProgress({ version: 2, paths: {} }), undefined);
    assert.equal(parseProgress(null), undefined);
  });
});

describe("Sauvegarde dans un fichier local (US-6.1)", () => {
  it("relit ce qui a été sauvé, même après « redémarrage » (nouveau store)", async () => {
    const file = await tempFile();
    const progress = await playPath("git", 3);
    await new FileProgressStore(file).save(progress);

    const loaded = await new FileProgressStore(file).load();
    assert.equal(loaded.warning, undefined);
    assert.deepEqual(loaded.progress, progress);
  });

  it("démarre à vide sans avertissement quand le fichier n'existe pas", async () => {
    const loaded = await new FileProgressStore(await tempFile()).load();
    assert.deepEqual(loaded, { progress: emptyProgress() });
  });

  it("met de côté un fichier abîmé au lieu de l'écraser", async () => {
    const dir = await mkdtemp(join(tmpdir(), "study-buddy-"));
    const file = join(dir, "progress.json");
    await writeFile(file, "{ pas du json", "utf8");

    const loaded = await new FileProgressStore(file).load();
    assert.deepEqual(loaded.progress, emptyProgress());
    assert.match(loaded.warning ?? "", /illisible/);
    const backups = (await readdir(dir)).filter((name) => name.startsWith("progress.json.abime-"));
    assert.equal(backups.length, 1);
    assert.equal(await readFile(join(dir, backups[0]), "utf8"), "{ pas du json");
  });
});

describe("Reprise d'un parcours (US-6.2)", () => {
  it("propose les parcours non terminés, le plus récent en premier", async () => {
    let progress = await playPath("git", 2);
    progress = await playPath("aws", 1, progress);
    // AWS a été joué après Git : on le rajeunit à la main pour vérifier le tri.
    progress.paths.aws.updatedAt = "2026-12-07T08:00:00.000Z";
    assert.deepEqual(
      pathsToResume(progress).map((p) => p.topic),
      ["aws", "git"],
    );
    assert.equal(describePath(progress.paths.git), "Git et workflow développeur — leçon 2/5");
    assert.match(describePath((await playPath("git", 0)).paths.git), /plan affiché/);
  });

  it("considère un parcours terminé dès la dernière leçon atteinte", async () => {
    const progress = await playPath("git", 5);
    assert.equal(isPathFinished(progress.paths.git), true);
    assert.deepEqual(pathsToResume(progress), []);
    assert.equal(isPathFinished((await playPath("git", 4)).paths.git), false);
  });

  it("retrouve un parcours à partir du sujet tapé librement", async () => {
    const progress = await playPath("git", 1);
    assert.equal(findPath(progress, "Git")?.topic, "git");
    assert.equal(findPath(progress, "aws"), undefined);
    assert.equal(findPath(progress, "cuisine"), undefined);
  });

  it("reprend le mock à la leçon suivante, sans repasser par le plan", async () => {
    const progress = await playPath("git", 2);
    const tutor = new MockTutor(new MockSourceProvider());
    tutor.resumePath("git", turnsForResume(progress.paths.git.turns));
    assert.match(await tutor.ask("suivant"), /Leçon 3\/5/);
  });

  it("plafonne le fil renvoyé au tuteur : le plan + les derniers échanges", () => {
    const turns: Turn[] = [{ role: "tutor", text: "plan" }];
    for (let i = 1; i <= 30; i++) {
      turns.push({ role: "user", text: `question ${i}` }, { role: "tutor", text: `réponse ${i}`.padEnd(9000, ".") });
    }
    const kept = turnsForResume(turns);
    assert.ok(kept.length <= PATH_LIMITS.maxTurns);
    assert.equal(kept[0].text, "plan");
    assert.equal(kept[1].role, "user");
    assert.equal(kept.at(-1)?.role, "tutor");
    assert.match(kept.at(-1)!.text, /^réponse 30/);
    assert.ok(kept.every((t) => t.text.length <= PATH_LIMITS.maxTurnLength));
    // Le fil d'origine (celui du fichier) n'est pas modifié.
    assert.equal(turns.length, 61);
  });
});

describe("bilan /progres (US-6.3)", () => {
  it("invite à démarrer un parcours quand il n'y en a aucun", () => {
    assert.equal(formatProgressReport(emptyProgress()), "Aucun parcours pour l'instant. Pour en démarrer un : /parcours git");
  });

  it("liste les parcours du plus récent au plus ancien, avec statut, date et total", async () => {
    let progress = await playPath("git", 2);
    progress = await playPath("aws", 5, progress);
    progress = await playPath("maths", 0, progress);
    // Dates distinctes : AWS le plus récent, puis Git, puis maths (plan seulement).
    progress.paths.aws.updatedAt = "2026-12-07T10:00:00.000Z";
    progress.paths.git.updatedAt = "2026-12-06T23:30:00.000Z";
    progress.paths.maths.updatedAt = "2026-12-01T08:00:00.000Z";

    const lines = formatProgressReport(progress, "UTC").split("\n");
    assert.deepEqual(lines, [
      "📊 Ta progression :",
      `  - ${progress.paths.aws.label} — leçon 5/5 · dernière activité le 07/12/2026 · terminé`,
      `  - ${progress.paths.git.label} — leçon 2/5 · dernière activité le 06/12/2026 · en cours → /parcours git`,
      `  - ${progress.paths.maths.label} — plan affiché, leçon 1 pas encore commencée · dernière activité le 01/12/2026 · en cours → /parcours maths`,
      "Total : 3 parcours, 7 leçons vues, 1 terminé.",
    ]);
  });

  it("affiche la date dans le fuseau demandé", async () => {
    const progress = await playPath("git", 1);
    progress.paths.git.updatedAt = "2026-12-06T23:30:00.000Z";
    assert.match(formatProgressReport(progress, "Europe/Paris"), /le 07\/12\/2026/);
    assert.match(formatProgressReport(progress, "UTC"), /Total : 1 parcours, 1 leçon vue, 0 terminé\./);
  });
});
