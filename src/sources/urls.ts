/**
 * Outils sur les URL citées dans une réponse.
 * Partagés par le garde-fou du tuteur (US-2.5) et le jeu de test (US-2.1).
 */

/** Toutes les URL citées dans une réponse (ponctuation finale retirée). */
export function extractUrls(answer: string): string[] {
  const raw = answer.match(/https?:\/\/[^\s<>()"'«»[\]]+/g) ?? [];
  return raw.map((u) => u.replace(/[.,;:!?]+$/, ""));
}

/**
 * Forme comparable d'une URL : accents encodés, sans #ancre ni / final.
 * Ainsi « …/wiki/Dérivée » et « …/wiki/D%C3%A9riv%C3%A9e » sont reconnues comme la même page.
 */
export function normalizeUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    url.hash = "";
    return url.href.replace(/\/$/, "");
  } catch {
    return rawUrl;
  }
}
