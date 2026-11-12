import { isAllowedUrl } from "../config/subjects.js";
import type { DocPage, SourceProvider } from "./types.js";

/** Taille max de l'extrait renvoyé à l'IA : assez pour expliquer, trop peu pour recopier. */
const MAX_EXCERPT_CHARS = 6000;

export class RealSourceProvider implements SourceProvider {
  async fetchPage(url: string): Promise<DocPage> {
    if (!isAllowedUrl(url)) {
      throw new Error(`URL refusée (hors liste blanche ou pas en https) : ${url}`);
    }

    const response = await fetch(url, {
      headers: { "User-Agent": "study-buddy/0.1 (learning tool)" },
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
      excerpt: htmlToText(html).slice(0, MAX_EXCERPT_CHARS),
    };
  }
}

/** Titre de la page : la balise <title>, sinon le premier <h1> (certaines docs, comme AWS, n'ont pas de <title>). */
function extractTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!match) return undefined;
  const title = decodeEntities(match[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return title || undefined;
}

/** Conversion HTML -> texte volontairement simple (pas besoin d'une librairie pour la v0). */
function htmlToText(html: string): string {
  const withoutNoise = html
    .replace(/<(script|style|nav|header|footer|svg|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");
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
