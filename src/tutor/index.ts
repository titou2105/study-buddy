import type { SourceProvider } from "../sources/types.js";
import { ClaudeTutor } from "./claude.js";
import { MockTutor } from "./mock.js";
import type { Tutor } from "./types.js";

/** Choisit le tuteur selon LLM_PROVIDER (mock par défaut : gratuit, sans clé). */
export function createTutor(sources: SourceProvider): Tutor {
  return process.env.LLM_PROVIDER === "claude" ? new ClaudeTutor(sources) : new MockTutor(sources);
}
