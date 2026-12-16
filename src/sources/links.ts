import { isAllowedUrl } from "../config/subjects.ts";
import type { DocLink } from "./types.ts";

/** Nombre max de liens renvoyés à l'IA par page : assez pour un sommaire de livre, sans exploser la facture. */
export const MAX_LINKS = 100;

/** Longueur max du texte d'un lien. */
const MAX_LINK_TITLE = 80;

/** Fichiers qui ne sont pas des pages (feuilles de style, images, scripts…). */
const NOT_A_PAGE = /\.(css|js|png|jpe?g|gif|svg|ico|webp|pdf|zip|xml|json)$/i;

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;

/**
 * Liens d'une page HTML vers d'autres pages de la liste blanche (US-2.10).
 * Le tuteur s'en sert pour trouver une page précise au lieu de deviner son adresse.
 * Tri : d'abord les liens qui contiennent `search` (texte ou adresse), puis ceux qui partagent le plus
 * long début de chemin avec la page lue (le même livre, la même langue), puis l'ordre de la page.
 */
export function extractLinks(html: string, pageUrl: string, search?: string): DocLink[] {
  const seen = new Set<string>();
  const links: (DocLink & { order: number })[] = [];
  const self = withoutQuery(pageUrl);

  for (const [, attributes, inner] of html.matchAll(ANCHOR)) {
    const url = absoluteUrl(attributes, pageUrl);
    if (!url || !isAllowedUrl(url) || NOT_A_PAGE.test(new URL(url).pathname)) continue;
    // Une même page peut revenir avec un autre paramètre de suivi (ex. AWS « ?icmpid=… ») : on la garde une fois.
    const key = withoutQuery(url);
    if (key === self || seen.has(key)) continue;
    seen.add(key);
    links.push({ title: linkTitle(attributes, inner), url, order: links.length });
  }

  const needle = search?.trim().toLowerCase();
  const matches = (l: DocLink) =>
    needle ? `${l.title} ${safeDecode(l.url)}`.toLowerCase().includes(needle) : false;
  const closeness = (l: DocLink) => commonPathSegments(l.url, pageUrl);

  return links
    .sort((a, b) => Number(matches(b)) - Number(matches(a)) || closeness(b) - closeness(a) || a.order - b.order)
    .slice(0, MAX_LINKS)
    .map(({ title, url }) => ({ title, url }));
}

/** Adresse complète du lien (les liens relatifs comme « /book/fr/v2/… » sont résolus), sans #ancre. */
function absoluteUrl(attributes: string, pageUrl: string): string | undefined {
  const href = attributes.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const raw = href?.[1] ?? href?.[2];
  if (!raw || raw.startsWith("#") || /^(mailto|javascript|tel):/i.test(raw)) return undefined;
  try {
    const url = new URL(raw.replaceAll("&amp;", "&"), pageUrl);
    url.hash = "";
    return url.href;
  } catch {
    return undefined;
  }
}

/** Texte visible du lien, sinon son attribut title. */
function linkTitle(attributes: string, inner: string): string {
  const text = inner.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const fallback = attributes.match(/\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  return (text || fallback?.[1] || fallback?.[2] || "").slice(0, MAX_LINK_TITLE);
}

function withoutQuery(rawUrl: string): string {
  const url = new URL(rawUrl);
  url.search = "";
  url.hash = "";
  return url.href.replace(/\/$/, "");
}

/** Nombre de segments de chemin en commun au début, sur le même site (0 si les sites diffèrent). */
function commonPathSegments(a: string, b: string): number {
  const ua = new URL(a);
  const ub = new URL(b);
  if (ua.hostname !== ub.hostname) return 0;
  const sa = ua.pathname.split("/").filter(Boolean);
  const sb = ub.pathname.split("/").filter(Boolean);
  let n = 0;
  while (n < sa.length && n < sb.length && sa[n] === sb[n]) n++;
  return n + 1; // +1 : même site vaut mieux qu'un autre site autorisé
}

/** decodeURIComponent qui ne plante pas sur un « % » isolé (adresse devinée mal encodée). */
export function safeDecodeComponent(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** decodeURI qui ne plante pas sur un « % » isolé. */
export function safeDecode(url: string): string {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}
