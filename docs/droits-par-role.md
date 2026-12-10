# Droits par rôle

Ce document liste ce que chaque rôle peut voir et faire dans Fondation. Il couvre les vues du client, les actions de l'API puis les accès sans utilisateur. Le préfixe `/api` des endpoints est omis.

Deux tests le confrontent au code à chaque pull request. Une ligne manquante, en trop ou aux rôles différents les fait échouer. Ils vérifient les colonnes Membre et Secrétariat général où une case `✓ si …` compte comme `✓`. Les conditions relèvent des tests du domaine.

La colonne Journal des actions de l'API dit ce que chacune écrit dans le journal des actions, lu par les administrateurs, ou `—` si elle n'y écrit rien. Un troisième test la compare aux `@LogAction` des contrôleurs : une nouvelle action décide ainsi si elle entre dans le journal au moment où elle entre dans ce document. Seule la connexion (`POST /auth/v2/login` et le retour OpenID) écrit dans le journal sans figurer dans cette colonne : elle s'écrit « Connexion », par le service d'authentification.

## Lecture

**Rôles**

- **Membre** : du siège, du parquet ou commun. Les deux premiers ne voient que les sessions de leur formation. Le Membre commun voit les deux.
- **Secrétariat général**.
- **Administrateur** : personne du Secrétariat général avec le droit d'administrateur. Elle passe toutes les gardes de rôle (API et client) et peut se connecter à la place d'un autre utilisateur. Le domaine lui refuse ce qu'il refuse au Secrétariat général.

**Cases**

- `✓` : autorisé.
- `—` : refusé.
- `✓ si …` : autorisé sous condition. Les conditions viennent de cette liste :
  - _sa formation_ : la session appartient à la formation du Membre ;
  - _affectation publiée_ : le Membre ne voit que la dernière affectation publiée ;
  - _rapporteur du dossier_ : le Membre est rapporteur du dossier dans l'affectation publiée ;
  - _session non archivée_ : la session n'est pas archivée ;
  - _auteur de la synthèse_ : l'utilisateur a rédigé la synthèse le premier ;
  - _lecteur de la synthèse_ : l'utilisateur en est l'auteur ou un lecteur. Tout le Secrétariat général la lit tant qu'elle n'a pas d'auteur ;
  - _ses propres données_ : l'utilisateur de l'URL est celui qui est connecté ;
  - _appel non publié_ : l'appel à candidatures n'est pas encore publié. Seul l'Administrateur le modifie ou le supprime une fois publié ;
  - _appel sans candidature_ : l'appel n'a reçu aucune candidature du site du CSM, même retirée depuis. Passé sa première candidature, personne ne le supprime ;
  - _comptes actifs_ : la liste ne montre que les comptes actifs. Les comptes désactivés sont réservés à l'Administrateur ;
  - _page de l'espace membre_ : la page d'aide demandée est celle de l'espace membre ;
  - _nouveauté des membres_ : la nouveauté s'adresse aux membres ;
  - _compte technique_ : l'Administrateur est un compte technique.

## Vues

Après la connexion, un Membre arrive sur `/transparences`, le Secrétariat général sur `/secretariat-general`. Aucun des deux n'ouvre les URL de l'espace de l'autre. Les URL qui ne font que rediriger ne figurent pas ici.

### Pages publiques

| URL              | Vue                         | Membre | Secrétariat général | Administrateur |
| ---------------- | --------------------------- | ------ | ------------------- | -------------- |
| `/`              | Connexion                   | ✓      | ✓                   | ✓              |
| `/login`         | Connexion                   | ✓      | ✓                   | ✓              |
| `/accessibilite` | Déclaration d'accessibilité | ✓      | ✓                   | ✓              |

### Pages communes

| URL                                                   | Vue                                          | Membre                      | Secrétariat général         | Administrateur              |
| ----------------------------------------------------- | -------------------------------------------- | --------------------------- | --------------------------- | --------------------------- |
| `/avis`                                               | Questionnaire de satisfaction                | ✓                           | ✓                           | ✓                           |
| `/aide`                                               | Centre d'aide de son espace                  | ✓                           | ✓                           | ✓                           |
| `/mon-compte`                                         | Son compte et son mot de passe               | ✓                           | ✓                           | ✓                           |
| `/session/:sessionId/dossier/:fileId/synthese`        | Synthèse d'un dossier                        | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse |
| `/session/:sessionId/dossier/:fileId/lolfi-magistrat` | Redirection vers la fiche Lolfi du magistrat | ✓ si sa formation           | ✓                           | ✓                           |

L'Administrateur voit le questionnaire de satisfaction en aperçu. Sa réponse n'est enregistrée qu'en environnement de test.

### Espace membre

Le menu propose Accueil, Archives et Magistrats.

