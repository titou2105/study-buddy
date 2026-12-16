import type { FetchRecord } from "../sources/recording.ts";
import type { DocPage } from "../sources/types.ts";
import { extractUrls, normalizeUrl } from "../sources/urls.ts";
import { resolveModel } from "../tutor/claude.ts";
import { ClaudeJudge } from "./claude.ts";
import { MockJudge } from "./mock.ts";
import type { Judge } from "./types.ts";

export type { Judge, JudgeInput, JudgeResult, Verdict, VerdictNote } from "./types.ts";
export { describeVerdict, VERDICT_NOTES } from "./types.ts";

/**
 * Crée le juge. Il suit LLM_PROVIDER (même clé que le tuteur) : mock tant qu'on n'a pas de crédit.
 * JUDGE_MODEL change de modèle ; vide = Haiku, le moins cher.
 */
export function createJudge(env: Record<string, string | undefined>): Judge {
  return env.LLM_PROVIDER === "claude" ? new ClaudeJudge(resolveModel(env.JUDGE_MODEL)) : new MockJudge();
}

/**
 * Les pages à montrer au juge : celles que la réponse cite ET que le tuteur a lues avec succès.
 * Une page lue mais pas citée n'a pas servi de preuve ; une page citée mais pas lue est déjà
 * signalée par les contrôles automatiques (US-2.1).
 */
export function citedPages(answer: string, fetches: FetchRecord[]): DocPage[] {
  const cited = new Set(extractUrls(answer).map(normalizeUrl));
  const pages = new Map<string, DocPage>();
  for (const f of fetches) {
    if (f.status !== "ok" || !f.page) continue;
    const urls = [f.requestedUrl, f.pageUrl ?? f.requestedUrl].map(normalizeUrl);
    if (urls.some((u) => cited.has(u))) pages.set(normalizeUrl(f.page.url), f.page);
  }
  return [...pages.values()];
}
