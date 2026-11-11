import { MockSourceProvider } from "./mock.js";
import { RealSourceProvider } from "./real.js";
import type { SourceProvider } from "./types.js";

/** Choisit la source selon SOURCE_PROVIDER (mock par défaut : marche sans réseau). */
export function createSourceProvider(): SourceProvider {
  return process.env.SOURCE_PROVIDER === "real" ? new RealSourceProvider() : new MockSourceProvider();
}
