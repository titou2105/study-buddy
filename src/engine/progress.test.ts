import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { FileProgressStore } from "../progress/file.ts";
import { MockSourceProvider } from "../sources/mock.ts";
import { MockTutor } from "../tutor/mock.ts";
import { beginPath, emptyProgress, findLesson, parseProgress, recordPathTurn, type Progress } from "./progress.ts";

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

  it("ne sauve rien pour un sujet inconnu", () => {
    assert.equal(beginPath(emptyProgress(), "cuisine", "Pas de parcours", NOW), undefined);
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
