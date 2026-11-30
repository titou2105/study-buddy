import "dotenv/config";
import { createEngine, createSourceProvider, readEngineConfig } from "../engine/index.js";
import { RecordingSourceProvider } from "../sources/recording.js";
import { checkAnswer, type CheckResult } from "./checks.js";
import { EVAL_QUESTIONS } from "./questions.js";

/**
 * `npm run eval` (US-2.1) : pose les 20 questions de référence au tuteur et vérifie chaque réponse.
 * Mode choisi par les mêmes variables que l'app (LLM_PROVIDER, SOURCE_PROVIDER) : mock par défaut, gratuit.
 * Code de sortie 1 si un contrôle échoue, pour pouvoir le brancher plus tard sur la CI.
 */
async function main(): Promise<void> {
  const config = readEngineConfig(process.env);
  console.log(`Jeu de test : ${EVAL_QUESTIONS.length} questions (tuteur ${config.llm}, sources ${config.sources})\n`);

  let passed = 0;
  let fetchErrors = 0;

  for (const q of EVAL_QUESTIONS) {
    // Un tuteur neuf par question : les réponses ne dépendent pas de l'ordre du jeu de test.
    // Le « mouchard » enregistre les pages lues ; on l'injecte dans le moteur à la place de la source.
    const recorder = new RecordingSourceProvider(createSourceProvider(config.sources));
    const tutor = createEngine(config, { sources: recorder });

    let checks: CheckResult[];
    try {
      const answer = await tutor.ask(q.question);
      checks = checkAnswer(q, answer, recorder.records);
    } catch (err) {
      checks = [{ name: "réponse", ok: false, detail: err instanceof Error ? err.message : String(err) }];
    }

    // Une page en erreur que le tuteur n'a pas citée (il a essayé une autre URL) : on la signale sans échouer.
    const errors = recorder.records.filter((r) => r.status === "erreur");
    fetchErrors += errors.length;

    const ok = checks.every((c) => c.ok);
    if (ok) passed += 1;
    console.log(`${ok ? "OK" : "KO"}  ${q.id.padEnd(14)} ${q.question}`);
    for (const c of checks.filter((c) => !c.ok)) {
      console.log(`      ✗ ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
    }
    for (const e of errors) {
      console.log(`      ! page en erreur (non bloquant) : ${e.requestedUrl}`);
    }
  }

  console.log(`\nRésultat : ${passed}/${EVAL_QUESTIONS.length} questions OK, ${fetchErrors} page(s) en erreur.`);
  if (passed < EVAL_QUESTIONS.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
