import { extractUrls, normalizeUrl } from "../sources/urls.ts";

/**
 * Réponse prête à afficher dans une interface graphique (US-3.2).
 * Le tuteur rend du texte ; le web a besoin, en plus, de la liste des sources pour en faire des liens.
 */
export interface StructuredAnswer {
  /** Le texte de la réponse, tel que le tuteur l'a écrit. */
  text: string;
  /** Les URL citées, dans l'ordre d'apparition, sans doublon. */
  sources: string[];
}

/** Sépare le texte et ses sources. Deux formes d'une même page (accents, ancre, / final) ne comptent qu'une fois. */
export function structureAnswer(answer: string): StructuredAnswer {
  const seen = new Set<string>();
  const sources: string[] = [];
  for (const url of extractUrls(answer)) {
    const key = normalizeUrl(url);
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push(url);
  }
  return { text: answer.trim(), sources };
}
