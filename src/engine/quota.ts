/**
 * Quota quotidien du vrai tuteur en ligne (US-3.4) : comme un carnet de tickets, on en détache un
 * AVANT chaque question. Plus de ticket, ou carnet introuvable : on n'appelle pas Claude.
 */

/** Nombre de questions par jour, tous visiteurs confondus (questions libres et étapes de parcours). */
export const DAILY_QUESTION_LIMIT = 20;

/** Le jour change à minuit à Paris, quel que soit le fuseau du serveur (Vercel tourne en UTC). */
export const QUOTA_TIME_ZONE = "Europe/Paris";

/** Un compteur qui ne répond pas dans ce délai compte comme en panne. */
const COUNTER_TIMEOUT_MS = 2_000;

/** La seule porte vers le compteur : en mémoire pour les tests, un service externe en ligne (décision D12). */
export interface QuotaCounter {
  /**
   * Ajoute 1 au compteur de ce jour (« 2026-12-24 ») et renvoie le nouveau total.
   * L'ajout doit être atomique (en un seul geste) : lire puis écrire laisserait passer
   * deux visiteurs simultanés avec le même ticket.
   */
  increment(day: string): Promise<number>;
}

/** Compteur gardé dans la mémoire du programme : pour les tests et un essai en local, jamais en ligne. */
export class MemoryQuotaCounter implements QuotaCounter {
  private day = "";
  private count = 0;

  async increment(day: string): Promise<number> {
    if (day !== this.day) {
      this.day = day;
      this.count = 0;
    }
    return ++this.count;
  }
}

/** Le jour de cet instant à Paris, au format « 2026-12-24 ». */
export function quotaDay(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: QUOTA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** `granted` : on peut appeler Claude. `exhausted` : quota du jour atteint. `unavailable` : compteur en panne. */
export type Reservation = { status: "granted" | "exhausted" } | { status: "unavailable"; error: unknown };

/** Détache un ticket. Dans le doute (panne, lenteur, réponse absurde), la réponse n'est jamais `granted`. */
export async function reserveQuestion(
  counter: QuotaCounter,
  now: Date,
  timeoutMs = COUNTER_TIMEOUT_MS,
): Promise<Reservation> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Le compteur de quota ne répond pas.")), timeoutMs);
    });
    const count = await Promise.race([counter.increment(quotaDay(now)), timeout]);
    if (!Number.isInteger(count) || count < 1) throw new Error("Le compteur de quota a renvoyé un total invalide.");
    return { status: count <= DAILY_QUESTION_LIMIT ? "granted" : "exhausted" };
  } catch (error) {
    return { status: "unavailable", error };
  } finally {
    clearTimeout(timer);
  }
}
