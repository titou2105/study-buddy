/**
 * Liste blanche des sujets et de leurs sites officiels.
 * L'agent ne peut lire QUE des pages hébergées sur ces domaines (ou leurs sous-domaines).
 * Pour ajouter un sujet : ajoute une entrée ici, rien d'autre à toucher.
 */
export interface Subject {
  id: string;
  label: string;
  /** Mots qui aident à reconnaître le sujet dans une question (utilisé par le mode mock). */
  keywords: string[];
  /** Domaines autorisés, sans "https://". */
  allowedDomains: string[];
  /** Page d'entrée conseillée, donnée à l'IA comme point de départ. */
  startUrl: string;
}

export const SUBJECTS: Subject[] = [
  {
    id: "git",
    label: "Git et workflow développeur",
    keywords: ["git", "branche", "branch", "commit", "rebase", "merge", "pull request"],
    allowedDomains: ["git-scm.com", "docs.github.com"],
    startUrl: "https://git-scm.com/book/fr/v2",
  },
  {
    id: "aws",
    label: "AWS (cloud Amazon)",
    keywords: ["aws", "s3", "ec2", "lambda", "iam", "cloud"],
    allowedDomains: ["docs.aws.amazon.com", "aws.amazon.com"],
    startUrl: "https://docs.aws.amazon.com/",
  },
  {
    id: "maths",
    label: "Mathématiques",
    keywords: ["math", "maths", "équation", "fonction", "dérivée", "probabilité", "théorème"],
    // Wikipédia : pas un site « officiel », mais la seule source fiable lisible sans JavaScript.
    // (Khan Academy et Éduscol bloquent les robots : testé le 2026-11-12.)
    allowedDomains: ["fr.wikipedia.org"],
    startUrl: "https://fr.wikipedia.org/wiki/Math%C3%A9matiques",
  },
  {
    id: "histoire",
    label: "Histoire",
    keywords: ["histoire", "révolution", "guerre", "roi", "empire", "siècle"],
    // Sources publiques françaises + Wikipédia, toutes lisibles sans JavaScript.
    // (Gallica bloque les robots, Vie-publique est vide sans JavaScript : testé le 2026-11-12.)
    allowedDomains: ["www.lumni.fr", "histoire-image.org", "fr.wikipedia.org"],
    startUrl: "https://www.lumni.fr/dossier/revisions-bac-histoire",
  },
];

/** Vrai si l'URL est en https et sur un domaine autorisé (domaine exact ou sous-domaine). */
export function isAllowedUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  return SUBJECTS.some((s) =>
    s.allowedDomains.some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`)),
  );
}

/** Devine le sujet d'un texte à partir des mots-clés (simple, sans IA). */
export function guessSubject(text: string): Subject | undefined {
  const lower = text.toLowerCase();
  return SUBJECTS.find((s) => s.id === lower.trim() || s.keywords.some((k) => lower.includes(k)));
}

/** Liste lisible des sujets, pour les refus et les « je ne sais pas ». */
export function subjectsList(): string {
  return SUBJECTS.map((s) => s.label).join(", ");
}
