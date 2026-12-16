import { APIConnectionError, APIError } from "@anthropic-ai/sdk";

/**
 * Qui lit le message (US-1.2) :
 * - `owner` : Thomas dans son terminal, qui peut corriger son `.env` ;
 * - `visitor` : un visiteur du site web, à qui on ne parle ni de clé ni de fichier de config.
 */
export type ErrorAudience = "owner" | "visitor";

/**
 * Traduit une erreur du tuteur en message clair, en français, sans détail technique.
 * Le détail brut (code HTTP, JSON de l'API) reste dans les journaux : l'écran n'affiche que ceci.
 */
export function friendlyError(error: unknown, audience: ErrorAudience = "owner"): string {
  const owner = audience === "owner";

  // Réseau coupé, DNS en panne ou délai dépassé : aucune réponse de l'API.
  // (Vérifié avant APIError : APIConnectionError en hérite, sans code HTTP.)
  if (error instanceof APIConnectionError) {
    return owner
      ? "Impossible de joindre Claude : vérifie ta connexion internet, puis réessaie."
      : "Le tuteur est injoignable pour le moment. Réessaie dans un instant.";
  }

  if (error instanceof APIError) {
    const status = error.status;
    if (status === 401 || status === 403) {
      return owner
        ? "Ta clé API est refusée : vérifie ANTHROPIC_API_KEY dans ton fichier .env (ou repasse en LLM_PROVIDER=mock)."
        : "Le tuteur est mal configuré pour le moment. Réessaie plus tard.";
    }
    if (status === 402 || isCreditError(error)) {
      return owner
        ? "Ton crédit API est épuisé : recharge-le sur console.anthropic.com, ou repasse en LLM_PROVIDER=mock."
        : "Le tuteur est en pause pour le moment. Réessaie plus tard.";
    }
    if (status === 404) {
      return owner
        ? "Modèle introuvable : vérifie CLAUDE_MODEL dans ton fichier .env (laisse-le vide pour Haiku)."
        : "Le tuteur est mal configuré pour le moment. Réessaie plus tard.";
    }
    if (status === 429) {
      return "Trop de questions d'un coup : attends une minute, puis réessaie.";
    }
    if (status !== undefined && status >= 500) {
      return "Claude est surchargé ou en panne en ce moment. Réessaie dans quelques minutes.";
    }
  }

  // Clé absente : le SDK lève une simple Error avant tout appel réseau, reconnaissable seulement à son texte.
  if (error instanceof Error && /could not resolve authentication method/i.test(error.message)) {
    return owner
      ? "Aucune clé API trouvée : renseigne ANTHROPIC_API_KEY dans ton fichier .env (ou repasse en LLM_PROVIDER=mock)."
      : "Le tuteur est mal configuré pour le moment. Réessaie plus tard.";
  }

  return "Le tuteur n'a pas pu répondre. Réessaie dans un instant.";
}

/**
 * Crédit épuisé : l'API répond parfois 400 au lieu de 402.
 * On ne peut alors s'appuyer que sur le texte (instable, d'où ce repli limité au code 400).
 */
function isCreditError(error: APIError): boolean {
  return error.status === 400 && /credit balance/i.test(error.apiMessage ?? error.message);
}
