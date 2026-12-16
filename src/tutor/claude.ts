import Anthropic from "@anthropic-ai/sdk";
import { SUBJECTS } from "../config/subjects.ts";
import type { SourceProvider } from "../sources/types.ts";
import { normalizeUrl } from "../sources/urls.ts";
import { NO_USAGE, type TokenUsage } from "./cost.ts";
import { guardAnswer } from "./guard.ts";
import type { Tutor, Turn, UsageListener } from "./types.ts";

import type * as Beta from "@anthropic-ai/sdk/resources/beta/index.js";

/** Garde-fou : nombre max d'allers-retours outil <-> IA pour une seule réponse. */
const MAX_TOOL_ROUNDS = 8;

/** Modèle par défaut : Haiku, quasi gratuit (décision du 2026-11-13, vision v2). */
export const DEFAULT_MODEL = "claude-haiku-5-5";

/**
 * Choisit le modèle à partir de CLAUDE_MODEL.
 * Une valeur vide (`CLAUDE_MODEL=` dans .env) compte comme « non renseignée ».
 */
export function resolveModel(fromEnv: string | undefined): string {
  const trimmed = fromEnv?.trim();
  return trimmed ? trimmed : DEFAULT_MODEL;
}

/**
 * Modèles qui acceptent le repli automatique côté serveur en cas de refus.
 * Haiku 5.5 n'en fait pas partie : sur lui, un refus s'arrête simplement.
 */
const MODELS_WITH_FALLBACK = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-fable-5-1",
]);

const READ_DOC_TOOL: Beta.BetaTool = {
  name: "lire_doc_officielle",
  description:
    "Lit une page de documentation officielle et renvoie son titre, son URL et un extrait de texte. " +
    "Seuls les domaines de la liste blanche sont acceptés ; toute autre URL renvoie une erreur.",
  input_schema: {
    type: "object",
    properties: {
      url: { type: "string", description: "URL https complète d'une page sur un domaine autorisé." },
    },
    required: ["url"],
    additionalProperties: false,
  },
  strict: true,
};

/** Le message qui lance un parcours (le même au démarrage et à la reprise, pour un fil identique). */
function pathRequest(topic: string): string {
  return `Passe en mode parcours sur le sujet : ${topic}. Commence par le plan des 5 leçons.`;
}

function buildSystemPrompt(): string {
  const subjects = SUBJECTS.map(
    (s) => `- ${s.label} (id: ${s.id}) — domaines : ${s.allowedDomains.join(", ")} — point de départ : ${s.startUrl}`,
  ).join("\n");

  return `Tu es Study Buddy, un tuteur patient pour un adulte débutant. Tu réponds en français, en tutoyant, avec des phrases courtes.

Sujets et sites officiels autorisés :
${subjects}

Comment tu travailles :
- Avant d'expliquer un fait, lis la page officielle pertinente avec l'outil lire_doc_officielle. Tu peux deviner l'URL précise d'une page à partir du point de départ ; si elle échoue, essaie une autre page du même site.
- Explique avec tes mots et une analogie du quotidien. Ne recopie pas de longs passages de la source.
- Termine chaque explication par une ligne « Source : <titre> — <url> » avec la ou les pages réellement lues. Ne cite jamais une page que tu n'as pas lue avec l'outil.

Quand tu ne peux pas répondre (règle absolue : tu n'inventes rien) :
- Si la question sort des sujets autorisés, commence ta réponse par « Hors sujet : », explique poliment en une phrase, et propose les sujets disponibles. Ne cite aucune URL.
- Si les pages lues ne couvrent pas la question, ne complète pas avec tes connaissances : commence ta réponse par « Je ne sais pas : », dis ce que tu as cherché, et propose de reformuler.
- Une réponse qui n'est ni sourcée ni l'un de ces deux refus sera bloquée par l'application.

Mode parcours (quand on te le demande) :
- Propose un plan de 5 leçons progressives, puis enseigne UNE leçon à la fois.
- Chaque leçon commence par une ligne « Leçon N/5 — <titre> » (l'application s'en sert pour sauvegarder la progression).
- Chaque leçon : explication courte, exemple concret, une question de vérification, puis la ligne « Source : ». Attends la réponse avant de passer à la suite.`;
}

export interface ClaudeTutorOptions {
  /** Modèle Claude (Haiku 5.5 par défaut). */
  model?: string;
  /** Appelé avant chaque lecture de page : c'est l'interface qui décide quoi en afficher. */
  onSourceRead?: (url: string) => void;
  /** Appelé une fois par réponse, avec les tokens de tous ses allers-retours (US-1.3). */
  onUsage?: UsageListener;
  /** Client de l'API : le vrai par défaut ; les tests en passent un faux pour ne pas toucher au réseau. */
  client?: Pick<Anthropic, "beta">;
}

export class ClaudeTutor implements Tutor {
  private readonly client: Pick<Anthropic, "beta">;
  private readonly model: string;
  private readonly onSourceRead: (url: string) => void;
  private readonly onUsage: UsageListener;
  private readonly messages: Beta.BetaMessageParam[] = [];
  /** Pages lues avec succès pendant la conversation : les seules sources que le tuteur peut citer. */
  private readonly readUrls = new Set<string>();
  /** Vrai une fois un parcours démarré : le garde-fou y tolère les échanges courts sans source. */
  private inPath = false;

