/** Contrat entre la page (navigateur) et la route `POST /api/ask` (serveur). */

/** Longueur maximale d'une question : assez pour une vraie question, pas pour coller une page entière. */
export const MAX_QUESTION_LENGTH = 500;

export interface AskRequest {
  question: string;
}

/** Réponse de la route : soit la réponse du tuteur, soit un message d'erreur lisible. */
export type AskResponse = { text: string; sources: string[] } | { error: string };

/** Les deux modes affichés dans le bandeau. */
export type TutorMode = "mock" | "claude";
