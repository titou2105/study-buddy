import { MAX_QUESTION_LENGTH, type AskResponse } from "@/lib/ask-types";
import { friendlyError } from "@/lib/engine";
import { answerQuestion } from "@/lib/online";

/**
 * POST /api/ask — une question, une réponse (US-3.2).
 * Un tuteur neuf à chaque appel : une question libre ne garde pas de conversation (le parcours, lui, passe par `/api/path`).
 */
export async function POST(request: Request): Promise<Response> {
  const question = await readQuestion(request);
  if (!question) {
    return reply({ error: "Écris une question avant d'envoyer." }, 400);
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return reply({ error: `Ta question est trop longue (${MAX_QUESTION_LENGTH} caractères au plus).` }, 400);
  }

  // Démo par défaut, gratuite et sans clé ; le quota du vrai tuteur est contrôlé dans `answerQuestion`.
  try {
    return reply(await answerQuestion(question));
  } catch (error) {
    // Le détail reste dans les journaux du serveur ; le visiteur reçoit un message simple.
    console.error("[api/ask]", error);
    // Message adapté à un visiteur : ni clé, ni fichier de config (US-1.2).
    return reply({ error: friendlyError(error, "visitor") }, 500);
  }
}

/** Lit `{ question }` dans le corps JSON ; renvoie une chaîne vide si le corps est absent ou mal formé. */
async function readQuestion(request: Request): Promise<string> {
  try {
    const body: unknown = await request.json();
    const question = (body as { question?: unknown } | null)?.question;
    return typeof question === "string" ? question.trim() : "";
  } catch {
    return "";
  }
}

function reply(body: AskResponse, status = 200): Response {
  return Response.json(body, { status });
}
