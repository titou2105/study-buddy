import { SUBJECTS } from "../config/subjects.ts";
import type { Tutor, Turn } from "../tutor/types.ts";

/**
 * Parcours de cours sur le web (US-3.5).
 * Le serveur web ne garde rien entre deux messages : le navigateur renvoie tout le fil à chaque fois.
 * Ce fil vient de l'extérieur, donc on le vérifie et on le plafonne avant de le donner au tuteur
 * (en mode réel, chaque caractère renvoyé au modèle coûte de l'argent).
 */

/** Ce que le navigateur envoie pour avancer d'une étape. */
export interface PathStep {
  /** Identifiant d'un sujet de la liste (`git`, `aws`…). */
  topic: string;
  /** Le fil jusqu'ici : vide pour démarrer, sinon commence et finit par une réponse du tuteur. */
  history: Turn[];
  /** Le nouveau message du visiteur (ignoré au démarrage). */
  message: string;
}

/** Plafonds : un parcours de 5 leçons avec quelques questions tient largement dedans. */
export const PATH_LIMITS = {
  maxTurns: 40,
  maxTurnLength: 8000,
  maxMessageLength: 500,
} as const;

/** Vérifie le corps JSON reçu. Renvoie l'étape propre, ou un message d'erreur lisible par le visiteur. */
export function parsePathStep(body: unknown): PathStep | { error: string } {
  const raw = (body ?? {}) as { topic?: unknown; history?: unknown; message?: unknown };

  const topic = typeof raw.topic === "string" ? raw.topic.trim() : "";
  if (!SUBJECTS.some((s) => s.id === topic)) {
    return { error: "Choisis un sujet de la liste pour lancer un parcours." };
  }

  const history = parseHistory(raw.history);
  if (!history) {
    return { error: "Le fil du parcours est illisible. Lance un nouveau parcours." };
  }

  const message = typeof raw.message === "string" ? raw.message.trim() : "";
  if (history.length > 0 && !message) {
    return { error: "Écris un message avant d'envoyer." };
  }
  if (message.length > PATH_LIMITS.maxMessageLength) {
    return { error: `Ton message est trop long (${PATH_LIMITS.maxMessageLength} caractères au plus).` };
  }
  return { topic, history, message };
}

/** Réponse à une étape. */
export interface PathStepAnswer {
  text: string;
  /** Présent si le tuteur devait donner un plan et qu'il a été refusé : à afficher, pas à enregistrer (US-5.1). */
  planRefused?: true;
}

/** Joue une étape : démarre le parcours, ou le reprend puis répond au nouveau message. */
export async function runPathStep(tutor: Tutor, step: PathStep): Promise<PathStepAnswer> {
  if (step.history.length === 0) {
    const { accepted, text } = await tutor.startPath(step.topic);
    return accepted ? { text } : { text, planRefused: true };
  }
  tutor.resumePath(step.topic, step.history);
  return { text: await tutor.ask(step.message) };
}

/**
 * Un fil valide alterne tuteur / visiteur, en commençant et finissant par le tuteur.
 * Renvoie `undefined` s'il est mal formé ou a trop de messages. Un message trop long est coupé, pas refusé :
 * une longue leçon de Claude ne doit pas bloquer le parcours à l'étape suivante.
 */
function parseHistory(value: unknown): Turn[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > PATH_LIMITS.maxTurns) return undefined;
  if (value.length > 0 && value.length % 2 === 0) return undefined; // doit finir par le tuteur

  const turns: Turn[] = [];
  for (const [i, item] of value.entries()) {
    const { role, text } = (item ?? {}) as { role?: unknown; text?: unknown };
    const expected = i % 2 === 0 ? "tutor" : "user";
    if (role !== expected || typeof text !== "string") return undefined;
    turns.push({ role: expected, text: text.slice(0, PATH_LIMITS.maxTurnLength) });
  }
  return turns;
}