| URL                                                                                                                                    | Vue                                                  | Membre                                 | Secrétariat général | Administrateur |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------- | ------------------- | -------------- |
| `/transparences`                                                                                                                       | Accueil : sessions en cours et ses dossiers par état | ✓ si sa formation, affectation publiée | —                   | ✓              |
| `/transparences/archives/sessions`                                                                                                     | Sessions archivées                                   | ✓ si sa formation, affectation publiée | —                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId`                                                        | Session : dossiers et ses rapports                   | ✓ si sa formation                      | —                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/auditions`                                              | Session, onglet Auditions                            | ✓ si sa formation                      | —                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/pieces-jointes`                                         | Session, onglet Pièces jointes                       | ✓ si sa formation                      | —                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/rapports/:id`                                                               | Rapport sur un dossier                               | ✓ si rapporteur du dossier             | —                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/dossiers/:nominationFileId/observations/:observationId` | Détail d'une observation                             | ✓ si sa formation                      | —                   | ✓              |
| `/magistrats`                                                                                                                          | Recherche de magistrats                              | ✓                                      | —                   | ✓              |
| `/magistrats/:magistratId`                                                                                                             | Fiche d'un magistrat et son historique               | ✓                                      | —                   | ✓              |

### Espace Secrétariat général

L'accueil propose les deux pouvoirs de proposition et le logo y ramène. Le menu garde partout Gérer les membres et Rechercher un magistrat. Le pouvoir du garde des Sceaux (GDS) y ajoute Gérer une session, Restitutions, Suivi des observations et Archives. Celui du CSM y ajoute Veille des postes et Appels à candidatures. L'Administrateur a en plus un sous-menu Administration et peut créer une session depuis une extraction Lodam.

| URL                                                                                                  | Vue                                                                | Membre | Secrétariat général | Administrateur |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------ | ------------------- | -------------- |
| `/secretariat-general`                                                                               | Accueil : choix du pouvoir de proposition                          | —      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes`                                                         | Veille des postes : les trois tableaux de postes                   | —      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cours-d-appel`                                           | Veille des postes, premiers présidents de cour d'appel             | —      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/tribunaux-judiciaires`                                   | Veille des postes, présidents de tribunaux judiciaires             | —      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cour-de-cassation/:position`                             | Veille des postes, magistrats du siège de la Cour de cassation     | —      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature`                                                      | Appels à candidatures, les trois onglets                           | —      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/en-cours`                                             | Appels à candidatures en cours                                     | —      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/passes`                                               | Appels à candidatures passés                                       | —      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/adresses-a-rattacher`                                 | Appels à candidatures, onglet Adresses à rattacher                 | —      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/:callId`                                              | Fiche d'un appel à candidatures                                    | —      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/:callId/document`                                     | Document d'un appel à candidatures                                 | —      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/:callId/document/texte`                               | Texte du document d'un appel à candidatures                        | —      | ✓                   | ✓              |
| `/secretariat-general/csm/processus-de-selection`                                                    | Processus de sélection (à venir)                                   | —      | ✓                   | ✓              |
| `/secretariat-general/gds/sessions`                                                                  | Gérer les sessions                                                 | —      | ✓                   | ✓              |
| `/secretariat-general/gds/archives/sessions`                                                         | Sessions archivées                                                 | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId`                                                        | Session, onglet Propositions : dossiers, affectation, décisions    | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/observations`                                           | Session, onglet Observations                                       | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/auditions`                                              | Session, onglet Auditions                                          | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/evaluations-manquantes`                                 | Session, onglet Évaluations manquantes                             | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/documents`                                              | Session, onglet Documents : ordres du jour, procès-verbaux         | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/pieces-jointes`                                         | Session, onglet Pièces jointes                                     | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/commentaire`                                            | Commentaire de session                                             | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/dossiers/:nominationFileId/observations/:observationId` | Détail d'une observation                                           | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour`                                     | Nouvel ordre du jour                                               | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:agendaId/metadonnees`               | Ordre du jour : métadonnées                                        | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:agendaId/dossiers`                  | Ordre du jour : dossiers                                           | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:agendaId/validation`                | Ordre du jour : aperçu et validation                               | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:agendaId/validation/edition`        | Ordre du jour : retouche du document                               | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv`                                                | Nouveau procès-verbal                                              | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv/:officialReportId`                              | Procès-verbal : saisie                                             | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv/:officialReportId/validation`                   | Procès-verbal : aperçu et validation                               | —      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv/:officialReportId/validation/edition`           | Procès-verbal : retouche du document                               | —      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/ordres-du-jour`                                               | Restitutions, onglet Ordres du jour                                | —      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/a-restituer`                                                  | Restitutions, onglet À restituer                                   | —      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/restituees`                                                   | Restitutions, onglet Restituées                                    | —      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/nouvelle-notice`                                              | Nouvelle notice de restitution                                     | —      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/:planId`                                                      | Notice de restitution : saisie                                     | —      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/:planId/validation`                                           | Notice : aperçu et validation                                      | —      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/:planId/validation/edition`                                   | Notice : retouche du document                                      | —      | ✓                   | ✓              |
| `/secretariat-general/gds/suivi-des-observations`                                                    | Suivi des observations : les onglets Siège et Parquet              | —      | ✓                   | ✓              |
| `/secretariat-general/gds/suivi-des-observations/siege`                                              | Suivi des observations : celles qui ont une suite (onglet Siège)   | —      | ✓                   | ✓              |
| `/secretariat-general/gds/suivi-des-observations/parquet`                                            | Suivi des observations : celles qui ont une suite (onglet Parquet) | —      | ✓                   | ✓              |
| `/secretariat-general/magistrats`                                                                    | Recherche de magistrats                                            | —      | ✓                   | ✓              |
| `/secretariat-general/magistrats/:magistratId`                                                       | Fiche d'un magistrat, avec ses numéros de téléphone                | —      | ✓                   | ✓              |
| `/secretariat-general/membres`                                                                       | Liste des membres                                                  | —      | ✓                   | ✓              |
| `/secretariat-general/membres/:userId`                                                               | Fiche d'un membre : titre, juridictions exclues                    | —      | ✓                   | ✓              |

### Espace administration

| URL                           | Vue                                                                                                                                  | Membre | Secrétariat général | Administrateur        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------ | ------------------- | --------------------- |
| `/admin/lolfi`                | Import d'une archive Lolfi                                                                                                           | —      | —                   | ✓                     |
| `/admin/ingestions`           | Liste des traitements en arrière-plan                                                                                                | —      | —                   | ✓                     |
| `/admin/ingestions/:jobId`    | Détail d'un traitement                                                                                                               | —      | —                   | ✓                     |
| `/admin/avis`                 | Export des réponses au questionnaire                                                                                                 | —      | —                   | ✓                     |
| `/admin/retours/:status`      | Retours d'un statut (nouveaux, pris en compte, traités ou écartés) et suivi de ce statut                                             | —      | —                   | ✓                     |
| `/admin/aide`                 | Édition des pages d'aide                                                                                                             | —      | —                   | ✓                     |
| `/admin/utilisateurs`         | Liste des utilisateurs                                                                                                               | —      | —                   | ✓                     |
| `/admin/utilisateurs/:userId` | Fiche d'un utilisateur : nom, prénom, e-mail, mot de passe, rôle, titre, droit d'administrateur, désactivation, connexion à sa place | —      | —                   | ✓                     |
| `/admin/clients-api`          | Clients API : création, modification, rotation du secret, révocation, historique                                                     | —      | —                   | ✓ si compte technique |
| `/admin/journal`              | Journal des actions : qui a fait quoi, quand et sur quoi                                                                             | —      | —                   | ✓                     |

## Actions de l'API

### Connexion et compte

| Action                                         | Endpoint                                     | Membre                   | Secrétariat général      | Administrateur           | Journal                                                           |
| ---------------------------------------------- | -------------------------------------------- | ------------------------ | ------------------------ | ------------------------ | ----------------------------------------------------------------- |
| Savoir qui est connecté                        | `GET /auth/v2/introspect`                    | ✓                        | ✓                        | ✓                        | —                                                                 |
| Se déconnecter                                 | `POST /auth/v2/logout`                       | ✓                        | ✓                        | ✓                        | Déconnexion ; Fin d'une connexion en tant qu'un autre utilisateur |
| Changer son mot de passe                       | `PUT /auth/v2/password`                      | ✓                        | ✓                        | ✓                        | Modification du mot de passe                                      |
| Se connecter à la place d'un utilisateur       | `POST /auth/v2/users/:userId/impersonations` | —                        | —                        | ✓                        | Début d'une connexion en tant qu'un autre utilisateur             |
| Répondre au questionnaire de satisfaction      | `POST /surveys/v1/answer`                    | ✓                        | ✓                        | —                        | —                                                                 |
| Voir sa dernière réponse au questionnaire      | `GET /surveys/v1/mine`                       | ✓ si ses propres données | ✓ si ses propres données | ✓ si ses propres données | —                                                                 |
| Exporter les réponses au questionnaire (Excel) | `GET /surveys/v1/answers.xlsx`               | —                        | —                        | ✓                        | —                                                                 |
| Envoyer un retour                              | `POST /feedbacks/v1`                         | ✓                        | ✓                        | ✓                        | —                                                                 |
| Lister les retours                             | `GET /feedbacks/v1`                          | —                        | —                        | ✓                        | —                                                                 |
| Changer le statut d'un retour                  | `PUT /feedbacks/v1/:feedbackId/status`       | —                        | —                        | ✓                        | —                                                                 |
| Télécharger un fichier par son lien temporaire | `GET /files/v1/:fileUrlId`                   | ✓                        | ✓                        | ✓                        | —                                                                 |

Quiconque détient un lien de téléchargement temporaire télécharge le fichier.

Connecté à la place d'un utilisateur, l'Administrateur :

- n'enregistre ni réponse au questionnaire ni changement de mot de passe
- envoie ses retours à son propre nom
- ne voit ni ne modifie ses notes, ses commentaires d'observation et les synthèses partagées avec lui
- lit son rapport sans le modifier ni en ouvrir les pièces jointes

Cette connexion ne vaut que pour l'onglet ouvert pour elle et ceux ouverts depuis lui.

### Sessions

| Action                                        | Endpoint                                                         | Membre                                                                            | Secrétariat général      | Administrateur           | Journal                                         |
| --------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------ | ------------------------ | ----------------------------------------------- |
| Lister ses sessions en cours                  | `GET /members/v1/:userId/sessions/transparence/garde-des-sceaux` | ✓ si ses propres données, sa formation, affectation publiée, session non archivée | ✓ si ses propres données | ✓ si ses propres données | —                                               |
| Lister les sessions archivées                 | `GET /archived-sessions/v1`                                      | ✓ si sa formation, affectation publiée                                            | ✓                        | ✓                        | —                                               |
| Lister les sessions (gestion)                 | `GET /sessions/v2/garde-des-sceaux`                              | —                                                                                 | ✓                        | ✓                        | —                                               |
| Compter les nouvelles sessions                | `GET /sessions/v2/new/count`                                     | —                                                                                 | ✓                        | ✓                        | —                                               |
| Voir le détail d'une session                  | `GET /sessions/v2/:sessionId`                                    | ✓ si sa formation                                                                 | ✓                        | ✓                        | —                                               |
| Créer une session à partir d'un fichier Lodam | `POST /sessions/v2/lodam`                                        | —                                                                                 | —                        | ✓                        | —                                               |
| Modifier les observateurs d'une session       | `POST /sessions/v2/lodam/:sessionId/observers`                   | —                                                                                 | ✓                        | ✓                        | —                                               |
| Modifier une session                          | `PUT /sessions/v2/:sessionId`                                    | —                                                                                 | ✓                        | ✓                        | Modification des métadonnées d'une session      |
| Valider une session                           | `POST /sessions/v2/:sessionId/validation`                        | —                                                                                 | ✓                        | ✓                        | Validation des données d'une nouvelle session   |
| Archiver une session                          | `POST /sessions/v2/:sessionId/archive`                           | —                                                                                 | ✓                        | ✓                        | Archivage d'une session                         |
| Supprimer une session                         | `DELETE /sessions/v2/:sessionId`                                 | —                                                                                 | ✓                        | ✓                        | Suppression d'une session                       |
| Lire le commentaire de session                | `GET /sessions/v2/:sessionId/comment`                            | —                                                                                 | ✓                        | ✓                        | —                                               |
| Écrire le commentaire de session              | `PUT /sessions/v2/:sessionId/comment`                            | —                                                                                 | ✓                        | ✓                        | Dernière modification du commentaire de session |
| Lister les pièces jointes de la session       | `GET /sessions/v2/:sessionId/attachments`                        | ✓ si sa formation                                                                 | ✓                        | ✓                        | —                                               |
| Télécharger une pièce jointe de la session    | `GET /sessions/v2/:sessionId/attachments/:fileId`                | ✓ si sa formation                                                                 | ✓                        | ✓                        | —                                               |
| Ajouter des pièces jointes à la session       | `PUT /sessions/v2/:sessionId/multiattachments`                   | —                                                                                 | ✓                        | ✓                        | —                                               |
| Retirer une pièce jointe de la session        | `DELETE /sessions/v2/:sessionId/attachments/:fileId`             | —                                                                                 | ✓                        | ✓                        | —                                               |
| Renommer une pièce jointe de la session       | `PATCH /sessions/v2/:sessionId/attachments/:fileId`              | —                                                                                 | ✓                        | ✓                        | —                                               |
| Lister les pièces jointes des observations    | `GET /sessions/v2/:sessionId/observations/attachments`           | —                                                                                 | ✓                        | ✓                        | —                                               |
| Lister les observations de la session         | `GET /sessions/v2/:sessionId/observations`                       | —                                                                                 | ✓                        | ✓                        | —                                               |
| Compter les observations de la session        | `GET /sessions/v2/:sessionId/observations/count`                 | —                                                                                 | ✓                        | ✓                        | —                                               |
| Donner une suite à plusieurs observations     | `PUT /sessions/v2/:sessionId/observations/follow-up`             | —                                                                                 | ✓                        | ✓                        | Modification d'une observation                  |

Le Secrétariat général n'a pas de sessions en cours à lui : la liste lui revient vide.

### Dossiers

| Action                                            | Endpoint                                                                                                 | Membre                                                       | Secrétariat général | Administrateur | Journal                                        |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------- | -------------- | ---------------------------------------------- |
| Lister les dossiers d'une session                 | `GET /sessions/v2/:sessionId/files`                                                                      | ✓ si sa formation, affectation publiée                       | ✓                   | ✓              | —                                              |
| Voir un dossier                                   | `GET /sessions/v2/:sessionId/files/:nominationFileId`                                                    | ✓ si sa formation, affectation publiée                       | ✓                   | ✓              | —                                              |
| Exporter les dossiers (Excel)                     | `GET /sessions/v2/:sessionId/files.xlsx`                                                                 | —                                                            | ✓                   | ✓              | —                                              |
| Compter les dossiers par statut                   | `GET /sessions/v2/:sessionId/files/status-counts`                                                        | —                                                            | ✓                   | ✓              | —                                              |
| Lister les pièces jointes d'un dossier            | `GET /sessions/v2/:sessionId/files/:nominationFileId/attachments`                                        | ✓ si sa formation                                            | ✓                   | ✓              | —                                              |
| Télécharger une pièce jointe d'un dossier         | `GET /sessions/v2/:sessionId/files/:nominationFileId/attachments/:fileId`                                | ✓ si sa formation                                            | ✓                   | ✓              | —                                              |
| Ajouter des pièces jointes à un dossier           | `PUT /sessions/v2/:sessionId/files/:nominationFileId/attachments`                                        | —                                                            | ✓                   | ✓              | —                                              |
| Retirer une pièce jointe d'un dossier             | `DELETE /sessions/v2/:sessionId/files/:nominationFileId/attachments/:fileId`                             | —                                                            | ✓                   | ✓              | —                                              |
| Renommer une pièce jointe d'un dossier            | `PATCH /sessions/v2/:sessionId/files/:nominationFileId/attachments/:fileId`                              | —                                                            | ✓                   | ✓              | —                                              |
| Obtenir le lien Lolfi du magistrat proposé        | `GET /sessions/v2/:sessionId/files/:nominationFileId/lolfi-url`                                          | ✓ si sa formation                                            | ✓                   | ✓              | —                                              |
| Commenter un dossier                              | `PATCH /sessions/v2/:sessionId/files/:nominationFileId/comment`                                          | —                                                            | ✓                   | ✓              | Renseignement ou modification du complément SG |
| Masquer l'alerte d'un dossier                     | `DELETE /sessions/v2/:sessionId/file/:nominationFileId/alert`                                            | —                                                            | ✓                   | ✓              | —                                              |
| Modifier les priorités des dossiers               | `PUT /sessions/v2/:sessionId/files/priorities`                                                           | —                                                            | ✓                   | ✓              | —                                              |
| Saisir la décision sur un dossier                 | `PUT /sessions/v2/:sessionId/files/:nominationFileId/outcome`                                            | —                                                            | ✓                   | ✓              | Renseignement ou modification d'une issue      |
| Saisir la décision sur plusieurs dossiers         | `PUT /sessions/v2/:sessionId/files/outcome`                                                              | —                                                            | ✓                   | ✓              | Renseignement ou modification d'une issue      |
| Signaler une évaluation manquante                 | `PUT /sessions/v2/:sessionId/files/:nominationFileId/missing-evaluation`                                 | —                                                            | ✓                   | ✓              | —                                              |
| Commenter une évaluation manquante                | `PATCH /sessions/v2/:sessionId/files/:nominationFileId/missing-evaluation/comment`                       | —                                                            | ✓                   | ✓              | —                                              |
| Saisir les membres déportés d'un dossier          | `PUT /sessions/v2/:sessionId/files/:nominationFileId/recused-members`                                    | —                                                            | ✓                   | ✓              | —                                              |
| Saisir les membres déportés de plusieurs dossiers | `PUT /sessions/v2/:sessionId/files/recused-members`                                                      | —                                                            | ✓                   | ✓              | —                                              |
| Exporter les évaluations manquantes (Excel)       | `GET /sessions/v2/:sessionId/files/missing-evaluations.xlsx`                                             | —                                                            | ✓                   | ✓              | —                                              |
| Écrire son mémo personnel sur un dossier          | `PUT /members/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/files/:nominationFileId/memo` | ✓ si ses propres données, sa formation, session non archivée | —                   | —              | —                                              |

Un Membre ne voit pas le commentaire de décision d'un dossier. Un rapporteur du dossier n'a pas de mémo puisqu'il rédige le rapport. Un Membre déporté garde l'accès à tout le dossier sans pouvoir y être affecté comme rapporteur.

### Affectation

| Action                             | Endpoint                                                                     | Membre                                 | Secrétariat général | Administrateur | Journal                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------- | ------------------- | -------------- | ------------------------------------------------------- |
| Lister les rapporteurs affectés    | `GET /sessions/v2/:sessionId/files/reporters/versions/last/members`          | ✓ si sa formation, affectation publiée | ✓                   | ✓              | —                                                       |
| Affecter des rapporteurs           | `POST /sessions/v2/:sessionId/files/reporters`                               | —                                      | ✓                   | ✓              | Affectation ou changement d'affectation d'un rapporteur |
| Affecter automatiquement           | `POST /sessions/v2/:sessionId/auto-affectation`                              | —                                      | ✓                   | ✓              | Affectation automatique des rapporteurs                 |
| Publier l'affectation              | `POST /sessions/v2/:sessionId/files/reporters/versions`                      | —                                      | ✓                   | ✓              | Publication aux membres                                 |
| Voir l'historique de l'affectation | `GET /sessions/v2/:sessionId/files/reporters/versions/history`               | —                                      | ✓                   | ✓              | —                                                       |
| Compter les dossiers non affectés  | `GET /sessions/v2/:sessionId/files/reporters/versions/last/unaffected-count` | —                                      | ✓                   | ✓              | —                                                       |

### Rapports

| Action                                  | Endpoint                                                                                                    | Membre                                           | Secrétariat général      | Administrateur           | Journal                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------ | ------------------------ | ----------------------------------------------------------------------------------------- |
| Lister ses rapports d'une session       | `GET /members/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/reports`                         | ✓ si ses propres données, sa formation           | ✓ si ses propres données | ✓ si ses propres données | —                                                                                         |
| Trouver son rapport sur un dossier      | `GET /members/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/files/:nominationFileId/reports` | ✓ si ses propres données                         | ✓ si ses propres données | ✓ si ses propres données | —                                                                                         |
| Lire un rapport                         | `GET /reports/v2/:reportId`                                                                                 | ✓ si rapporteur du dossier                       | ✓                        | ✓                        | —                                                                                         |
| Rédiger un rapport                      | `PATCH /reports/v2/:reportId`                                                                               | ✓ si rapporteur du dossier, session non archivée | —                        | —                        | Dernière modification d'un rapport ; Renseignement ou modification du statut d'un rapport |
| Valider une règle statutaire du rapport | `PUT /reports/v2/:reportId/rules/:ruleId`                                                                   | ✓ si rapporteur du dossier, session non archivée | —                        | —                        | Dernière modification d'un rapport                                                        |
| Joindre des fichiers au rapport         | `POST /reports/v2/:reportId/files`                                                                          | ✓ si rapporteur du dossier, session non archivée | —                        | —                        | Dernière modification d'un rapport                                                        |
| Retirer une pièce jointe du rapport     | `DELETE /reports/v2/:reportId/files/:fileId`                                                                | ✓ si rapporteur du dossier, session non archivée | —                        | —                        | Dernière modification d'un rapport                                                        |
| Coller des captures dans le rapport     | `POST /reports/v2/:reportId/screenshots`                                                                    | ✓ si rapporteur du dossier, session non archivée | —                        | —                        | Dernière modification d'un rapport                                                        |
| Ouvrir une pièce jointe du rapport      | `GET /reports/v2/:reportId/files/:fileId/url`                                                               | ✓ si rapporteur du dossier                       | —                        | —                        | —                                                                                         |

### Synthèses

| Action                                      | Endpoint                                                                              | Membre                      | Secrétariat général         | Administrateur              | Journal |
| ------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------- | --------------------------- | --------------------------- | ------- |
| Lire une synthèse                           | `GET /sessions/v2/:sessionId/files/:nominationFileId/summary`                         | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | —       |
| Télécharger une pièce jointe de la synthèse | `GET /sessions/v2/:sessionId/files/:nominationFileId/summary/attachments/:fileId/url` | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | —       |
| Créer une synthèse                          | `POST /sessions/v2/:sessionId/files/:nominationFileId/summary`                        | —                           | ✓                           | ✓                           | —       |
| Rédiger une synthèse                        | `PUT /sessions/v2/:sessionId/files/:nominationFileId/summary/content`                 | —                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | —       |
| Coller des captures dans la synthèse        | `POST /sessions/v2/:sessionId/files/:nominationFileId/summary/screenshots`            | —                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | —       |
| Joindre des fichiers à la synthèse          | `POST /sessions/v2/:sessionId/files/:nominationFileId/summary/attachments`            | —                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | —       |
| Retirer des fichiers de la synthèse         | `DELETE /sessions/v2/:sessionId/files/:nominationFileId/summary/attachments`          | —                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | —       |
| Renommer un fichier de la synthèse          | `PATCH /sessions/v2/:sessionId/files/:nominationFileId/summary/attachments/:fileId`   | —                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | —       |
| Rechercher des lecteurs possibles           | `GET /sessions/v2/:sessionId/files/:nominationFileId/summary/readers`                 | —                           | ✓                           | ✓                           | —       |
| Choisir les lecteurs                        | `PUT /sessions/v2/:sessionId/files/:nominationFileId/summary/readers`                 | —                           | ✓                           | ✓                           | —       |

### Observations

| Action                                      | Endpoint                                                                                                       | Membre                                           | Secrétariat général          | Administrateur | Journal                                                 |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------- | -------------- | ------------------------------------------------------- |
| Lister les observations d'un dossier        | `GET /sessions/v2/:sessionId/files/:nominationFileId/observations`                                             | ✓ si sa formation                                | ✓                            | ✓              | —                                                       |
| Voir une observation                        | `GET /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId`                              | ✓ si sa formation                                | ✓                            | ✓              | —                                                       |
| Télécharger une pièce d'une observation     | `GET /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId/files/:fileId/url`            | ✓ si sa formation                                | ✓                            | ✓              | —                                                       |
| Commenter une observation                   | `PUT /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId/member-comments`              | ✓ si rapporteur du dossier, session non archivée | —                            | —              | —                                                       |
| Coller des captures dans son commentaire    | `POST /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId/member-comments/screenshots` | ✓ si rapporteur du dossier, session non archivée | —                            | —              | —                                                       |
| Enregistrer une observation                 | `POST /sessions/v2/:sessionId/files/:nominationFileId/observations`                                            | —                                                | ✓                            | ✓              | Ajout d'une observation                                 |
| Modifier une observation                    | `PATCH /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId`                            | —                                                | ✓                            | ✓              | Modification d'une observation                          |
| Supprimer une observation                   | `DELETE /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId`                           | —                                                | ✓                            | ✓              | Suppression d'une observation                           |
| Renommer une pièce d'une observation        | `PATCH /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId/files/:fileId`              | —                                                | ✓                            | ✓              | Modification d'une observation                          |
| Donner une suite à une observation          | `PUT /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId/follow-up`                    | —                                                | ✓                            | ✓              | Modification d'une observation                          |
| Programmer l'audition d'un observant        | `PUT /sessions/v2/:sessionId/files/:nominationFileId/observations/:observationId/audition/schedule`            | —                                                | ✓                            | ✓              | Renseignement ou modification de la date d'une audition |
| Lister les observations qui ont une suite   | `GET /observations/v1`                                                                                         | —                                                | ✓                            | ✓              | —                                                       |
| Exporter les observations qui ont une suite | `GET /observations/v1/export.xlsx`                                                                             | —                                                | ✓                            | ✓              | —                                                       |
| Lister les années de leurs sessions         | `GET /observations/v1/session-years`                                                                           | —                                                | ✓                            | ✓              | —                                                       |
| Suivre un bloc d'observations               | `PUT /sessions/v2/:sessionId/observation-blocks/:magistratId/tracking`                                         | —                                                | ✓, session archivée comprise | ✓              | —                                                       |

Dans le détail d'une observation, un Membre ne voit que son propre commentaire.

### Auditions

| Action                                       | Endpoint                                                                | Membre            | Secrétariat général | Administrateur | Journal                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------- | ----------------- | ------------------- | -------------- | ------------------------------------------------------- |
| Lister les auditions d'une session           | `GET /sessions/v2/:sessionId/auditions`                                 | ✓ si sa formation | ✓                   | ✓              | —                                                       |
| Compter les auditions                        | `GET /sessions/v2/:sessionId/auditions/counts`                          | ✓ si sa formation | ✓                   | ✓              | —                                                       |
| Exporter les auditions (Excel)               | `GET /sessions/v2/:sessionId/auditions.xlsx`                            | —                 | ✓                   | ✓              | —                                                       |
| Publier les auditions                        | `POST /sessions/v2/:sessionId/auditions/publications`                   | —                 | ✓                   | ✓              | Publication du tableau des auditions                    |
| Voir la dernière publication des auditions   | `GET /sessions/v2/:sessionId/auditions/publications/last`               | —                 | ✓                   | ✓              | —                                                       |
| Demander l'audition d'un candidat            | `PUT /sessions/v2/:sessionId/files/:nominationFileId/audition/request`  | —                 | ✓                   | ✓              | Ajout d'une audition                                    |
| Programmer l'audition d'un candidat          | `PUT /sessions/v2/:sessionId/files/:nominationFileId/audition/schedule` | —                 | ✓                   | ✓              | Renseignement ou modification de la date d'une audition |
| Voir l'historique des auditions d'un dossier | `GET /sessions/v2/:sessionId/files/:nominationFileId/audition/history`  | —                 | ✓                   | ✓              | —                                                       |

Un Membre ne voit les auditions qu'une fois publiées et sans les coordonnées des candidats.

### Magistrats

| Action                               | Endpoint                                                          | Membre | Secrétariat général | Administrateur | Journal |
| ------------------------------------ | ----------------------------------------------------------------- | ------ | ------------------- | -------------- | ------- |
| Rechercher un magistrat              | `GET /magistrats/v1`                                              | ✓      | ✓                   | ✓              | —       |
| Voir la fiche d'un magistrat         | `GET /magistrats/v1/:magistratId`                                 | ✓      | ✓                   | ✓              | —       |
| Voir les dossiers d'un magistrat     | `GET /magistrats/v1/:magistratId/nomination-files`                | ✓      | ✓                   | ✓              | —       |
| Voir les observations d'un magistrat | `GET /magistrats/v1/:magistratId/observations`                    | ✓      | ✓                   | ✓              | —       |
| Lister les numéros de téléphone      | `GET /magistrats/v1/:magistratId/phone-numbers`                   | —      | ✓                   | ✓              | —       |
| Ajouter un numéro de téléphone       | `POST /magistrats/v1/:magistratId/phone-numbers`                  | —      | ✓                   | ✓              | —       |
| Modifier un numéro de téléphone      | `PATCH /magistrats/v1/:magistratId/phone-numbers/:phoneNumberId`  | —      | ✓                   | ✓              | —       |
| Supprimer un numéro de téléphone     | `DELETE /magistrats/v1/:magistratId/phone-numbers/:phoneNumberId` | —      | ✓                   | ✓              | —       |
| Lister les adresses email            | `GET /magistrats/v1/:magistratId/emails`                          | —      | ✓                   | ✓              | —       |
| Détacher une adresse                 | `DELETE /magistrats/v1/:magistratId/emails/:attachedEmailId`      | —      | ✓                   | ✓              | —       |
| Lister les adresses à rattacher      | `GET /magistrats/v1/unrecognised-emails`                          | —      | ✓                   | ✓              | —       |
| Rattacher une adresse                | `POST /magistrats/v1/unrecognised-emails/:id/attachment`          | —      | ✓                   | ✓              | —       |
| Écarter une adresse                  | `DELETE /magistrats/v1/unrecognised-emails/:id`                   | —      | ✓                   | ✓              | —       |

Dans les dossiers d'un magistrat, un Membre ne voit que l'affectation et les auditions publiées.

### Membres

| Action                                                | Endpoint                                         | Membre | Secrétariat général | Administrateur | Journal |
| ----------------------------------------------------- | ------------------------------------------------ | ------ | ------------------- | -------------- | ------- |
| Lister les membres                                    | `GET /members/v1`                                | —      | ✓ si comptes actifs | ✓              | —       |
| Voir un membre                                        | `GET /members/v1/:userId`                        | —      | ✓                   | ✓              | —       |
| Modifier le titre affiché d'un membre                 | `PUT /members/v1/:userId/display-title`          | —      | ✓                   | ✓              | —       |
| Modifier le titre déport d'un membre                  | `PUT /members/v1/:userId/recusal-title`          | —      | ✓                   | ✓              | —       |
| Exclure des juridictions de l'affectation d'un membre | `PUT /members/v1/:userId/excluded-jurisdictions` | —      | ✓                   | ✓              | —       |
| Exclure des magistrats de l'affectation d'un membre   | `PUT /members/v1/:userId/excluded-magistrats`    | —      | ✓                   | ✓              | —       |
| Rechercher une juridiction                            | `GET /jurisdictions/v1`                          | —      | ✓                   | ✓              | —       |

### Veille des postes

| Action                                                 | Endpoint                                                                              | Membre | Secrétariat général | Administrateur | Journal |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------ | ------------------- | -------------- | ------- |
| Lister les cours d'appel et leur premier président     | `GET /veille-des-postes/v1/cours-d-appel`                                             | —      | ✓                   | ✓              | —       |
| Lister les magistrats du siège de la Cour de cassation | `GET /veille-des-postes/v1/cour-de-cassation`                                         | —      | ✓                   | ✓              | —       |
| Lister les tribunaux judiciaires et leur président     | `GET /veille-des-postes/v1/tribunaux-judiciaires`                                     | —      | ✓                   | ✓              | —       |
| Voir le commentaire d'une juridiction                  | `GET /veille-des-postes/v1/juridictions/:courtId/commentaire`                         | —      | ✓                   | ✓              | —       |
| Écrire le commentaire d'une juridiction                | `PUT /veille-des-postes/v1/juridictions/:courtId/commentaire`                         | —      | ✓                   | ✓              | —       |
| Voir le commentaire d'un poste                         | `GET /veille-des-postes/v1/titulaires/:magistratId/commentaire`                       | —      | ✓                   | ✓              | —       |
| Écrire le commentaire d'un poste                       | `PUT /veille-des-postes/v1/titulaires/:magistratId/commentaire`                       | —      | ✓                   | ✓              | —       |
| Voir la vacance déclarée d'un poste                    | `GET /veille-des-postes/v1/titulaires/:magistratId/vacance`                           | —      | ✓                   | ✓              | —       |
| Déclarer la vacance d'un poste                         | `PUT /veille-des-postes/v1/titulaires/:magistratId/vacance`                           | —      | ✓                   | ✓              | —       |
| Revenir au statut calculé d'un poste                   | `DELETE /veille-des-postes/v1/titulaires/:magistratId/vacance`                        | —      | ✓                   | ✓              | —       |
| Ouvrir une pièce jointe de la vacance                  | `GET /veille-des-postes/v1/titulaires/:magistratId/vacance/pieces-jointes/:fileId`    | —      | ✓                   | ✓              | —       |
| Renommer une pièce jointe de la vacance                | `PATCH /veille-des-postes/v1/titulaires/:magistratId/vacance/pieces-jointes/:fileId`  | —      | ✓                   | ✓              | —       |
| Supprimer une pièce jointe de la vacance               | `DELETE /veille-des-postes/v1/titulaires/:magistratId/vacance/pieces-jointes/:fileId` | —      | ✓                   | ✓              | —       |

### Appels à candidatures

| Action                                        | Endpoint                                                                        | Membre | Secrétariat général                                                                                                          | Administrateur                                                                                                                                                                                                                                                 | Journal |
| --------------------------------------------- | ------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Lister les appels à candidatures              | `GET /calls-for-applications/v1`                                                | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Voir un appel à candidatures                  | `GET /calls-for-applications/v1/:callId`                                        | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Lister les postes d'un appel                  | `GET /calls-for-applications/v1/:callId/posts`                                  | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Lister les candidatures d'un poste            | `GET /calls-for-applications/v1/:callId/applications`                           | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Voir une candidature                          | `GET /calls-for-applications/v1/:callId/applications/:applicationId`            | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Télécharger la pièce jointe d'une candidature | `GET /calls-for-applications/v1/:callId/applications/:applicationId/attachment` | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Lister les pièces jointes d'un appel          | `GET /calls-for-applications/v1/:callId/attachments`                            | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Ajouter des pièces jointes à un appel         | `PUT /calls-for-applications/v1/:callId/attachments`                            | —      | ✓ si appel non publié ("Appel à candidatures validé Pdt" : un PDF par appel qui a un document, le nouveau remplace l'ancien) | ✓ ("Appel à candidatures validé Pdt" : un PDF par appel qui a un document, le nouveau remplace l'ancien)                                                                                                                                                       | —       |
| Ouvrir une pièce jointe d'un appel            | `GET /calls-for-applications/v1/:callId/attachments/:fileId`                    | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Retirer une pièce jointe d'un appel           | `DELETE /calls-for-applications/v1/:callId/attachments/:fileId`                 | —      | ✓ si appel non publié                                                                                                        | ✓                                                                                                                                                                                                                                                              | —       |
| Renommer une pièce jointe d'un appel          | `PATCH /calls-for-applications/v1/:callId/attachments/:fileId`                  | —      | ✓ si appel non publié                                                                                                        | ✓                                                                                                                                                                                                                                                              | —       |
| Créer un appel à candidatures                 | `POST /calls-for-applications/v1`                                               | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Modifier un appel à candidatures              | `PUT /calls-for-applications/v1/:callId`                                        | —      | ✓ si appel non publié (champs imprimés : document non validé Pdt ; type : sans candidature)                                  | ✓ (champs imprimés d'un appel non publié : document non validé Pdt ; d'un appel publié : document renvoyé en brouillon pour une nouvelle signature ; type : non publié sans candidature ; date de publication d'un appel en ligne : pas au-delà d'aujourd'hui) | —       |
| Supprimer un appel à candidatures             | `DELETE /calls-for-applications/v1/:callId`                                     | —      | ✓ si appel non publié, sans candidature et sans document ou document en brouillon                                            | ✓ si appel sans candidature (un appel publié disparaît aussi du site du CSM)                                                                                                                                                                                   | —       |
| Publier un appel à candidatures               | `POST /calls-for-applications/v1/:callId/publication`                           | —      | ✓ si appel non publié et document validé Pdt                                                                                 | ✓ si appel non publié et document validé Pdt                                                                                                                                                                                                                   | —       |
| Voir les choix du formulaire de création      | `GET /calls-for-applications/v1/form`                                           | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Générer le document d'un appel                | `POST /calls-for-applications/v1/:callId/document`                              | —      | ✓ si appel en cours et non publié                                                                                            | ✓ si appel en cours et non publié                                                                                                                                                                                                                              | —       |
| Voir le document d'un appel                   | `GET /calls-for-applications/v1/:callId/document`                               | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Voir la page rendue du document               | `GET /calls-for-applications/v1/:callId/document.html`                          | —      | ✓                                                                                                                            | ✓                                                                                                                                                                                                                                                              | —       |
| Modifier les dates du document                | `PUT /calls-for-applications/v1/:callId/document`                               | —      | ✓ si appel non publié et document non validé Pdt                                                                             | ✓ si document non validé Pdt ou publié (un document publié repasse en brouillon pour une nouvelle signature ; date de publication d'un appel en ligne : pas au-delà d'aujourd'hui)                                                                             | —       |
| Changer la civilité des destinataires         | `PUT /calls-for-applications/v1/:callId/document/recipients`                    | —      | ✓ si appel non publié et document non validé Pdt                                                                             | ✓ si document non validé Pdt ou publié (un document publié repasse en brouillon pour une nouvelle signature)                                                                                                                                                   | —       |
| Modifier le texte du document                 | `PUT /calls-for-applications/v1/:callId/document/text`                          | —      | ✓ si appel non publié et document non validé Pdt                                                                             | ✓ si document non validé Pdt ou publié (un document publié repasse en brouillon pour une nouvelle signature)                                                                                                                                                   | —       |
| Revenir au texte généré                       | `DELETE /calls-for-applications/v1/:callId/document/text`                       | —      | ✓ si appel non publié et document non validé Pdt                                                                             | ✓ si document non validé Pdt ou publié (un document publié repasse en brouillon pour une nouvelle signature)                                                                                                                                                   | —       |
| Valider le document                           | `POST /calls-for-applications/v1/:callId/document/validation`                   | —      | ✓ SG et SGA si brouillon (appel publié compris pendant sa nouvelle signature)                                                | ✓ si brouillon (appel publié compris pendant sa nouvelle signature)                                                                                                                                                                                            | —       |
| Supprimer le document                         | `DELETE /calls-for-applications/v1/:callId/document`                            | —      | ✓ si appel non publié et brouillon                                                                                           | ✓ si appel non publié et brouillon                                                                                                                                                                                                                             | —       |

### Documents de séance : préparation

| Action                                             | Endpoint                                     | Membre | Secrétariat général | Administrateur | Journal |
| -------------------------------------------------- | -------------------------------------------- | ------ | ------------------- | -------------- | ------- |
| Lister les documents d'une session                 | `GET /docs/v1/sessions/:sessionId/docs`      | —      | ✓                   | ✓              | —       |
| Savoir si une session est prête pour les documents | `GET /docs/v1/sessions/:sessionId/readiness` | —      | ✓                   | ✓              | —       |
| Lister les dossiers d'une session pour un document | `GET /docs/v1/sessions/:sessionId/files`     | —      | ✓                   | ✓              | —       |
| Lister les membres pour un document                | `GET /docs/v1/members`                       | —      | ✓                   | ✓              | —       |
| Lister les secrétaires généraux                    | `GET /docs/v1/secretaries-general`           | —      | ✓                   | ✓              | —       |
| Rechercher un contact de la Chancellerie           | `GET /docs/v1/justice-contacts`              | —      | ✓                   | ✓              | —       |
| Ajouter un contact de la Chancellerie              | `POST /docs/v1/justice-contacts`             | —      | ✓                   | ✓              | —       |

### Ordres du jour

| Action                             | Endpoint                                                           | Membre | Secrétariat général | Administrateur | Journal                                                  |
| ---------------------------------- | ------------------------------------------------------------------ | ------ | ------------------- | -------------- | -------------------------------------------------------- |
| Créer un ordre du jour             | `POST /docs/v1/sessions/:sessionId/agendas`                        | —      | ✓                   | ✓              | Génération initiale d'un document de séance              |
| Voir l'ordre du jour d'une session | `GET /docs/v1/sessions/:sessionId/agendas/:agendaId`               | —      | ✓                   | ✓              | —                                                        |
| Voir les métadonnées               | `GET /docs/v1/agendas/:agendaId`                                   | —      | ✓                   | ✓              | —                                                        |
| Modifier les métadonnées           | `PUT /docs/v1/agendas/:agendaId/metadata`                          | —      | ✓                   | ✓              | Modification des métadonnées d'un document de séance     |
| Voir les dossiers                  | `GET /docs/v1/agendas/:agendaId/files`                             | —      | ✓                   | ✓              | —                                                        |
| Modifier les dossiers              | `PUT /docs/v1/agendas/:agendaId/files`                             | —      | ✓                   | ✓              | Modification des propositions d'un ordre du jour         |
| Voir les blocs du document         | `GET /docs/v1/agendas/:agendaId/blocks`                            | —      | ✓                   | ✓              | —                                                        |
| Retoucher le bloc d'un dossier     | `PATCH /docs/v1/agendas/:agendaId/blocks/files/:nominationFileId`  | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir le bloc d'un dossier      | `DELETE /docs/v1/agendas/:agendaId/blocks/files/:nominationFileId` | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Abandonner le brouillon            | `DELETE /docs/v1/agendas/:agendaId/draft`                          | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Valider                            | `POST /docs/v1/agendas/:agendaId/validation`                       | —      | ✓                   | ✓              | Validation d'un document de séance                       |
| Générer le HTML                    | `GET /docs/v1/agendas/:agendaId.html`                              | —      | ✓                   | ✓              | —                                                        |
| Générer le PDF                     | `GET /docs/v1/agendas/:agendaId.pdf`                               | —      | ✓                   | ✓              | —                                                        |
| Supprimer                          | `DELETE /docs/v1/agendas/:agendaId`                                | —      | ✓                   | ✓              | Suppression d'un document de séance                      |

### Procès-verbaux

| Action                                                      | Endpoint                                                                                         | Membre | Secrétariat général | Administrateur | Journal                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------ | ------------------- | -------------- | -------------------------------------------------------- |
| Lister les ordres du jour utilisables pour un procès-verbal | `GET /docs/v1/sessions/:sessionId/new-official-reports/agendas`                                  | —      | ✓                   | ✓              | —                                                        |
| Créer un procès-verbal                                      | `POST /docs/v1/sessions/:sessionId/official-reports`                                             | —      | ✓                   | ✓              | Génération initiale d'un document de séance              |
| Voir le procès-verbal d'une session                         | `GET /docs/v1/sessions/:sessionId/official-reports/:officialReportId`                            | —      | ✓                   | ✓              | —                                                        |
| Voir un procès-verbal                                       | `GET /docs/v1/official-reports/:officialReportId`                                                | —      | ✓                   | ✓              | —                                                        |
| Modifier un procès-verbal                                   | `PUT /docs/v1/official-reports/:officialReportId`                                                | —      | ✓                   | ✓              | Modification des métadonnées d'un document de séance     |
| Voir les blocs du document                                  | `GET /docs/v1/official-reports/:officialReportId/blocks`                                         | —      | ✓                   | ✓              | —                                                        |
| Retoucher l'introduction                                    | `PATCH /docs/v1/official-reports/:officialReportId/blocks/intro`                                 | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir l'introduction                                     | `DELETE /docs/v1/official-reports/:officialReportId/blocks/intro`                                | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retoucher la conclusion                                     | `PATCH /docs/v1/official-reports/:officialReportId/blocks/conclusion`                            | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir la conclusion                                      | `DELETE /docs/v1/official-reports/:officialReportId/blocks/conclusion`                           | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retoucher le titre d'une section                            | `PATCH /docs/v1/official-reports/:officialReportId/blocks/:outcome/title`                        | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir le titre d'une section                             | `DELETE /docs/v1/official-reports/:officialReportId/blocks/:outcome/title`                       | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retoucher l'introduction d'une section                      | `PATCH /docs/v1/official-reports/:officialReportId/blocks/:outcome/intro`                        | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir l'introduction d'une section                       | `DELETE /docs/v1/official-reports/:officialReportId/blocks/:outcome/intro`                       | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir le bloc d'un dossier                               | `DELETE /docs/v1/official-reports/:officialReportId/blocks/files/:nominationFileId`              | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Écrire la note sous une proposition                         | `PATCH /docs/v1/official-reports/:officialReportId/blocks/files/:nominationFileId/note`          | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retirer la note sous une proposition                        | `DELETE /docs/v1/official-reports/:officialReportId/blocks/files/:nominationFileId/note`         | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir la mention du déport sous une proposition          | `DELETE /docs/v1/official-reports/:officialReportId/blocks/files/:nominationFileId/note/edition` | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Abandonner le brouillon                                     | `DELETE /docs/v1/official-reports/:officialReportId/draft`                                       | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Valider                                                     | `POST /docs/v1/official-reports/:officialReportId/validation`                                    | —      | ✓                   | ✓              | Validation d'un document de séance                       |
| Générer le HTML                                             | `GET /docs/v1/official-reports/:officialReportId.html`                                           | —      | ✓                   | ✓              | —                                                        |
| Générer le PDF                                              | `GET /docs/v1/official-reports/:officialReportId.pdf`                                            | —      | ✓                   | ✓              | —                                                        |
| Supprimer                                                   | `DELETE /docs/v1/official-reports/:officialReportId`                                             | —      | ✓                   | ✓              | Suppression d'un document de séance                      |

### Notices de restitution

| Action                                | Endpoint                                                  | Membre | Secrétariat général | Administrateur | Journal                                                  |
| ------------------------------------- | --------------------------------------------------------- | ------ | ------------------- | -------------- | -------------------------------------------------------- |
| Lister les notices à restituer        | `GET /docs/v1/presentation-plans`                         | —      | ✓                   | ✓              | —                                                        |
| Lister les notices restituées         | `GET /docs/v1/presentation-plans/presented`               | —      | ✓                   | ✓              | —                                                        |
| Lister les ordres du jour à restituer | `GET /docs/v1/presentation-plans/agendas`                 | —      | ✓                   | ✓              | —                                                        |
| Créer une notice                      | `POST /docs/v1/presentation-plans`                        | —      | ✓                   | ✓              | Génération initiale d'un document de séance              |
| Voir une notice                       | `GET /docs/v1/presentation-plans/:planId`                 | —      | ✓                   | ✓              | —                                                        |
| Modifier une notice                   | `PUT /docs/v1/presentation-plans/:planId`                 | —      | ✓                   | ✓              | Modification des métadonnées d'un document de séance     |
| Retoucher le document                 | `PATCH /docs/v1/presentation-plans/:planId/html`          | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir le document                  | `DELETE /docs/v1/presentation-plans/:planId/document`     | —      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Valider                               | `POST /docs/v1/presentation-plans/:planId/validation`     | —      | ✓                   | ✓              | Validation d'un document de séance                       |
| Marquer comme restituée               | `PUT /docs/v1/presentation-plans/:planId/presentation`    | —      | ✓                   | ✓              | Restitution d'une notice                                 |
| Annuler la restitution                | `DELETE /docs/v1/presentation-plans/:planId/presentation` | —      | ✓                   | ✓              | —                                                        |
| Générer le HTML                       | `GET /docs/v1/presentation-plans/:planId.html`            | —      | ✓                   | ✓              | —                                                        |
| Télécharger le PDF                    | `GET /docs/v1/presentation-plans/:planId/url`             | —      | ✓                   | ✓              | —                                                        |
| Supprimer                             | `DELETE /docs/v1/presentation-plans/:planId`              | —      | ✓                   | ✓              | Suppression d'un document de séance                      |

### Centre d'aide

| Action                                               | Endpoint                                | Membre                       | Secrétariat général | Administrateur | Journal |
| ---------------------------------------------------- | --------------------------------------- | ---------------------------- | ------------------- | -------------- | ------- |
| Lire la page d'aide de son espace                    | `GET /help/v1/page`                     | ✓                            | ✓                   | ✓              | —       |
| Lire une page d'aide                                 | `GET /help/v1/pages/:page`              | ✓ si page de l'espace membre | ✓                   | ✓              | —       |
| Rédiger une page d'aide                              | `PUT /help/v1/pages/:page/content`      | —                            | —                   | ✓              | —       |
| Ajouter des captures ou des vidéos à une page d'aide | `POST /help/v1/pages/:page/screenshots` | —                            | —                   | ✓              | —       |

### Nouveautés

| Action                                        | Endpoint                          | Membre                     | Secrétariat général | Administrateur | Journal |
| --------------------------------------------- | --------------------------------- | -------------------------- | ------------------- | -------------- | ------- |
| Lire les éditions de nouveautés de son espace | `GET /news/v1`                    | ✓                          | ✓                   | ✓              | —       |
| Télécharger la capture d'une nouveauté        | `GET /news/v1/:newsId/screenshot` | ✓ si nouveauté des membres | ✓                   | ✓              | —       |
| Marquer les nouveautés comme lues             | `PUT /news/v1/read`               | ✓                          | ✓                   | ✓              | —       |

### Administration

| Action                            | Endpoint                                                          | Membre | Secrétariat général | Administrateur        | Journal                           |
| --------------------------------- | ----------------------------------------------------------------- | ------ | ------------------- | --------------------- | --------------------------------- |
| Lister les utilisateurs           | `GET /administration/v1/users`                                    | —      | —                   | ✓                     | —                                 |
| Créer un compte                   | `POST /administration/v1/users`                                   | —      | —                   | ✓                     | Création d'un compte              |
| Voir un utilisateur               | `GET /administration/v1/users/:userId`                            | —      | —                   | ✓                     | —                                 |
| Voir les rôles proposés           | `GET /administration/v1/roles`                                    | —      | —                   | ✓                     | —                                 |
| Voir les titulaires des fonctions | `GET /administration/v1/title-holders`                            | —      | —                   | ✓                     | —                                 |
| Modifier l'e-mail                 | `PUT /administration/v1/users/:userId/email`                      | —      | —                   | ✓                     | Modification de l'adresse e-mail  |
| Modifier le nom ou le prénom      | `PUT /administration/v1/users/:userId/name`                       | —      | —                   | ✓                     | —                                 |
| Modifier le mot de passe          | `PUT /administration/v1/users/:userId/password`                   | —      | —                   | ✓                     | Modification du mot de passe      |
| Modifier le rôle                  | `PUT /administration/v1/users/:userId/role`                       | —      | —                   | ✓                     | Changement de rôle                |
| Modifier le titre affiché         | `PUT /administration/v1/users/:userId/display-title`              | —      | —                   | ✓                     | —                                 |
| Modifier le titre déport          | `PUT /administration/v1/users/:userId/recusal-title`              | —      | —                   | ✓                     | —                                 |
| Donner le droit d'administrateur  | `PUT /administration/v1/users/:userId/promotion`                  | —      | —                   | ✓                     | Octroi du droit d'administrateur  |
| Retirer le droit d'administrateur | `DELETE /administration/v1/users/:userId/promotion`               | —      | —                   | ✓                     | Retrait du droit d'administrateur |
| Marquer un compte technique       | `PUT /administration/v1/users/:userId/technical-account`          | —      | —                   | ✓                     | —                                 |
| Démarquer un compte technique     | `DELETE /administration/v1/users/:userId/technical-account`       | —      | —                   | ✓                     | —                                 |
| Désactiver un compte              | `PUT /administration/v1/users/:userId/deactivation`               | —      | —                   | ✓                     | Désactivation d'un compte         |
| Réactiver un compte               | `DELETE /administration/v1/users/:userId/deactivation`            | —      | —                   | ✓                     | Réactivation d'un compte          |
| Lister les traitements            | `GET /jobs/v1`                                                    | —      | —                   | ✓                     | —                                 |
| Voir un traitement                | `GET /jobs/v1/:jobId`                                             | —      | —                   | ✓                     | —                                 |
| Lister les clients API            | `GET /administration/v1/api-clients`                              | —      | —                   | ✓ si compte technique | —                                 |
| Lire l'historique d'un client API | `GET /administration/v1/api-clients/:clientId/changes`            | —      | —                   | ✓ si compte technique | —                                 |
| Créer un client API               | `POST /administration/v1/api-clients`                             | —      | —                   | ✓ si compte technique | —                                 |
| Modifier un client API            | `PUT /administration/v1/api-clients/:clientId`                    | —      | —                   | ✓ si compte technique | —                                 |
| Lancer la rotation d'un secret    | `POST /administration/v1/api-clients/:clientId/secret-rotation`   | —      | —                   | ✓ si compte technique | —                                 |
| Clore la rotation d'un secret     | `DELETE /administration/v1/api-clients/:clientId/secret-rotation` | —      | —                   | ✓ si compte technique | —                                 |
| Révoquer un client API            | `PUT /administration/v1/api-clients/:clientId/revocation`         | —      | —                   | ✓ si compte technique | —                                 |
| Lire le journal des actions       | `GET /action-logs/v1`                                             | —      | —                   | ✓                     | —                                 |
| Voir les filtres du journal       | `GET /action-logs/v1/filters`                                     | —      | —                   | ✓                     | —                                 |

Le droit d'administrateur ne se donne qu'à une personne du Secrétariat général. Seul un compte technique peut en rendre un autre technique, et gérer les clients API.

## Accès sans utilisateur

Ces endpoints ne passent par aucun rôle. Ils sont publics ou réservés à d'autres systèmes.

| Accès                                     | Endpoint                                                              | Qui                       | Raison                                                    |
| ----------------------------------------- | --------------------------------------------------------------------- | ------------------------- | --------------------------------------------------------- |
| Se connecter                              | `POST /auth/v2/login`                                                 | public                    | Connexion par e-mail et mot de passe                      |
| Lister les fournisseurs OpenID            | `GET /auth/v2/openid/providers`                                       | public                    | Connexion OpenID                                          |
| Préparer une connexion OpenID             | `POST /auth/v2/openid/:provider/requests`                             | public                    | Connexion OpenID                                          |
| Retour du fournisseur OpenID              | `GET /auth/v2/openid/:provider/callback`                              | public                    | Connexion OpenID                                          |
| Obtenir un jeton de client API            | `POST /public/v1/auth`                                                | public                    | Jeton de 15 minutes contre un identifiant et un secret    |
| Identifier un magistrat actif             | `POST /public/v1/magistrats/identification`                           | client API                | Site du CSM, première connexion d'un magistrat            |
| Relire le statut d'un magistrat           | `GET /public/v1/magistrats/:magistratId/status`                       | client API                | Site du CSM, une fois par jour au plus pour un magistrat  |
| Lire les appels publiés                   | `GET /public/v1/calls-for-applications`                               | client API                | Site du CSM, toutes les 5 minutes                         |
| Télécharger un document d'un appel publié | `GET /public/v1/calls-for-applications/:callId/documents/:documentId` | client API                | Site du CSM, quand le `updatedAt` du document change      |
| Envoyer une candidature                   | `PUT /public/v1/applications/:applicationId`                          | client API                | Site du CSM, à chaque dépôt, modification ou retrait      |
| Envoyer une pièce jointe                  | `PUT /public/v1/attachments/:attachmentId`                            | client API                | Site du CSM, avant la candidature qui la cite             |
| Importer une archive Lolfi                | `POST /ingest/v1/lolfi`                                               | machine ou Administrateur | Dépôt automatique des archives Lolfi, ou import à la main |

### Hors spécification OpenAPI

Ces endpoints n'apparaissent pas dans la spécification OpenAPI : aucun test ne les vérifie.

| Accès                    | Endpoint                 | Qui                                |
| ------------------------ | ------------------------ | ---------------------------------- |
| Créer un compte          | `POST /auth/v2/register` | public, en développement seulement |
| État de santé            | `GET /_health`           | public                             |
| Icône                    | `GET /favicon.ico`       | public                             |
| Envoyer une alerte Tchap | `POST /tchap/alerts`     | machine                            |
