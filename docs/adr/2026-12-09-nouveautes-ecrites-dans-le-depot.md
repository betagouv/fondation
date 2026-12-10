---
title: Les nouveautés s'écrivent dans le dépôt et se publient au déploiement
author:
  - github.com/kornifex
date: 2026-12-09
---

## En une phrase

Chaque nouveauté annoncée aux utilisateurs est un fichier écrit avant la mise en production qui la livre ;
le déploiement l'enregistre comme publiée, et une édition regroupe les nouveautés publiées un même
jour.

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
- **Une PR de nouveautés avant chaque mise en production** : elle ajoute sur `develop` les nouveautés
  de tout ce qui part, d'après la liste des tickets de `scripts/changelog.js`. Écartés, un check de
  CI qui demande à chaque PR `feat` ou `fix` une nouveauté ou un label : une fonctionnalité s'étale
  souvent sur plusieurs PR et s'annonce une fois, finie, et un correctif technique n'a rien à
  annoncer.
- **Publication au déploiement** : l'étape de migration enregistre en base `(fichier, publiée le,
  tag)` pour chaque fichier pas encore publié ; c'est idempotent. Le texte reste dans le fichier :
  corriger une faute ne renotifie pas, supprimer le fichier retire la nouveauté. Un échec de cette
  publication arrête le déploiement, comme une migration en échec : on relance l'étape, qui ne
  republie rien de ce qui l'est déjà.
- **Staging publie ses propres éditions**, dans sa base : le product owner y relit les textes avant
  la mise en production.
- **Lu ou non lu côté serveur** : la table `nominations_context.news_readings` garde, pour chaque
  utilisateur, la dernière publication de son espace qu'il pouvait voir quand il a ouvert les
  nouveautés, pas l'heure de l'ouverture : une nouveauté publiée entre-temps reste non lue. Sans
  ligne, l'utilisateur a lu celles publiées avant la création de son compte. L'ouverture pendant une
  usurpation ne marque rien.

## Conséquences

- Un `fix` d'une fonctionnalité pas encore en production ne s'annonce pas : personne n'a vu le défaut.
- Un oubli ne bloque aucune PR : la relecture de la PR de nouveautés, liste des tickets en main,
  est le seul garde-fou.
- Redéployer un tag antérieur masque les nouveautés dont le fichier a disparu du build, sans toucher
  à la base ; elles reviennent au déploiement suivant avec leur date de première publication.
- Pour la même raison, une nouveauté retirée puis réintroduite prend un nouveau nom : sous l'ancien,
  elle reviendrait dans une ancienne édition sans être signalée comme nouvelle.
- Un texte se corrige par une PR, pas dans l'administration.
