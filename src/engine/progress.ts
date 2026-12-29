import { guessSubject } from "../config/subjects.ts";
import type { PathStart, Turn } from "../tutor/types.ts";
import { PATH_LIMITS } from "./path.ts";

/**
 * Progression des parcours (US-6.1) : fonctions pures, sans fichier ni écran.
 * Le terminal la sauvegarde sur disque après chaque réponse et la relit pour reprendre (US-6.2) ;
 * la commande /progres (US-6.3) en fait le bilan, et plus tard Supabase (US-6.5) pourra la stocker.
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
  /** Le fil complet du parcours : c'est ce que la reprise (US-6.2) rend au tuteur. */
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
 * (les autres sujets ne bougent pas). Renvoie `undefined` s'il n'y a rien à sauver : plan refusé (US-5.1)
 * ou sujet inconnu. L'ancien parcours reste alors intact.
 */
export function beginPath(
  progress: Progress,
  topicText: string,
  start: PathStart,
  now: Date,
): { progress: Progress; topic: string } | undefined {
  const subject = start.accepted ? guessSubject(topicText) : undefined;
  if (!subject) return undefined;
  const date = now.toISOString();
  const path: PathProgress = {
    topic: subject.id,
    label: subject.label,
    currentLesson: 0,
    turns: [{ role: "tutor", text: start.text }],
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
 * Reprise (US-6.2). Un parcours est terminé dès que sa dernière leçon est atteinte :
 * on ne le propose plus à la reprise, et /parcours le relance du début.
 */
export function isPathFinished(path: PathProgress): boolean {
  return path.totalLessons !== undefined && path.currentLesson >= path.totalLessons;
}

/** Parcours à proposer au lancement : non terminés, le plus récent en premier. */
export function pathsToResume(progress: Progress): PathProgress[] {
  return Object.values(progress.paths)
    .filter((path) => !isPathFinished(path))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Le parcours sauvegardé pour un sujet tapé librement (« git », « Git »…), s'il existe. */
export function findPath(progress: Progress, topicText: string): PathProgress | undefined {
  const subject = guessSubject(topicText);
  return subject ? progress.paths[subject.id] : undefined;
}

/** Où en est un parcours, en une ligne : « Git — leçon 2/5 ». */
export function describePath(path: PathProgress): string {
  if (path.currentLesson === 0) return `${path.label} — plan affiché, leçon 1 pas encore commencée`;
  const total = path.totalLessons ? `/${path.totalLessons}` : "";
  return `${path.label} — leçon ${path.currentLesson}${total}`;
}

/**
 * Le bilan affiché par /progres (US-6.3) : tous les parcours, le plus récent en premier, puis un total.
 * Une « leçon vue » est une leçon atteinte (on ne sait pas encore noter les réponses : US-6.6).
 * `timeZone` sert aux tests ; par défaut, la date suit le fuseau de l'ordinateur.
 */
export function formatProgressReport(progress: Progress, timeZone?: string): string {
  const paths = Object.values(progress.paths).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (paths.length === 0) return "Aucun parcours pour l'instant. Pour en démarrer un : /parcours git";

  const lines = paths.map((path) => {
    const status = isPathFinished(path) ? "terminé" : `en cours → /parcours ${path.topic}`;
    const date = new Date(path.updatedAt).toLocaleDateString("fr-FR", { timeZone });
    return `  - ${describePath(path)} · dernière activité le ${date} · ${status}`;
  });
  const lessons = paths.reduce((sum, path) => sum + path.currentLesson, 0);
  const finished = paths.filter(isPathFinished).length;
  const total = `Total : ${plural(paths.length, "parcours", "parcours")}, ${plural(lessons, "leçon vue", "leçons vues")}, ${plural(finished, "terminé", "terminés")}.`;
  return ["📊 Ta progression :", ...lines, total].join("\n");
}

/** « 1 leçon vue », « 3 leçons vues » (0 prend le singulier en français). */
function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`;
}

/**
 * Le fil à rendre au tuteur pour reprendre. En mode réel, tout ce qu'on renvoie au modèle est facturé :
 * on garde le plan (première réponse) et les derniers échanges, avec les mêmes plafonds que le web.
 * Le fichier, lui, garde le fil complet.
 */
export function turnsForResume(turns: Turn[]): Turn[] {
  const clip = (turn: Turn): Turn => ({ ...turn, text: turn.text.slice(0, PATH_LIMITS.maxTurnLength) });
  if (turns.length <= PATH_LIMITS.maxTurns) return turns.map(clip);
  // Le plan, puis un nombre pair de tours : la suite commence par un message de l'utilisateur
  // et finit par une réponse du tuteur, comme l'attend la conversation.
  const tailLength = (PATH_LIMITS.maxTurns - 1) & ~1;
  let tail = turns.slice(-tailLength);
  while (tail.length > 0 && tail[0].role !== "user") tail = tail.slice(1);
  return [turns[0], ...tail].map(clip);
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
