import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { SUBJECTS, createEngine, readEngineConfig } from "./engine/index.js";

const HELP = `Commandes :
  <ta question>        pose une question libre
  /parcours <sujet>    démarre un parcours de cours (ex. /parcours git)
  /sujets              liste les sujets disponibles
  /quitter             quitte`;

async function main(): Promise<void> {
  // Ce fichier n'est que l'adaptateur terminal : il lit la config, puis tout passe par le moteur.
  const config = readEngineConfig(process.env);
  const tutor = createEngine(config, {
    onSourceRead: (url) => console.log(`  📖 lecture : ${url}`),
  });
  const rl = createInterface({ input, output });

  // Le bandeau affiche la config réellement utilisée (une valeur inconnue y apparaît comme « mock »).
  console.log(`🎓 Study Buddy — tuteur : ${config.llm}, sources : ${config.sources}`);
  console.log(HELP);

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

    try {
      if (line === "/sujets") {
        console.log(SUBJECTS.map((s) => `- ${s.id} : ${s.label} (${s.allowedDomains.join(", ")})`).join("\n"));
      } else if (line.startsWith("/parcours")) {
        const topic = line.replace("/parcours", "").trim();
        console.log(topic ? await tutor.startPath(topic) : "Précise un sujet, ex. /parcours git");
      } else {
        console.log(await tutor.ask(line));
      }
    } catch (error) {
      // Une erreur (réseau, clé API…) ne doit pas faire planter toute la session.
      console.error(`⚠️  ${error instanceof Error ? error.message : String(error)}`);
    }
    prompt();
  }

  rl.close();
}

main();
