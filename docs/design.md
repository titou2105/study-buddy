---
# Lu par build.mjs. Accent : un nom (violet, indigo, teal, pink, blue, orange) ou une couleur "#rrggbb".
# Avec une couleur sur mesure, ajoute accentDark (version claire pour le mode sombre).
accent: teal
---

# Study Buddy — Design

> Déclinaison du design system commun (`~/projets/harnais/global/skills/design/`, « Verre & lumière »).
> Tout ce qui n'est pas écrit ici suit la base : `principles.md` et `tokens.json`.
> Thème généré : `node ~/projets/harnais/global/skills/design/build.mjs --out web/src/app` (ne pas retoucher le fichier généré).
> Atelier qui a fixé l'accent : `docs/design/atelier.html` (US-3.2, 2026-11-30), teal retenu face à blue et orange.

## Personnalité
3 adjectifs qui guident les arbitrages visuels : **fiable**, **calme**, **clair**.
En une phrase : en ouvrant la page, le visiteur pose sa question tout de suite, lit une réponse courte et voit d'où elle vient.

## Accent
- Couleur : **teal** — calme et « savoir » ; colle à la promesse « un tuteur qui ne t'invente rien ». Violet et indigo sont déjà pris par d'autres projets.
- Où elle apparaît : le bouton « Demander », le bandeau du mode, les liens des sources, le sujet actif, le focus. Nulle part ailleurs.

## Écrans clés
| Écran | Action principale | Données affichées | États prévus |
|---|---|---|---|
| **Question** (page d'accueil, US-3.2) | Poser une question (champ + « Demander ») | Bandeau du mode (démo mock ou vrai tuteur) ; sujets disponibles ; la réponse ; ses sources en liens cliquables | vide (invite + exemples), chargement, erreur, réponse sans source (« je ne sais pas ») |
| **Cockpit public** (`/cockpit`, US-4.2) | Lire, puis « Essayer le tuteur » | Vision, backlog par jalon (EPIC à déplier), décisions, risques ; contenu statique et filtré | aucun (page statique) |

## Choix spécifiques (écarts à la base)
Pas d'écart pour l'instant.
