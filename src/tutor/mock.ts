import { guessSubject, subjectsList, type Subject } from "../config/subjects.ts";
import { MOCK_PATHS } from "../mocks/pages.ts";
import type { SourceProvider } from "../sources/types.ts";
import { noSourceMessage } from "./guard.ts";
import { MOCK_MODEL } from "./cost.ts";
import type { PathStart, Tutor, Turn, UsageListener } from "./types.ts";

/** Repère « Leçon 3/5 » dans une réponse du mock : c'est ce qui permet de reprendre un parcours. */
const LESSON_MARK = /^\[mock\] Leçon (\d+)\//;
const PATH_DONE = "[mock] Parcours terminé";

/**
 * Tuteur fictif : imite le comportement de l'agent (lire la source, expliquer, citer)
 * pour pouvoir développer et tester toute l'app gratuitement.
 */
export class MockTutor implements Tutor {
  /** Parcours en cours : sujet + numéro de la prochaine leçon. */
  private path: { subject: Subject; next: number } | undefined;
  private readonly onUsage: UsageListener;

  constructor(
    private readonly sources: SourceProvider,
    options: { onUsage?: UsageListener } = {},
  ) {
    this.onUsage = options.onUsage ?? (() => {});
  }

  async ask(question: string): Promise<string> {
    return this.reportUsage(question, await this.answer(question));
  }

  async startPath(topic: string): Promise<PathStart> {
    const start = await this.openPath(topic);
    this.reportUsage(topic, start.text);
    return start;
  }

  /**
   * Imite le compteur de l'API (US-1.3) : environ 4 caractères par token, au prix « mock » (gratuit).
   * Ça permet de voir et tester l'affichage des coûts sans clé.
   */
  private reportUsage(sent: string, answer: string): string {
    this.onUsage(
      { inputTokens: Math.ceil(sent.length / 4), outputTokens: Math.ceil(answer.length / 4) },
      MOCK_MODEL,
    );
    return answer;
  }

  private async answer(question: string): Promise<string> {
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

  private async openPath(topic: string): Promise<PathStart> {
    // Comme le vrai tuteur : un plan refusé fait quitter le parcours précédent.
    this.path = undefined;
    const subject = this.pathSubject(topic);
    if (!subject) {
      const text = `[mock] Pas de parcours pour « ${topic} ». Essaie : ${Object.keys(MOCK_PATHS).join(", ")}.`;
      return { accepted: false, text };
    }
    const source = await this.sourceLine(subject);
    if (!source) return { accepted: false, text: `[mock] ${noSourceMessage()}` };
    this.path = { subject, next: 0 };
    const plan = MOCK_PATHS[subject.id]
      .map(({ title, goal, chapter }, i) => `${i + 1}. ${title} — ${goal} (chapitre : ${chapter})`)
      .join("\n");
    const text = `[mock] Parcours « ${subject.label} » :\n${plan}\n\n${source}\n\nTape « suivant » pour commencer la leçon 1.`;
    return { accepted: true, text };
  }

  /** Retrouve la prochaine leçon d'après la dernière « Leçon N/… » de l'historique. */
  resumePath(topic: string, history: Turn[]): void {
    const subject = this.pathSubject(topic);
    if (!subject) return;
    const tutorTurns = history.filter((t) => t.role === "tutor");
    if (tutorTurns.at(-1)?.text.startsWith(PATH_DONE)) return;
    let next = 0;
    for (const turn of tutorTurns) {
      const lesson = LESSON_MARK.exec(turn.text);
      if (lesson) next = Number(lesson[1]);
    }
    this.path = { subject, next };
  }

  private pathSubject(topic: string): Subject | undefined {
    const subject = guessSubject(topic);
    return subject && MOCK_PATHS[subject.id] ? subject : undefined;
  }

  /** Ligne « Source : … » de la page de départ du sujet, ou `undefined` si elle est illisible. */
  private async sourceLine(subject: Subject): Promise<string | undefined> {
    try {
      const page = await this.sources.fetchPage(subject.startUrl);
      return `Source : ${page.title} — ${page.url}`;
    } catch {
      return undefined;
    }
  }

  private async nextLesson(): Promise<string> {
    const { subject, next } = this.path!;
    const lessons = MOCK_PATHS[subject.id];
    if (next >= lessons.length) {
      this.path = undefined;
      return `${PATH_DONE}, bravo ! Pose-moi une question ou lance un autre parcours.`;
    }
    const source = await this.sourceLine(subject);
    if (!source) return `[mock] ${noSourceMessage()}`;
    this.path!.next += 1;
    return (
      `[mock] Leçon ${next + 1}/${lessons.length} — ${lessons[next].title}\n` +
      "(Ici, le vrai tuteur expliquerait la notion à partir de la doc officielle et poserait une question de vérification.)\n\n" +
      `${source}\n\nTape « suivant » pour continuer.`
    );
  }
}
