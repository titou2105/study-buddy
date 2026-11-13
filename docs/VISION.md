# Study Buddy — Vision

> Version 2 — 2026-11-13. Ce document raconte le *pourquoi*. Le *quoi* (EPIC, US, statuts) est dans `docs/cockpit/backlog.json`, affiché par le cockpit (`npm run cockpit`).
>
> **Ce qui change par rapport à la v1** : un nouveau pilier « Mesuré » ; Haiku comme modèle par défaut ; une démo en ligne dès le cycle 1 ; parcours et mémoire au cycle 2 ; « Visuel » sort des piliers et devient le jalon « Partage » ; focus sur Git en profondeur.

---

## 1. Vision long terme (12–18 mois)

### Le problème
Quand on apprend seul, par petites sessions, sur plusieurs sujets à la fois :
- **l'information est éparpillée** entre docs officielles, cours et vidéos ;
- **un chatbot généraliste peut inventer**, et on ne sait ni d'où vient sa réponse, ni à quel point il est fiable ;
- **rien ne se souvient de ce qu'on a appris** : on repart de zéro à chaque session, et on oublie.

### Pour qui
| Rôle | Qui | Ce qu'il attend |
|---|---|---|
| **Utilisateur principal** | Thomas : adulte autodidacte, petites sessions, plusieurs sujets | Apprendre vraiment, sans se demander si c'est juste |
| **Public vitrine** | Recruteurs et visiteurs du portfolio (mobilité Canada) | Ouvrir un lien, essayer, et voir la preuve que c'est fiable, en 2 minutes |

On ne cherche **pas** d'autres utilisateurs inscrits : pas de comptes publics, pas de support à assurer.

### La promesse
> **Un tuteur qui ne t'invente rien, le prouve, et se souvient de toi.**

### Les 4 piliers
1. **Sourcé** : chaque réponse s'appuie sur un site de la liste blanche et cite son URL. Pas de source, pas de réponse.
2. **Mesuré** : un jeu de test public vérifie la fiabilité à chaque changement (sources citées, liste blanche respectée, fidélité à la source notée par un modèle « juge »). La fiabilité est prouvée, pas déclarée.
3. **Structuré** : des parcours d'environ 5 leçons, avec une question de vérification à chaque étape.
4. **Mémoire** : il sait où j'en suis, ce que j'ai raté, et me fait réviser au bon moment.

### Le focus
**Git en profondeur d'abord.** AWS, maths et histoire restent branchés : ils prouvent que le moteur est générique (un sujet = une entrée dans la liste blanche), sans être peaufinés.

### Le modèle et le coût
- **Haiku par défaut** (`claude-haiku-5-5`) : environ 0,003 $ par question selon notre estimation, soit quelques centimes par mois.
- On montera en gamme (Sonnet, Opus) **seulement si c'est peu coûteux et que le jeu de test montre un vrai gain**.
- Plafond : **5 $ par mois, démo publique comprise** (quota de questions + limite de dépense dans la console).

### Ce qu'on ne fera pas (non-objectifs)
- Recopier des pages tierces : on résume et on cite (extrait plafonné à 6000 caractères).
- Contourner les protections anti-robots d'un site.
- Gérer des comptes utilisateurs publics ou une offre payante.
- Faire une app mobile (le web suffit).
- Produire nous-mêmes des vidéos ou visuels dans l'app : c'est le rôle d'une skill séparée (voir J5).

### Les jalons
| Jalon | Contenu | Horizon |
|---|---|---|
| **J0 — Socle** | MVP terminal en mock, sources réelles branchées | Fait |
| **J1 — Fiable et mesuré** | Claude réel (Haiku), jeu de test, contrôles automatiques, juge de fidélité, rapport publié | Cycle 1 |
| **J2 — En ligne** | Interface web, démo Vercel en mock puis en réel avec quota, README anglais | Cycle 1 |
| **J3 — Se souvient** | Parcours structurés, progression sauvegardée et reprise | Cycle 2 |
| **J4 — Révision** | Révision espacée, progression synchronisée (Supabase) | Plus tard |
| **J5 — Partage** | Export d'une leçon en données sourcées (faits, dates, sources), exploité par une skill personnelle `/contenu` (pages HTML, images, scripts vidéo) | Plus tard |

