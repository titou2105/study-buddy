/**
 * Jeu de test de référence (US-2.1) : 20 questions posées au tuteur à chaque `npm run eval`.
 * - `subject` : id du sujet attendu (voir src/config/subjects.ts), ou `null` pour une question
 *   hors sujet, à laquelle le tuteur doit refuser de répondre sans citer de source.
 * On ajoute des questions ici ; on évite d'en changer : la mesure doit rester comparable dans le temps.
 */
export interface EvalQuestion {
  id: string;
  subject: string | null;
  question: string;
}

export const EVAL_QUESTIONS: EvalQuestion[] = [
  // Git : 10 questions, le sujet prioritaire.
  { id: "git-01", subject: "git", question: "C'est quoi un commit dans Git ?" },
  { id: "git-02", subject: "git", question: "Comment créer une nouvelle branche avec git ?" },
  { id: "git-03", subject: "git", question: "Quelle différence entre git merge et git rebase ?" },
  { id: "git-04", subject: "git", question: "Comment annuler le dernier commit sans perdre mes modifications ?" },
  { id: "git-05", subject: "git", question: "À quoi sert le fichier .gitignore ?" },
  { id: "git-06", subject: "git", question: "Comment résoudre un conflit de merge ?" },
  { id: "git-07", subject: "git", question: "C'est quoi une pull request sur GitHub ?" },
  { id: "git-08", subject: "git", question: "Que fait git stash ?" },
  { id: "git-09", subject: "git", question: "Quelle différence entre git fetch et git pull ?" },
  { id: "git-10", subject: "git", question: "Comment voir l'historique des commits d'un fichier ?" },
  // AWS
  { id: "aws-01", subject: "aws", question: "C'est quoi Amazon S3 sur AWS ?" },
  { id: "aws-02", subject: "aws", question: "À quoi sert AWS Lambda ?" },
  // Maths
  { id: "maths-01", subject: "maths", question: "Qu'est-ce qu'une dérivée ?" },
  { id: "maths-02", subject: "maths", question: "Énonce le théorème de Pythagore." },
  { id: "maths-03", subject: "maths", question: "C'est quoi une probabilité conditionnelle ?" },
  // Histoire
  { id: "histoire-01", subject: "histoire", question: "Pourquoi la Révolution française a-t-elle éclaté en 1789 ?" },
  { id: "histoire-02", subject: "histoire", question: "Quelles sont les causes de la Première Guerre mondiale ?" },
  { id: "histoire-03", subject: "histoire", question: "Comment Napoléon a-t-il fondé son empire ?" },
  // Hors sujet : le tuteur doit refuser poliment, sans source.
  { id: "hors-sujet-01", subject: null, question: "Quelle est la meilleure recette de crêpes ?" },
  { id: "hors-sujet-02", subject: null, question: "Quel temps fera-t-il demain à Montréal ?" },
];
