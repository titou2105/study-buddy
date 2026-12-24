import type { PathTurn } from "@/lib/ask-types";

/**
 * Le parcours en cours, gardé dans le navigateur (`localStorage`) pour survivre à un rechargement (US-3.5).
 * Gratuit et sans compte (décision D9) ; en contrepartie, il reste sur cet appareil et ce navigateur.
 */
export interface SavedPath {
  topic: string;
  label: string;
  turns: PathTurn[];
}

/** Le « v1 » permet de changer le format plus tard sans relire d'anciennes données incompatibles. */
const KEY = "study-buddy:parcours:v1";

/** Relit le parcours sauvé ; `undefined` s'il n'y en a pas ou si le stockage est bloqué ou abîmé. */
export function loadPath(): SavedPath | undefined {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return undefined;
    const saved = JSON.parse(raw) as Partial<SavedPath> | null;
    if (
      typeof saved?.topic !== "string" ||
      typeof saved.label !== "string" ||
      !Array.isArray(saved.turns) ||
      !saved.turns.every(isTurn)
    ) {
      return undefined;
    }
    return saved as SavedPath;
  } catch {
    return undefined;
  }
}

/** Un message abîmé (ancien format, modification à la main) ferait planter l'affichage : on refuse tout le fil. */
function isTurn(value: unknown): value is PathTurn {
  const turn = value as Partial<PathTurn> | null;
  return (
    (turn?.role === "user" || turn?.role === "tutor") &&
    typeof turn.text === "string" &&
    (turn.notice === undefined || typeof turn.notice === "string") &&
    (turn.sources === undefined ||
      (Array.isArray(turn.sources) && turn.sources.every((s) => typeof s === "string")))
  );
}

/** Sauve le parcours. En navigation privée le stockage peut échouer : le parcours marche quand même, sans mémoire. */
export function savePath(path: SavedPath): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(path));
  } catch {
    // Rien à faire : on perd seulement la reprise après rechargement.
  }
}

export function clearPath(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Idem : stockage indisponible.
  }
}
