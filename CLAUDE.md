# Study Buddy

## En une phrase
Un tuteur IA pour Thomas et pour le portfolio : il répond aux questions (Git d'abord, puis AWS, maths, histoire…) en s'appuyant sur des sources de confiance qu'il cite, prouve sa fiabilité par un jeu de test public, et passe en mode parcours de cours sur demande. Promesse : « un tuteur qui ne t'invente rien, le prouve, et se souvient de toi ».

## Stack
- Node 24 + TypeScript (exécuté avec `tsx`)
- SDK API Claude `@anthropic-ai/sdk` (Messages API + outil maison), modèle par défaut `claude-opus-5-5` dans le code, à passer à `claude-haiku-5-5` (décision du 2026-11-13, US-1.1)
- `dotenv` pour les variables d'environnement

## Commandes
- Lancer : `npm start`
- Vérifier les types : `npm run typecheck`
- Cockpit produit : `npm run cockpit` puis http://localhost:4321

## Structure
- `src/index.ts` : boucle terminal (questions, `/parcours`, `/sujets`, `/quitter`)
- `src/config/subjects.ts` : sujets + liste blanche des domaines officiels
- `src/tutor/` : interface `Tutor` + implémentations `mock` et `claude` (boucle d'agent)
- `src/sources/` : interface `SourceProvider` + `mock` et `real` (fetch limité à la liste blanche)
- `src/mocks/` : pages et parcours fictifs
- `docs/VISION.md` : vision long terme et objectif à 6 semaines (le *pourquoi*)
- `docs/cockpit/backlog.json` : **source de vérité** du backlog (vision résumée, jalons, EPIC, US, statuts `à faire`/`en cours`/`fait`)
- `docs/cockpit/index.html` : cockpit qui affiche ce JSON (générique, réutilisable dans les autres projets)
- `scripts/cockpit.ts` : mini-serveur local du cockpit (sans dépendance)

## Variables d'environnement
Voir `.env.example`. Ne jamais commiter `.env`.
- `LLM_PROVIDER=mock|claude`, `SOURCE_PROVIDER=mock|real`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`

## Conventions du projet
- Quand une US avance, mettre à jour son `status` (et ses critères `done`) dans `docs/cockpit/backlog.json`, ainsi que `project.updatedAt`.
- Tout sujet ou site ajouté passe par `src/config/subjects.ts`.
- Le tuteur résume et cite la source (URL), il ne recopie pas les pages (extrait plafonné à 6000 caractères).

## Où on en est
2026-11-12 : `SOURCE_PROVIDER=real` testé. Git (git-scm.com) et AWS (docs.aws.amazon.com) OK, liste blanche OK. Corrigés : plantage de readline quand l'entrée se ferme pendant une requête, titre manquant sur les pages sans `<title>` (repli sur `<h1>`). Sites maths/histoire choisis et testés : les 4 sujets passent en `SOURCE_PROVIDER=real`. Décodage des entités HTML (accents, `&#039;`) ajouté. Reste un peu de bruit dans les extraits Wikipédia (balises `[[Fichier:…]]`), sans gravité. 2026-11-13 : vision v2 (`docs/VISION.md`) et backlog v2 (`docs/cockpit/backlog.json`, cockpit `npm run cockpit`). Cycle 1 (→ 24/12) = « fiable + en ligne » : Claude réel en Haiku, jeu de test + juge + rapport, démo web Vercel mock puis réelle avec quota, README. Parcours et mémoire au cycle 2. Prochaine étape : US-1.1 (Thomas crée la clé API avec limite de dépense, puis on passe le code en Haiku), puis US-1.2.

## Décisions
- 2026-11-11 : SDK API Claude plutôt que l'Agent SDK, pour garder le contrôle des domaines lisibles et simplifier le mode mock.
- 2026-11-11 : boucle d'agent manuelle (pas le Tool Runner beta), plus lisible pour apprendre.
- 2026-11-11 : repli serveur en cas de refus (`fallbacks: "default"`) activé sur les modèles compatibles.
- 2026-11-11 : terminal d'abord, interface web Next.js plus tard.
- 2026-11-12 : sources maths = fr.wikipedia.org ; histoire = lumni.fr, histoire-image.org, fr.wikipedia.org. Wikipédia accepté bien que non « officiel » : seule source fiable lisible sans JavaScript. Écartés : Khan Academy, Éduscol, Gallica (anti-robot, on ne contourne pas), Vie-publique (vide sans JavaScript).
- 2026-11-13 : pilotage produit = `backlog.json` (source de vérité) + cockpit HTML qui le lit, comme City Roulette. `VISION.md` ne garde que le récit, pour éviter deux backlogs qui divergent.
- 2026-11-13 (vision v2) : modèle par défaut **Haiku 5.5** (coût quasi nul ; montée en gamme seulement si peu coûteuse et justifiée par le jeu de test). Nouveau pilier **Mesuré** (jeu de test, juge de fidélité, rapport public). Cycle 1 = fiable + en ligne (démo Vercel mock puis réelle avec quota) ; parcours et mémoire au cycle 2. Focus **Git en profondeur**, les autres sujets prouvent la généricité. « Visuel » sort des piliers : jalon J5 « Partage » = export de leçon sourcée + skill personnelle `/contenu` hors de ce dépôt.

## Feuille de route
Le détail vit dans `docs/cockpit/backlog.json`. Vue d'ensemble par jalon :
- [x] J0 Socle : MVP terminal, sources réelles, vision et cockpit
- [ ] J1 Fiable et mesuré : Claude réel (Haiku), jeu de test, juge, rapport — cycle 1
- [ ] J2 En ligne : interface web, démo Vercel (mock puis réel avec quota), README — cycle 1
- [ ] J3 Se souvient : parcours structurés, progression — cycle 2
- [ ] J4 Révision : révision espacée, Supabase
- [ ] J5 Partage : export de leçon + skill `/contenu`
