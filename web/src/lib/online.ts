/**
 * Le tuteur de la page web, côté serveur (US-3.4) : choisit la démo ou le vrai tuteur, et tient le quota.
 * Les deux routes passent par ici, jamais par `createEngine` directement : sinon le quota serait contourné.
 */
import "server-only";
import type { AskResponse } from "@/lib/ask-types";
import {
  askOnline,
  createEngine,
  MemoryQuotaCounter,
  readOnlineConfig,
  runPathStepOnline,
  structureAnswer,
  type OnlineAnswer,
  type OnlineDeps,
  type PathStep,
} from "@/lib/engine";

/** Un seul compteur pour tout le programme : Next.js peut charger ce fichier une fois par route. */
const shared = globalThis as typeof globalThis & { studyBuddyQuota?: MemoryQuotaCounter };

const deps: OnlineDeps = {
  // Seule version à ce jour. Le compteur partagé d'un service externe se branchera ici (décision D12).
  counter: (shared.studyBuddyQuota ??= new MemoryQuotaCounter()),
  createTutor: (config, limits) => createEngine(config, { limits }),
  onCounterError: (error) => console.error("[quota] compteur en panne, repli sur la démo", error),
};

export async function answerQuestion(question: string): Promise<AskResponse> {
  return toResponse(await askOnline(currentConfig(), question, deps));
}

export async function answerPathStep(step: PathStep): Promise<AskResponse> {
  return toResponse(await runPathStepOnline(currentConfig(), step, deps));
}

function currentConfig() {
  const { engine, missing } = readOnlineConfig(process.env);
  if (missing.length > 0) {
    console.warn(`[quota] vrai tuteur demandé, mais il manque : ${missing.join(", ")}. La démo répond.`);
  }
  return engine;
}

function toResponse({ text, notice }: OnlineAnswer): AskResponse {
  return { ...structureAnswer(text), notice };
}
