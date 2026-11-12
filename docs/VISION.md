# Study Buddy — Vision et backlog

> Version 1 — 2026-11-12. Ce document raconte le *pourquoi*. Le *quoi* (backlog, statuts) est dans `docs/cockpit/backlog.json`, affiché par le cockpit (`npm run cockpit`).

---

## 1. Vision long terme (12–18 mois)

### Le problème
Quand on apprend seul, par petites sessions, sur plusieurs sujets à la fois :
- **l'information est éparpillée** entre docs officielles, cours et vidéos ;
- **un chatbot généraliste peut inventer**, et on ne sait pas d'où vient sa réponse ;
- **rien ne se souvient de ce qu'on a appris** : on recommence à zéro à chaque session, et on oublie.

### Pour qui
| Rôle | Qui | Ce qu'il attend |
|---|---|---|
| **Utilisateur principal** | Thomas : adulte autodidacte, petites sessions, plusieurs sujets (Git, AWS, maths, histoire) | Apprendre vraiment, sans perdre de temps à se demander si c'est juste |
| **Public vitrine** | Recruteurs et visiteurs du portfolio (mobilité Canada) | Comprendre le projet en 2 minutes et le voir tourner |
| **Plus tard** | Audience réseaux sociaux | Des contenus visuels clairs et sourcés (frises, fiches) |

On ne cherche **pas** d'autres utilisateurs inscrits : pas de comptes publics, pas de support à assurer.

### La promesse
> **Un tuteur qui ne t'invente rien, te fait progresser pas à pas, se souvient de toi, et te donne des supports à partager.**

### Les 4 piliers
1. **Sourcé** : chaque réponse s'appuie sur un site de la liste blanche et cite son URL. Pas de source, pas de réponse.
2. **Structuré** : des parcours en 5 leçons environ, avec une question de vérification à chaque étape.
3. **Mémoire** : il sait où j'en suis, ce que j'ai raté, et me fait réviser au bon moment.
4. **Visuel** : frises chronologiques, fiches récap, schémas, exportables pour les réseaux.

### Ce qu'on ne fera pas (non-objectifs)
- Recopier des pages tierces : on résume et on cite (extrait plafonné à 6000 caractères).
- Contourner les protections anti-robots d'un site.
- Gérer des comptes utilisateurs publics ou une offre payante.
- Faire une app mobile (le web suffira).

### Les jalons
| Jalon | Contenu | Horizon |
|---|---|---|
| **J1 — Tuteur fiable** | Claude réel en terminal, réponses sourcées, fiabilité mesurée | Court terme |
| **J2 — Tuteur qui se souvient** | Parcours réels, progression sauvegardée, reprise | Court terme |
| **J3 — Vitrine** | README anglais, interface web Next.js, démo Vercel en mode mock | 2–4 mois |
| **J4 — Supports visuels** | Frises et fiches générées à partir des parcours | 4–8 mois |
| **J5 — Révision intelligente** | Révision espacée, progression synchronisée (Supabase) | 8–18 mois |

### Comment on saura que ça marche
| Indicateur | Cible |
|---|---|
| Réponses qui citent au moins une source de la liste blanche | 100 % sur le jeu de test |
| URL lues hors liste blanche | 0 |
| Usage réel | Au moins 2 sessions par semaine pendant 4 semaines |
| Apprentissage | Au moins 1 parcours terminé ; au moins 70 % de bonnes réponses aux questions de révision |
| Coût | Moins de 5 $ par mois d'API |
| Vitrine | Un visiteur lance le mode mock en moins de 5 min, sans clé |

---

## 2. Vision court terme (6 semaines : 2026-11-12 → fin décembre 2026)

### Objectif
> **Fin décembre, je suis un parcours Git de bout en bout avec le vrai Claude. Il cite ses sources, me pose des questions, et reprend là où je m'étais arrêté.**

### Critères de réussite
- 1 parcours Git terminé en mode Claude réel.
- La progression est sauvegardée en local et reprise à la session suivante.
- Le jeu de test de fiabilité passe (sources citées, aucune hors liste).
- Coût total de la période : moins de 5 $.
- README en anglais publié sur GitHub.

### Hors périmètre (pour l'instant)
Interface web, formats visuels, révision espacée, Supabase.

### Le plan (environ 10 sessions de 1–2 h)
| Semaine | Thème | US visées | Résultat attendu |
|---|---|---|---|
| S1 | Brancher Claude | US-1.1, US-1.2 | Première vraie réponse sourcée |
| S2 | Maîtriser le coût et la fiabilité | US-1.3, US-2.1 | Coût affiché ; jeu de test qui tourne |
| S3 | Améliorer les sources | US-2.2, US-2.3 | Extraits propres ; « je ne sais pas » quand il faut |
| S4 | Parcours réels | US-3.1, US-3.2 | Un parcours Git généré et suivi avec Claude |
| S5 | Mémoire | US-4.1, US-4.2 | Progression sauvegardée et reprise |
| S6 | Bilan et vitrine | US-4.3, US-5.1 | Tableau de progression ; README anglais ; bilan |

**Règle de pilotage** : si on prend du retard, on coupe d'abord US-1.3, US-2.3 et US-4.3 (« Should »), jamais les « Must ».

---

## 3. Backlog

Le backlog (EPIC, US, critères d'acceptation, statuts) vit dans [`docs/cockpit/backlog.json`](cockpit/backlog.json), **qui fait foi**.
Pour le voir : `npm run cockpit`, puis ouvre http://localhost:4321.

---

## 4. Risques et questions ouvertes
| Sujet | Risque ou question | Réponse prévue |
|---|---|---|
| Coût | Le modèle par défaut est le plus cher de la gamme | Limite de dépense + choix du modèle à revoir en US-1.1 |
| Sites | Un site peut ajouter une protection anti-robot ou changer d'URL | Le jeu de test (US-2.1) le détecte tout de suite |
| Wikipédia | Ce n'est pas un site « officiel » | Décision assumée (voir `CLAUDE.md`) ; passer par l'API (US-2.4) |
| Dépôt | Le dépôt est privé, alors qu'un portfolio se montre | **À trancher avant US-5.1** : rendre le dépôt public ? |
| Données perso | La progression révèle ce que j'apprends | Fichier local ignoré par git ; aucun envoi externe sans accord |
