import type { QuotaCounter } from "./quota.ts";

/**
 * Compteur partagé du quota (décision D12), tenu par Upstash Redis : un petit carnet en ligne que toutes
 * les copies du serveur consultent. Un simple appel HTTP suffit, sans bibliothèque de plus.
 * Doc : https://upstash.com/docs/redis/features/restapi
 */

/** Chaque compteur sert un seul jour ; on l'efface au bout de deux pour ne rien accumuler. */
const KEY_LIFETIME_SECONDS = 2 * 24 * 60 * 60;

/** Au-delà, on coupe la requête. `reserveQuestion` a la même limite et décide du repli. */
const REQUEST_TIMEOUT_MS = 2_000;

export interface UpstashSettings {
  url: string;
  token: string;
}

/**
 * Lit l'adresse et le jeton. L'installation depuis Vercel les nomme `KV_REST_API_*`, la console Upstash
 * `UPSTASH_REDIS_REST_*` : on accepte les deux paires, sans jamais les mélanger.
 * Renvoie `undefined` si aucune paire n'est complète et valable.
 */
export function readUpstashSettings(env: Record<string, string | undefined>): UpstashSettings | undefined {
  const pairs = [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ];
  for (const [rawUrl, rawToken] of pairs) {
    const url = rawUrl?.trim().replace(/\/+$/, "") ?? "";
    const token = rawToken?.trim() ?? "";
    // HTTPS obligatoire : le jeton voyage dans la requête. Un jeton mal copié (espace, accent) est écarté ici,
    // car `fetch` le recopierait dans son message d'erreur, donc dans les journaux.
    if (/^https:\/\/[^\s/@?#]+$/.test(url) && /^[\x21-\x7e]+$/.test(token)) return { url, token };
  }
  return undefined;
}

export class UpstashQuotaCounter implements QuotaCounter {
  private readonly settings: UpstashSettings;
  private readonly request: typeof fetch;

  constructor(settings: UpstashSettings, request: typeof fetch = fetch) {
    this.settings = settings;
    this.request = request;
  }

  async increment(day: string): Promise<number> {
    const key = `study-buddy:quota:${day}`;
    const response = await this.request(`${this.settings.url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.settings.token}`, "Content-Type": "application/json" },
      // INCR est atomique : deux visiteurs simultanés reçoivent toujours deux totaux différents.
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, KEY_LIFETIME_SECONDS],
      ]),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Upstash a répondu ${response.status}.`);

    const replies: unknown = await response.json();
    const total: unknown = Array.isArray(replies) ? replies[0]?.result : undefined;
    // Une panne d'EXPIRE est sans gravité (une clé de trop) ; un total absent, lui, bloque l'appel à Claude.
    if (typeof total !== "number") throw new Error("Upstash n'a pas renvoyé de total.");
    return total;
  }
}
