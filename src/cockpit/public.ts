import type {
  PublicCockpit,
  PublicDecision,
  PublicEpic,
  PublicMilestone,
  PublicRisk,
  PublicSection,
  PublicSelection,
  PublicStory,
  StoryStatus,
  TextBlock,
} from "./types.ts";

/** Ce qu'on lit dans docs/cockpit/backlog.json (seulement les champs publiables, plus les liens entre objets). */
export interface Backlog {
  project: { name: string; tagline?: string; updatedAt: string };
  milestones: { id: string; title: string; goal: string; targetDate?: string | null }[];
  epics: { id: string; milestone: string; title: string; description: string }[];
  stories: {
    id: string;
    epic: string;
    title: string;
    story: string;
    criteria: string[];
    size: string;
    status: StoryStatus;
    doneAt?: string;
  }[];
  decisions?: { id: string; question: string; status: string; options?: string[]; decision?: string; date?: string }[];
  risks?: { id: string; risk: string; mitigation: string }[];
}

/**
 * Le filet de sécurité, après la sélection : si un de ces motifs arrive dans la version publique, rien n'est généré.
 * Il ne remplace pas une relecture : il attrape seulement ce qui a une forme reconnaissable.
 */
const FORBIDDEN: { label: string; pattern: RegExp }[] = [
  { label: "adresse e-mail", pattern: /[\w.+-]+@[\w-]+\.[a-z]{2,}/i },
  { label: "chemin du PC", pattern: /\b[a-z]:[\\/](?!\/)|~[\\/]projets|[\\/]Users[\\/]/i },
  { label: "montant ou budget", pattern: /\d\s*[$€]|[$€]\s*\d|\bcentimes?\b|\bbudgets?\b|\bcrédits?\b|\bprépayé|\beuros?\b|\bdollars?\b|\b(USD|EUR|CAD)\b/i },
  { label: "clé ou fichier de secrets", pattern: /\bsk-[\w-]{8,}|\bgh[pousr]_\w{8,}|\bgithub_pat_|\bmots? de passe\b|\.env\b|API_KEY/i },
  { label: "outillage personnel", pattern: /\bharnais\b|\bportefeuille\b/i },
  { label: "note personnelle", pattern: /\bmobilité\b|\bcanada\b|⚠️/i },
];

/** Les motifs interdits trouvés dans un texte : le nom du motif et l'extrait en cause. */
export function findForbidden(text: string): string[] {
  return FORBIDDEN.flatMap(({ label, pattern }) => {
    const match = pattern.exec(text);
    return match ? [`${label} : « ${match[0]} »`] : [];
  });
}

/** Tous les textes d'un objet, bruts : dans du JSON, un « \ » est doublé et un chemin échapperait au contrôle. */
function collectTexts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(collectTexts) : [];
}

/** Garde les éléments sélectionnés, dans l'ordre du backlog. Un id sélectionné mais disparu est une erreur. */
function pick<T extends { id: string }>(items: T[], selected: Record<string, unknown>, label: string): T[] {
  const known = new Set(items.map((item) => item.id));
  const missing = Object.keys(selected).filter((id) => !known.has(id));
  if (missing.length) throw new Error(`${label} à publier mais absent(s) du backlog : ${missing.join(", ")}`);
  return items.filter((item) => Object.hasOwn(selected, item.id));
}

