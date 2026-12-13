import "dotenv/config";
import { addUsage, createEngine, createSourceProvider, formatUsage, NO_USAGE, readEngineConfig } from "../engine/index.ts";
import { citedPages, createJudge, VERDICT_NOTES } from "../judge/index.ts";
import { MOCK_MODEL } from "../tutor/cost.ts";
import { RecordingSourceProvider } from "../sources/recording.ts";
import { checkAnswer, type CheckResult } from "./checks.ts";
import { EVAL_QUESTIONS } from "./questions.ts";

/**
 * `npm run eval` (US-2.1) : pose les 20 questions de référence au tuteur et vérifie chaque réponse.
 * Mode choisi par les mêmes variables que l'app (LLM_PROVIDER, SOURCE_PROVIDER) : mock par défaut, gratuit.
 * Code de sortie 1 si un contrôle échoue, pour pouvoir le brancher plus tard sur la CI.
 * Le juge de fidélité (US-2.2) note ensuite chaque réponse sourcée, sans changer le code de sortie.
 */
async function main(): Promise<void> {
  const config = readEngineConfig(process.env);
  console.log(`Jeu de test : ${EVAL_QUESTIONS.length} questions (tuteur ${config.llm}, sources ${config.sources})\n`);

  const judge = createJudge(process.env);
  const notes = new Map<string, number>(); // ex. « fidèle » → 12, « non jugée » → 3
  let judgeUsage = NO_USAGE;
  let judgeModel = MOCK_MODEL;

  let passed = 0;
  let fetchErrors = 0;

  for (const q of EVAL_QUESTIONS) {
    // Un tuteur neuf par question : les réponses ne dépendent pas de l'ordre du jeu de test.
    // Le « mouchard » enregistre les pages lues ; on l'injecte dans le moteur à la place de la source.
    const recorder = new RecordingSourceProvider(createSourceProvider(config.sources));
    const tutor = createEngine(config, { sources: recorder });

    let checks: CheckResult[];
    let judgeLine = "";
    try {
      const answer = await tutor.ask(q.question);
      checks = checkAnswer(q, answer, recorder.records);

      // Juge de fidélité (US-2.2) : seulement s'il y a une page citée et lue à comparer.
      // Hors sujet ou « je ne sais pas » : rien à juger.
      const pages = q.subject === null ? [] : citedPages(answer, recorder.records);
      let note = "non jugée";
      if (pages.length > 0) {
        try {
          const result = await judge.judge({ question: q.question, answer, pages });
          judgeUsage = addUsage(judgeUsage, result.usage);
          judgeModel = result.model;
          note = result.verdict.note;
          judgeLine = `      juge : ${note} — ${result.verdict.justification}`;
        } catch (err) {
          // Un juge en panne ne doit pas faire échouer le jeu de test : on le signale et on continue.
          note = "juge en erreur";
          judgeLine = `      juge en erreur : ${err instanceof Error ? err.message : String(err)}`;
        }
      }
      notes.set(note, (notes.get(note) ?? 0) + 1);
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
    if (judgeLine) console.log(judgeLine);
  }

  console.log(`\nRésultat : ${passed}/${EVAL_QUESTIONS.length} questions OK, ${fetchErrors} page(s) en erreur.`);
  // La fidélité est une mesure, pas un contrôle bloquant : elle ne change pas le code de sortie.
  const order = [...VERDICT_NOTES, "non jugée", "juge en erreur"];
  const summary = order.filter((n) => notes.has(n)).map((n) => `${notes.get(n)} ${n}`);
  console.log(`Fidélité (juge ${judgeModel}) : ${summary.join(", ") || "aucune réponse jugée"}.`);
  console.log(`Coût du juge : ${formatUsage(judgeModel, judgeUsage)}.`);
  if (passed < EVAL_QUESTIONS.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
