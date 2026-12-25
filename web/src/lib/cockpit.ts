import type { PublicCockpit, PublicEpic } from "../../../src/cockpit/types.ts";
import content from "@/content/cockpit.json";

/** Le cockpit public, déjà filtré : ce fichier est généré par « npm run cockpit:public », jamais modifié à la main. */
export const COCKPIT = content as PublicCockpit;

/** Avancement d'un groupe d'EPIC : US terminées sur le total. */
export function countDone(epics: PublicEpic[]): { done: number; total: number } {
  const stories = epics.flatMap((epic) => epic.stories);
  return { done: stories.filter((story) => story.status === "done").length, total: stories.length };
}

/** « 2026-12-24 » → « 24 décembre 2026 ». */
export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(isoDate));
}
