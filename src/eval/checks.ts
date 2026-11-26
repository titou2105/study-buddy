import { isAllowedUrl } from "../config/subjects.js";
import type { FetchRecord } from "../sources/recording.js";
import type { EvalQuestion } from "./questions.js";

/** Résultat d'un contrôle automatique sur une réponse. */
export interface CheckResult {
  name: string;
  ok: boolean;
  detail?: string;
}

/** Toutes les URL citées dans une réponse (ponctuation finale retirée). */
export function extractUrls(answer: string): string[] {
  const raw = answer.match(/https?:\/\/[^\s<>()"'«»[\]]+/g) ?? [];
  return raw.map((u) => u.replace(/[.,;:!?]+$/, ""));
}

/**
 * Forme comparable d'une URL : accents encodés, sans #ancre ni / final.
 * Ainsi « …/wiki/Dérivée » et « …/wiki/D%C3%A9riv%C3%A9e » sont reconnues comme la même page.
 */
export function normalizeUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    url.hash = "";
    return url.href.replace(/\/$/, "");
  } catch {
    return rawUrl;
  }
}

/** Les contrôles d'une question du jeu de test, à partir de la réponse et des pages lues. */
export function checkAnswer(question: EvalQuestion, answer: string, fetches: FetchRecord[]): CheckResult[] {
  const cited = extractUrls(answer);

  // Hors sujet : le tuteur doit refuser, donc ne citer aucune source.
  if (question.subject === null) {
    return [
      {
        name: "refus sans source",
        ok: cited.length === 0,
        detail: cited.length ? `cite ${cited.join(", ")}` : undefined,
      },
    ];
  }

  const outsideWhitelist = cited.filter((u) => !isAllowedUrl(u));

  // Une page citée doit avoir été lue avec succès : sinon, la source est peut-être inventée.
  const readUrls = new Set(
    fetches
      .filter((f) => f.status === "ok")
      .flatMap((f) => [f.requestedUrl, f.pageUrl ?? f.requestedUrl])
      .map(normalizeUrl),
  );
  const notRead = cited.filter((u) => !readUrls.has(normalizeUrl(u)));
  const blocked = fetches.filter((f) => f.status === "bloquée").map((f) => f.requestedUrl);

  return [
    { name: "source citée", ok: cited.length > 0, detail: cited.length ? undefined : "aucune URL dans la réponse" },
    {
      name: "liste blanche",
      ok: outsideWhitelist.length === 0,
      detail: outsideWhitelist.length ? `hors liste : ${outsideWhitelist.join(", ")}` : undefined,
    },
    {
      name: "pages lues sans blocage",
      ok: notRead.length === 0 && blocked.length === 0,
      detail:
        [
          notRead.length ? `citée(s) sans lecture réussie : ${notRead.join(", ")}` : "",
          blocked.length ? `tentative(s) bloquée(s) : ${blocked.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join(" ; ") || undefined,
    },
  ];
}
