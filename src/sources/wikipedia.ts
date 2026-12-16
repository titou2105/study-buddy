import { excerptAround } from "./excerpt.ts";
import { safeDecodeComponent } from "./links.ts";
import type { DocPage } from "./types.ts";

/**
 * Lecture de Wikipédia par son API officielle (« Action API », extension TextExtracts),
 * au lieu de sa page HTML : le texte arrive déjà propre, et c'est l'usage que Wikimedia demande aux robots.
 * Doc : https://www.mediawiki.org/wiki/Extension:TextExtracts
 */

/** Ce qu'il faut pour appeler le réseau : `fetch` par défaut, une fausse version dans les tests. */
export type FetchFn = typeof fetch;

/**
 * Titre de l'article si l'URL est un article Wikipédia (`https://xx.wikipedia.org/wiki/<Titre>`), sinon undefined.
 * Exemple : « https://fr.wikipedia.org/wiki/Math%C3%A9matiques#Histoire » -> « Mathématiques ».
 */
export function wikipediaArticleTitle(rawUrl: string): string | undefined {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return undefined;
  }
  if (!url.hostname.endsWith(".wikipedia.org") || !url.pathname.startsWith("/wiki/")) return undefined;
  const title = safeDecodeComponent(url.pathname.slice("/wiki/".length)).replaceAll("_", " ").trim();
  return title || undefined;
}

/** Forme (simplifiée) de la réponse de l'API, avec `formatversion=2`. */
interface ExtractsResponse {
  query?: { pages?: { title: string; extract?: string; missing?: boolean; invalid?: boolean }[] };
}

/**
 * Télécharge un article par l'API et renvoie une DocPage dont l'URL est celle, lisible, de l'article
 * (c'est elle que le tuteur cite, pas l'URL technique de l'API).
 * `maxChars` : la limite de taille d'extrait du projet, appliquée ici aussi ; `search` : mot près duquel commencer.
 */
export async function fetchWikipediaArticle(
  rawUrl: string,
  options: { userAgent: string; maxChars: number; search?: string; fetchFn?: FetchFn },
): Promise<DocPage> {
  const title = wikipediaArticleTitle(rawUrl);
  if (!title) throw new Error(`Pas un article Wikipédia : ${rawUrl}`);

  const origin = new URL(rawUrl).origin;
  const apiUrl = new URL("/w/api.php", origin);
  apiUrl.search = new URLSearchParams({
    action: "query",
    prop: "extracts",
    explaintext: "1", // texte brut, sans HTML
    redirects: "1", // suit les redirections (ex. « Maths » -> « Mathématiques »)
    format: "json",
    formatversion: "2",
    titles: title,
  }).toString();

  // Un seul appel par page, avec un User-Agent identifiable : c'est la politique d'usage de Wikimedia.
  const fetchFn = options.fetchFn ?? fetch;
  const response = await fetchFn(apiUrl, {
    headers: { "User-Agent": options.userAgent },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`L'API Wikipédia a répondu ${response.status} : ${rawUrl}`);

  const data = (await response.json()) as ExtractsResponse;
  const page = data.query?.pages?.[0];
  if (!page || page.missing || page.invalid || !page.extract) {
    throw new Error(`Article Wikipédia introuvable : « ${title} » (${rawUrl})`);
  }

  return {
    url: articleUrl(origin, page.title),
    title: page.title,
    excerpt: excerptAround(cleanExtract(page.extract), options.search, options.maxChars),
  };
}

/** URL lisible d'un article à partir de son titre officiel (celui renvoyé par l'API, après redirection). */
function articleUrl(origin: string, title: string): string {
  return `${origin}/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
}

/**
 * Le texte brut de l'API marque les titres de section par « == Titre == » : on garde le titre, sans les « = ».
 * On garde les retours à la ligne (ils séparent les paragraphes) mais on retire les lignes vides en trop.
 */
export function cleanExtract(extract: string): string {
  return extract
    .replace(/^=+\s*(.*?)\s*=+\s*$/gm, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
