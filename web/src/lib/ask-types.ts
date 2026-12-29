/** Contrat entre la page (navigateur) et la route `POST /api/ask` (serveur). */

/** Longueur maximale d'une question : assez pour une vraie question, pas pour coller une page entière. */
export const MAX_QUESTION_LENGTH = 500;

export interface AskRequest {
  question: string;
}

/**
 * Nombre maximal de messages dans le fil d'un parcours : le même plafond que `PATH_LIMITS.maxTurns`
 * côté moteur (copié ici car la page ne peut pas importer le moteur, réservé au serveur).
 */
export const PATH_MAX_TURNS = 40;

/** Un message du fil d'un parcours, tel que le navigateur le stocke et le renvoie à `POST /api/path`. */
export interface PathTurn {
  role: "user" | "tutor";
  text: string;
  /** Sources de ce message (seulement pour le tuteur), gardées pour l'affichage. */
  sources?: string[];
  /** Avertissement affiché avec ce message : la démo a remplacé le vrai tuteur (US-3.4). */
  notice?: string;
}

/** Réponse des routes `/api/ask` et `/api/path` : soit la réponse du tuteur, soit un message d'erreur lisible. */
export type AskResponse = TutorAnswer | { error: string };

export interface TutorAnswer {
  text: string;
  sources: string[];
  notice?: string;
  /** Le plan du parcours a été refusé, faute de source : on l'affiche sans l'enregistrer (US-5.1). */
  planRefused?: true;
}

/** Les deux modes affichés dans le bandeau. */
export type TutorMode = "mock" | "claude";
