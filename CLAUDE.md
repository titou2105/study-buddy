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
- Cockpit public (page web `/cockpit`) : `npm run cockpit:public` après chaque modification de `backlog.json` ou `product.md`, sinon `npm test` échoue. Seul ce qui est listé dans `src/cockpit/selection.ts` est publié ; relire `git diff web/src/content/cockpit.json` avant de commiter

## Structure
- `src/engine/index.ts` : **moteur partagé** terminal + futur web (`readEngineConfig`, `createEngine`) ; ni clavier, ni écran, ni `process.env`
- `src/index.ts` : adaptateur terminal du moteur (questions, `/parcours`, `/sujets`, `/details`, `/quitter`)
- `web/` : app Next.js (workspace npm) qui importe `src/engine` ; thème généré `web/src/app/theme.css` (accent dans `docs/design.md`) ; imports de `src/` en `.ts`
- `src/engine/online.ts`, `quota.ts` et `upstash-quota.ts` : tuteur du web (démo par défaut, quota avant tout appel à Claude, compteur partagé Upstash) ; les routes passent par `web/src/lib/online.ts`, jamais par `createEngine`
- `src/cockpit/` : filtre du cockpit public (liste autorisée + garde-fou), écrit `web/src/content/cockpit.json`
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
- `LLM_PROVIDER=mock|claude`, `SOURCE_PROVIDER=mock|real`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `PROGRESS_FILE` (optionnel) ; web seulement : `ONLINE_TUTOR=on`, `QUOTA_COUNTER=upstash|memory`, `KV_REST_API_URL` et `KV_REST_API_TOKEN` (sans eux, le web reste en démo)

## Conventions du projet
- Quand une US avance, mettre à jour son `status` (`todo`/`in_progress`/`done` + `doneAt`) dans `docs/cockpit/backlog.json`, ainsi que `project.updatedAt`, puis régénérer le cockpit.
- Priorité Must/Should/Could : pas de champ dédié dans le format. Les US sont rangées par priorité dans leur EPIC ; les Should/Could portent une `note` qui le dit.
- Tout sujet ou site ajouté passe par `src/config/subjects.ts`.
- Le tuteur résume et cite la source (URL), il ne recopie pas les pages (extrait plafonné à 6000 caractères).

## Où on en est
2026-12-29 — Jalon en cours : M2 « En ligne » (6/7, prévu le 24/12). M1 clos. Dépôt public `titou2105/study-buddy`.
**US-5.1 en cours** (M3, branche `us-5.1-plan-parcours`) : code, tests mock et relecture faits et corrigés ; PR pas ouverte. Reste : l'essai payant (3 `/recommencer git`, `PROGRESS_FILE` temporaire, application relancée à chaque fois), avec l'accord de Thomas ; contrôler 5 leçons, vrais chapitres, source, invitation, aucune leçon entamée. Puis clore et livrer.
**US-3.4 en cours** : quota, 8 pages au plus par réponse et compteur Upstash (D12) codés ; le vrai tuteur n'est pas activé en ligne.
Blocages (US-3.4) : Thomas crée la base Upstash et règle Vercel (`ONLINE_TUTOR=on` en dernier, puis redéployer), ce qui consomme le crédit API (5 $ prépayés) ; ensuite 2 ou 3 questions d'essai, README, coût à contrôler à 7 jours.
PR 14 ouverte : D14 à D18 et les critères des US-5.2 et 6.4 restent à valider ; elle entrera en conflit avec cette branche sur l'US-5.1 et D13.

## Décisions
Dans `docs/decisions.md` (lu à la demande). Les décisions produit vont dans le backlog.

## Feuille de route
Jalons M0 (Socle, fait), M1 (Fiable et mesuré, fait) à M5 (Partage) : le détail et l'avancement sont dans le cockpit (`docs/cockpit/index.html`).
