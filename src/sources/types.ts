/** Une page de documentation, réduite à son texte. */
export interface DocPage {
  url: string;
  title: string;
  /** Extrait de texte (tronqué) : on résume et on cite, on ne recopie pas la page. */
  excerpt: string;
}

/**
 * Interface unique pour lire une doc officielle.
 * Deux implémentations : `mock` (pages fictives locales) et `real` (vrai téléchargement).
 */
export interface SourceProvider {
  fetchPage(url: string): Promise<DocPage>;
}
