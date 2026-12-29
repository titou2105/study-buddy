import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { stdin as input, stdout as output } from "node:process";
import {
  NO_USAGE,
  SUBJECTS,
  addUsage,
  beginPath,
  createEngine,
  describePath,
  findPath,
  formatProgressReport,
  formatUsage,
  friendlyError,
  isPathFinished,
  pathsToResume,
  readEngineConfig,
  recordPathTurn,
  turnsForResume,
  type Progress,
} from "./engine/index.ts";
import { FileProgressStore } from "./progress/file.ts";

/** Hors du dépôt par défaut : la progression est personnelle et ne doit jamais finir dans git (US-6.1). */
const PROGRESS_FILE = process.env.PROGRESS_FILE || join(homedir(), ".study-buddy", "progress.json");

const HELP = `Commandes :
  <ta question>        pose une question libre
  /parcours <sujet>    démarre un parcours de cours, ou le reprend s'il est commencé (ex. /parcours git)
  /recommencer <sujet> efface la progression du sujet et relance le parcours du début
  /progres             affiche tes parcours, leçon atteinte et date de dernière activité
  /sujets              liste les sujets disponibles
  /details             affiche ou masque les tokens et le coût de chaque réponse
  /quitter             quitte (affiche le coût total de la session)`;

async function main(): Promise<void> {
  // Ce fichier n'est que l'adaptateur terminal : il lit la config, puis tout passe par le moteur.
  const config = readEngineConfig(process.env);

  // Compteurs de coût (US-1.3) : la dernière réponse, et le cumul de la session.
  // Un objet plutôt que des variables : TypeScript voit ainsi que le rappel `onUsage` les modifie.
  let details = false;
  const cost = { last: NO_USAGE, session: NO_USAGE, model: "" };

  const tutor = createEngine(config, {
    onSourceRead: (url) => console.log(`  📖 lecture : ${url}`),
    onUsage: (usage, model) => {
      cost.last = usage;
      cost.session = addUsage(cost.session, usage);
      cost.model = model;
    },
  });
  // Progression des parcours (US-6.1) : relue au lancement, sauvegardée après chaque réponse.
  // Ainsi, quitter de n'importe quelle façon (même Ctrl+C) ne perd au plus que la réponse en cours.
  const store = new FileProgressStore(PROGRESS_FILE);
  const loaded = await store.load();
  if (loaded.warning) console.error(`⚠️  ${loaded.warning}`);
  let progress = loaded.progress;
  /** Sujet du parcours en cours, ou `undefined` en mode questions libres. */
  let activeTopic: string | undefined;
  const persist = async (next: Progress): Promise<void> => {
    progress = next;
    try {
      await store.save(progress);
    } catch (error) {
      // Une sauvegarde ratée ne doit pas interrompre la leçon.
      console.error(`⚠️  Progression non sauvegardée : ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const rl = createInterface({ input, output });

  // Le bandeau affiche la config réellement utilisée (une valeur inconnue y apparaît comme « mock »).
  console.log(`🎓 Study Buddy — tuteur : ${config.llm}, sources : ${config.sources}`);
  console.log(HELP);
  // Reprise (US-6.2) : on rappelle les parcours en cours, avec la commande pour repartir en 10 secondes.
  const unfinished = pathsToResume(progress);
  if (unfinished.length > 0) {
    console.log("\n📌 Parcours en cours :");
    for (const path of unfinished) console.log(`  - ${describePath(path)} → /parcours ${path.topic}`);
  }

  // L'entrée peut se fermer pendant qu'on attend une réponse (Ctrl+D, ou lignes envoyées
  // d'un coup puis fin du flux) : afficher l'invite sur un readline fermé ferait planter l'app.
  let closed = false;
  rl.on("close", () => {
    closed = true;
  });
  const prompt = (): void => {
    if (!closed) rl.prompt();
  };

  rl.setPrompt("\n> ");
  prompt();

  // Lecture ligne par ligne : fonctionne au clavier comme avec des lignes envoyées d'un coup.
  for await (const rawLine of rl) {
    const line = rawLine.trim();
    if (line === "/quitter") break;
    if (!line) {
      prompt();
      continue;
    }

    cost.last = NO_USAGE;
    try {
      if (line === "/details") {
        details = !details;
        console.log(details ? "Détails activés : tokens et coût après chaque réponse." : "Détails masqués.");
      } else if (line === "/sujets") {
        console.log(SUBJECTS.map((s) => `- ${s.id} : ${s.label} (${s.allowedDomains.join(", ")})`).join("\n"));
      } else if (line === "/progres" || line === "/progrès") {
        // Lecture seule de la progression déjà en mémoire : aucun appel au modèle (US-6.3).
        // Avec accent aussi : sinon la commande partirait au modèle comme une question (payante en réel).
        console.log(formatProgressReport(progress));
      } else if (line.startsWith("/parcours") || line.startsWith("/recommencer")) {
        const command = line.startsWith("/parcours") ? "/parcours" : "/recommencer";
        const topic = line.slice(command.length).trim();
        const saved = command === "/parcours" ? findPath(progress, topic) : undefined;
        if (!topic) {
          console.log(`Précise un sujet, ex. ${command} git`);
        } else if (saved && !isPathFinished(saved)) {
          // Sujet déjà commencé : on reprend au lieu d'effacer, sans appel au modèle.
          tutor.resumePath(saved.topic, turnsForResume(saved.turns));
          activeTopic = saved.topic;
          console.log(`↩️  Reprise : ${describePath(saved)} (pour repartir de zéro : /recommencer ${saved.topic})\n`);
          console.log(saved.turns.at(-1)?.text ?? "");
        } else {
          // Nouveau sujet, parcours terminé, ou /recommencer : on repart du début (l'ancien fil est remplacé).
          if (saved) console.log(`Parcours ${saved.label} déjà terminé : on repart du début.`);
          // Si le tuteur échoue, les messages suivants ne doivent pas s'ajouter à l'ancien parcours.
          activeTopic = undefined;
          const start = await tutor.startPath(topic);
          console.log(start.text);
          const started = beginPath(progress, topic, start, new Date());
          activeTopic = started?.topic;
          if (started) await persist(started.progress);
          // Plan refusé (US-5.1) : rien n'est enregistré, et on rassure sur l'ancien parcours s'il y en a un.
          const kept = start.accepted ? undefined : findPath(progress, topic);
          if (kept) console.log(`\n📌 Ton ancien parcours est conservé : ${describePath(kept)} → /parcours ${kept.topic}`);
        }
      } else {
        const answer = await tutor.ask(line);
        console.log(answer);
        if (activeTopic) await persist(recordPathTurn(progress, activeTopic, line, answer, new Date()));
      }
    } catch (error) {
      // Une erreur (réseau, clé API…) ne doit pas faire planter toute la session :
      // on affiche un message clair ; le détail brut seulement si DEBUG est défini (US-1.2).
      console.error(`⚠️  ${friendlyError(error)}`);
      if (process.env.DEBUG) console.error(error);
    }
    // Affiché même après une erreur : les allers-retours déjà faits ont été facturés.
    // Rien de consommé (commande locale, erreur avant tout appel) : pas de ligne « 0 tokens ».
    const spent = cost.last.inputTokens + cost.last.outputTokens > 0;
    if (details && spent) console.log(`  💰 ${formatUsage(cost.model, cost.last)}`);
    prompt();
  }

  rl.close();
  if (cost.model) console.log(`\n💰 Total de la session : ${formatUsage(cost.model, cost.session)}`);
}

main();
