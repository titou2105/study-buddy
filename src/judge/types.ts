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
