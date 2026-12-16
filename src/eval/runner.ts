import { addUsage, createEngine, createSourceProvider, NO_USAGE, type EngineConfig, type TokenUsage } from "../engine/index.ts";
import { citedPages, describeVerdict, type Judge } from "../judge/index.ts";
import { RecordingSourceProvider } from "../sources/recording.ts";
import { MOCK_MODEL } from "../tutor/cost.ts";
import { checkAnswer, type CheckResult } from "./checks.ts";
import { EVAL_QUESTIONS, type EvalQuestion } from "./questions.ts";

/**
 * Le calcul du jeu de test (US-2.3), sans rien afficher : le terminal et le rapport publié
 * lisent le même résultat. Comme une balance qui pèse une fois, avec deux écrans.
 */

/** Note du juge, ou pourquoi il n'y en a pas. */
export type JudgeNote = "fidèle" | "partielle" | "infidèle" | "non jugée" | "juge en erreur";

export interface QuestionResult {
  question: EvalQuestion;
  /** Tous les contrôles automatiques sont passés. */
  ok: boolean;
  checks: CheckResult[];
  note: JudgeNote;
  /** Justification du juge, ou message d'erreur du juge. */
  justification?: string;
  /** Pages en erreur non citées : signalées, mais pas bloquantes. */
  fetchErrors: string[];
}

export interface EvalRun {
  date: Date;
  config: EngineConfig;
  results: QuestionResult[];
  /** Modèle facturé et tokens consommés, pour le tuteur puis pour le juge. */
  tutor: { model: string; usage: TokenUsage };
  judge: { model: string; usage: TokenUsage };
}

export async function runEval(
  config: EngineConfig,
  judge: Judge,
  questions: EvalQuestion[] = EVAL_QUESTIONS,
): Promise<EvalRun> {
  const run: EvalRun = {
    date: new Date(),
    config,
    results: [],
    tutor: { model: config.llm === "claude" ? config.model : MOCK_MODEL, usage: NO_USAGE },
    judge: { model: MOCK_MODEL, usage: NO_USAGE },
  };

  for (const q of questions) {
    // Un tuteur neuf par question : les réponses ne dépendent pas de l'ordre du jeu de test.
    // Le « mouchard » enregistre les pages lues ; on l'injecte dans le moteur à la place de la source.
    const recorder = new RecordingSourceProvider(createSourceProvider(config.sources));
    const tutor = createEngine(config, {
      sources: recorder,
      onGuessRefused: (url, reason) => recorder.recordRefusedGuess(url, reason),
      onUsage: (usage, model) => {
        run.tutor = { model, usage: addUsage(run.tutor.usage, usage) };
      },
    });

    const result: QuestionResult = { question: q, ok: false, checks: [], note: "non jugée", fetchErrors: [] };
    try {
      const answer = await tutor.ask(q.question);
      result.checks = checkAnswer(q, answer, recorder.records);
      await judgeAnswer(judge, q, answer, recorder, result, run);
    } catch (err) {
      result.checks = [{ name: "réponse", ok: false, detail: errorMessage(err) }];
    }

    result.ok = result.checks.every((c) => c.ok);
    // Une page en erreur que le tuteur n'a pas citée (il a essayé une autre URL) : signalée sans échouer.
    result.fetchErrors = recorder.records.filter((r) => r.status === "erreur").map((r) => r.requestedUrl);
    run.results.push(result);
  }
  return run;
}

/**
 * Juge de fidélité (US-2.2) : seulement s'il y a une page citée et lue à comparer.
 * Hors sujet ou « je ne sais pas » : rien à juger. Un juge en panne ne fait pas échouer le jeu de test.
 */
async function judgeAnswer(
  judge: Judge,
  q: EvalQuestion,
  answer: string,
  recorder: RecordingSourceProvider,
  result: QuestionResult,
  run: EvalRun,
): Promise<void> {
  const pages = q.subject === null ? [] : citedPages(answer, recorder.records);
  if (pages.length === 0) return;
  try {
    const judged = await judge.judge({ question: q.question, answer, pages });
    run.judge = { model: judged.model, usage: addUsage(run.judge.usage, judged.usage) };
    result.note = judged.verdict.note;
    result.justification = describeVerdict(judged.verdict);
  } catch (err) {
    result.note = "juge en erreur";
    result.justification = errorMessage(err);
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Nombre de réponses par note, dans un ordre stable (pour le terminal et le rapport). */
export function countNotes(run: EvalRun): [JudgeNote, number][] {
  const order: JudgeNote[] = ["fidèle", "partielle", "infidèle", "non jugée", "juge en erreur"];
  return order
    .map((n): [JudgeNote, number] => [n, run.results.filter((r) => r.note === n).length])
    .filter(([, count]) => count > 0);
}
