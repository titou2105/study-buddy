import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  emptyProgress,
  parseProgress,
  type LoadedProgress,
  type Progress,
  type ProgressStore,
} from "../engine/progress.ts";

/**
 * Progression gardée dans un fichier JSON local (US-6.1), pour le terminal.
 * Gratuit, sans compte ; en contrepartie, elle reste sur cet ordinateur.
 */
export class FileProgressStore implements ProgressStore {
  constructor(private readonly file: string) {}

  async load(): Promise<LoadedProgress> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (error) {
      // Pas encore de sauvegarde (premier lancement) : on part de zéro, sans rien dire.
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return { progress: emptyProgress() };
      // Autre problème (droits, chemin qui est un dossier…) : on prévient, sans rien déplacer.
      const reason = error instanceof Error ? error.message : String(error);
      return { progress: emptyProgress(), warning: `Progression illisible (${reason}) : on repart de zéro.` };
    }

    let progress: Progress | undefined;
    try {
      progress = parseProgress(JSON.parse(text));
    } catch {
      progress = undefined;
    }
    if (progress) return { progress };

    // Fichier abîmé : on le met de côté plutôt que de l'écraser à la prochaine sauvegarde.
    const backup = `${this.file}.abime-${Date.now()}`;
    try {
      await rename(this.file, backup);
      return { progress: emptyProgress(), warning: `Progression illisible, mise de côté dans ${backup}.` };
    } catch {
      return { progress: emptyProgress(), warning: `Progression illisible (${this.file}) : on repart de zéro.` };
    }
  }

  /**
   * Écriture « atomique » : on écrit un fichier temporaire, puis on le renomme.
   * Si l'app est coupée en pleine écriture, l'ancienne sauvegarde reste intacte.
   */
  async save(progress: Progress): Promise<void> {
    // Le fil contient tes conversations : lisible par toi seul (sans effet sous Windows, utile sous Linux/macOS).
    await mkdir(dirname(this.file), { recursive: true, mode: 0o700 });
    const temp = `${this.file}.tmp`;
    await writeFile(temp, `${JSON.stringify(progress, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(temp, this.file);
  }
}
