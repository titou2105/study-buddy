import { guessSubject } from "../config/subjects.ts";
import type { Turn } from "../tutor/types.ts";

/**
 * Progression des parcours (US-6.1) : fonctions pures, sans fichier ni écran.
 * Le terminal la sauvegarde sur disque après chaque réponse ; plus tard, la reprise (US-6.2)
 * et la commande /progres (US-6.3) la reliront, et Supabase (US-6.5) pourra la stocker.
 */

/** Où en est un parcours sur un sujet. */
export interface PathProgress {
  /** Identifiant du sujet (`git`, `aws`…). */
  topic: string;
  /** Nom lisible du sujet, pour l'affichage. */
  label: string;
  /** Dernière leçon atteinte (0 = plan affiché, aucune leçon commencée). */
  currentLesson: number;
  /** Nombre de leçons du parcours, une fois connu (annoncé par « Leçon N/5 »). */
  totalLessons?: number;
  /** Le fil complet du parcours : c'est ce que la reprise (US-6.2) rendra au tuteur. */
  turns: Turn[];
  /** Dates ISO (ex. 2026-12-06T20:15:00.000Z). */
  startedAt: string;
  updatedAt: string;
}

/** Tout ce qui est sauvegardé. Le numéro de version permet de changer de format sans casser les anciennes sauvegardes. */
export interface Progress {
  version: 1;
  /** Une progression par sujet, rangée par identifiant. */
  paths: Record<string, PathProgress>;
}

/** Résultat d'une lecture : la progression, et un avertissement éventuel à montrer à l'utilisateur. */
export interface LoadedProgress {
  progress: Progress;
  warning?: string;
}

/**
 * Interface unique de stockage. Aujourd'hui : un fichier local (terminal) ou la mémoire (tests).
 * Demain : Supabase (US-6.5), sans toucher au reste.
 */
export interface ProgressStore {
  /** Ne lève jamais d'erreur : une sauvegarde absente ou abîmée donne une progression vide. */
  load(): Promise<LoadedProgress>;
  /** Peut lever une erreur (disque plein, droits) : c'est l'interface qui décide quoi afficher. */
  save(progress: Progress): Promise<void>;
}

export function emptyProgress(): Progress {
  return { version: 1, paths: {} };
}

/**
 * Titre de leçon en début de ligne : « Leçon 3/5 — … », éventuellement précédé de « [mock] »
 * ou de mise en forme Markdown (`## `, `**`). Ancré en début de ligne pour ne pas confondre
 * avec un rappel du plan au milieu d'une phrase.
 */
const LESSON_HEADING = /^[\s#*_>]*(?:\[mock\]\s*)?[*_]*Leçon (\d+)\s*\/\s*(\d+)/gm;

/** Repère le premier titre « Leçon 3/5 » d'une réponse du tuteur (celui de la leçon qu'il donne). */
export function findLesson(text: string): { current: number; total: number } | undefined {
  for (const match of text.matchAll(LESSON_HEADING)) {
    const current = Number(match[1]);
    const total = Number(match[2]);
    if (current >= 1 && current <= total) return { current, total };
  }
  return undefined;
}

/**
 * Enregistre le début d'un parcours. Un parcours relancé sur le même sujet repart de zéro
 * (les autres sujets ne bougent pas). Renvoie `undefined` si le sujet est inconnu : rien à sauver.
 */
export function beginPath(
  progress: Progress,
  topicText: string,
  firstAnswer: string,
  now: Date,
): { progress: Progress; topic: string } | undefined {
  const subject = guessSubject(topicText);
  if (!subject) return undefined;
  const date = now.toISOString();
  const path: PathProgress = {
    topic: subject.id,
    label: subject.label,
    currentLesson: 0,
    turns: [{ role: "tutor", text: firstAnswer }],
    startedAt: date,
    updatedAt: date,
  };
  return { progress: withPath(progress, path), topic: subject.id };
}

/** Ajoute un échange (message de l'utilisateur + réponse du tuteur) au parcours du sujet. */
export function recordPathTurn(
  progress: Progress,
  topic: string,
  message: string,
  answer: string,
  now: Date,
): Progress {
  const current = progress.paths[topic];
  if (!current) return progress;
  const lesson = findLesson(answer);
  const path: PathProgress = {
    ...current,
    // Une question annexe entre deux leçons ne fait pas reculer la progression.
    currentLesson: lesson ? Math.max(lesson.current, current.currentLesson) : current.currentLesson,
    totalLessons: lesson?.total ?? current.totalLessons,
    turns: [...current.turns, { role: "user", text: message }, { role: "tutor", text: answer }],
    updatedAt: now.toISOString(),
  };
  return withPath(progress, path);
}

/**
 * Vérifie une sauvegarde relue (fichier modifié à la main, ancien format…).
 * Renvoie `undefined` si elle est illisible ; un sujet abîmé est ignoré, les autres sont gardés.
 */
export function parseProgress(value: unknown): Progress | undefined {
  const raw = value as { version?: unknown; paths?: unknown } | null;
  if (raw?.version !== 1 || typeof raw.paths !== "object" || raw.paths === null || Array.isArray(raw.paths)) {
    return undefined;
  }
  const paths: Record<string, PathProgress> = {};
  for (const [key, item] of Object.entries(raw.paths)) {
    // `__proto__` écrit à la main modifierait l'objet lui-même au lieu d'ajouter un sujet.
    if (key !== "__proto__" && isPathProgress(item) && item.topic === key) paths[key] = item;
  }
  return { version: 1, paths };
}

function withPath(progress: Progress, path: PathProgress): Progress {
  return { ...progress, paths: { ...progress.paths, [path.topic]: path } };
}

function isPathProgress(value: unknown): value is PathProgress {
  const p = value as Partial<PathProgress> | null;
  return (
    typeof p?.topic === "string" &&
    typeof p.label === "string" &&
    Number.isInteger(p.currentLesson) &&
    (p.totalLessons === undefined || Number.isInteger(p.totalLessons)) &&
    typeof p.startedAt === "string" &&
    typeof p.updatedAt === "string" &&
    Array.isArray(p.turns) &&
    p.turns.every(
      (t: Partial<Turn> | null) => (t?.role === "user" || t?.role === "tutor") && typeof t.text === "string",
    )
  );
}
