/**
 * Tokens consommés et coût estimé d'une réponse (US-1.3).
 * Un « token » est un morceau de mot : c'est l'unité que l'API Claude facture,
 * comme un compteur d'eau facture des litres.
 */

/** Tokens d'une réponse (ou d'une session, une fois additionnés). */
export interface TokenUsage {
  /** Ce qu'on envoie à Claude : consigne, historique, pages lues. */
  inputTokens: number;
  /** Ce que Claude écrit, réflexion comprise. */
  outputTokens: number;
}

export const NO_USAGE: TokenUsage = { inputTokens: 0, outputTokens: 0 };

/** Modèle affiché par le tuteur fictif : il ne coûte rien. */
export const MOCK_MODEL = "mock";

/**
 * Prix en dollars par million de tokens (entrée, sortie), tarifs Anthropic au 2026-11-03.
 * Haiku 5.5 passe à 0,50 $ / 2,50 $ au-delà de 100 000 tokens d'entrée par requête :
 * le tuteur n'en approche pas (extraits de page plafonnés), on garde le tarif de base.
 */
const PRICES_PER_MILLION: Record<string, { input: number; output: number }> = {
  [MOCK_MODEL]: { input: 0, output: 0 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};

/** Additionne deux consommations (ex. les allers-retours d'une réponse, ou toute la session). */
export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return { inputTokens: a.inputTokens + b.inputTokens, outputTokens: a.outputTokens + b.outputTokens };
}

/** Coût estimé en dollars, ou `undefined` si on ne connaît pas le prix du modèle. */
export function estimateCost(model: string, usage: TokenUsage): number | undefined {
  const price = PRICES_PER_MILLION[model];
  if (!price) return undefined;
  return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
}

/** Ligne lisible, ex. « 1 234 tokens (entrée 1 000, sortie 234) — ≈ 0,0002 $ ». */
export function formatUsage(model: string, usage: TokenUsage): string {
  const n = (x: number): string => x.toLocaleString("fr-FR");
  const total = usage.inputTokens + usage.outputTokens;
  const tokens = `${n(total)} tokens (entrée ${n(usage.inputTokens)}, sortie ${n(usage.outputTokens)})`;
  const cost = estimateCost(model, usage);
  if (cost === undefined) return `${tokens} — coût inconnu pour le modèle ${model}`;
  if (model === MOCK_MODEL) return `${tokens} — gratuit (mock)`;
  return `${tokens} — ≈ ${formatDollars(cost)}`;
}

/** Les coûts sont minuscules : 4 décimales, et « < 0,0001 $ » plutôt qu'un trompeur « 0,0000 $ ». */
function formatDollars(cost: number): string {
  if (cost > 0 && cost < 0.0001) return "< 0,0001 $";
  return `${cost.toLocaleString("fr-FR", { minimumFractionDigits: 4, maximumFractionDigits: 4 })} $`;
}
