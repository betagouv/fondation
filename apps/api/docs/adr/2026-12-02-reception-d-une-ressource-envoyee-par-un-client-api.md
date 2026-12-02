---
title: Fondation reçoit une ressource d'un client API par un PUT idempotent, la modification la plus récente gagnant
author:
  - github.com/kornifex
date: 2026-12-02
---

## En une phrase

Un client API envoie une ressource sous un identifiant qu'il choisit, par un `PUT` idempotent ;
Fondation garde l'envoi au `changedAt` le plus récent, sous un verrou pris sur la ressource
parente, et refuse le reste par un code stable `{ error: CODE }` décrit dans le contrat public.

## Contexte

Le site du CSM envoie à Fondation chaque dépôt, modification ou retrait d'une candidature
(FON-912). C'est la première ressource qu'un client API écrit : jusque-là, il ne faisait que lire
(FON-849, FON-910). Le site renvoie ce que Fondation n'a pas pris, et rien ne garantit l'ordre
d'arrivée : une ancienne version peut arriver après la nouvelle. Le contrat, `docs/public-api.openapi.json`,
est remis à Akabia, qui code le site sans lire notre code.

## Décision

- **Identifiant choisi par le client** : `PUT /api/public/v1/applications/:applicationId`, un UUID
  tiré par le site. Le site n'a aucun identifiant de Fondation à garder, et un renvoi après une
  réponse perdue ne crée pas de doublon.
- **PUT idempotent** : le corps porte la ressource entière. Le même envoi répété répond 204 sans
  rien changer.
- **Le `changedAt` le plus récent gagne** : un envoi dont le `changedAt` (à la milliseconde) ne
  dépasse pas celui qu'on a reçoit 204 sans effet. À `changedAt` égal, le premier reçu fait foi.
  `fondation.application.outcome` (`STORED` ou `IGNORED`) dit dans l'évènement de requête ce qui
  s'est passé. Une ressource se retire par un statut (`WITHDRAWN`), jamais par un `DELETE`.
- **Verrou sur le parent en tête de transaction** : `lockCallForApplicationsRawQuery` prend la
  ligne de l'appel `FOR UPDATE` avant de lire la candidature. Deux envois rapprochés de la même
  candidature passent l'un après l'autre, le second lit ce que le premier a écrit. La
  modification et la suppression de l'appel attendent aussi : la suppression, refusée par le
  domaine dès la première candidature, l'est encore par la clé étrangère `RESTRICT` si une
  candidature arrive entre sa lecture et son `DELETE` (P2003 traduit en la même erreur).
- **Insertion explicite plutôt qu'`upsert`** : le domaine choisit entre `ApplicationReceived`
  (`create`) et `ApplicationReplaced` (`update` des seules colonnes modifiables). Une ligne
  apparue entre la lecture et l'écriture, ce que le verrou ne couvre pas quand le même identifiant
  arrive sous deux appels différents, fait échouer l'insertion au lieu d'écraser une candidature
  d'un autre appel sans passer par `APPLICATION_MISMATCH`.
- **Erreurs `{ error: CODE }` par un intercepteur de domaine** : le domaine lève ses propres
  erreurs ; `ApplicationsFilter` les traduit en statut HTTP et en code, pris dans le `z.enum` de
  `SendApplicationRefusedDto`, avec l'erreur du domaine en `cause` pour l'évènement de requête. Un
  client API teste un code, là où l'interface du Secrétariat général affiche un
  `{ validationError }` en français.
- **Descriptions du contrat par `.meta({ description })`** : la compilation efface la JSDoc, qui
  n'arrive donc jamais dans le schéma Zod ni dans `docs/public-api.openapi.json`. Chaque champ, et
  chaque code d'erreur, porte sa description par `.meta()` (modèle :
  `find-magistrat-status.query.ts`).
- **Contrat public régénéré à la main** : on démarre l'API, on enregistre `/openapi/public.json`
  à la place de `docs/public-api.openapi.json`, puis on le formate avec `oxfmt`.
  `public-openapi.e2e-spec.ts` échoue tant que le fichier diffère de ce que l'API sert : tout
  changement du contrat se voit dans la PR, pour être remis au client.
- **Données personnelles** : le corps de la requête ne va ni dans l'évènement de requête ni dans
  Sentry, seulement l'identifiant de la ressource.

### Écarté

- `POST` avec un identifiant tiré par Fondation : le site devrait le garder, et une réponse perdue
  donnerait un doublon au renvoi.
- L'ordre d'arrivée comme ordre des versions : un renvoi retardé écraserait une modification plus
  récente. Un numéro de version tenu par le site : absent de la spécification, qui donne déjà
  `changedAt`.
- Répondre 409 à un envoi plus ancien ou en double : le site le renverrait, ou devrait apprendre à
  l'ignorer ; 204 lui dit qu'il n'a rien à faire.
- L'isolation `SERIALIZABLE` : chaque appelant devrait rejouer la transaction en échec. Un verrou
  sur la ligne de la candidature : elle n'existe pas encore au premier dépôt. Un verrou consultatif
  (`pg_advisory_xact_lock`) : hors du schéma, il ne bloque ni la modification ni la suppression de
  l'appel.
- Un `upsert` : il écraserait sans que le domaine ait vu la ligne existante.
- Des messages en français pour le client API, ou le format _Problem Details_ (RFC 9457) : le
  premier ne se teste pas, le second double le format que `CatchEverythingFilter` produit déjà
  (`statusCode`, `timestamp`, `path`).
- Écrire le contrat public par un script ou en CI : un changement de contrat passerait sans être
  vu.

## Conséquences

- Un `changedAt` dans le futur fige la ressource : aucun envoi ultérieur ne le dépasse. Fondation
  ne le refuse pas encore ; la question est posée au métier et à Akabia.
- Le même identifiant envoyé en même temps sous deux appels différents finit en 500 (P2002) pour
  le second. C'est accepté : le site tire un UUID par candidature.
- Un appel qui a reçu une candidature, même retirée, ne se supprime plus. Le contrat sert
  `canDelete`, calculé par la même règle du domaine que `CallForApplications.delete` : le
  Secrétariat général ne voit plus le bouton « Supprimer ». Une candidature arrivée après
  l'affichage de la page reste refusée au clic, avec son message.
- Une prochaine ressource envoyée par un client API reprend ce motif : identifiant du client, `PUT`
  entier, `changedAt`, verrou sur son parent, intercepteur qui traduit le domaine en codes.
