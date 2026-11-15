# Study Buddy

## En une phrase
Un tuteur IA pour Thomas et pour le portfolio : il répond aux questions (Git d'abord, puis AWS, maths, histoire…) en s'appuyant sur des sources de confiance qu'il cite, prouve sa fiabilité par un jeu de test public, et passe en mode parcours de cours sur demande. Promesse : « un tuteur qui ne t'invente rien, le prouve, et se souvient de toi ».

## Stack
- Node 24 + TypeScript (exécuté avec `tsx`)
- SDK API Claude `@anthropic-ai/sdk` (Messages API + outil maison), modèle par défaut `claude-haiku-5-5` (décision du 2026-11-13), modifiable par `CLAUDE_MODEL`
- `dotenv` pour les variables d'environnement

## Commandes
- Tout vérifier : `npm run check` (types + lint + tests ; lancé aussi par la CI GitHub à chaque push)
- Lancer : `npm start`
- Vérifier les types : `npm run typecheck` · Linter : `npm run lint` · Tests : `npm test` (testeur intégré de Node, fichiers `src/**/*.test.ts`)
- Cockpit produit : régénérer avec `node ~/projets/harnais/global/skills/cockpit/build.mjs` (après chaque modification de `backlog.json` ou `product.md`), puis ouvrir `docs/cockpit/index.html` en double-clic (`start docs\cockpit\index.html`)

## Structure
- `src/index.ts` : boucle terminal (questions, `/parcours`, `/sujets`, `/quitter`)
- `src/config/subjects.ts` : sujets + liste blanche des domaines officiels
- `src/tutor/` : interface `Tutor` + implémentations `mock` et `claude` (boucle d'agent)
- `src/sources/` : interface `SourceProvider` + `mock` et `real` (fetch limité à la liste blanche)
- `src/mocks/` : pages et parcours fictifs
- `docs/product.md` : vision long terme et court terme (le *pourquoi*), en texte uniquement
- `docs/cockpit/backlog.json` : **source de vérité** de tout ce qui a un id, un statut ou une date (jalons M0…M5, EPIC, US, décisions, risques), au format v1 de la skill `/cockpit`
- `docs/cockpit/index.html` : cockpit **généré** par `build.mjs` (données intégrées), ne jamais le modifier à la main

## Variables d'environnement
Voir `.env.example`. Ne jamais commiter `.env`.
- `LLM_PROVIDER=mock|claude`, `SOURCE_PROVIDER=mock|real`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`

## Conventions du projet
- Quand une US avance, mettre à jour son `status` (`todo`/`in_progress`/`done` + `doneAt`) dans `docs/cockpit/backlog.json`, ainsi que `project.updatedAt`, puis régénérer le cockpit.
- Priorité Must/Should/Could : pas de champ dédié dans le format. Les US sont rangées par priorité dans leur EPIC ; les Should/Could portent une `note` qui le dit.
- Tout sujet ou site ajouté passe par `src/config/subjects.ts`.
- Le tuteur résume et cite la source (URL), il ne recopie pas les pages (extrait plafonné à 6000 caractères).

## Où on en est
2026-11-12 : `SOURCE_PROVIDER=real` testé. Git (git-scm.com) et AWS (docs.aws.amazon.com) OK, liste blanche OK. Corrigés : plantage de readline quand l'entrée se ferme pendant une requête, titre manquant sur les pages sans `<title>` (repli sur `<h1>`). Sites maths/histoire choisis et testés : les 4 sujets passent en `SOURCE_PROVIDER=real`. Décodage des entités HTML (accents, `&#039;`) ajouté. Reste un peu de bruit dans les extraits Wikipédia (balises `[[Fichier:…]]`), sans gravité. 2026-11-13 : vision v2 (`docs/VISION.md`) et backlog v2 (`docs/cockpit/backlog.json`, cockpit `npm run cockpit`). Cycle 1 (→ 24/12) = « fiable + en ligne » : Claude réel en Haiku, jeu de test + juge + rapport, démo web Vercel mock puis réelle avec quota, README. Parcours et mémoire au cycle 2. Prochaine étape : US-1.1 (Thomas crée la clé API avec limite de dépense, puis on passe le code en Haiku), puis US-1.2. 2026-11-13 (suite) : cockpit migré au format commun du harnais (`docs/product.md` + `backlog.json` v1 + `index.html` généré) ; `VISION.md` et `npm run cockpit` supprimés. Prochaine étape inchangée : US-1.1. À trancher : D1 (dépôt public ?) avant US-4.1 ; jalon M4 vide (US-6.4/6.5 restent dans E6 avec une note). 2026-11-15 : US-1.1 partie code faite (Haiku par défaut, `CLAUDE_MODEL` vide géré), en attente de la clé API ; US-2.8 faite (22 tests, `npm test` dans `check` donc dans la CI). US-2.4 faite : extraits propres (balises à attributs piégés, zone `<main>` ou `id="main"`, plus de `[[Fichier:…]]` ni de menus), vérifié sur les 4 pages d'entrée + 2 pages profondes, 28 tests. Prochaine étape : Thomas crée la clé (avant ~fin novembre pour tenir M1 au 03/12) pour finir US-1.1 puis US-1.2 ; sans clé, US-2.7 (écrire ses critères d'abord) ou E3 en mock.

## Décisions
- 2026-11-11 : SDK API Claude plutôt que l'Agent SDK, pour garder le contrôle des domaines lisibles et simplifier le mode mock.
- 2026-11-11 : boucle d'agent manuelle (pas le Tool Runner beta), plus lisible pour apprendre.
- 2026-11-11 : repli serveur en cas de refus (`fallbacks: "default"`) activé sur les modèles compatibles.
- 2026-11-11 : terminal d'abord, interface web Next.js plus tard.
- 2026-11-12 : sources maths = fr.wikipedia.org ; histoire = lumni.fr, histoire-image.org, fr.wikipedia.org. Wikipédia accepté bien que non « officiel » : seule source fiable lisible sans JavaScript. Écartés : Khan Academy, Éduscol, Gallica (anti-robot, on ne contourne pas), Vie-publique (vide sans JavaScript).
- 2026-11-13 : pilotage produit = `backlog.json` (source de vérité) + cockpit HTML qui le lit, comme City Roulette. `VISION.md` ne garde que le récit, pour éviter deux backlogs qui divergent.
- 2026-11-13 (vision v2) : modèle par défaut **Haiku 5.5** (coût quasi nul ; montée en gamme seulement si peu coûteuse et justifiée par le jeu de test). Nouveau pilier **Mesuré** (jeu de test, juge de fidélité, rapport public). Cycle 1 = fiable + en ligne (démo Vercel mock puis réelle avec quota) ; parcours et mémoire au cycle 2. Focus **Git en profondeur**, les autres sujets prouvent la généricité. « Visuel » sort des piliers : jalon J5 « Partage » = export de leçon sourcée + skill personnelle `/contenu` hors de ce dépôt.
- 2026-11-13 : migration vers le format cockpit commun du harnais (skill `/cockpit`) : `docs/product.md` = vision en texte, `docs/cockpit/backlog.json` v1 = jalons, EPIC, US, décisions, risques, `index.html` généré par `build.mjs` (s'ouvre sans serveur). Remplace `VISION.md` et `scripts/cockpit.ts`. Jalons J0…J5 renommés M0…M5 (mêmes numéros), tailles 1/2 sessions → S/M. Les décisions produit sont aussi dans `backlog.json` (D1…D8).

- 2026-11-15 — Tests avec le testeur intégré de Node (`node:test` via `tsx --test`) plutôt que Vitest/Jest : zéro dépendance en plus, suffisant pour de la logique pure.
- 2026-11-14 — TypeScript ramené de 7 à 5.9 et ESLint ajouté (`npm run lint`, `npm run check`). Pourquoi : `typescript-eslint` ne supporte pas encore TypeScript 7, et les autres projets sont en 5.x ; on remontera quand le lint suivra.

## Feuille de route
Jalons M0 (Socle, fait) à M5 (Partage) : le détail et l'avancement sont dans le cockpit (`docs/cockpit/index.html`).
