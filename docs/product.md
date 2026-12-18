# Study Buddy — Vision produit

> v2.1 — 2026-11-13. Reprend la vision v2 relue par Thomas (ex-`docs/VISION.md` + vision de l'ancien `backlog.json`), sans changement de fond.
> Le backlog (jalons, EPIC, US, décisions, risques) vit dans `docs/cockpit/backlog.json`, pas ici.
> Cockpit : `docs/cockpit/index.html` (double-clic).
> Jalons : M0 à M5 = anciens J0 à J5 (mêmes numéros).

## 1. Vision long terme (12 à 18 mois)

### Le problème
Quand on apprend seul, par petites sessions, sur plusieurs sujets à la fois :
- **l'information est éparpillée** entre docs officielles, cours et vidéos ;
- **un chatbot généraliste peut inventer**, et on ne sait ni d'où vient sa réponse, ni à quel point il est fiable ;
- **rien ne se souvient de ce qu'on a appris** : on repart de zéro à chaque session, et on oublie.

### Pour qui
- **Cœur de cible** : Thomas, adulte autodidacte, petites sessions, plusieurs sujets. Il veut apprendre vraiment, sans se demander si c'est juste.
- **Public vitrine** : recruteurs et visiteurs du portfolio (mobilité Canada). Ils veulent ouvrir un lien, essayer, et voir la preuve que c'est fiable, en 2 minutes.
- **Moment d'usage** : les petites sessions du soir ou du week-end, en terminal puis sur le web.

On ne cherche **pas** d'autres utilisateurs inscrits : pas de comptes publics, pas de support à assurer.

### La promesse
**« Un tuteur qui ne t'invente rien, le prouve, et se souvient de toi. »**
Chaque réponse cite une source de confiance, un jeu de test public mesure la fiabilité, et le tuteur garde la trace de ce que tu as appris.

### Les 4 piliers
1. **Sourcé** : chaque réponse s'appuie sur un site de la liste blanche et cite son URL. Pas de source, pas de réponse.
2. **Mesuré** : un jeu de test public vérifie la fiabilité à chaque changement (sources citées, liste blanche respectée, fidélité à la source notée par un modèle « juge »). La fiabilité est prouvée, pas déclarée.
3. **Structuré** : des parcours d'environ 5 leçons, avec une question de vérification à chaque étape.
4. **Mémoire** : il sait où j'en suis, ce que j'ai raté, et me fait réviser au bon moment.

### Ce que le projet peut devenir
1. **Socle** (fait) : MVP terminal, sources réelles branchées.
2. **Fiable et mesuré, puis en ligne** (cycle 1) : vrai tuteur, preuve de fiabilité publique, démo web.
3. **Se souvient** (cycle 2) : parcours structurés et progression sauvegardée.
4. **Révision et partage** (plus tard) : révision espacée, progression synchronisée, export de leçons sourcées pour créer du contenu (via une skill personnelle `/contenu`, hors de ce dépôt).

### Le focus
**Git en profondeur d'abord.** AWS, maths et histoire restent branchés : ils prouvent que le moteur est générique (un sujet = une entrée dans la liste blanche), sans être peaufinés.

### Le modèle et le coût
- **Haiku par défaut** (`claude-haiku-5-5`) : environ 0,003 $ par question selon notre estimation, soit quelques centimes par mois.
- On montera en gamme (Sonnet, Opus) **seulement si c'est peu coûteux et que le jeu de test montre un vrai gain**. Pour l'instant, on reste sur Haiku (décision D5).
- Plafond : **5 $ par mois, démo publique comprise** (quota de questions + limite de dépense dans la console).

### Ce qu'on ne fera pas
- ❌ Recopier des pages tierces : on résume et on cite (extrait plafonné à 6000 caractères).
- ❌ Contourner les protections anti-robots d'un site.
- ❌ Gérer des comptes utilisateurs publics ou une offre payante.
- ❌ Faire une app mobile (le web suffit).
- ❌ Produire nous-mêmes des vidéos ou visuels dans l'app : c'est le rôle d'une skill séparée (jalon M5).

### Principes produit
⚠️ Reformulés à partir des piliers et non-objectifs de la v2, à relire.
1. **Pas de source, pas de réponse** : en cas de doute, le tuteur dit « je ne sais pas ».
2. **Prouvé, pas déclaré** : toute promesse de fiabilité s'appuie sur le jeu de test.
3. **Gratuit d'abord** : tout marche en mode mock, sans clé ; le réel reste sous 5 $ par mois.
4. **Respect des sites** : liste blanche, pas de contournement anti-robot, résumé + lien plutôt que copie.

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

## 2. Vision court terme : cycle 1 (2026-11-13 → 2026-12-24)

### Objectif
**Fin décembre, n'importe qui peut ouvrir un lien et questionner Study Buddy sur Git. Chaque réponse cite sa source officielle, et un rapport de test public prouve sa fiabilité.**

### Critères de succès
- [ ] Le vrai tuteur (Haiku) répond en terminal et en ligne, avec ses sources.
- [ ] Le jeu de test tourne en une commande et produit un rapport lisible, publié : [`docs/reliability-report.md`](https://github.com/titou2105/study-buddy/blob/main/docs/reliability-report.md) (`npm run eval -- --report`, en mock pour l'instant).
- [ ] La démo est en ligne (URL publique), d'abord en mock puis en réel avec quota.
- [ ] Coût total de la période : moins de 5 $.
- [ ] README en anglais avec lien de démo, rapport de fiabilité et cockpit.

### Dans le périmètre / hors périmètre
| Dans le périmètre | Hors périmètre (plus tard) |
|---|---|
| Claude réel en Haiku, coût affiché | Parcours structurés avec Claude |
| Jeu de test, contrôles automatiques, juge, rapport publié | Mémoire de progression |
| Interface web, démo Vercel mock puis réelle avec quota | Révision espacée, Supabase |
| README anglais, cockpit public | Partage (export de leçon, `/contenu`) |

### Choix de séquencement
D'abord **prouver la fiabilité** (M1), ensuite **la montrer** (M2) : une démo publique sans rapport de test ne tiendrait pas la promesse.
Plan indicatif, une semaine par thème :
- S1 Brancher Claude · S2 Jeu de test · S3 Juge et rapport → M1
- S4 Web en mock (architecture validée avant) · S5 Web en réel avec quota · S6 Vitrine et bilan → M2

**Règle de coupe** : les US indispensables du cycle font environ 11 sessions, c'est serré. En cas de retard, on coupe d'abord les US marquées « Should » dans le cockpit, jamais les autres. Si S4–S5 débordent, la démo reste en mock pour ce cycle.

### Rythme et estimation
Rythme ⚠️ : environ 2 sessions de 1 à 2 h par semaine. Tailles : S = 1 session, M = 2, L = 3+.

### Definition of Done (DoD)
Une US est « faite » quand :
- [ ] Tous ses critères d'acceptation sont remplis.
- [ ] `npm run typecheck` passe, et le jeu de test passe toujours (dès qu'il existe).
- [ ] Le comportement est testé en vrai (ou en mock si la clé n'est pas nécessaire).
- [ ] Son statut est mis à jour dans `docs/cockpit/backlog.json` et le cockpit est régénéré.
- [ ] `CLAUDE.md` est à jour (« Où on en est »), et le commit est fait.
