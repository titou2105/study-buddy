import { isAllowedUrl } from "../config/subjects.ts";
import { excerptAround, MAX_EXCERPT_CHARS } from "./excerpt.ts";
import { extractLinks } from "./links.ts";
import type { DocPage, FetchOptions, SourceProvider } from "./types.ts";
import { type FetchFn, fetchWikipediaArticle, wikipediaArticleTitle } from "./wikipedia.ts";

export { MAX_EXCERPT_CHARS };

/**
 * Identité du robot auprès des sites. Wikimedia demande un moyen de contact :
 * on mettra l'URL du dépôt quand il sera public (décision D1).
 */
export const USER_AGENT = "study-buddy/0.1 (learning project)";

/**
 * Une balise HTML entière, y compris quand ses attributs contiennent des « > » entre guillemets
 * (Wikipédia range du HTML dans ses attributs `data-mw` : un simple `<[^>]+>` couperait trop tôt).
 */
const TAG = /<(?:[^>"']|"[^"]*"|'[^']*')*>/g;

/** Blocs qui ne sont jamais du contenu : scripts, menus, en-têtes, formulaires… */
const NOISE_BLOCKS = /<(script|style|nav|header|footer|aside|form|button|svg|noscript)\b[\s\S]*?<\/\1>/gi;

export class RealSourceProvider implements SourceProvider {
  private readonly fetchFn: FetchFn;

  /** `fetchFn` : le vrai `fetch` par défaut ; les tests en passent un faux pour ne pas toucher au réseau. */
  constructor(fetchFn: FetchFn = fetch) {
    this.fetchFn = withReadableNetworkErrors(fetchFn);
  }

  async fetchPage(url: string, options: FetchOptions = {}): Promise<DocPage> {
    if (!isAllowedUrl(url)) {
      throw new Error(`URL refusée (hors liste blanche ou pas en https) : ${url}`);
    }

    // Les articles Wikipédia passent par l'API officielle ; tous les autres sites, par leur page HTML.
    if (wikipediaArticleTitle(url)) {
      return fetchWikipediaArticle(url, {
        userAgent: USER_AGENT,
        maxChars: MAX_EXCERPT_CHARS,
        search: options.search,
        fetchFn: this.fetchFn,
      });
    }

    const response = await this.fetchFn(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(15_000),
    });

    // Une redirection pourrait nous emmener hors liste blanche : on revérifie l'URL finale.
    if (!isAllowedUrl(response.url)) {
      throw new Error(`Redirection hors liste blanche : ${response.url}`);
    }
    if (!response.ok) {
      throw new Error(`La page a répondu ${response.status} : ${url}`);
    }

    const html = await response.text();
    return {
      url: response.url,
      title: extractTitle(html) ?? url,
      excerpt: htmlToExcerpt(html, options.search),
      links: extractLinks(html, response.url || url, options.search),
    };
  }
}

/**
 * Réseau coupé, DNS en panne ou délai dépassé : `fetch` lève un « fetch failed » obscur.
 * On le remplace par un message lisible pour l'IA, qui pourra essayer une autre page (US-1.2).
 */
function withReadableNetworkErrors(fetchFn: FetchFn): FetchFn {
  return async (url, init) => {
    try {
      return await fetchFn(url, init);
    } catch {
      throw new Error(`Site injoignable (réseau coupé ou délai dépassé) : ${String(url)}`);
    }
  };
}

/** Titre de la page : la balise <title>, sinon le premier <h1> (certaines docs, comme AWS, n'ont pas de <title>). */
function extractTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!match) return undefined;
  const title = decodeEntities(match[1].replace(TAG, " ")).replace(/\s+/g, " ").trim();
  return title || undefined;
}

/**
 * Extrait envoyé à l'IA : le texte du contenu principal, plafonné à MAX_EXCERPT_CHARS.
 * Avec `search`, l'extrait commence près du mot cherché (US-2.10).
 */
export function htmlToExcerpt(html: string, search?: string): string {
  return excerptAround(htmlToText(mainContent(html)), search);
}

/**
 * Garde seulement le contenu principal, pour écarter les menus et sommaires qui le précèdent :
 * - la zone <main>…</main> quand la page en a une (Wikipédia, Lumni, AWS) ;
 * - sinon, tout ce qui suit l'élément id="main" (le livre Git, dont le sommaire est avant) ;
 * - sinon, toute la page.
 */
function mainContent(html: string): string {
  const mainTag = html.search(/<main\b/i);
  if (mainTag !== -1) {
    const end = html.toLowerCase().lastIndexOf("</main>");
    return end > mainTag ? html.slice(mainTag, end) : html.slice(mainTag);
  }
  const mainId = html.search(/<[a-z]+\b[^>]*\bid=["']main["']/i);
  return mainId !== -1 ? html.slice(mainId) : html;
}

/** Conversion HTML -> texte volontairement simple (pas besoin d'une librairie pour la v0). */
function htmlToText(html: string): string {
  const withoutNoise = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(NOISE_BLOCKS, " ")
    .replace(TAG, " ");
  return decodeEntities(withoutNoise).replace(/\s+/g, " ").trim();
}

/** Entités nommées les plus courantes, dont les accents français (ex. Lumni écrit « vid&eacute;os »). */
const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", Eacute: "É", Egrave: "È", Ecirc: "Ê",
  agrave: "à", acirc: "â", Agrave: "À", ccedil: "ç", Ccedil: "Ç",
  icirc: "î", iuml: "ï", ocirc: "ô", ugrave: "ù", ucirc: "û", uuml: "ü", oelig: "œ",
  laquo: "«", raquo: "»", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”",
  hellip: "…", ndash: "–", mdash: "—", euro: "€",
};

function decodeEntities(text: string): string {
  return (
    text
      // Entités nommées connues ; les inconnues sont laissées telles quelles.
      .replace(/&([a-z]+);/gi, (match, name: string) => NAMED_ENTITIES[name] ?? match)
      // Entités numériques, ex. &#039; (apostrophe, utilisée par Wikipédia) ou &#x2019;.
      .replace(/&#(\d+);/g, (match, code: string) => fromCodePointSafe(Number(code), match))
      .replace(/&#x([0-9a-f]+);/gi, (match, hex: string) => fromCodePointSafe(parseInt(hex, 16), match))
  );
}

/** String.fromCodePoint plante sur un code invalide : dans ce cas, on garde le texte d'origine. */
function fromCodePointSafe(code: number, fallback: string): string {
  return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : fallback;
}
