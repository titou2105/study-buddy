import type { DocPage } from "../sources/types.ts";

/**
 * Pages fictives (rédigées pour le projet, pas copiées) utilisées en mode SOURCE_PROVIDER=mock.
 * La clé est l'id du sujet, pour que le tuteur mock retrouve facilement une page.
 */
export const MOCK_PAGES: Record<string, DocPage> = {
  git: {
    url: "https://git-scm.com/book/fr/v2/Les-branches-avec-Git-Rebaser-Rebasing",
    title: "Les branches avec Git — Rebaser",
    excerpt:
      "Rebaser consiste à rejouer les commits d'une branche par-dessus une autre. " +
      "Contrairement à la fusion (merge), l'historique reste linéaire. " +
      "Règle d'or : ne rebasez jamais des commits déjà poussés sur un dépôt partagé.",
    // Liens que le vrai tuteur pourrait suivre (US-2.10) : adresses réelles du livre Pro Git FR.
    links: [
      {
        title: "Enregistrer des modifications dans le dépôt",
        url: "https://git-scm.com/book/fr/v2/Les-bases-de-Git-Enregistrer-des-modifications-dans-le-d%c3%a9p%c3%b4t",
      },
      {
        title: "Branches et fusions : les bases",
        url: "https://git-scm.com/book/fr/v2/Les-branches-avec-Git-Branches-et-fusions%c2%a0:-les-bases",
      },
    ],
  },
  aws: {
    url: "https://docs.aws.amazon.com/fr_fr/AmazonS3/latest/userguide/Welcome.html",
    title: "Qu'est-ce qu'Amazon S3 ?",
    excerpt:
      "Amazon S3 est un service de stockage d'objets. Les données sont rangées dans des " +
      "compartiments (buckets). Chaque objet a une clé unique et peut être public ou privé.",
  },
  maths: {
    url: "https://fr.wikipedia.org/wiki/D%C3%A9riv%C3%A9e",
    title: "Introduction aux dérivées",
    excerpt:
      "La dérivée d'une fonction en un point mesure la pente de sa tangente, " +
      "c'est-à-dire la vitesse à laquelle la fonction varie à cet endroit.",
  },
  histoire: {
    url: "https://fr.wikipedia.org/wiki/R%C3%A9volution_fran%C3%A7aise",
    title: "La Révolution française",
    excerpt:
      "En 1789, la convocation des États généraux ouvre une crise politique. " +
      "La prise de la Bastille, le 14 juillet, devient le symbole de la fin de l'Ancien Régime.",
  },
};

/** Une leçon du plan : son titre, son objectif en une ligne, et le chapitre ou l'article dont elle vient (D13). */
export interface MockLesson {
  title: string;
  goal: string;
  chapter: string;
}

/** Parcours fictifs : 5 leçons progressives par sujet. */
export const MOCK_PATHS: Record<string, MockLesson[]> = {
  git: [
    {
      title: "Qu'est-ce qu'un dépôt et un commit ?",
      goal: "créer un dépôt et y enregistrer une première version",
      chapter: "Les bases de Git",
    },
    {
      title: "Les branches : travailler en parallèle",
      goal: "créer une branche et passer de l'une à l'autre",
      chapter: "Les branches en bref",
    },
    {
      title: "Fusionner : merge",
      goal: "réunir deux branches et régler un conflit simple",
      chapter: "Branches et fusions : les bases",
    },
    {
      title: "Réécrire l'historique : rebase",
      goal: "savoir quand rebaser, et quand ne pas le faire",
      chapter: "Rebaser (Rebasing)",
    },
    {
      title: "Collaborer : remote, push, pull request",
      goal: "partager ton travail et proposer une modification",
      chapter: "Contribution à un projet",
    },
  ],
  aws: [
    {
      title: "Le cloud et les régions AWS",
      goal: "choisir où tourne ton application",
      chapter: "Régions et zones de disponibilité",
    },
    {
      title: "IAM : qui a le droit de faire quoi",
      goal: "donner à chacun les seuls droits utiles",
      chapter: "IAM",
    },
    {
      title: "S3 : stocker des fichiers",
      goal: "ranger un fichier et contrôler qui peut le lire",
      chapter: "Amazon S3",
    },
    {
      title: "EC2 et Lambda : faire tourner du code",
      goal: "choisir entre un serveur et une fonction",
      chapter: "Amazon EC2 et AWS Lambda",
    },
    {
      title: "Maîtriser sa facture (offre gratuite)",
      goal: "poser une alerte avant de dépenser",
      chapter: "AWS Billing",
    },
  ],
  maths: [
    {
      title: "Les fonctions",
      goal: "lire une fonction comme une machine à transformer des nombres",
      chapter: "Fonction (mathématiques)",
    },
    {
      title: "La pente d'une droite",
      goal: "mesurer de combien une droite monte",
      chapter: "Pente (mathématiques)",
    },
    {
      title: "La dérivée comme pente de la tangente",
      goal: "relier la dérivée à une vitesse",
      chapter: "Dérivée",
    },
    {
      title: "Calculer des dérivées simples",
      goal: "dériver une puissance et une somme",
      chapter: "Opérations sur les dérivées",
    },
    {
      title: "Étudier les variations d'une fonction",
      goal: "trouver où une fonction monte et descend",
      chapter: "Fonction monotone",
    },
  ],
  histoire: [
    {
      title: "La France à la fin de l'Ancien Régime",
      goal: "situer les trois ordres et la crise du royaume",
      chapter: "Ancien Régime",
    },
    {
      title: "1789 : les États généraux",
      goal: "comprendre comment la crise devient révolution",
      chapter: "États généraux de 1789",
    },
    {
      title: "La monarchie constitutionnelle",
      goal: "expliquer comment le pouvoir du roi est limité",
      chapter: "Monarchie constitutionnelle",
    },
    {
      title: "La République et la Terreur",
      goal: "situer la chute du roi et le gouvernement d'exception",
      chapter: "Première République",
    },
    {
      title: "Du Directoire à Bonaparte",
      goal: "expliquer comment Bonaparte prend le pouvoir",
      chapter: "Directoire",
    },
  ],
};
