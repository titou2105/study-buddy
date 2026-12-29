import { resolveModel, type AnswerLimits } from "../tutor/claude.ts";
import type { Tutor, Turn } from "../tutor/types.ts";
import { createEngine, type EngineConfig, type EngineOptions } from "./index.ts";
import { runPathStep, type PathStep, type PathStepAnswer } from "./path.ts";
import { DAILY_QUESTION_LIMIT, MemoryQuotaCounter, reserveQuestion, type QuotaCounter } from "./quota.ts";
import { readUpstashSettings, UpstashQuotaCounter } from "./upstash-quota.ts";

/**
 * Le tuteur de la page web (US-3.4) : la démo par défaut, le vrai tuteur seulement si tout est réglé
 * exprès et s'il reste du quota. Le terminal et le jeu de test ne passent pas par ici.
 */

/** Plafonds d'une réponse en ligne, pour borner son coût. Le terminal garde ses limites plus larges. */
export const ONLINE_LIMITS: AnswerLimits = { maxTokens: 4000, maxToolRounds: 6, maxPages: 8 };

/** Longueur totale du fil de parcours renvoyé à Claude : chaque message fait repayer tout le fil. */
export const ONLINE_HISTORY_CHARS = 24_000;

/** La démo ne touche ni à Claude ni au réseau. */
const DEMO: Pick<EngineConfig, "llm" | "sources"> = { llm: "mock", sources: "mock" };

export interface OnlineConfig {
  engine: EngineConfig;
  /** Réglages qui manquent alors que le vrai tuteur est demandé (des noms, jamais de valeurs). */
  missing: string[];
}

/**
 * Lit les réglages du web. Le vrai tuteur demande `ONLINE_TUTOR=on` ET tous les autres réglages :
 * une clé posée seule, ou un oubli, laisse la démo en place.
 */
export function readOnlineConfig(env: Record<string, string | undefined>): OnlineConfig {
  const model = resolveModel(env.CLAUDE_MODEL);
  const demo: EngineConfig = { ...DEMO, model };
  if (env.ONLINE_TUTOR !== "on") return { engine: demo, missing: [] };

  const missing: string[] = [];
  if (env.LLM_PROVIDER !== "claude") missing.push("LLM_PROVIDER=claude");
  // Sans vraies pages, le vrai tuteur citerait des textes fictifs comme s'ils étaient officiels.
  if (env.SOURCE_PROVIDER !== "real") missing.push("SOURCE_PROVIDER=real");
  if (!env.ANTHROPIC_API_KEY?.trim()) missing.push("ANTHROPIC_API_KEY");
  const counterProblem = missingForCounter(env);
  if (counterProblem) missing.push(counterProblem);

  return missing.length > 0
    ? { engine: demo, missing }
    : { engine: { llm: "claude", sources: "real", model }, missing };
}

/** Ce qui manque pour tenir le quota, ou `undefined` si le compteur est prêt. */
function missingForCounter(env: Record<string, string | undefined>): string | undefined {
  if (env.QUOTA_COUNTER === "upstash") {
    return readUpstashSettings(env)
      ? undefined
      : "KV_REST_API_URL et KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL et UPSTASH_REDIS_REST_TOKEN)";
  }
  // Sur Vercel, chaque copie du serveur a sa propre mémoire : le compteur y repartirait sans cesse de zéro.
  if (env.QUOTA_COUNTER === "memory" && !env.VERCEL) return undefined;
  return "QUOTA_COUNTER=upstash";
}

/** Le compteur demandé par les réglages. Sans Upstash, celui en mémoire : la démo ne s'en sert jamais. */
export function createQuotaCounter(env: Record<string, string | undefined>): QuotaCounter {
  const upstash = env.QUOTA_COUNTER === "upstash" ? readUpstashSettings(env) : undefined;
  return upstash ? new UpstashQuotaCounter(upstash) : new MemoryQuotaCounter();
}

