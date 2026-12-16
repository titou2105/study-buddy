import type { AskResponse } from "@/lib/ask-types";
import { createEngine, friendlyError, parsePathStep, readEngineConfig, runPathStep, structureAnswer } from "@/lib/engine";

/**
 * POST /api/path — une étape de parcours de cours (US-3.5).
 * Corps : `{ topic, history, message }`. Le serveur ne garde rien : le navigateur renvoie tout le fil,
 * que le moteur vérifie et plafonne avant de le confier à un tuteur neuf.
 */
export async function POST(request: Request): Promise<Response> {
  const step = parsePathStep(await readJson(request));
  if ("error" in step) return reply(step, 400);

  try {
    const tutor = createEngine(readEngineConfig(process.env));
    return reply(structureAnswer(await runPathStep(tutor, step)));
  } catch (error) {
    // Le détail reste dans les journaux du serveur ; le visiteur reçoit un message simple.
    console.error("[api/path]", error);
    // Message adapté à un visiteur : ni clé, ni fichier de config (US-1.2).
    return reply({ error: friendlyError(error, "visitor") }, 500);
  }
}

/** Lit le corps JSON ; `undefined` s'il est absent ou mal formé (le moteur le refusera). */
async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

function reply(body: AskResponse, status = 200): Response {
  return Response.json(body, { status });
}
