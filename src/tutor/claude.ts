import Anthropic from "@anthropic-ai/sdk";
import { SUBJECTS } from "../config/subjects.ts";
import type { SourceProvider } from "../sources/types.ts";
import { normalizeUrl } from "../sources/urls.ts";
import { safeDecode } from "../sources/links.ts";
import { wikipediaArticleTitle } from "../sources/wikipedia.ts";
import { NO_USAGE, type TokenUsage } from "./cost.ts";
import { guardAnswer, guardPlan } from "./guard.ts";
import type { PathStart, Tutor, Turn, UsageListener } from "./types.ts";

import type * as Beta from "@anthropic-ai/sdk/resources/beta/index.js";

/** Plafonds d'une réponse : ils bornent son coût. */
export interface AnswerLimits {
  /** Tokens écrits par Claude à chaque aller-retour, réflexion comprise. */
  maxTokens: number;
  /** Nombre max d'allers-retours outil <-> IA pour une seule réponse. */
  maxToolRounds: number;
  /** Pages ouvertes au plus pour une seule réponse : chaque page est refacturée à tous les allers-retours suivants. */
  maxPages: number;
}

/** Plafonds du terminal et du jeu de test ; le web en a de plus bas (US-3.4). */
const DEFAULT_LIMITS: AnswerLimits = { maxTokens: 16000, maxToolRounds: 8, maxPages: Infinity };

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
    "Lit une page de documentation officielle et renvoie son titre, son URL, un extrait de texte et ses liens " +
    "vers d'autres pages autorisées. N'accepte que les points de départ, les liens trouvés dans les pages déjà " +
    "lues et les articles Wikipédia : une adresse devinée renvoie une erreur.",
  input_schema: {
    type: "object",
    properties: {
      url: {
        type: "string",
        description: "URL https complète : un point de départ, ou un lien copié tel quel depuis une page lue.",
      },
      cherche: {
        type: "string",
        description:
          "Facultatif : un mot de la question (ex. « gitignore »). L'extrait commence près de ce mot, " +
          "et les liens qui le contiennent sont listés en premier.",
      },
    },
    required: ["url"],
    additionalProperties: false,
  },
  strict: true,
};

/** Le message qui lance un parcours (le même au démarrage et à la reprise, pour un fil identique). */
function pathRequest(topic: string): string {
  return `Passe en mode parcours sur le sujet : ${topic}. Donne seulement le plan des 5 leçons, sans commencer la leçon 1.`;
}

function buildSystemPrompt(): string {
  const subjects = SUBJECTS.map(
    (s) => `- ${s.label} (id: ${s.id}) — domaines : ${s.allowedDomains.join(", ")} — point de départ : ${s.startUrl}`,
  ).join("\n");

  return `Tu es Study Buddy, un tuteur patient pour un adulte débutant. Tu réponds en français, en tutoyant, avec des phrases courtes.

Sujets et sites officiels autorisés :
${subjects}

Comment tu travailles :
- Avant d'expliquer un fait, lis la page officielle pertinente avec l'outil lire_doc_officielle.
- Ne devine jamais une adresse : pars du point de départ du sujet, puis suis les liens (« links ») des pages lues, en copiant l'URL telle quelle. Seuls les articles Wikipédia peuvent s'ouvrir directement par leur titre (https://fr.wikipedia.org/wiki/<Titre>).
- Donne « cherche » avec le mot-clé de la question, sauf pour construire le plan d'un parcours : l'extrait et les liens utiles arrivent en premier.
- Explique avec tes mots et une analogie du quotidien. Ne recopie pas de longs passages de la source.
- Termine chaque explication par une ligne « Source : <titre> — <url> » avec la ou les pages réellement lues. Ne cite jamais une page que tu n'as pas lue avec l'outil.

Quand tu ne peux pas répondre (règle absolue : tu n'inventes rien) :
- Si la question sort des sujets autorisés, commence ta réponse par « Hors sujet : », explique poliment en une phrase, et propose les sujets disponibles. Ne cite aucune URL.
- Si les pages lues ne couvrent pas la question, ne complète pas avec tes connaissances : commence ta réponse par « Je ne sais pas : », dis ce que tu as cherché, et propose de reformuler.
- Une réponse qui n'est ni sourcée ni l'un de ces deux refus sera bloquée par l'application.

Mode parcours (quand on te le demande) :
- Ta première réponse est le plan, et rien d'autre : ni explication, ni exemple, ni question, ni début de leçon.
- Pour le construire, lis la page de départ du sujet, sans « cherche » pour voir tout son sommaire. N'ouvre pas encore les chapitres.
- Chaque leçon du plan vient d'un chapitre de cette page : reprends son nom exact, sans adresse. Si la page n'a pas de chapitres, nomme une section ou un article qu'elle mentionne.
- Le plan suit exactement ce format, avec 5 leçons progressives d'une ligne chacune :
1. <titre> — <objectif> (chapitre : <nom>)
…
5. <titre> — <objectif> (chapitre : <nom>)

Source : <titre de la page de départ> — <url de la page de départ>

Tape « suivant » pour commencer la leçon 1.
- Un plan sans cette ligne « Source : » sera bloqué par l'application.
- Ensuite, enseigne UNE leçon à la fois. Avant chaque leçon, lis le chapitre prévu dans le plan ; si tu n'as plus son lien, repars de la page de départ.
- Chaque leçon commence par une ligne « Leçon N/5 — <titre> » (l'application s'en sert pour sauvegarder la progression).
- Chaque leçon : explication courte, exemple concret, une question de vérification, puis la ligne « Source : ». Attends la réponse avant de passer à la suite.`;
}

/** Pages que le tuteur peut encore ouvrir pour la réponse en cours. */
interface PageBudget {
  left: number;
}

