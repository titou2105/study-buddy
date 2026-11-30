import { guessSubject, subjectsList } from "../config/subjects.ts";
import { MOCK_PATHS } from "../mocks/pages.ts";
import type { SourceProvider } from "../sources/types.ts";
import { noSourceMessage } from "./guard.ts";
import type { Tutor } from "./types.ts";

/**
 * Tuteur fictif : imite le comportement de l'agent (lire la source, expliquer, citer)
 * pour pouvoir développer et tester toute l'app gratuitement.
 */
export class MockTutor implements Tutor {
  /** Parcours en cours : sujet + numéro de la prochaine leçon. */
  private path: { subjectId: string; next: number } | undefined;

  constructor(private readonly sources: SourceProvider) {}

  async ask(question: string): Promise<string> {
    if (this.path && /^(suivant|ok|continue|next)\b/i.test(question.trim())) {
      return this.nextLesson();
    }

    const subject = guessSubject(question);
    if (!subject) {
      return (
        "[mock] Hors sujet : désolé, je ne réponds qu'à partir de sources de confiance, sur ces sujets : " +
        `${subjectsList()}. Pose-moi une question sur l'un d'eux !`
      );
    }

    // Pas de page lisible : on le dit au lieu d'inventer (US-2.5).
    let page;
    try {
      page = await this.sources.fetchPage(subject.startUrl);
    } catch {
      return `[mock] ${noSourceMessage()}`;
    }
    return [
      `[mock] D'après la doc officielle (${subject.label}) :`,
      page.excerpt,
      "",
      `Source : ${page.title} — ${page.url}`,
    ].join("\n");
  }

  async startPath(topic: string): Promise<string> {
    const subject = guessSubject(topic);
    if (!subject || !MOCK_PATHS[subject.id]) {
      return `[mock] Pas de parcours pour « ${topic} ». Essaie : ${Object.keys(MOCK_PATHS).join(", ")}.`;
    }
    this.path = { subjectId: subject.id, next: 0 };
    const plan = MOCK_PATHS[subject.id].map((title, i) => `  ${i + 1}. ${title}`).join("\n");
    return `[mock] Parcours « ${subject.label} » :\n${plan}\n\nTape « suivant » pour commencer la leçon 1.`;
  }

  private nextLesson(): string {
    const { subjectId, next } = this.path!;
    const lessons = MOCK_PATHS[subjectId];
    if (next >= lessons.length) {
      this.path = undefined;
      return "[mock] Parcours terminé, bravo ! Pose-moi une question ou lance un autre /parcours.";
    }
    this.path!.next += 1;
    return (
      `[mock] Leçon ${next + 1}/${lessons.length} — ${lessons[next]}\n` +
      "(Ici, le vrai tuteur expliquerait la notion à partir de la doc officielle et poserait une question de vérification.)\n" +
      "Tape « suivant » pour continuer."
    );
  }
}
