# Décisions techniques — Study Buddy

> Date — décision — pourquoi. Lu à la demande : contrairement au `CLAUDE.md`, ce fichier n'est pas relu à chaque message.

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
- 2026-11-23 — Wikipédia lu par son API officielle (Action API, extension TextExtracts, `explaintext`) au lieu de sa page HTML ; les autres sites restent en HTML. Pourquoi : texte déjà propre, usage demandé par Wikimedia aux robots (User-Agent identifiable, un appel par page). Contact du User-Agent générique tant que le dépôt est privé (D1). (US-2.7)
