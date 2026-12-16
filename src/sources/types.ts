/** Un lien trouvé dans une page, vers une autre page autorisée. */
export interface DocLink {
  title: string;
  url: string;
}

/** Une page de documentation, réduite à son texte. */
export interface DocPage {
  url: string;
  title: string;
  /** Extrait de texte (tronqué) : on résume et on cite, on ne recopie pas la page. */
  excerpt: string;
  /**
   * Liens vers d'autres pages autorisées (US-2.10) : le tuteur les suit au lieu de deviner des adresses.
   * Absent quand la page n'en donne pas (articles Wikipédia lus par l'API, pages mock simples).
   */
  links?: DocLink[];
}

/** Options d'une lecture de page. */
export interface FetchOptions {
  /** Mot ou expression à chercher : l'extrait commence juste avant (US-2.10). */
  search?: string;
}

/**
 * Interface unique pour lire une doc officielle.
 * Deux implémentations : `mock` (pages fictives locales) et `real` (vrai téléchargement).
 */
export interface SourceProvider {
  fetchPage(url: string, options?: FetchOptions): Promise<DocPage>;
}
