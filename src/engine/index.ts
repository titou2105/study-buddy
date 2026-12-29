import { MockSourceProvider } from "../sources/mock.ts";
import { RealSourceProvider } from "../sources/real.ts";
import type { SourceProvider } from "../sources/types.ts";
import { ClaudeTutor, resolveModel, type AnswerLimits, type ClaudeTutorOptions } from "../tutor/claude.ts";
import { MockTutor } from "../tutor/mock.ts";
import type { Tutor, UsageListener } from "../tutor/types.ts";

/**
 * Le moteur (US-3.1) : la seule porte d'entrée du tuteur, partagée par le terminal,
 * le jeu de test et, plus tard, le web.
 * Règle : ici, ni clavier, ni écran (`console`), ni `process.env`, ni `process.exit`.
 * Chaque interface lit sa propre configuration puis la passe au moteur.
 */

export type { PathStart, Tutor, Turn, UsageListener } from "../tutor/types.ts";
export { addUsage, formatUsage, NO_USAGE, type TokenUsage } from "../tutor/cost.ts";
export { friendlyError, type ErrorAudience } from "../tutor/errors.ts";
export { parsePathStep, runPathStep, PATH_LIMITS, type PathStep, type PathStepAnswer } from "./path.ts";
export {
  beginPath,
  describePath,
  emptyProgress,
  findLesson,
  findPath,
  formatProgressReport,
  isPathFinished,
  parseProgress,
  pathsToResume,
  recordPathTurn,
  turnsForResume,
  type LoadedProgress,
  type PathProgress,
  type Progress,
  type ProgressStore,
} from "./progress.ts";
export {
  askOnline,
  createQuotaCounter,
  readOnlineConfig,
  runPathStepOnline,
  type OnlineAnswer,
  type OnlineConfig,
  type OnlineDeps,
} from "./online.ts";
export { DAILY_QUESTION_LIMIT, MemoryQuotaCounter, type QuotaCounter } from "./quota.ts";
export type { DocPage, SourceProvider } from "../sources/types.ts";
export { SUBJECTS } from "../config/subjects.ts";
export { structureAnswer, type StructuredAnswer } from "./answer.ts";

export interface EngineConfig {
  /** Quel tuteur : `mock` (gratuit, sans clé) ou `claude` (vrai agent). */
  llm: "mock" | "claude";
  /** Quelles pages : `mock` (fictives, sans réseau) ou `real` (sites officiels). */
  sources: "mock" | "real";
  /** Modèle Claude utilisé quand `llm` vaut `claude`. */
  model: string;
}

export interface EngineOptions {
  /** Remplace la source choisie par la config (le jeu de test y met son « mouchard »). */
  sources?: SourceProvider;
  /** Appelé à chaque page lue : le terminal l'affiche, le web pourra montrer un chargement. */
  onSourceRead?: (url: string) => void;
  /** Appelé quand le tuteur Claude tente une adresse devinée (le jeu de test la compte en erreur, US-2.10). */
  onGuessRefused?: (url: string, reason: string) => void;
  /** Appelé après chaque réponse avec les tokens consommés : le terminal en affiche le coût (US-1.3). */
  onUsage?: UsageListener;
  /** Plafonds d'une réponse de Claude (le web les abaisse, US-3.4). */
  limits?: AnswerLimits;
  /** Client de l'API Claude : les tests en injectent un faux. */
  client?: ClaudeTutorOptions["client"];
}

/**
 * Traduit des variables d'environnement en configuration du moteur.
 * Toute valeur inconnue retombe sur `mock` : l'app marche toujours, gratuitement.
 */
export function readEngineConfig(env: Record<string, string | undefined>): EngineConfig {
  return {
    llm: env.LLM_PROVIDER === "claude" ? "claude" : "mock",
    sources: env.SOURCE_PROVIDER === "real" ? "real" : "mock",
    model: resolveModel(env.CLAUDE_MODEL),
  };
}

/** Construit un tuteur prêt à l'emploi à partir de la configuration. */
export function createEngine(config: EngineConfig, options: EngineOptions = {}): Tutor {
  const sources = options.sources ?? createSourceProvider(config.sources);
  return config.llm === "claude"
    ? new ClaudeTutor(sources, {
        model: config.model,
        limits: options.limits,
        client: options.client,
        onSourceRead: options.onSourceRead,
        onUsage: options.onUsage,
        onGuessRefused: options.onGuessRefused,
      })
    : new MockTutor(sources, { onUsage: options.onUsage });
}

/** Crée la source de pages demandée (sans l'option d'injection). */
export function createSourceProvider(kind: EngineConfig["sources"]): SourceProvider {
  return kind === "real" ? new RealSourceProvider() : new MockSourceProvider();
}