/** Construit la version publique. Chaque champ est recopié par son nom : un champ non prévu ne passe pas. */
export function buildPublicCockpit(backlog: Backlog, vision: string, selection: PublicSelection): PublicCockpit {
  const stories = pick(backlog.stories, selection.stories, "US");
  const epics = pick(backlog.epics, selection.epics, "EPIC");

  const orphans = stories.filter((s) => !epics.some((e) => e.id === s.epic)).map((s) => s.id);
  if (orphans.length) throw new Error(`US à publier mais dont l'EPIC ne l'est pas : ${orphans.join(", ")}`);

  const toStory = (s: Backlog["stories"][number]): PublicStory => ({
    id: s.id,
    title: s.title,
    story: s.story,
    criteria: s.criteria,
    size: s.size,
    status: s.status,
    ...(s.doneAt ? { doneAt: s.doneAt } : {}),
    ...selection.stories[s.id],
  });
  const toEpic = (e: Backlog["epics"][number]): PublicEpic => ({
    id: e.id,
    title: e.title,
    description: e.description,
    ...selection.epics[e.id],
    stories: stories.filter((s) => s.epic === e.id).map(toStory),
  });
  const milestones = pick(backlog.milestones, selection.milestones, "Jalon").map(
    (m): PublicMilestone => ({
      id: m.id,
      title: m.title,
      goal: m.goal,
      ...(m.targetDate ? { targetDate: m.targetDate } : {}),
      ...selection.milestones[m.id],
      epics: epics.filter((e) => e.milestone === m.id).map(toEpic),
    }),
  );
  const decisions = pick(backlog.decisions ?? [], selection.decisions, "Décision").map((d): PublicDecision => {
    if (d.status !== "decided" || !d.decision) throw new Error(`Décision ${d.id} : pas encore tranchée, elle ne se publie pas`);
    return {
      id: d.id,
      question: d.question,
      options: d.options ?? [],
      decision: d.decision,
      ...(d.date ? { date: d.date } : {}),
      ...selection.decisions[d.id],
    };
  });
  const risks = pick(backlog.risks ?? [], selection.risks, "Risque").map(
    (r): PublicRisk => ({ id: r.id, risk: r.risk, mitigation: r.mitigation, ...selection.risks[r.id] }),
  );

  const cockpit: PublicCockpit = {
    name: backlog.project.name,
    tagline: backlog.project.tagline ?? "",
    updatedAt: backlog.project.updatedAt,
    vision: selection.visionSections.map((title) => readSection(vision, title)),
    milestones,
    decisions,
    risks,
  };

  const problems = findForbidden(collectTexts(cockpit).join("\n"));
  if (problems.length) throw new Error(`Contenu à ne pas publier :\n- ${problems.join("\n- ")}`);
  return cockpit;
}

/** Ce que la sélection laisse de côté, pour le rappeler à chaque génération. */
export function listExcluded(backlog: Backlog, selection: PublicSelection): string[] {
  const ids = (items: { id: string }[], selected: Record<string, unknown>) =>
    items.map((item) => item.id).filter((id) => !Object.hasOwn(selected, id));
  return [
    ...ids(backlog.milestones, selection.milestones),
    ...ids(backlog.epics, selection.epics),
    ...ids(backlog.stories, selection.stories),
    ...ids(backlog.decisions ?? [], selection.decisions),
    ...ids(backlog.risks ?? [], selection.risks),
  ];
}

/** Extrait de la vision une section « ### Titre », jusqu'au titre suivant. */
export function readSection(markdown: string, title: string): PublicSection {
  const lines = markdown.split(/\r?\n/);
  const start = lines.indexOf(`### ${title}`);
  if (start === -1) throw new Error(`Section de la vision introuvable : « ${title} »`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#{1,3} /.test(line));
  return { title, blocks: toBlocks(end === -1 ? rest : rest.slice(0, end), title) };
}

/**
 * Transforme le markdown en paragraphes et en listes. Volontairement limité : un tableau, un lien ou une citation
 * est refusé, plutôt que publié mal affiché.
 */
function toBlocks(lines: string[], title: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let paragraphOpen = false;
  for (const line of lines.map((l) => l.trim())) {
    if (!line) {
      paragraphOpen = false;
      continue;
    }
    if (/^[|>#]|^```|\]\(|<!--/.test(line)) throw new Error(`Section « ${title} » : mise en forme non prévue (${line.slice(0, 40)})`);

    const item = /^(-|\d+\.) (.+)$/.exec(line);
    const last = blocks.at(-1);
    if (item) {
      const kind = item[1] === "-" ? "bullets" : "numbers";
      if (last?.kind === kind) last.items.push(item[2]);
      else blocks.push({ kind, items: [item[2]] });
      paragraphOpen = false;
    } else if (paragraphOpen && last?.kind === "paragraph") {
      last.text += ` ${line}`;
    } else {
      blocks.push({ kind: "paragraph", text: line });
      paragraphOpen = true;
    }
  }
  return blocks;
}
