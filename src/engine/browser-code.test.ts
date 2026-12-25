import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * La clé API ne doit jamais partir dans le navigateur (US-3.4). On suit les imports de chaque composant
 * « use client » et on vérifie qu'aucun n'atteint le moteur, le SDK ou une variable d'environnement.
 */
const WEB_SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../web/src");

/** Les imports effacés à la compilation (`import type`) n'embarquent aucun code. */
const IMPORT = /^(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/gm;

function resolveImport(from: string, target: string): string | undefined {
  const base = target.startsWith("@/")
    ? join(WEB_SRC, target.slice(2))
    : target.startsWith(".")
      ? resolve(dirname(from), target)
      : undefined; // paquet npm
  if (!base) return undefined;
  return [base, `${base}.ts`, `${base}.tsx`].find((path) => /\.\w+$/.test(path) && existsSync(path));
}

/** Tous les fichiers envoyés au navigateur, avec les paquets npm qu'ils importent. */
function browserCode() {
  const files = new Set<string>();
  const packages = new Set<string>();
  const queue = readdirSync(WEB_SRC, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => join(WEB_SRC, name))
    .filter((path) => /^["']use client["']/.test(readFileSync(path, "utf8")));
  while (queue.length > 0) {
    const file = queue.pop() as string;
    if (files.has(file)) continue;
    files.add(file);
    for (const [, target] of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const next = resolveImport(file, target);
      if (next) queue.push(next);
      else packages.add(target);
    }
  }
  return { files: [...files], packages: [...packages] };
}

describe("code envoyé au navigateur", () => {
  const { files, packages } = browserCode();

  it("suit bien les imports (sinon ce test ne prouverait rien)", () => {
    const names = files.map((f) => f.slice(WEB_SRC.length + 1).replaceAll("\\", "/"));
    for (const name of ["components/ask-form.tsx", "components/path-panel.tsx", "lib/ask-types.ts", "lib/path-storage.ts"]) {
      assert.ok(names.includes(name), name);
    }
  });

  it("n'atteint ni le moteur, ni le SDK, ni un module réservé au serveur", () => {
    for (const file of files) assert.ok(file.startsWith(WEB_SRC), file);
    for (const name of packages) assert.doesNotMatch(name, /anthropic|server-only|^\.|^@\//);
  });

  it("ne lit aucune variable d'environnement et ne nomme pas la clé", () => {
    for (const file of files) assert.doesNotMatch(readFileSync(file, "utf8"), /process\.env|ANTHROPIC|UPSTASH|KV_REST/, file);
  });
});
