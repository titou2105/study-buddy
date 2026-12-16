/** Taille max de l'extrait renvoyé à l'IA : assez pour expliquer, trop peu pour recopier. */
export const MAX_EXCERPT_CHARS = 6000;

/** Contexte gardé avant le mot cherché, pour que l'extrait ne commence pas au milieu d'une explication. */
const CONTEXT_BEFORE = 300;

/**
 * Coupe le texte d'une page à `maxChars` caractères.
 * Sans `search`, l'extrait part du début. Avec `search` (ex. « gitignore »), il part juste avant la
 * première fois où le mot apparaît : sur une longue page, la section utile est souvent au-delà des
 * 6000 premiers caractères (US-2.10). Mot introuvable : on revient au début de la page.
 */
export function excerptAround(text: string, search: string | undefined, maxChars = MAX_EXCERPT_CHARS): string {
  const needle = search?.trim().toLowerCase();
  const found = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (found <= CONTEXT_BEFORE) return text.slice(0, maxChars);
  // On recule jusqu'au début d'un mot, pour ne pas couper le premier en deux.
  const start = text.lastIndexOf(" ", found - CONTEXT_BEFORE) + 1;
  return `… ${text.slice(start, start + maxChars)}`;
}
