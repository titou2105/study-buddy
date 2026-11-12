/**
 * Petit serveur local pour le cockpit produit (docs/cockpit).
 * Pourquoi : un navigateur interdit à une page ouverte en double-clic de lire le fichier backlog.json
 * posé à côté d'elle. Servie par http://localhost, la page peut le lire normalement.
 * Lancer : npm run cockpit
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const ROOT = resolve("docs/cockpit");
const PORT = Number(process.env.COCKPIT_PORT ?? 4321);
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

const server = createServer(async (req, res) => {
  let path: string;
  try {
    path = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
  } catch {
    res.writeHead(400).end("Adresse invalide");
    return;
  }
  const file = normalize(join(ROOT, path === "/" ? "index.html" : path));

  // On refuse tout chemin qui sortirait du dossier du cockpit (ex. /../.env).
  if (file !== ROOT && !file.startsWith(ROOT + sep)) {
    res.writeHead(403).end("Accès refusé");
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Introuvable");
  }
});

// 127.0.0.1 : le cockpit n'est visible que depuis ton ordinateur, pas depuis le réseau.
server.listen(PORT, "127.0.0.1", () => {
  console.log(`🧭 Cockpit : http://localhost:${PORT}  (Ctrl+C pour arrêter)`);
});