export interface OnlineDeps {
  counter: QuotaCounter;
  /** Le vrai modèle par défaut ; les tests en injectent un faux. */
  client?: EngineOptions["client"];
  now?: () => Date;
  /** Prévenu quand le compteur est en panne : le serveur l'écrit dans ses journaux. */
  onCounterError?: (error: unknown) => void;
}

export interface OnlineAnswer extends PathStepAnswer {
  /** Présent quand la démo a remplacé le vrai tuteur : à montrer au visiteur. */
  notice?: string;
}

/** Une question libre. */
export function askOnline(config: EngineConfig, question: string, deps: OnlineDeps): Promise<OnlineAnswer> {
  return answerOnline(config, deps, async (tutor) => ({ text: await tutor.ask(question) }));
}

/** Une étape de parcours. */
export function runPathStepOnline(config: EngineConfig, step: PathStep, deps: OnlineDeps): Promise<OnlineAnswer> {
  return answerOnline(config, deps, (tutor, isReal) =>
    runPathStep(tutor, isReal ? { ...step, history: historyForClaude(step.history) } : step),
  );
}

/**
 * Le ticket est pris avant de créer le vrai tuteur. Il n'est pas rendu si Claude échoue ensuite :
 * un appel raté peut avoir coûté, et une panne ne doit pas permettre des essais sans fin.
 */
async function answerOnline(
  config: EngineConfig,
  deps: OnlineDeps,
  play: (tutor: Tutor, isReal: boolean) => Promise<PathStepAnswer>,
): Promise<OnlineAnswer> {
  const demo: EngineConfig = { ...config, ...DEMO };
  if (config.llm !== "claude") return play(createEngine(demo), false);

  const reservation = await reserveQuestion(deps.counter, deps.now?.() ?? new Date());
  if (reservation.status === "granted") {
    const tutor = createEngine(config, { client: deps.client, limits: ONLINE_LIMITS });
    return play(tutor, true);
  }
  if (reservation.status === "unavailable") deps.onCounterError?.(reservation.error);
  return {
    ...(await play(createEngine(demo), false)),
    notice: reservation.status === "exhausted" ? EXHAUSTED_NOTICE : UNAVAILABLE_NOTICE,
  };
}

const EXHAUSTED_NOTICE =
  `Le vrai tuteur a atteint ses ${DAILY_QUESTION_LIMIT} questions du jour. Il revient après minuit (heure de Paris). ` +
  "En attendant, voici une réponse de démo, fictive.";
const UNAVAILABLE_NOTICE =
  "Le vrai tuteur est indisponible pour le moment. En attendant, voici une réponse de démo, fictive.";

/**
 * Prépare le fil pour Claude : sans les réponses de démo (fictives, il les prendrait pour les siennes),
 * et raccourci au plan suivi des derniers échanges. Un parcours commencé en démo redémarre avec un vrai
 * plan : le fil est vide au premier message, puis il part de ce vrai plan aux messages suivants.
 */
export function historyForClaude(history: Turn[], maxChars = ONLINE_HISTORY_CHARS): Turn[] {
  const start = history.findIndex((turn) => turn.role === "tutor" && !isDemo(turn));
  if (start === -1) return [];
  const [plan, ...rest] = history.slice(start);

  const kept: Turn[] = [];
  let size = plan.text.length;
  // Le reste va par paires (visiteur, tuteur) : on remonte depuis la plus récente.
  for (let i = rest.length - 2; i >= 0; i -= 2) {
    const [user, tutor] = [rest[i], rest[i + 1]];
    if (isDemo(tutor)) continue;
    size += user.text.length + tutor.text.length;
    if (size > maxChars) break;
    kept.unshift(user, tutor);
  }
  return [plan, ...kept];
}

/** Toutes les réponses du tuteur fictif commencent par ce repère. */
function isDemo(turn: Turn): boolean {
  return turn.text.startsWith("[mock]");
}
