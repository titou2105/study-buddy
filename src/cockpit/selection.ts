import type { PublicSelection } from "./types.ts";

/**
 * La liste de ce qui est publié sur la page /cockpit. Tout ce qui n'est pas ici reste hors du site :
 * une nouvelle US n'apparaît donc que si on l'ajoute.
 * `{}` = le texte du backlog, tel quel : le modifier là-bas le modifie aussi sur le site (relire le diff du fichier généré).
 * Sinon, le texte indiqué remplace celui du backlog.
 */
export const PUBLIC_SELECTION: PublicSelection = {
  visionSections: ["Le problème", "La promesse", "Les 4 piliers", "Le focus", "Ce qu'on ne fera pas"],
  milestones: {
    M0: {},
    M1: {},
    M2: {},
    M3: {},
    M4: {},
    M5: { goal: "Export de leçon sourcée, réutilisable pour créer du contenu." },
  },
  epics: {
    E0: {},
    E1: { description: "Brancher le vrai modèle (Haiku)." },
    E2: {},
    E3: {},
    E4: {},
    E5: {},
    E6: {},
    E7: {},
  },
  stories: {
    "US-0.1": {},
    "US-0.2": {},
    "US-0.3": {},
    "US-0.4": {},
    "US-0.5": {},
    "US-1.1": {
      title: "Brancher Claude, avec Haiku par défaut",
      story: "En tant que Thomas, je veux brancher Claude avec Haiku par défaut, afin de tester le vrai tuteur.",
      criteria: ["Le modèle par défaut du code devient `claude-haiku-5-5` ; un réglage permet d'en changer."],
    },
    "US-1.2": {},
    "US-1.3": {
      story: "En tant que Thomas, je veux voir le nombre de tokens et le coût estimé, afin de savoir ce que consomme chaque réponse.",
    },
    "US-2.1": {},
    "US-2.2": {
      criteria: [
        "Pour chaque réponse : une note (fidèle, partielle, infidèle) et une justification courte.",
        "Un échantillon de notes est relu à la main, pour vérifier que le juge est fiable.",
      ],
    },
    "US-2.3": {},
    "US-2.4": {},
    "US-2.5": {},
    "US-2.7": {},
    "US-2.8": {},
    "US-2.9": {},
    "US-2.10": {},
    "US-3.1": {
      criteria: [
        "Le découpage est proposé et validé avant de coder.",
        "Le terminal (`npm start`) fonctionne toujours, en mock comme en réel.",
        "Le jeu de test passe toujours.",
      ],
    },
    "US-3.2": {},
    "US-3.3": {},
    "US-3.4": {
      story: "En tant que visiteur, je veux questionner le vrai tuteur en ligne, afin de juger sa qualité réelle.",
      criteria: ["Un quota quotidien de questions ; au-delà, un message clair et un repli sur le mode démo."],
    },
    "US-3.5": {},
    "US-4.1": {},
    "US-4.2": {},
    "US-5.1": {},
    "US-5.2": {},
    "US-5.3": {},
    "US-6.1": {},
    "US-6.2": {},
    "US-6.3": {},
    "US-6.4": {},
    "US-6.5": {},
    "US-6.6": {},
    "US-7.1": {},
  },
  decisions: {
    D2: {},
    D3: {},
    D4: {},
    D5: { decision: "Haiku 5.5. On montera en gamme seulement si le jeu de test montre un vrai gain." },
    D6: {},
    D9: {},
    D10: {},
  },
  risks: { R3: {}, R4: { risk: "Juge : un modèle qui note un autre modèle peut se tromper." }, R6: {} },
};