export interface ClaudeTutorOptions {
  /** Modèle Claude (Haiku 5.5 par défaut). */
  model?: string;
  /** Plafonds de la réponse (larges par défaut). */
  limits?: AnswerLimits;
  /** Appelé avant chaque lecture de page : c'est l'interface qui décide quoi en afficher. */
  onSourceRead?: (url: string) => void;
  /** Appelé quand le tuteur demande une adresse devinée, refusée sans téléchargement (US-2.10). */
  onGuessRefused?: (url: string, reason: string) => void;
  /** Appelé une fois par réponse, avec les tokens de tous ses allers-retours (US-1.3). */
  onUsage?: UsageListener;
  /** Client de l'API : le vrai par défaut ; les tests en passent un faux pour ne pas toucher au réseau. */
  client?: Pick<Anthropic, "beta">;
}

export class ClaudeTutor implements Tutor {
  private readonly client: Pick<Anthropic, "beta">;
  private readonly model: string;
  private readonly limits: AnswerLimits;
  private readonly onSourceRead: (url: string) => void;
  private readonly onUsage: UsageListener;
  private readonly onGuessRefused: (url: string, reason: string) => void;
  private readonly messages: Beta.BetaMessageParam[] = [];
  /** Pages lues avec succès pendant la conversation : les seules sources que le tuteur peut citer. */
  private readonly readUrls = new Set<string>();
  /**
   * Adresses que le tuteur a le droit d'ouvrir (US-2.10) : les points de départ et les liens des pages lues.
   * Forme comparable (`knownKey`), pour qu'une même adresse encodée autrement soit reconnue.
   */
  private readonly knownUrls = new Set<string>(SUBJECTS.map((s) => knownKey(s.startUrl)));
  /** Vrai une fois un parcours démarré : le garde-fou y tolère les échanges courts sans source. */
  private inPath = false;

  constructor(
    private readonly sources: SourceProvider,
    options: ClaudeTutorOptions = {},
  ) {
    this.client = options.client ?? new Anthropic();
    this.model = options.model ?? DEFAULT_MODEL;
    this.limits = options.limits ?? DEFAULT_LIMITS;
    this.onSourceRead = options.onSourceRead ?? (() => {});
    this.onUsage = options.onUsage ?? (() => {});
    this.onGuessRefused = options.onGuessRefused ?? (() => {});
  }

  ask(question: string): Promise<string> {
    return this.send(question);
  }

  async startPath(topic: string): Promise<PathStart> {
    // Conversation neuve : `readUrls` ne contient alors que les pages lues pendant cette réponse (US-5.1).
    this.resetConversation();
    let accepted = false;
    try {
      const start = guardPlan(await this.send(pathRequest(topic)), this.readUrls);
      accepted = start.accepted;
      return start;
    } finally {
      // Plan refusé ou erreur : on oublie cet essai, et la question suivante redevient une question libre.
      if (accepted) this.inPath = true;
      else this.resetConversation();
    }
  }

  /** Oublie les échanges, les pages lues et le mode parcours. */
  private resetConversation(): void {
    this.inPath = false;
    this.messages.length = 0;
    this.readUrls.clear();
    this.knownUrls.clear();
    for (const subject of SUBJECTS) this.knownUrls.add(knownKey(subject.startUrl));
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
    this.resetConversation();
    this.inPath = true;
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
    const budget: PageBudget = { left: this.limits.maxPages };

    for (let round = 0; round < this.limits.maxToolRounds; round++) {
      const response = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: this.limits.maxTokens,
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
      const results = await Promise.all(toolCalls.map((call) => this.runTool(call, budget)));
      this.messages.push({ role: "user", content: results });
    }

    return "Je n'ai pas réussi à trouver la bonne page officielle. Reformule ta question ?";
  }

  /** Une adresse vue (point de départ ou lien d'une page lue), ou un article Wikipédia, qui s'ouvre par son titre. */
  private mayOpen(url: string): boolean {
    return this.knownUrls.has(knownKey(url)) || wikipediaArticleTitle(url) !== undefined;
  }

  private async runTool(call: Beta.BetaToolUseBlock, budget: PageBudget): Promise<Beta.BetaToolResultBlockParam> {
    try {
      // Les arguments viennent du modèle : on ne garde que des chaînes.
      const input = call.input as { url?: unknown; cherche?: unknown };
      const url = typeof input.url === "string" ? input.url : "";
      const cherche = typeof input.cherche === "string" ? input.cherche : undefined;
      if (!this.mayOpen(url)) {
        const reason =
          `Adresse inconnue, devinée : ${url}. Suis un lien (« links ») d'une page déjà lue, ou repars du point de départ du sujet.`;
        this.onGuessRefused(url, reason);
        throw new Error(reason);
      }
      // Décompté avant tout `await` : les pages demandées ensemble se partagent bien le même budget.
      if (budget.left <= 0) {
        throw new Error("Limite de pages atteinte pour cette réponse. Réponds avec les pages déjà lues, ou dis que tu ne sais pas.");
      }
      budget.left--;
      this.onSourceRead(url);
      const page = await this.sources.fetchPage(url, { search: cherche });
      this.readUrls.add(normalizeUrl(url)).add(normalizeUrl(page.url));
      this.knownUrls.add(knownKey(url)).add(knownKey(page.url));
      for (const link of page.links ?? []) this.knownUrls.add(knownKey(link.url));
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

/** Forme comparable d'une adresse pour `knownUrls` : décodée, car « %c3%a9 » et « %C3%A9 » sont la même page. */
function knownKey(url: string): string {
  return safeDecode(normalizeUrl(url).replace(/%[0-9a-f]{2}/gi, (escape) => escape.toUpperCase()));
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
