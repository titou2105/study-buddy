import type { DocPage } from "../sources/types.ts";
import type { TokenUsage } from "../tutor/cost.ts";

/**
 * Juge de fidélité (US-2.2) : un second modèle relit la réponse du tuteur à côté des pages
 * qu'il a citées, et dit s'il a inventé quelque chose. Comme un correcteur qui vérifie une
 * copie avec le manuel ouvert à côté.
 * Deux implémentations : `mock` (gratuite, prévisible) et `claude` (Haiku par défaut).
 */

/** Les trois notes possibles. */
export const VERDICT_NOTES = ["fidèle", "partielle", "infidèle"] as const;
export type VerdictNote = (typeof VERDICT_NOTES)[number];

export interface Verdict {
  note: VerdictNote;
  /** Une ou deux phrases qui expliquent la note. */
  justification: string;
  /**
   * Les affirmations de la réponse que les pages n'appuient pas (US-2.9). Vide = « fidèle ».
   * Un oubli n'y figure jamais : on sanctionne ce que le tuteur invente, pas ce qu'il ne dit pas.
   */
  unsupported: string[];
}

/** Le texte affiché dans le terminal et le rapport : la justification, puis les affirmations en cause. */
export function describeVerdict(verdict: Verdict): string {
  if (verdict.unsupported.length === 0) return verdict.justification;
  const claims = verdict.unsupported.map((c) => `« ${c} »`).join(" ; ");
  return `${verdict.justification} Non appuyé : ${claims}.`.trim();
}

/** Ce que le juge reçoit : la question, la réponse, et les pages citées ET réellement lues. */
export interface JudgeInput {
  question: string;
  answer: string;
  pages: DocPage[];
}

/** Le verdict, plus les tokens consommés et le modèle facturé (pour le coût du passage). */
export interface JudgeResult {
  verdict: Verdict;
  usage: TokenUsage;
  model: string;
}

export interface Judge {
  judge(input: JudgeInput): Promise<JudgeResult>;
}
