import "dotenv/config";
import { writeFile } from "node:fs/promises";
import { formatUsage, readEngineConfig } from "../engine/index.ts";
import { createJudge } from "../judge/index.ts";
import { renderReport, REPORT_PATH } from "./report.ts";
import { countNotes, runEval } from "./runner.ts";

/**
 * `npm run eval` (US-2.1) : pose les 20 questions de référence au tuteur et vérifie chaque réponse.
 * Mode choisi par les mêmes variables que l'app (LLM_PROVIDER, SOURCE_PROVIDER) : mock par défaut, gratuit.
 * Code de sortie 1 si un contrôle échoue, pour pouvoir le brancher plus tard sur la CI.
 * Le juge de fidélité (US-2.2) note ensuite chaque réponse sourcée, sans changer le code de sortie.
 * `npm run eval -- --report` écrit aussi le rapport publié dans docs/ (US-2.3).
 */
async function main(): Promise<void> {
  const config = readEngineConfig(process.env);
  console.log(`Jeu de test : tuteur ${config.llm}, sources ${config.sources}\n`);

  const run = await runEval(config, createJudge(process.env));

  for (const r of run.results) {
    console.log(`${r.ok ? "OK" : "KO"}  ${r.question.id.padEnd(14)} ${r.question.question}`);
    for (const c of r.checks.filter((c) => !c.ok)) {
      console.log(`      ✗ ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
    }
    for (const url of r.fetchErrors) console.log(`      ! page en erreur (non bloquant) : ${url}`);
    if (r.note === "juge en erreur") console.log(`      juge en erreur : ${r.justification ?? ""}`);
    else if (r.note !== "non jugée") console.log(`      juge : ${r.note} — ${r.justification ?? ""}`);
  }

  const passed = run.results.filter((r) => r.ok).length;
  const fetchErrors = run.results.reduce((sum, r) => sum + r.fetchErrors.length, 0);
  const notes = countNotes(run).map(([n, count]) => `${count} ${n}`);
  console.log(`\nRésultat : ${passed}/${run.results.length} questions OK, ${fetchErrors} page(s) en erreur.`);
  // La fidélité est une mesure, pas un contrôle bloquant : elle ne change pas le code de sortie.
  console.log(`Fidélité (juge ${run.judge.model}) : ${notes.join(", ") || "aucune réponse jugée"}.`);
  console.log(`Coût du tuteur : ${formatUsage(run.tutor.model, run.tutor.usage)}.`);
  console.log(`Coût du juge : ${formatUsage(run.judge.model, run.judge.usage)}.`);

  if (process.argv.includes("--report")) {
    await writeFile(REPORT_PATH, renderReport(run), "utf8");
    console.log(`\nRapport écrit dans ${REPORT_PATH}.`);
  }

  if (passed < run.results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
