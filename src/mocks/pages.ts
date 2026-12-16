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

/** Parcours fictifs : 5 leçons progressives par sujet. */
export const MOCK_PATHS: Record<string, string[]> = {
  git: [
    "Qu'est-ce qu'un dépôt et un commit ?",
    "Les branches : travailler en parallèle",
    "Fusionner : merge",
    "Réécrire l'historique : rebase",
    "Collaborer : remote, push, pull request",
  ],
  aws: [
    "Le cloud et les régions AWS",
    "IAM : qui a le droit de faire quoi",
    "S3 : stocker des fichiers",
    "EC2 et Lambda : faire tourner du code",
    "Maîtriser sa facture (offre gratuite)",
  ],
  maths: [
    "Les fonctions",
    "La pente d'une droite",
    "La dérivée comme pente de la tangente",
    "Calculer des dérivées simples",
    "Étudier les variations d'une fonction",
  ],
  histoire: [
    "La France à la fin de l'Ancien Régime",
    "1789 : les États généraux",
    "La monarchie constitutionnelle",
    "La République et la Terreur",
    "Du Directoire à Bonaparte",
  ],
};