### Comment on saura que ça marche
| Indicateur | Cible | Quand |
|---|---|---|
| Réponses du jeu de test qui citent une source de la liste blanche | 100 % | Cycle 1 |
| URL lues hors liste blanche | 0 | Cycle 1 |
| Fidélité à la source (note du juge) | ≥ 90 % des réponses jugées fidèles | Cycle 1 |
| Démo publique | Une URL qui marche, sur mobile et ordinateur | Cycle 1 |
| Coût total (usage perso + démo) | < 5 $ par mois | Toujours |
| Vitrine | Un visiteur comprend et essaie en < 2 min | Cycle 1 |
| Apprentissage | ≥ 70 % de bonnes réponses aux questions de vérification ; ≥ 1 parcours Git terminé | Cycle 2 |
| Usage réel | ≥ 2 sessions par semaine pendant 4 semaines | Cycle 2 |

---

## 2. Cycle 1 (6 semaines : 2026-11-13 → fin décembre 2026)

### Objectif
> **Fin décembre, n'importe qui peut ouvrir un lien et questionner Study Buddy sur Git. Chaque réponse cite sa source officielle, et un rapport de test public prouve sa fiabilité.**

### Critères de réussite
- Le vrai tuteur (Haiku) répond en terminal et en ligne, avec ses sources.
- Le jeu de test tourne en une commande et produit un rapport lisible, publié.
- La démo est en ligne (URL publique), d'abord en mock puis en réel avec quota.
- Coût total de la période : moins de 5 $.
- README en anglais avec lien de démo, rapport de fiabilité et cockpit.

### Hors périmètre de ce cycle
Parcours structurés avec Claude, mémoire de progression, révision espacée, Supabase, partage.

### Le plan (environ 10 sessions de 1–2 h)
| Semaine | Thème | Résultat attendu |
|---|---|---|
| S1 | Brancher Claude | Première vraie réponse sourcée, avec Haiku |
| S2 | Jeu de test | 20 questions, contrôles automatiques, coût affiché |
| S3 | Juge et rapport | Note de fidélité, rapport publié, extraits propres |
| S4 | Web en mock | Interface web déployée sur Vercel (architecture validée avant) |
| S5 | Web en réel | Vrai tuteur en ligne, quota et plafond de dépense |
| S6 | Vitrine et bilan | README anglais, bilan du cycle, préparation du cycle 2 |

**Règle de pilotage** : en cas de retard, on coupe d'abord les « Should », jamais les « Must ». Si S4–S5 débordent, la démo reste en mock pour ce cycle.

---

## 3. Backlog

Le backlog (EPIC, US, critères d'acceptation, statuts) vit dans [`docs/cockpit/backlog.json`](cockpit/backlog.json), **qui fait foi**.
Pour le voir : `npm run cockpit`, puis ouvre http://localhost:4321.

---

## 4. Risques et questions ouvertes
| Sujet | Risque ou question | Réponse prévue |
|---|---|---|
| Web | Next.js est nouveau, et le terminal et le web doivent partager le même moteur | Découpage validé par l'agent `architecte` avant S4 |
| Démo réelle | Une URL publique peut être abusée et coûter cher | Quota quotidien + limite de dépense dans la console + Haiku |
| Qualité | Haiku peut être moins bon sur les questions difficiles | Le jeu de test le mesure ; montée en gamme si le gain le justifie |
| Juge | Un modèle qui note un autre modèle peut se tromper | Contrôles automatiques d'abord ; relecture manuelle d'un échantillon |
| Sites | Un site peut ajouter une protection anti-robot ou changer d'URL | Le jeu de test le détecte tout de suite |
| Wikipédia | Ce n'est pas un site « officiel » | Décision assumée (voir `CLAUDE.md`) ; passer par l'API plus tard |
| Dépôt | Le dépôt est privé, alors qu'un portfolio se montre | **À trancher avant le README** : rendre le dépôt public ? |
| Données perso | La progression révèle ce que j'apprends | Fichier local ignoré par git ; aucun envoi externe sans accord |
