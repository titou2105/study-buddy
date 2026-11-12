# Study Buddy

## En une phrase
Un tuteur IA en terminal pour Thomas (et, à terme, pour le portfolio) : il répond aux questions sur plusieurs sujets (Git, AWS, maths, histoire…) en s'appuyant sur les sites officiels, et passe en mode parcours de cours sur demande.

## Stack
- Node 24 + TypeScript (exécuté avec `tsx`)
- SDK API Claude `@anthropic-ai/sdk` (Messages API + outil maison), modèle par défaut `claude-opus-5-5`
- `dotenv` pour les variables d'environnement

## Commandes
- Lancer : `npm start`
- Vérifier les types : `npm run typecheck`

## Structure
- `src/index.ts` : boucle terminal (questions, `/parcours`, `/sujets`, `/quitter`)
- `src/config/subjects.ts` : sujets + liste blanche des domaines officiels
- `src/tutor/` : interface `Tutor` + implémentations `mock` et `claude` (boucle d'agent)
- `src/sources/` : interface `SourceProvider` + `mock` et `real` (fetch limité à la liste blanche)
- `src/mocks/` : pages et parcours fictifs

## Variables d'environnement
Voir `.env.example`. Ne jamais commiter `.env`.
- `LLM_PROVIDER=mock|claude`, `SOURCE_PROVIDER=mock|real`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`

## Conventions du projet
- Tout sujet ou site ajouté passe par `src/config/subjects.ts`.
- Le tuteur résume et cite la source (URL), il ne recopie pas les pages (extrait plafonné à 6000 caractères).

## Où on en est
2026-11-12 : `SOURCE_PROVIDER=real` testé. Git (git-scm.com) et AWS (docs.aws.amazon.com) OK, liste blanche OK. Corrigés : plantage de readline quand l'entrée se ferme pendant une requête, titre manquant sur les pages sans `<title>` (repli sur `<h1>`). KO : maths (Khan Academy renvoie une page anti-robot, à ne pas contourner) et histoire (lumni.fr/lycee/histoire en 404). Prochaine étape : choisir des sites maths/histoire lisibles sans JavaScript, puis tester `LLM_PROVIDER=claude` avec une clé.

## Décisions
- 2026-11-11 : SDK API Claude plutôt que l'Agent SDK, pour garder le contrôle des domaines lisibles et simplifier le mode mock.
- 2026-11-11 : boucle d'agent manuelle (pas le Tool Runner beta), plus lisible pour apprendre.
- 2026-11-11 : repli serveur en cas de refus (`fallbacks: "default"`) activé sur les modèles compatibles.
- 2026-11-11 : terminal d'abord, interface web Next.js plus tard.

## Feuille de route
- [x] MVP : tuteur question/réponse avec sources officielles + mode parcours
- [ ] Tester en réel (sources puis Claude)
- [ ] Valider les sites maths/histoire
- [ ] Mémoriser la progression dans les parcours (fichier local, puis Supabase)
- [ ] Interface web Next.js + démo Vercel
