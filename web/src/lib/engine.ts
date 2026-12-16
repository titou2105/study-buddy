/**
 * Pont vers le moteur partagé du tuteur (`src/engine`, à la racine du dépôt).
 * Le web n'a pas sa propre logique de tuteur : il réutilise exactement celle du terminal (US-3.1).
 * À n'importer que côté serveur (route API, composants serveur) : le moteur lit des pages et,
 * en mode réel, appelle l'API Claude avec une clé qui ne doit jamais partir dans le navigateur.
 */
import "server-only";

export {
  createEngine,
  friendlyError,
  parsePathStep,
  readEngineConfig,
  runPathStep,
  structureAnswer,
  SUBJECTS,
  type EngineConfig,
  type StructuredAnswer,
} from "../../../src/engine/index.ts";
