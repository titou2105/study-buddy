import { isAllowedUrl } from "../config/subjects.ts";
import type { DocPage, FetchOptions, SourceProvider } from "./types.ts";

/** Une lecture de page notée par le mouchard. */
export interface FetchRecord {
  /** URL demandée par le tuteur. */
  requestedUrl: string;
  /** URL de la page obtenue (peut différer après une redirection), si la lecture a réussi. */
  pageUrl?: string;
  /** `ok` : page lue ; `bloquée` : hors liste blanche ; `erreur` : page introuvable, réseau… */
  status: "ok" | "bloquée" | "erreur";
  error?: string;
  /** La page lue (titre, extrait), si la lecture a réussi : le juge de fidélité la compare à la réponse (US-2.2). */
  page?: DocPage;
}

/**
 * « Mouchard » : entoure une vraie source et note chaque page demandée, sans rien changer au reste.
 * Sert au jeu de test (US-2.1) à vérifier ce que le tuteur a réellement lu.
 */
export class RecordingSourceProvider implements SourceProvider {
  readonly records: FetchRecord[] = [];

  constructor(private readonly inner: SourceProvider) {}

  /**
   * Note une adresse devinée que le tuteur a refusée avant tout téléchargement (US-2.10).
   * Elle compte comme une page en erreur : sinon le jeu de test ne verrait plus les adresses devinées.
   */
  recordRefusedGuess(url: string, reason: string): void {
    this.records.push({ requestedUrl: url, status: "erreur", error: reason });
  }

  async fetchPage(url: string, options?: FetchOptions): Promise<DocPage> {
    try {
      const page = await this.inner.fetchPage(url, options);
      this.records.push({ requestedUrl: url, pageUrl: page.url, status: "ok", page });
      return page;
    } catch (err) {
      this.records.push({
        requestedUrl: url,
        status: isAllowedUrl(url) ? "erreur" : "bloquée",
        error: err instanceof Error ? err.message : String(err),
      });
      throw err; // le tuteur doit voir l'erreur, comme sans mouchard
    }
  }
}
