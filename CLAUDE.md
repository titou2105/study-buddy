# Study Buddy

## En une phrase
Un tuteur IA pour Thomas et pour le portfolio : il répond aux questions (Git d'abord, puis AWS, maths, histoire…) en s'appuyant sur des sources de confiance qu'il cite, prouve sa fiabilité par un jeu de test public, et passe en mode parcours de cours sur demande. Promesse : « un tuteur qui ne t'invente rien, le prouve, et se souvient de toi ».

## Stack
- Node 24 + TypeScript (exécuté avec `tsx`)
- SDK API Claude `@anthropic-ai/sdk` (Messages API + outil maison), modèle par défaut `claude-haiku-5-5` (décision du 2026-11-13), modifiable par `CLAUDE_MODEL`
- `dotenv` pour les variables d'environnement

## Commandes
- Tout vérifier : `npm run check` (types + lint + tests, terminal et web ; lancé aussi par la CI GitHub à chaque push)
- Lancer : `npm start` (terminal) · `npm run web` (web, http://localhost:3000) · Jeu de test : `npm run eval` (mock par défaut, mêmes variables que l'app ; `-- --report` écrit `docs/reliability-report.md`)
- Vérifier les types : `npm run typecheck` · Linter : `npm run lint` · Tests : `npm test` (testeur intégré de Node, fichiers `src/**/*.test.ts`)
- Cockpit produit : régénérer avec `node ~/projets/harnais/global/skills/cockpit/build.mjs` (après chaque modification de `backlog.json` ou `product.md`), puis ouvrir `docs/cockpit/index.html` en double-clic (`start docs\cockpit\index.html`)

## Structure
- `src/engine/index.ts` : **moteur partagé** terminal + futur web (`readEngineConfig`, `createEngine`) ; ni clavier, ni écran, ni `process.env`
- `src/index.ts` : adaptateur terminal du moteur (questions, `/parcours`, `/sujets`, `/details`, `/quitter`)
- `web/` : app Next.js (workspace npm) qui importe `src/engine` ; thème généré `web/src/app/theme.css` (accent dans `docs/design.md`) ; imports de `src/` en `.ts`
- `src/config/subjects.ts` : sujets + liste blanche des domaines officiels
- `src/tutor/` : interface `Tutor` + implémentations `mock` et `claude` (boucle d'agent)
- `src/sources/` : interface `SourceProvider` + `mock` et `real` (fetch limité à la liste blanche)
- `src/mocks/` : pages et parcours fictifs
- `src/progress/` : stockage de la progression (fichier local pour le terminal) ; la logique pure est dans `src/engine/progress.ts`
- `docs/product.md` : vision long terme et court terme (le *pourquoi*), en texte uniquement
- `docs/cockpit/backlog.json` : **source de vérité** de tout ce qui a un id, un statut ou une date (jalons M0…M5, EPIC, US, décisions, risques), au format v1 de la skill `/cockpit`
- `docs/cockpit/index.html` : cockpit **généré** par `build.mjs` (données intégrées), ne jamais le modifier à la main

## Variables d'environnement
Voir `.env.example`. Ne jamais commiter `.env`.
- `LLM_PROVIDER=mock|claude`, `SOURCE_PROVIDER=mock|real`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `PROGRESS_FILE` (optionnel)

## Conventions du projet
- Quand une US avance, mettre à jour son `status` (`todo`/`in_progress`/`done` + `doneAt`) dans `docs/cockpit/backlog.json`, ainsi que `project.updatedAt`, puis régénérer le cockpit.
- Priorité Must/Should/Could : pas de champ dédié dans le format. Les US sont rangées par priorité dans leur EPIC ; les Should/Could portent une `note` qui le dit.
- Tout sujet ou site ajouté passe par `src/config/subjects.ts`.
- Le tuteur résume et cite la source (URL), il ne recopie pas les pages (extrait plafonné à 6000 caractères).

## Où on en est
2026-12-12 — M1 reporté au 20/12 (US-2.6 coupée du jalon). D1 tranchée : dépôt public après US-4.1 et un audit des secrets. Dernière livraison : US-6.3 (`/progres`). Web en ligne sur https://study-buddy-ten-neon.vercel.app (mock).
US-2.2 (juge) et US-2.3 (rapport `docs/reliability-report.md`, `npm run eval -- --report`) livrées en mock ; restent à passer avec le vrai Haiku.
Prochaine étape : dès que la clé a du crédit, US-1.1, US-1.2 (vérifie aussi parcours, coûts, « Leçon N/5 »), puis eval réelle qui clôt US-2.2 et US-2.3 → M1. Côté E6 : US-6.6 (D10).
Blocages : Thomas achète 5 $ de crédits (recharge auto désactivée) et colle la clé dans `.env`. Jalon M4 vide.

## Décisions
Dans `docs/decisions.md` (lu à la demande). Les décisions produit vont dans le backlog.

## Feuille de route
Jalons M0 (Socle, fait) à M5 (Partage) : le détail et l'avancement sont dans le cockpit (`docs/cockpit/index.html`).
