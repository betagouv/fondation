---
title: Le journal des actions est écrit par un intercepteur, hors de la transaction métier
author:
  - github.com/kornifex
date: 2026-11-30
---

## En une phrase

Chaque route qui fait une action du journal la déclare par `@LogAction` ; un intercepteur global
écrit la ligne dans sa propre table une fois la réponse réussie, hors de la transaction de
l'action, et une écriture ratée part dans Sentry sans faire échouer la requête.

## Contexte

Les administrateurs veulent savoir qui a fait quoi dans Fondation, et quand (FON-870). Les logs de
FON-703 ne le permettent pas : ils ne portent que des identifiants, seuls les développeurs les
lisent et ils disparaissent au bout de 90 jours.

Les historiques en base ne suffisent pas non plus : la moitié des actions retenues n'en ont aucun
(métadonnées de session, issues, suppression d'une observation…), et la plupart des autres ne
gardent que le dernier auteur, effacé au changement suivant.

Le journal n'est pas un registre de preuve : il sert au contrôle et au support.

## Décision

- Une table `action_logs`, propre au module `action-log`, garde une ligne par action réussie :
  date, personne, administrateur connecté à sa place, action, cible. Aucune valeur saisie.
- Une route déclare son action par `@LogAction(action)`, et ses cibles par une fonction qui lit la
  requête et le corps de la réponse quand le chemin ne suffit pas. Les décorateurs s'empilent : une
  requête qui fait deux actions écrit deux lignes. Un test vérifie que chaque action est déclarée
  par au moins une route.
- Un intercepteur global (`APP_INTERCEPTOR`), inerte sans `@LogAction`, écrit les lignes après la
  réponse du contrôleur, donc après le commit de l'action. Il attend l'écriture avant de répondre :
  une ligne écrite après la réponse serait perdue à l'arrêt d'un conteneur.
- Une écriture ratée est attrapée, journalisée et envoyée à Sentry, dont la règle d'alerte des
  nouvelles erreurs prévient l'équipe. La requête garde sa réponse : le journal n'empêche jamais
  une action.
- La cible n'a pas de clé étrangère (`target_type`, `target_id`, et `session_id`,
  `nomination_file_id` pour le filtre par session) : la ligne survit à sa cible. Les libellés se
  calculent à la lecture, par les services propriétaires des cibles, y compris pour une session
  supprimée.
- Les routes d'un ordre du jour ou d'un procès-verbal ne nomment que le document : l'intercepteur
  demande sa session au module des documents avant d'écrire la ligne, une requête de plus par
  action. Une notice de restitution, qui peut rassembler plusieurs sessions, n'en garde aucune : le
  filtre par session ne la montre pas. La suppression d'un document emporte le lien vers sa
  session : `@LogAction(…, { removesTarget: true })` fait lire la cible avant la route, et la ligne
  n'est écrite qu'une fois la route réussie. Une cible introuvable avant une route qui échoue ne
  part pas dans Sentry : la route répond déjà par une erreur. De même, les routes d'un rapport ne
  nomment que lui : son dossier et sa session viennent du module des rapports.
- La fin d'une connexion en tant qu'un autre utilisateur est l'action de l'administrateur, pas une
  action faite à la place de l'utilisateur : sa ligne nomme l'administrateur, et le compte de
  l'utilisateur pour cible.
- Les personnes ont une clé étrangère `Restrict` : un compte se désactive, il ne se supprime pas.
- Une colonne `group_key`, unique et nulle hors des modifications continues, ramène à une ligne
  par jour les enregistrements automatiques (commentaire de session, contenu d'un document, puis
  rapport) : (personne, administrateur, action, cible, jour à Paris). Elle répète des colonnes, en
  échange d'un `upsert` Prisma plutôt que d'un index partiel écrit en SQL.
- Une commande `action-log-purge`, lancée chaque nuit par le cron de Scalingo, supprime les lignes
  de plus d'un an.

### Écarté

- Écrire la ligne dans chaque traitement, dans sa transaction : une trentaine de repositories à
  toucher, et une ligne ratée ferait échouer l'action.
- Relire les historiques existants : ils manquent pour la moitié des actions.
- Une colonne nullable par type de cible, avec clé étrangère : une observation supprimée emporterait
  sa ligne ou perdrait sa cible.

## Conséquences

- Une panne entre le commit de l'action et l'écriture de la ligne perd la ligne. C'est accepté : le
  journal n'est pas une preuve.
- Une ligne s'écrit pour chaque réponse réussie, même quand le domaine n'avait rien à changer (un
  compte déjà désactivé, un statut de rapport renvoyé par une nouvelle tentative du client) : un
  double clic peut donner deux lignes identiques. Les éviter demanderait au domaine de dire à
  l'intercepteur, par un autre canal que la réponse (204 sans corps), s'il a changé quelque chose.
- La connexion est la seule écriture hors de l'intercepteur : la route de connexion n'a pas encore
  d'utilisateur et OpenID répond par une redirection. L'authentification appelle
  `ActionLogWriter.internalRecordLogin` une fois la session enregistrée, hors de sa transaction, et
  attend la ligne, avec la même règle : une erreur part dans Sentry sans bloquer la connexion. C'est
  un écart à la convention `Propagation.Mandatory` des écritures entre modules.
- Le journal a donc deux entrées : `ActionLogService` pour la lecture et `ActionLogWriter` pour
  l'écriture, dans un `ActionLogWriterModule` qui n'importe aucun autre module. La lecture charge
  les modules dont elle affiche les cibles (documents, sessions, rapports), qui importent
  l'authentification : passer par le service ferait un cycle d'imports, et l'API ne démarrerait
  plus.
- Une action d'une route sans `@LogAction` n'apparaît pas : chaque nouvelle action passe par une
  valeur de `LoggedAction`, que le test oblige à déclarer. La colonne Journal de
  `docs/droits-par-role.md` dit, route par route, ce qui entre dans le journal ; un test la compare
  aux `@LogAction`. Une nouvelle route, que `rights.e2e-spec.ts` oblige à y lister, pose donc la
  question au même moment. Écartés : un `@NotLogged` sur chaque route qui n'écrit rien, et une liste
  des routes non journalisées dans le module, second inventaire des routes à tenir à jour.
- Les libellés montrent les valeurs actuelles de la cible, pas celles du jour de l'action. Une
  observation se distingue des autres observations de son dossier par son observant ; supprimée,
  elle part avec lui de la base et ne se dit plus que par son dossier.
