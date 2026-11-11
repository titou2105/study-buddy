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
}
