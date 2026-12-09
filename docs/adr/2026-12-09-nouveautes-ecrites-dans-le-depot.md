---
title: Les nouveautés s'écrivent dans le dépôt et se publient au déploiement
author:
  - github.com/kornifex
date: 2026-12-09
---

## En une phrase

Chaque nouveauté annoncée aux utilisateurs est un fichier écrit dans la PR qui livre le changement ;
le déploiement l'enregistre comme publiée, et une édition regroupe les nouveautés publiées par un même
déploiement.

## Contexte

Les utilisateurs ne savent pas ce qui change à chaque mise en production : le changelog de
`scripts/changelog.js` liste des commits pour l'équipe, sur Tchap. On veut un fil « Nouveautés » dans
le header, écrit pour les utilisateurs, sans manque.

Le centre d'aide montre l'autre voie : un texte rédigé dans l'administration. Pour les nouveautés,
rien n'y relierait le texte au code livré, et un oubli ne se verrait qu'une fois en production.

## Décision

- **Un fichier par nouveauté**, `apps/api/news/FON-<n>.json` (suffixe `-2` si un ticket en annonce
  deux) : catégorie (`FEATURE`, `IMPROVEMENT`, `FIX`), publics (`MEMBRE`, `SECRETARIAT_GENERAL`),
  texte brut où seul `**…**` met en gras, et en option un renvoi au centre d'aide, une route sans
  paramètre et une capture avec son texte alternatif. Un schéma Zod les valide dans un test et au
  démarrage de l'API.
- **Un check de CI obligatoire** : une PR `feat` ou `fix` ajoute un fichier ou porte le label
  `sans nouveauté`.
- **Publication au déploiement** : l'étape de migration enregistre en base `(fichier, publiée le,
  tag)` pour chaque fichier pas encore publié ; c'est idempotent. Le texte reste dans le fichier :
  corriger une faute ne renotifie pas, supprimer le fichier retire la nouveauté.
- **Staging publie ses propres éditions**, dans sa base : la relecture des textes fait partie du test
  du ticket.
- **Lu ou non lu côté serveur** : une date de dernière lecture sur l'utilisateur, la date de création
  du compte à défaut ; l'ouverture pendant une usurpation ne marque rien.

## Conséquences

- Un `fix` d'une fonctionnalité pas encore en production porte le label : personne n'a vu le défaut.
- Redéployer un tag antérieur masque les nouveautés dont le fichier a disparu du build, sans toucher
  à la base ; elles reviennent au déploiement suivant avec leur date de première publication.
- Un texte se corrige par une PR, pas dans l'administration.