  constructor(
    private readonly sources: SourceProvider,
    options: ClaudeTutorOptions = {},
  ) {
    this.client = options.client ?? new Anthropic();
    this.model = options.model ?? DEFAULT_MODEL;
    this.onSourceRead = options.onSourceRead ?? (() => {});
    this.onUsage = options.onUsage ?? (() => {});
  }

  ask(question: string): Promise<string> {
    return this.send(question);
  }

  startPath(topic: string): Promise<string> {
    this.inPath = true;
    return this.send(pathRequest(topic));
  }

  /**
   * Reconstruit la conversation à partir du texte gardé par le navigateur.
   * Les appels d'outils passés ne sont pas rejoués et `readUrls` reste vide : l'historique vient du
   * navigateur, on ne lui fait pas confiance pour dire quelles pages ont été lues. Pour citer une
   * page, le tuteur devra donc la relire pendant ce tour-ci.
   * La conversation repart de ce fil seul : dans le terminal, le même tuteur sert toute la session,
   * et garder les échanges précédents ferait payer deux fois les mêmes tokens (US-6.2).
   */
  resumePath(topic: string, history: Turn[]): void {
    this.inPath = true;
    this.messages.length = 0;
    this.readUrls.clear();
    this.messages.push({ role: "user", content: pathRequest(topic) });
    for (const turn of history) {
      this.messages.push({ role: turn.role === "tutor" ? "assistant" : "user", content: turn.text });
    }
  }

  /** Envoie un message et signale ce qu'il a coûté, même si la réponse finit en erreur ou en refus. */
  private async send(userText: string): Promise<string> {
    // `model` peut changer en cours de route : après un refus, le serveur bascule parfois vers un autre modèle.
    const usage = { ...NO_USAGE, model: this.model };
    try {
      return await this.runAgentLoop(userText, usage);
    } finally {
      const { model, ...tokens } = usage;
      this.onUsage(tokens, model);
    }
  }

  /** Boucle d'agent : on appelle Claude, on exécute ses outils, jusqu'à la réponse finale. */
  private async runAgentLoop(userText: string, usage: TokenUsage & { model: string }): Promise<string> {
    this.messages.push({ role: "user", content: userText });

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: 16000,
        system: buildSystemPrompt(),
        tools: [READ_DOC_TOOL],
        output_config: { effort: "medium" },
        messages: this.messages,
        // Si le modèle refuse une demande, le serveur bascule vers un autre modèle adapté.
        ...(MODELS_WITH_FALLBACK.has(this.model)
          ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
          : {}),
      });

      // Chaque aller-retour est facturé : on l'ajoute au compteur de la réponse (US-1.3).
      const roundUsage = usageOf(response.usage);
      usage.inputTokens += roundUsage.inputTokens;
      usage.outputTokens += roundUsage.outputTokens;
      usage.model = response.model; // le modèle qui a vraiment répondu, donc facturé

      // On garde la réponse complète (pas juste le texte) dans l'historique.
      this.messages.push({ role: "assistant", content: response.content });

      if (response.stop_reason === "refusal") {
        return "Désolé, je ne peux pas répondre à cette demande.";
      }
      if (response.stop_reason === "pause_turn") continue;

      const toolCalls = response.content.filter((b): b is Beta.BetaToolUseBlock => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || toolCalls.length === 0) {
        const text = extractText(response.content);
        // Le code vérifie que la réponse s'appuie bien sur des pages lues (US-2.5).
        const checked = guardAnswer(text, this.readUrls, { inPath: this.inPath });
        const cut = response.stop_reason === "max_tokens" && checked === text;
        return cut ? `${checked}\n\n(réponse coupée : trop longue)` : checked;
      }

      // Tous les résultats d'outils repartent dans UN seul message utilisateur.
      const results = await Promise.all(toolCalls.map((call) => this.runTool(call)));
      this.messages.push({ role: "user", content: results });
    }

    return "Je n'ai pas réussi à trouver la bonne page officielle. Reformule ta question ?";
  }

  private async runTool(call: Beta.BetaToolUseBlock): Promise<Beta.BetaToolResultBlockParam> {
    try {
      const { url } = call.input as { url: string };
      this.onSourceRead(url);
      const page = await this.sources.fetchPage(url);
      this.readUrls.add(normalizeUrl(url)).add(normalizeUrl(page.url));
      return {
        type: "tool_result",
        tool_use_id: call.id,
        content: JSON.stringify(page),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { type: "tool_result", tool_use_id: call.id, content: message, is_error: true };
    }
  }
}

/**
 * Traduit le compteur de l'API dans notre format.
 * Les tokens lus ou écrits en cache comptent comme de l'entrée au prix normal : on n'active pas le
 * cache, donc ils valent 0, et s'ils apparaissent un jour, l'estimation pèche par excès, pas par défaut.
 */
export function usageOf(apiUsage: Beta.BetaUsage): TokenUsage {
  return {
    inputTokens:
      apiUsage.input_tokens + (apiUsage.cache_creation_input_tokens ?? 0) + (apiUsage.cache_read_input_tokens ?? 0),
    outputTokens: apiUsage.output_tokens,
  };
}

function extractText(content: Beta.BetaContentBlock[]): string {
  return content
    .filter((b): b is Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}
