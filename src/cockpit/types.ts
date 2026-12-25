// Les formes de données du cockpit public (US-4.2).
// Ces types ne décrivent que ce qui peut être publié : un champ absent d'ici n'arrive jamais sur le site.

export type StoryStatus = "todo" | "in_progress" | "done";

export interface PublicStory {
  id: string;
  title: string;
  story: string;
  criteria: string[];
  size: string;
  status: StoryStatus;
  doneAt?: string;
}

export interface PublicEpic {
  id: string;
  title: string;
  description: string;
  stories: PublicStory[];
}

export interface PublicMilestone {
  id: string;
  title: string;
  goal: string;
  targetDate?: string;
  epics: PublicEpic[];
}

export interface PublicDecision {
  id: string;
  question: string;
  options: string[];
  decision: string;
  date?: string;
}

export interface PublicRisk {
  id: string;
  risk: string;
  mitigation: string;
}

/** Un morceau de texte de la vision : un paragraphe, ou une liste (à puces ou numérotée). */
export type TextBlock = { kind: "paragraph"; text: string } | { kind: "bullets" | "numbers"; items: string[] };

export interface PublicSection {
  title: string;
  blocks: TextBlock[];
}

export interface PublicCockpit {
  name: string;
  tagline: string;
  updatedAt: string;
  vision: PublicSection[];
  milestones: PublicMilestone[];
  decisions: PublicDecision[];
  risks: PublicRisk[];
}

/** Ce qu'on accepte de publier. Un élément qui n'est pas listé ici reste privé. */
export interface PublicSelection {
  visionSections: string[];
  /** Id publié → textes à remplacer (objet vide : le texte du backlog convient tel quel). */
  milestones: Record<string, Partial<Pick<PublicMilestone, "title" | "goal">>>;
  epics: Record<string, Partial<Pick<PublicEpic, "title" | "description">>>;
  stories: Record<string, Partial<Pick<PublicStory, "title" | "story" | "criteria">>>;
  decisions: Record<string, Partial<Pick<PublicDecision, "question" | "options" | "decision">>>;
  risks: Record<string, Partial<Pick<PublicRisk, "risk" | "mitigation">>>;
}
