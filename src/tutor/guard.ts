import { subjectsList } from "../config/subjects.ts";
import { extractUrls, normalizeUrl } from "../sources/urls.ts";
import type { PathStart } from "./types.ts";

/**
 * Garde-fou « pas de source, pas de réponse » (US-2.5).
 * Le prompt demande à Claude de citer ce qu'il a lu, mais un modèle peut désobéir.
 * Ce contrôle, fait par le code, bloque toute réponse qui n'est pas appuyée sur une page lue.
 */

/** Réponse standard quand le tuteur n'a pas de source fiable. */
export function noSourceMessage(): string {
  return (
    "Je ne sais pas : je n'ai pas trouvé de source fiable pour répondre, et je préfère ne rien inventer.\n" +
    `Reformule ta question, ou choisis un de mes sujets : ${subjectsList()}.`
  );
}

/** Vrai si la réponse s'annonce comme un refus (format demandé à Claude dans le prompt). */
export function isDeclaredRefusal(answer: string): boolean {
  return /^(hors sujet|je ne sais pas)\b/i.test(answer.trim());
}

export interface GuardOptions {
  /**
   * Mode parcours : les échanges courts (« Bravo, c'est juste ! ») n'ont pas à citer de source.
   * On y bloque seulement les sources inventées (citées sans avoir été lues).
   */
  inPath?: boolean;
}

/**
 * Laisse passer la réponse si elle est appuyée sur des pages réellement lues,
 * sinon la remplace par un « je ne sais pas ».
 * @param readUrls URL lues avec succès pendant la conversation (forme normalisée).
 */
export function guardAnswer(answer: string, readUrls: ReadonlySet<string>, options: GuardOptions = {}): string {
  const cited = extractUrls(answer);
  const invented = cited.filter((u) => !readUrls.has(normalizeUrl(u)));

  // Une source citée sans avoir été lue est peut-être inventée : jamais acceptable.
  if (invented.length > 0) return noSourceMessage();
  // Un refus annoncé, sans source, est la bonne réponse à une question hors sujet.
  if (cited.length === 0 && isDeclaredRefusal(answer)) return answer;
  // Ailleurs qu'en parcours, une explication sans source est bloquée.
  if (cited.length === 0 && !options.inPath) return noSourceMessage();
  return answer;
}

/**
 * Garde-fou du plan de parcours (US-5.1), plus strict que celui des leçons : le plan doit citer au moins
 * une page lue, et un « je ne sais pas » n'est pas un plan, même s'il cite une page.
 * @param readUrls URL lues pendant cette réponse seulement (forme normalisée).
 */
export function guardPlan(answer: string, readUrls: ReadonlySet<string>): PathStart {
  const text = guardAnswer(answer, readUrls);
  // Un refus mis en forme (« **Je ne sais pas** ») reste un refus.
  const plain = text.replace(/^[\s#*_>]+/, "");
  return { accepted: text === answer && !isDeclaredRefusal(plain), text };
}
