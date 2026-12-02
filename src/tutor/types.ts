import type { TokenUsage } from "./cost.ts";

/**
 * Interface unique du tuteur. Deux implémentations :
 * - `mock`   : réponses fictives, gratuites, sans clé API ;
 * - `claude` : vrai agent Claude qui lit les docs officielles.
 * Le tuteur garde l'historique de la conversation (il est "avec état").
 */
export interface Tutor {
  /** Question libre : le tuteur explique et cite sa source. */
  ask(question: string): Promise<string>;
  /** Passe en mode parcours de cours sur un sujet. */
  startPath(topic: string): Promise<string>;
  /**
   * Reprend un parcours déjà commencé, sans rien demander au modèle (US-3.5).
   * Le web en a besoin : son serveur oublie tout entre deux messages, c'est le navigateur qui garde le fil.
   * `history` commence par la réponse du tuteur à `startPath(topic)`, puis alterne visiteur / tuteur.
   */
  resumePath(topic: string, history: Turn[]): void;
}

/** Reçoit les tokens consommés par une réponse et le modèle qui l'a produite (US-1.3). */
export type UsageListener = (usage: TokenUsage, model: string) => void;

/** Un message de la conversation, en texte simple (ce que la page affiche et stocke). */
export interface Turn {
  role: "user" | "tutor";
  text: string;
}
