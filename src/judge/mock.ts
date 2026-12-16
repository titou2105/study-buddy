import { MOCK_MODEL, NO_USAGE } from "../tutor/cost.ts";
import type { Judge, JudgeInput, JudgeResult } from "./types.ts";

/**
 * Juge fictif : gratuit et prévisible, pour tester la mécanique du jeu de test sans clé API.
 * Il ne lit pas vraiment la réponse : il vérifie seulement qu'il a une page à comparer.
 * La vraie mesure de fidélité vient du juge Claude.
 */
export class MockJudge implements Judge {
  async judge(input: JudgeInput): Promise<JudgeResult> {
    const withText = input.pages.filter((p) => p.excerpt.trim().length > 0);
    const verdict =
      withText.length > 0
        ? { note: "fidèle" as const, justification: `(mock) ${withText.length} page(s) lue(s) à comparer.`, unsupported: [] }
        : { note: "infidèle" as const, justification: "(mock) Aucune page lue à comparer.", unsupported: ["toute la réponse (non vérifiable)"] };
    return { verdict, usage: NO_USAGE, model: MOCK_MODEL };
  }
}
