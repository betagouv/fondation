# Droits par rôle

Ce document liste ce que chaque rôle peut voir et faire dans Fondation : les vues du client, les actions de l'API et les accès sans utilisateur. Le préfixe `/api` des endpoints est omis.

Trois tests le comparent au code à chaque pull request. Une ligne manquante, en trop ou fausse les fait échouer.

- Deux tests vérifient les colonnes Membre et Secrétariat général. Une case `✓ si ...` compte comme `✓`, sauf `✓ si siège ou commun` qui est vérifiée telle quelle. Les autres conditions relèvent des tests du domaine
- Le troisième vérifie la colonne Journal avec les `@LogAction` des contrôleurs

La colonne Journal dit ce que l'action écrit dans le journal des actions, que lisent les administrateurs. Un `-` veut dire qu'elle n'y écrit rien. Un `+` sépare deux lignes possibles. Toute nouvelle action doit donc choisir si elle entre dans le journal.

Seule la connexion (`POST /auth/v2/login` et le retour OpenID) manque dans cette colonne. Le service d'authentification l'écrit dans le journal sous le nom "Connexion".

## Lecture

**Rôles**

- **Membre** : du siège, du parquet ou commun. Les deux premiers ne voient que les sessions de leur formation. Le Membre commun voit les deux
- **Secrétariat général**
- **Administrateur** : personne du Secrétariat général avec le droit d'administrateur. Elle passe toutes les gardes de rôle (API et client) et peut se connecter à la place d'un autre utilisateur. Le domaine lui refuse ce qu'il refuse au Secrétariat général

**Cases**

- `✓` : autorisé
- `-` : refusé
- `✓ si ...` : autorisé sous condition. Les conditions viennent de cette liste :
  - _sa formation_ : la session appartient à la formation du Membre
  - _siège ou commun_ : le Membre est du siège ou commun. Le CSM ne propose aucun magistrat du parquet
  - _affectation publiée_ : le Membre ne voit que la dernière affectation publiée
  - _rapporteur du dossier_ : le Membre est rapporteur du dossier dans l'affectation publiée
  - _session non archivée_ : la session n'est pas archivée
  - _auteur de la synthèse_ : l'utilisateur a rédigé la synthèse le premier
  - _lecteur de la synthèse_ : l'utilisateur en est l'auteur ou un lecteur. Tout le Secrétariat général la lit tant qu'elle n'a pas d'auteur
  - _ses propres données_ : l'utilisateur de l'URL est celui qui est connecté
  - _appel non publié_ : l'appel à candidatures n'est pas encore publié. Seul l'Administrateur le modifie ou le supprime une fois publié
  - _appel sans candidature_ : l'appel n'a reçu aucune candidature du site du CSM, même retirée depuis. Personne ne le supprime après sa première candidature
  - _comptes actifs_ : la liste ne montre que les comptes actifs. Les comptes désactivés sont réservés à l'Administrateur
  - _page de l'espace membre_ : la page d'aide demandée est celle de l'espace membre
  - _nouveauté des membres_ : la nouveauté s'adresse aux membres
  - _compte technique_ : l'Administrateur est un compte technique

## Vues

Après la connexion, un Membre arrive sur `/transparences` et le Secrétariat général sur `/secretariat-general`. Aucun des deux n'ouvre les URL de l'espace de l'autre. Les URL qui ne font que rediriger ne figurent pas ici.

### Pages publiques

| URL              | Vue                         | Membre | Secrétariat général | Administrateur |
| ---------------- | --------------------------- | ------ | ------------------- | -------------- |
| `/`              | Connexion                   | ✓      | ✓                   | ✓              |
| `/login`         | Connexion                   | ✓      | ✓                   | ✓              |
| `/accessibilite` | Déclaration d'accessibilité | ✓      | ✓                   | ✓              |

### Pages communes

| URL                                                          | Vue                                          | Membre                      | Secrétariat général         | Administrateur              |
| ------------------------------------------------------------ | -------------------------------------------- | --------------------------- | --------------------------- | --------------------------- |
| `/avis`                                                      | Questionnaire de satisfaction                | ✓                           | ✓                           | ✓                           |
| `/aide`                                                      | Centre d'aide de son espace                  | ✓                           | ✓                           | ✓                           |
| `/mon-compte`                                                | Son compte et son mot de passe               | ✓                           | ✓                           | ✓                           |
| `/session/:sessionId/dossier/:propositionId/synthese`        | Synthèse d'un dossier                        | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse |
| `/session/:sessionId/dossier/:propositionId/lolfi-magistrat` | Redirection vers la fiche Lolfi du magistrat | ✓ si sa formation           | ✓                           | ✓                           |

L'Administrateur voit le questionnaire de satisfaction en aperçu. Sa réponse n'est enregistrée qu'en environnement de test.

### Espace membre

Le menu propose Accueil, Archives et Magistrats. L'accueil d'un Membre du siège ou commun propose aussi le pouvoir de proposition du CSM. Un bloc y compte les postes par statut et mène à la veille des postes.

| URL                                                                                                                                 | Vue                                                                                            | Membre                                 | Secrétariat général | Administrateur |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------- | -------------- |
| `/transparences`                                                                                                                    | Accueil : sessions en cours et ses dossiers par état                                           | ✓ si sa formation, affectation publiée | -                   | ✓              |
| `/transparences/archives/sessions`                                                                                                  | Sessions archivées                                                                             | ✓ si sa formation, affectation publiée | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId`                                                     | Session : dossiers et ses rapports                                                             | ✓ si sa formation                      | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/auditions`                                           | Session, onglet Auditions                                                                      | ✓ si sa formation                      | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/pieces-jointes`                                      | Session, onglet Pièces jointes                                                                 | ✓ si sa formation                      | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/rapports/:id`                                                            | Rapport sur un dossier                                                                         | ✓ si rapporteur du dossier             | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/:sessionId/dossiers/:propositionId/observations/:observationId` | Détail d'une observation                                                                       | ✓ si sa formation                      | -                   | ✓              |
| `/magistrats`                                                                                                                       | Recherche de magistrats                                                                        | ✓                                      | -                   | ✓              |
| `/magistrats/:magistratId`                                                                                                          | Fiche d'un magistrat et son historique                                                         | ✓                                      | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes`                                                                    | Veille des postes : les trois tableaux de postes, en lecture seule                             | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cours-d-appel`                                                      | Veille des postes, premiers présidents de cour d'appel, en lecture seule                       | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/tribunaux-judiciaires`                                              | Veille des postes, présidents de tribunaux judiciaires, en lecture seule                       | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cours-d-appel/:juridictionId/vivier`                                | Candidatures en cours pour un premier président de cour d'appel, en lecture seule              | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/tribunaux-judiciaires/:juridictionId/vivier`                        | Candidatures en cours pour un président de tribunal judiciaire, en lecture seule               | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/:fonction`                                        | Veille des postes, magistrats du siège de la Cour de cassation, en lecture seule               | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/:chambre/vivier`            | Candidatures en cours pour une présidence de chambre de la Cour de cassation, en lecture seule | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/:fonction/vivier`                                 | Candidatures en cours pour un poste de la Cour de cassation, en lecture seule                  | ✓ si siège ou commun                   | -                   | ✓              |
| `/transparences/pouvoir-de-proposition-du-csm/veille-des-postes/cour-de-cassation/:fonction/postes-profiles/:posteProfileId/vivier` | Candidatures en cours pour un poste profilé de la Cour de cassation, en lecture seule          | ✓ si siège ou commun                   | -                   | ✓              |

### Espace Secrétariat général

L'accueil propose les deux pouvoirs de proposition et le logo y ramène. Le menu dépend du pouvoir choisi :

- partout : Gérer les membres et Rechercher un magistrat
- pouvoir du garde des Sceaux (GDS) : Gérer une session, Restitutions, Suivi des observations et Archives
- pouvoir du CSM : Veille des postes. Appels à candidatures s'y ajoute hors production

L'Administrateur a en plus :

- un sous-menu Administration
- l'onglet Adresses à rattacher des appels à candidatures
- la création d'une session depuis une extraction Lodam
- le détachement d'une adresse sur la fiche d'un magistrat

| URL                                                                                                             | Vue                                                                          | Membre | Secrétariat général | Administrateur |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------ | ------------------- | -------------- |
| `/secretariat-general`                                                                                          | Accueil : choix du pouvoir de proposition                                    | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes`                                                                    | Veille des postes : les trois tableaux de postes                             | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cours-d-appel`                                                      | Veille des postes, premiers présidents de cour d'appel                       | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/tribunaux-judiciaires`                                              | Veille des postes, présidents de tribunaux judiciaires                       | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cours-d-appel/:juridictionId/vivier`                                | Candidatures en cours pour un premier président de cour d'appel              | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/tribunaux-judiciaires/:juridictionId/vivier`                        | Candidatures en cours pour un président de tribunal judiciaire               | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cour-de-cassation/:fonction`                                        | Veille des postes, magistrats du siège de la Cour de cassation               | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cour-de-cassation/presidents-de-chambre/:chambre/vivier`            | Candidatures en cours pour une présidence de chambre de la Cour de cassation | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cour-de-cassation/:fonction/vivier`                                 | Candidatures en cours pour un poste de la Cour de cassation                  | -      | ✓                   | ✓              |
| `/secretariat-general/csm/veille-des-postes/cour-de-cassation/:fonction/postes-profiles/:posteProfileId/vivier` | Candidatures en cours pour un poste profilé de la Cour de cassation          | -      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature`                                                                 | Appels à candidatures et leurs onglets                                       | -      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/en-cours`                                                        | Appels à candidatures en cours                                               | -      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/passes`                                                          | Appels à candidatures passés                                                 | -      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/adresses-a-rattacher`                                            | Appels à candidatures, onglet Adresses à rattacher                           | -      | -                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/:appelId`                                                        | Fiche d'un appel à candidatures                                              | -      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/:appelId/document`                                               | Document d'un appel à candidatures                                           | -      | ✓                   | ✓              |
| `/secretariat-general/csm/appels-a-candidature/:appelId/document/texte`                                         | Texte du document d'un appel à candidatures                                  | -      | ✓                   | ✓              |
| `/secretariat-general/csm/processus-de-selection`                                                               | Processus de sélection (à venir)                                             | -      | ✓                   | ✓              |
| `/secretariat-general/gds/sessions`                                                                             | Gérer les sessions                                                           | -      | ✓                   | ✓              |
| `/secretariat-general/gds/archives/sessions`                                                                    | Sessions archivées                                                           | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId`                                                                   | Session, onglet Propositions : dossiers, affectation, décisions              | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/observations`                                                      | Session, onglet Observations                                                 | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/auditions`                                                         | Session, onglet Auditions                                                    | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/evaluations-manquantes`                                            | Session, onglet Évaluations manquantes                                       | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/documents`                                                         | Session, onglet Documents : ordres du jour, procès-verbaux                   | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/pieces-jointes`                                                    | Session, onglet Pièces jointes                                               | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/commentaire`                                                       | Commentaire de session                                                       | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/dossiers/:propositionId/observations/:observationId`               | Détail d'une observation                                                     | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour`                                                | Nouvel ordre du jour                                                         | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/metadonnees`                     | Ordre du jour : métadonnées                                                  | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/dossiers`                        | Ordre du jour : dossiers                                                     | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/validation`                      | Ordre du jour : aperçu et validation                                         | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/validation/edition`              | Ordre du jour : retouche du document                                         | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv`                                                           | Nouveau procès-verbal                                                        | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv/:procesVerbalId`                                           | Procès-verbal : saisie                                                       | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv/:procesVerbalId/validation`                                | Procès-verbal : aperçu et validation                                         | -      | ✓                   | ✓              |
| `/secretariat-general/gds/session/:sessionId/docs/pv/:procesVerbalId/validation/edition`                        | Procès-verbal : retouche du document                                         | -      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/ordres-du-jour`                                                          | Restitutions, onglet Ordres du jour                                          | -      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/a-restituer`                                                             | Restitutions, onglet À restituer                                             | -      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/restituees`                                                              | Restitutions, onglet Restituées                                              | -      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/nouvelle-notice`                                                         | Nouvelle notice de restitution                                               | -      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/:noticeDeRestitutionId`                                                  | Notice de restitution : saisie                                               | -      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/:noticeDeRestitutionId/validation`                                       | Notice : aperçu et validation                                                | -      | ✓                   | ✓              |
| `/secretariat-general/gds/restitutions/:noticeDeRestitutionId/validation/edition`                               | Notice : retouche du document                                                | -      | ✓                   | ✓              |
| `/secretariat-general/gds/suivi-des-observations`                                                               | Suivi des observations : les onglets Siège et Parquet                        | -      | ✓                   | ✓              |
| `/secretariat-general/gds/suivi-des-observations/siege`                                                         | Suivi des observations : celles qui ont une suite (onglet Siège)             | -      | ✓                   | ✓              |
| `/secretariat-general/gds/suivi-des-observations/parquet`                                                       | Suivi des observations : celles qui ont une suite (onglet Parquet)           | -      | ✓                   | ✓              |
| `/secretariat-general/magistrats`                                                                               | Recherche de magistrats                                                      | -      | ✓                   | ✓              |
| `/secretariat-general/magistrats/:magistratId`                                                                  | Fiche d'un magistrat, avec ses numéros de téléphone                          | -      | ✓                   | ✓              |
| `/secretariat-general/membres`                                                                                  | Liste des membres                                                            | -      | ✓                   | ✓              |
| `/secretariat-general/membres/:userId`                                                                          | Fiche d'un membre : titre, juridictions exclues                              | -      | ✓                   | ✓              |

### Espace administration

| URL                           | Vue                                                                                                                                  | Membre | Secrétariat général | Administrateur        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------ | ------------------- | --------------------- |
| `/admin/lolfi`                | Import d'une archive Lolfi                                                                                                           | -      | -                   | ✓                     |
| `/admin/ingestions`           | Liste des traitements en arrière-plan                                                                                                | -      | -                   | ✓                     |
| `/admin/ingestions/:jobId`    | Détail d'un traitement                                                                                                               | -      | -                   | ✓                     |
| `/admin/avis`                 | Export des réponses au questionnaire                                                                                                 | -      | -                   | ✓                     |
| `/admin/retours/:status`      | Retours d'un statut (nouveaux, pris en compte, traités ou écartés) et suivi de ce statut                                             | -      | -                   | ✓                     |
| `/admin/aide`                 | Édition des pages d'aide                                                                                                             | -      | -                   | ✓                     |
| `/admin/utilisateurs`         | Liste des utilisateurs                                                                                                               | -      | -                   | ✓                     |
| `/admin/utilisateurs/:userId` | Fiche d'un utilisateur : nom, prénom, e-mail, mot de passe, rôle, titre, droit d'administrateur, désactivation, connexion à sa place | -      | -                   | ✓                     |
| `/admin/clients-api`          | Clients API : création, modification, rotation du secret, révocation, historique                                                     | -      | -                   | ✓ si compte technique |
| `/admin/journal`              | Journal des actions : qui a fait quoi, quand et sur quoi                                                                             | -      | -                   | ✓                     |

## Actions de l'API

### Connexion et compte

| Action                                         | Endpoint                                     | Membre                   | Secrétariat général      | Administrateur           | Journal                                                           |
| ---------------------------------------------- | -------------------------------------------- | ------------------------ | ------------------------ | ------------------------ | ----------------------------------------------------------------- |
| Savoir qui est connecté                        | `GET /auth/v2/introspect`                    | ✓                        | ✓                        | ✓                        | -                                                                 |
| Se déconnecter                                 | `POST /auth/v2/logout`                       | ✓                        | ✓                        | ✓                        | Déconnexion + Fin d'une connexion en tant qu'un autre utilisateur |
| Changer son mot de passe                       | `PUT /auth/v2/password`                      | ✓                        | ✓                        | ✓                        | Modification du mot de passe                                      |
| Se connecter à la place d'un utilisateur       | `POST /auth/v2/users/:userId/impersonations` | -                        | -                        | ✓                        | Début d'une connexion en tant qu'un autre utilisateur             |
| Répondre au questionnaire de satisfaction      | `POST /surveys/v1/answer`                    | ✓                        | ✓                        | -                        | -                                                                 |
| Voir sa dernière réponse au questionnaire      | `GET /surveys/v1/mine`                       | ✓ si ses propres données | ✓ si ses propres données | ✓ si ses propres données | -                                                                 |
| Exporter les réponses au questionnaire (Excel) | `GET /surveys/v1/answers.xlsx`               | -                        | -                        | ✓                        | -                                                                 |
| Envoyer un retour                              | `POST /feedbacks/v1`                         | ✓                        | ✓                        | ✓                        | -                                                                 |
| Lister les retours                             | `GET /feedbacks/v1`                          | -                        | -                        | ✓                        | -                                                                 |
| Changer le statut d'un retour                  | `PUT /feedbacks/v1/:feedbackId/status`       | -                        | -                        | ✓                        | -                                                                 |
| Télécharger un fichier par son lien temporaire | `GET /files/v1/:fileUrlId`                   | ✓                        | ✓                        | ✓                        | -                                                                 |

Quiconque détient un lien de téléchargement temporaire télécharge le fichier.

Connecté à la place d'un utilisateur, l'Administrateur :

- n'enregistre ni réponse au questionnaire ni changement de mot de passe
- envoie ses retours à son propre nom
- ne voit ni ne modifie ses notes, ses commentaires d'observation et les synthèses partagées avec lui
- lit son rapport sans le modifier ni en ouvrir les pièces jointes

Cette connexion ne vaut que pour l'onglet ouvert pour elle et ceux ouverts depuis lui.

### Sessions

| Action                                                  | Endpoint                                                         | Membre                                                                            | Secrétariat général      | Administrateur           | Journal                                         |
| ------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------ | ------------------------ | ----------------------------------------------- |
| Lister ses sessions en cours                            | `GET /membres/v1/:userId/sessions/transparence/garde-des-sceaux` | ✓ si ses propres données, sa formation, affectation publiée, session non archivée | ✓ si ses propres données | ✓ si ses propres données | -                                               |
| Lister les sessions archivées                           | `GET /archived-sessions/v1`                                      | ✓ si sa formation, affectation publiée                                            | ✓                        | ✓                        | -                                               |
| Lister les sessions (gestion)                           | `GET /sessions/v2/garde-des-sceaux`                              | -                                                                                 | ✓                        | ✓                        | -                                               |
| Compter les nouvelles sessions                          | `GET /sessions/v2/new/count`                                     | -                                                                                 | ✓                        | ✓                        | -                                               |
| Voir le détail d'une session                            | `GET /sessions/v2/:sessionId`                                    | ✓ si sa formation                                                                 | ✓                        | ✓                        | -                                               |
| Créer une session à partir d'un fichier Lodam           | `POST /sessions/v2/lodam`                                        | -                                                                                 | -                        | ✓                        | -                                               |
| Modifier une session                                    | `PUT /sessions/v2/:sessionId`                                    | -                                                                                 | ✓                        | ✓                        | Modification des métadonnées d'une session      |
| Valider une session                                     | `POST /sessions/v2/:sessionId/validation`                        | -                                                                                 | ✓                        | ✓                        | Validation des données d'une nouvelle session   |
| Archiver une session                                    | `POST /sessions/v2/:sessionId/archive`                           | -                                                                                 | ✓                        | ✓                        | Archivage d'une session                         |
| Supprimer une session                                   | `DELETE /sessions/v2/:sessionId`                                 | -                                                                                 | ✓                        | ✓                        | Suppression d'une session                       |
| Lire le commentaire de session                          | `GET /sessions/v2/:sessionId/comment`                            | -                                                                                 | ✓                        | ✓                        | -                                               |
| Écrire le commentaire de session                        | `PUT /sessions/v2/:sessionId/comment`                            | -                                                                                 | ✓                        | ✓                        | Dernière modification du commentaire de session |
| Lister les pièces jointes de la session                 | `GET /sessions/v2/:sessionId/attachments`                        | ✓ si sa formation                                                                 | ✓                        | ✓                        | -                                               |
| Télécharger une pièce jointe de la session              | `GET /sessions/v2/:sessionId/attachments/:fileId`                | ✓ si sa formation                                                                 | ✓                        | ✓                        | -                                               |
| Ajouter des pièces jointes à la session                 | `PUT /sessions/v2/:sessionId/multiattachments`                   | -                                                                                 | ✓                        | ✓                        | -                                               |
| Retirer une pièce jointe de la session                  | `DELETE /sessions/v2/:sessionId/attachments/:fileId`             | -                                                                                 | ✓                        | ✓                        | -                                               |
| Renommer une pièce jointe de la session                 | `PATCH /sessions/v2/:sessionId/attachments/:fileId`              | -                                                                                 | ✓                        | ✓                        | -                                               |
| Lister les pièces jointes des observations              | `GET /sessions/v2/:sessionId/observations/attachments`           | -                                                                                 | ✓                        | ✓                        | -                                               |
| Lister les observations de la session                   | `GET /sessions/v2/:sessionId/observations`                       | -                                                                                 | ✓                        | ✓                        | -                                               |
| Compter les observations de la session                  | `GET /sessions/v2/:sessionId/observations/count`                 | -                                                                                 | ✓                        | ✓                        | -                                               |
| Lister les propositions déjà observées par un observant | `GET /sessions/v2/:sessionId/observations/observed-propositions` | -                                                                                 | ✓                        | ✓                        | -                                               |
| Ajouter une observation à des propositions              | `POST /sessions/v2/:sessionId/observations`                      | -                                                                                 | ✓                        | ✓                        | Ajout d'une observation                         |
| Donner une suite à plusieurs observations               | `PUT /sessions/v2/:sessionId/observations/follow-up`             | -                                                                                 | ✓                        | ✓                        | Modification d'une observation                  |

Le Secrétariat général n'a pas de sessions en cours à lui : la liste lui revient vide.

Un Membre lit le détail d'une session sans la date de présentation DSJ ni la date de prise de poste.

### Dossiers

| Action                                            | Endpoint                                                                                                     | Membre                                                       | Secrétariat général | Administrateur | Journal                                        |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ------------------- | -------------- | ---------------------------------------------- |
| Lister les dossiers d'une session                 | `GET /sessions/v2/:sessionId/propositions`                                                                   | ✓ si sa formation, affectation publiée                       | ✓                   | ✓              | -                                              |
| Voir un dossier                                   | `GET /sessions/v2/:sessionId/propositions/:propositionId`                                                    | ✓ si sa formation, affectation publiée                       | ✓                   | ✓              | -                                              |
| Exporter les dossiers (Excel)                     | `GET /sessions/v2/:sessionId/propositions.xlsx`                                                              | -                                                            | ✓                   | ✓              | -                                              |
| Compter les dossiers par statut                   | `GET /sessions/v2/:sessionId/propositions/status-counts`                                                     | -                                                            | ✓                   | ✓              | -                                              |
| Lister les pièces jointes d'un dossier            | `GET /sessions/v2/:sessionId/propositions/:propositionId/attachments`                                        | ✓ si sa formation                                            | ✓                   | ✓              | -                                              |
| Télécharger une pièce jointe d'un dossier         | `GET /sessions/v2/:sessionId/propositions/:propositionId/attachments/:fileId`                                | ✓ si sa formation                                            | ✓                   | ✓              | -                                              |
| Ajouter des pièces jointes à un dossier           | `PUT /sessions/v2/:sessionId/propositions/:propositionId/attachments`                                        | -                                                            | ✓                   | ✓              | -                                              |
| Retirer une pièce jointe d'un dossier             | `DELETE /sessions/v2/:sessionId/propositions/:propositionId/attachments/:fileId`                             | -                                                            | ✓                   | ✓              | -                                              |
| Renommer une pièce jointe d'un dossier            | `PATCH /sessions/v2/:sessionId/propositions/:propositionId/attachments/:fileId`                              | -                                                            | ✓                   | ✓              | -                                              |
| Obtenir le lien Lolfi du magistrat proposé        | `GET /sessions/v2/:sessionId/propositions/:propositionId/lolfi-url`                                          | ✓ si sa formation                                            | ✓                   | ✓              | -                                              |
| Commenter un dossier                              | `PATCH /sessions/v2/:sessionId/propositions/:propositionId/comment`                                          | -                                                            | ✓                   | ✓              | Renseignement ou modification du complément SG |
| Masquer l'alerte d'un dossier                     | `DELETE /sessions/v2/:sessionId/propositions/:propositionId/alert`                                           | -                                                            | ✓                   | ✓              | -                                              |
| Modifier les priorités des dossiers               | `PUT /sessions/v2/:sessionId/propositions/priorites`                                                         | -                                                            | ✓                   | ✓              | -                                              |
| Saisir la décision sur un dossier                 | `PUT /sessions/v2/:sessionId/propositions/:propositionId/issue`                                              | -                                                            | ✓                   | ✓              | Renseignement ou modification d'une issue      |
| Saisir la décision sur plusieurs dossiers         | `PUT /sessions/v2/:sessionId/propositions/issue`                                                             | -                                                            | ✓                   | ✓              | Renseignement ou modification d'une issue      |
| Signaler une évaluation manquante                 | `PUT /sessions/v2/:sessionId/propositions/:propositionId/missing-evaluation`                                 | -                                                            | ✓                   | ✓              | -                                              |
| Commenter une évaluation manquante                | `PATCH /sessions/v2/:sessionId/propositions/:propositionId/missing-evaluation/comment`                       | -                                                            | ✓                   | ✓              | -                                              |
| Saisir les membres déportés d'un dossier          | `PUT /sessions/v2/:sessionId/propositions/:propositionId/membres-deportes`                                   | -                                                            | ✓                   | ✓              | -                                              |
| Saisir les membres déportés de plusieurs dossiers | `PUT /sessions/v2/:sessionId/propositions/membres-deportes`                                                  | -                                                            | ✓                   | ✓              | -                                              |
| Exporter les évaluations manquantes (Excel)       | `GET /sessions/v2/:sessionId/propositions/missing-evaluations.xlsx`                                          | -                                                            | ✓                   | ✓              | -                                              |
| Écrire son mémo personnel sur un dossier          | `PUT /membres/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/propositions/:propositionId/memo` | ✓ si ses propres données, sa formation, session non archivée | -                   | -              | -                                              |

Un Membre ne voit pas le commentaire de décision d'un dossier. Un rapporteur du dossier n'a pas de mémo puisqu'il rédige le rapport. Un Membre déporté garde l'accès à tout le dossier sans pouvoir y être affecté comme rapporteur.

### Affectation

| Action                             | Endpoint                                                                              | Membre                                 | Secrétariat général | Administrateur | Journal                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------- | ------------------- | -------------- | ------------------------------------------------------- |
| Lister les rapporteurs affectés    | `GET /sessions/v2/:sessionId/propositions/rapporteurs/versions/last/membres`          | ✓ si sa formation, affectation publiée | ✓                   | ✓              | -                                                       |
| Affecter des rapporteurs           | `POST /sessions/v2/:sessionId/propositions/rapporteurs`                               | -                                      | ✓                   | ✓              | Affectation ou changement d'affectation d'un rapporteur |
| Affecter automatiquement           | `POST /sessions/v2/:sessionId/auto-affectation`                                       | -                                      | ✓                   | ✓              | Affectation automatique des rapporteurs                 |
| Publier l'affectation              | `POST /sessions/v2/:sessionId/propositions/rapporteurs/versions`                      | -                                      | ✓                   | ✓              | Publication aux membres                                 |
| Voir l'historique de l'affectation | `GET /sessions/v2/:sessionId/propositions/rapporteurs/versions/history`               | -                                      | ✓                   | ✓              | -                                                       |
| Compter les dossiers non affectés  | `GET /sessions/v2/:sessionId/propositions/rapporteurs/versions/last/unaffected-count` | -                                      | ✓                   | ✓              | -                                                       |

### Rapports

| Action                              | Endpoint                                                                                                         | Membre                                           | Secrétariat général      | Administrateur           | Journal                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------ | ------------------------ | ----------------------------------------------------------------------------------------- |
| Lister ses rapports d'une session   | `GET /membres/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/rapports`                             | ✓ si ses propres données, sa formation           | ✓ si ses propres données | ✓ si ses propres données | -                                                                                         |
| Trouver son rapport sur un dossier  | `GET /membres/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/propositions/:propositionId/rapports` | ✓ si ses propres données                         | ✓ si ses propres données | ✓ si ses propres données | -                                                                                         |
| Lire un rapport                     | `GET /rapports/v2/:rapportId`                                                                                    | ✓ si rapporteur du dossier                       | ✓                        | ✓                        | -                                                                                         |
| Rédiger un rapport                  | `PATCH /rapports/v2/:rapportId`                                                                                  | ✓ si rapporteur du dossier, session non archivée | -                        | -                        | Dernière modification d'un rapport + Renseignement ou modification du statut d'un rapport |
| Joindre des fichiers au rapport     | `POST /rapports/v2/:rapportId/files`                                                                             | ✓ si rapporteur du dossier, session non archivée | -                        | -                        | Dernière modification d'un rapport                                                        |
| Retirer une pièce jointe du rapport | `DELETE /rapports/v2/:rapportId/files/:fileId`                                                                   | ✓ si rapporteur du dossier, session non archivée | -                        | -                        | Dernière modification d'un rapport                                                        |
| Coller des captures dans le rapport | `POST /rapports/v2/:rapportId/screenshots`                                                                       | ✓ si rapporteur du dossier, session non archivée | -                        | -                        | Dernière modification d'un rapport                                                        |
| Ouvrir une pièce jointe du rapport  | `GET /rapports/v2/:rapportId/files/:fileId/url`                                                                  | ✓ si rapporteur du dossier                       | -                        | -                        | -                                                                                         |

### Synthèses

| Action                                      | Endpoint                                                                                   | Membre                      | Secrétariat général         | Administrateur              | Journal |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------- | --------------------------- | --------------------------- | ------- |
| Lire une synthèse                           | `GET /sessions/v2/:sessionId/propositions/:propositionId/synthese`                         | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | -       |
| Télécharger une pièce jointe de la synthèse | `GET /sessions/v2/:sessionId/propositions/:propositionId/synthese/attachments/:fileId/url` | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | ✓ si lecteur de la synthèse | -       |
| Créer une synthèse                          | `POST /sessions/v2/:sessionId/propositions/:propositionId/synthese`                        | -                           | ✓                           | ✓                           | -       |
| Rédiger une synthèse                        | `PUT /sessions/v2/:sessionId/propositions/:propositionId/synthese/content`                 | -                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | -       |
| Coller des captures dans la synthèse        | `POST /sessions/v2/:sessionId/propositions/:propositionId/synthese/screenshots`            | -                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | -       |
| Joindre des fichiers à la synthèse          | `POST /sessions/v2/:sessionId/propositions/:propositionId/synthese/attachments`            | -                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | -       |
| Retirer des fichiers de la synthèse         | `DELETE /sessions/v2/:sessionId/propositions/:propositionId/synthese/attachments`          | -                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | -       |
| Renommer un fichier de la synthèse          | `PATCH /sessions/v2/:sessionId/propositions/:propositionId/synthese/attachments/:fileId`   | -                           | ✓ si auteur de la synthèse  | ✓ si auteur de la synthèse  | -       |
| Rechercher des lecteurs possibles           | `GET /sessions/v2/:sessionId/propositions/:propositionId/synthese/readers`                 | -                           | ✓                           | ✓                           | -       |
| Choisir les lecteurs                        | `PUT /sessions/v2/:sessionId/propositions/:propositionId/synthese/readers`                 | -                           | ✓                           | ✓                           | -       |

### Observations

| Action                                        | Endpoint                                                                                                           | Membre                                           | Secrétariat général          | Administrateur | Journal                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ---------------------------- | -------------- | ------------------------------------------------------- |
| Lister les observations d'un dossier          | `GET /sessions/v2/:sessionId/propositions/:propositionId/observations`                                             | ✓ si sa formation                                | ✓                            | ✓              | -                                                       |
| Voir une observation                          | `GET /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId`                              | ✓ si sa formation                                | ✓                            | ✓              | -                                                       |
| Télécharger une pièce d'une observation       | `GET /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId/attachments/:fileId/url`      | ✓ si sa formation                                | ✓                            | ✓              | -                                                       |
| Voir la suite antérieure du magistrat proposé | `GET /sessions/v2/:sessionId/propositions/:propositionId/prior-follow-ups`                                         | ✓ si sa formation                                | ✓                            | ✓              | -                                                       |
| Commenter une observation                     | `PUT /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId/membre-comments`              | ✓ si rapporteur du dossier, session non archivée | -                            | -              | -                                                       |
| Coller des captures dans son commentaire      | `POST /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId/membre-comments/screenshots` | ✓ si rapporteur du dossier, session non archivée | -                            | -              | -                                                       |
| Enregistrer une observation                   | `POST /sessions/v2/:sessionId/propositions/:propositionId/observations`                                            | -                                                | ✓                            | ✓              | Ajout d'une observation                                 |
| Modifier une observation                      | `PATCH /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId`                            | -                                                | ✓                            | ✓              | Modification d'une observation                          |
| Supprimer une observation                     | `DELETE /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId`                           | -                                                | ✓                            | ✓              | Suppression d'une observation                           |
| Renommer une pièce d'une observation          | `PATCH /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId/attachments/:fileId`        | -                                                | ✓                            | ✓              | Modification d'une observation                          |
| Donner une suite à une observation            | `PUT /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId/follow-up`                    | -                                                | ✓                            | ✓              | Modification d'une observation                          |
| Programmer l'audition d'un observant          | `PUT /sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId/audition/schedule`            | -                                                | ✓                            | ✓              | Renseignement ou modification de la date d'une audition |
| Lister les observations qui ont une suite     | `GET /observations/v1`                                                                                             | -                                                | ✓                            | ✓              | -                                                       |
| Exporter les observations qui ont une suite   | `GET /observations/v1/export.xlsx`                                                                                 | -                                                | ✓                            | ✓              | -                                                       |
| Lister les années de leurs sessions           | `GET /observations/v1/session-years`                                                                               | -                                                | ✓                            | ✓              | -                                                       |
| Suivre un bloc d'observations                 | `PUT /sessions/v2/:sessionId/observation-blocks/:magistratId/tracking`                                             | -                                                | ✓, session archivée comprise | ✓              | -                                                       |

Dans le détail d'une observation, un Membre ne voit que son propre commentaire.

### Auditions

| Action                                       | Endpoint                                                                    | Membre            | Secrétariat général | Administrateur | Journal                                                 |
| -------------------------------------------- | --------------------------------------------------------------------------- | ----------------- | ------------------- | -------------- | ------------------------------------------------------- |
| Lister les auditions d'une session           | `GET /sessions/v2/:sessionId/auditions`                                     | ✓ si sa formation | ✓                   | ✓              | -                                                       |
| Compter les auditions                        | `GET /sessions/v2/:sessionId/auditions/counts`                              | ✓ si sa formation | ✓                   | ✓              | -                                                       |
| Exporter les auditions (Excel)               | `GET /sessions/v2/:sessionId/auditions.xlsx`                                | -                 | ✓                   | ✓              | -                                                       |
| Publier les auditions                        | `POST /sessions/v2/:sessionId/auditions/publications`                       | -                 | ✓                   | ✓              | Publication du tableau des auditions                    |
| Voir la dernière publication des auditions   | `GET /sessions/v2/:sessionId/auditions/publications/last`                   | -                 | ✓                   | ✓              | -                                                       |
| Demander l'audition d'un candidat            | `PUT /sessions/v2/:sessionId/propositions/:propositionId/audition/request`  | -                 | ✓                   | ✓              | Ajout d'une audition                                    |
| Programmer l'audition d'un candidat          | `PUT /sessions/v2/:sessionId/propositions/:propositionId/audition/schedule` | -                 | ✓                   | ✓              | Renseignement ou modification de la date d'une audition |
| Voir l'historique des auditions d'un dossier | `GET /sessions/v2/:sessionId/propositions/:propositionId/audition/history`  | -                 | ✓                   | ✓              | -                                                       |

Un Membre ne voit les auditions qu'une fois publiées et sans les coordonnées des candidats.

### Magistrats

| Action                               | Endpoint                                                          | Membre | Secrétariat général | Administrateur | Journal |
| ------------------------------------ | ----------------------------------------------------------------- | ------ | ------------------- | -------------- | ------- |
| Rechercher un magistrat              | `GET /magistrats/v1`                                              | ✓      | ✓                   | ✓              | -       |
| Voir la fiche d'un magistrat         | `GET /magistrats/v1/:magistratId`                                 | ✓      | ✓                   | ✓              | -       |
| Voir les dossiers d'un magistrat     | `GET /magistrats/v1/:magistratId/propositions`                    | ✓      | ✓                   | ✓              | -       |
| Voir les observations d'un magistrat | `GET /magistrats/v1/:magistratId/observations`                    | ✓      | ✓                   | ✓              | -       |
| Lister les numéros de téléphone      | `GET /magistrats/v1/:magistratId/phone-numbers`                   | -      | ✓                   | ✓              | -       |
| Ajouter un numéro de téléphone       | `POST /magistrats/v1/:magistratId/phone-numbers`                  | -      | ✓                   | ✓              | -       |
| Modifier un numéro de téléphone      | `PATCH /magistrats/v1/:magistratId/phone-numbers/:phoneNumberId`  | -      | ✓                   | ✓              | -       |
| Supprimer un numéro de téléphone     | `DELETE /magistrats/v1/:magistratId/phone-numbers/:phoneNumberId` | -      | ✓                   | ✓              | -       |
| Lister les adresses email            | `GET /magistrats/v1/:magistratId/emails`                          | -      | ✓                   | ✓              | -       |
| Détacher une adresse                 | `DELETE /magistrats/v1/:magistratId/emails/:attachedEmailId`      | -      | -                   | ✓              | -       |
| Lister les adresses à rattacher      | `GET /magistrats/v1/unrecognised-emails`                          | -      | -                   | ✓              | -       |
| Rattacher une adresse                | `POST /magistrats/v1/unrecognised-emails/:id/attachment`          | -      | -                   | ✓              | -       |
| Écarter une adresse                  | `DELETE /magistrats/v1/unrecognised-emails/:id`                   | -      | -                   | ✓              | -       |

Dans les dossiers d'un magistrat, un Membre ne voit que l'affectation et les auditions publiées.

### Membres

| Action                                                | Endpoint                                        | Membre | Secrétariat général | Administrateur | Journal |
| ----------------------------------------------------- | ----------------------------------------------- | ------ | ------------------- | -------------- | ------- |
| Lister les membres                                    | `GET /membres/v1`                               | -      | ✓ si comptes actifs | ✓              | -       |
| Voir un membre                                        | `GET /membres/v1/:userId`                       | -      | ✓                   | ✓              | -       |
| Modifier le titre affiché d'un membre                 | `PUT /membres/v1/:userId/titre`                 | -      | ✓                   | ✓              | -       |
| Modifier le titre déport d'un membre                  | `PUT /membres/v1/:userId/titre-de-deport`       | -      | ✓                   | ✓              | -       |
| Exclure des juridictions de l'affectation d'un membre | `PUT /membres/v1/:userId/excluded-juridictions` | -      | ✓                   | ✓              | -       |
| Exclure des magistrats de l'affectation d'un membre   | `PUT /membres/v1/:userId/excluded-magistrats`   | -      | ✓                   | ✓              | -       |
| Rechercher une juridiction                            | `GET /juridictions/v1`                          | -      | ✓                   | ✓              | -       |

### Veille des postes

| Action                                                       | Endpoint                                                                              | Membre               | Secrétariat général | Administrateur | Journal |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- | -------------------- | ------------------- | -------------- | ------- |
| Lister les cours d'appel et leur premier président           | `GET /veille-des-postes/v1/cours-d-appel`                                             | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Lister les magistrats du siège de la Cour de cassation       | `GET /veille-des-postes/v1/cour-de-cassation`                                         | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Lister les tribunaux judiciaires et leur président           | `GET /veille-des-postes/v1/tribunaux-judiciaires`                                     | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Voir les candidatures à un poste de la Cour de cassation     | `GET /veille-des-postes/v1/cour-de-cassation/:fonction/candidatures`                  | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Voir les candidatures au poste de chef de juridiction        | `GET /veille-des-postes/v1/juridictions/:juridictionId/candidatures`                  | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Exporter les candidatures à un poste de la Cour de cassation | `GET /veille-des-postes/v1/cour-de-cassation/:fonction/candidatures.xlsx`             | -                    | ✓                   | ✓              | -       |
| Exporter les candidatures au poste de chef de juridiction    | `GET /veille-des-postes/v1/juridictions/:juridictionId/candidatures.xlsx`             | -                    | ✓                   | ✓              | -       |
| Voir le commentaire d'une juridiction                        | `GET /veille-des-postes/v1/juridictions/:juridictionId/commentaire`                   | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Écrire le commentaire d'une juridiction                      | `PUT /veille-des-postes/v1/juridictions/:juridictionId/commentaire`                   | -                    | ✓                   | ✓              | -       |
| Voir le commentaire d'un poste                               | `GET /veille-des-postes/v1/magistrats/:magistratId/commentaire`                       | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Écrire le commentaire d'un poste                             | `PUT /veille-des-postes/v1/magistrats/:magistratId/commentaire`                       | -                    | ✓                   | ✓              | -       |
| Voir la vacance déclarée d'un poste                          | `GET /veille-des-postes/v1/magistrats/:magistratId/vacance`                           | ✓ si siège ou commun | ✓                   | ✓              | -       |
| Déclarer la vacance d'un poste                               | `PUT /veille-des-postes/v1/magistrats/:magistratId/vacance`                           | -                    | ✓                   | ✓              | -       |
| Revenir au statut calculé d'un poste                         | `DELETE /veille-des-postes/v1/magistrats/:magistratId/vacance`                        | -                    | ✓                   | ✓              | -       |
| Ouvrir une pièce jointe de la vacance                        | `GET /veille-des-postes/v1/magistrats/:magistratId/vacance/pieces-jointes/:fileId`    | -                    | ✓                   | ✓              | -       |
| Renommer une pièce jointe de la vacance                      | `PATCH /veille-des-postes/v1/magistrats/:magistratId/vacance/pieces-jointes/:fileId`  | -                    | ✓                   | ✓              | -       |
| Supprimer une pièce jointe de la vacance                     | `DELETE /veille-des-postes/v1/magistrats/:magistratId/vacance/pieces-jointes/:fileId` | -                    | ✓                   | ✓              | -       |

Un Membre lit la veille des postes sans la modifier.

- Il voit les commentaires, le motif et la date d'une vacance et la liste des candidatures en cours
- L'API ne lui donne pas la précision du motif et les justificatifs d'une vacance. Elle ne lui donne pas non plus l'auteur et la date des ajouts et des modifications
- L'API lui refuse l'export des candidatures en cours. Elle lui refuse aussi le détail d'une candidature car il contient des données personnelles
- La liste des candidatures en cours ne lui donne ni le commentaire du magistrat ni celui du secrétariat général

### Appels à candidatures

| Action                                        | Endpoint                                                                        | Membre | Secrétariat général                                                               | Administrateur                               | Journal                                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Lister les appels à candidatures              | `GET /appels-a-candidatures/v1`                                                 | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Voir un appel à candidatures                  | `GET /appels-a-candidatures/v1/:appelId`                                        | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Lister les postes d'un appel                  | `GET /appels-a-candidatures/v1/:appelId/postes`                                 | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Lister les candidatures d'un poste            | `GET /appels-a-candidatures/v1/:appelId/candidatures`                           | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Exporter les candidatures d'un appel          | `GET /appels-a-candidatures/v1/:appelId/candidatures.xlsx`                      | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Voir une candidature                          | `GET /appels-a-candidatures/v1/:appelId/candidatures/:candidatureId`            | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Écrire le commentaire SG d'une candidature    | `PUT /appels-a-candidatures/v1/:appelId/candidatures/:candidatureId/sg-comment` | -      | ✓                                                                                 | ✓                                            | Renseignement ou modification du commentaire SG d'une candidature                                                    |
| Télécharger la pièce jointe d'une candidature | `GET /appels-a-candidatures/v1/:appelId/candidatures/:candidatureId/attachment` | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Lister les pièces jointes d'un appel          | `GET /appels-a-candidatures/v1/:appelId/attachments`                            | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Ajouter des pièces jointes à un appel         | `PUT /appels-a-candidatures/v1/:appelId/attachments`                            | -      | ✓ si appel non publié                                                             | ✓                                            | Ajout de pièces jointes à un appel à candidatures + Ajout de la version signée du document d'un appel à candidatures |
| Ouvrir une pièce jointe d'un appel            | `GET /appels-a-candidatures/v1/:appelId/attachments/:fileId`                    | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Retirer une pièce jointe d'un appel           | `DELETE /appels-a-candidatures/v1/:appelId/attachments/:fileId`                 | -      | ✓ si appel non publié                                                             | ✓                                            | Retrait d'une pièce jointe d'un appel à candidatures                                                                 |
| Retirer la version signée d'un appel          | `DELETE /appels-a-candidatures/v1/:appelId/signed-document/:fileId`             | -      | ✓ si appel non publié                                                             | ✓ si appel non publié                        | Retrait de la version signée du document d'un appel à candidatures                                                   |
| Renommer une pièce jointe d'un appel          | `PATCH /appels-a-candidatures/v1/:appelId/attachments/:fileId`                  | -      | ✓ si appel non publié                                                             | ✓                                            | Renommage d'une pièce jointe d'un appel à candidatures                                                               |
| Créer un appel à candidatures                 | `POST /appels-a-candidatures/v1`                                                | -      | ✓                                                                                 | ✓                                            | Création d'un appel à candidatures                                                                                   |
| Modifier un appel à candidatures              | `PUT /appels-a-candidatures/v1/:appelId`                                        | -      | ✓ si appel non publié                                                             | ✓                                            | Modification d'un appel à candidatures                                                                               |
| Supprimer un appel à candidatures             | `DELETE /appels-a-candidatures/v1/:appelId`                                     | -      | ✓ si appel non publié, sans candidature et sans document ou document en brouillon | ✓ si appel sans candidature                  | Suppression d'un appel à candidatures                                                                                |
| Publier un appel à candidatures               | `POST /appels-a-candidatures/v1/:appelId/publication`                           | -      | ✓ si appel non publié et document validé Pdt                                      | ✓ si appel non publié et document validé Pdt | Publication d'un appel à candidatures                                                                                |
| Voir les choix du formulaire de création      | `GET /appels-a-candidatures/v1/form`                                            | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Retirer un poste profilé des suggestions      | `POST /appels-a-candidatures/v1/postes-profiles/:posteProfileId/withdrawal`     | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Remettre un poste profilé en suggestion       | `DELETE /appels-a-candidatures/v1/postes-profiles/:posteProfileId/withdrawal`   | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Générer le document d'un appel                | `POST /appels-a-candidatures/v1/:appelId/document`                              | -      | ✓ si appel en cours et non publié                                                 | ✓ si appel en cours et non publié            | Génération initiale du document d'un appel à candidatures                                                            |
| Voir le document d'un appel                   | `GET /appels-a-candidatures/v1/:appelId/document`                               | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Voir la page rendue du document               | `GET /appels-a-candidatures/v1/:appelId/document.html`                          | -      | ✓                                                                                 | ✓                                            | -                                                                                                                    |
| Modifier les dates du document                | `PUT /appels-a-candidatures/v1/:appelId/document`                               | -      | ✓ si appel non publié et document non validé Pdt                                  | ✓ si document non validé Pdt ou publié       | Modification des métadonnées du document d'un appel à candidatures                                                   |
| Changer la civilité des destinataires         | `PUT /appels-a-candidatures/v1/:appelId/document/destinataires`                 | -      | ✓ si appel non publié et document non validé Pdt                                  | ✓ si document non validé Pdt ou publié       | Modification des métadonnées du document d'un appel à candidatures                                                   |
| Modifier le texte du document                 | `PUT /appels-a-candidatures/v1/:appelId/document/text`                          | -      | ✓ si appel non publié et document non validé Pdt                                  | ✓ si document non validé Pdt ou publié       | Dernière modification du contenu du document d'un appel à candidatures                                               |
| Revenir au texte généré                       | `DELETE /appels-a-candidatures/v1/:appelId/document/text`                       | -      | ✓ si appel non publié et document non validé Pdt                                  | ✓ si document non validé Pdt ou publié       | Dernière modification du contenu du document d'un appel à candidatures                                               |
| Valider le document                           | `POST /appels-a-candidatures/v1/:appelId/document/validation`                   | -      | ✓ SG et SGA si brouillon                                                          | ✓ si brouillon                               | Validation du document d'un appel à candidatures                                                                     |
| Supprimer le document                         | `DELETE /appels-a-candidatures/v1/:appelId/document`                            | -      | ✓ si appel non publié et brouillon                                                | ✓ si appel non publié et brouillon           | Suppression du document d'un appel à candidatures                                                                    |

Pièces jointes d'un appel :

- "Appel à candidatures validé Pdt" n'existe que si l'appel a un document. C'est un PDF unique : le nouveau remplace l'ancien

Modification d'un appel :

- Les champs imprimés d'un appel non publié ne changent plus une fois le document validé Pdt
- L'Administrateur peut modifier un appel publié. S'il change le document ou un champ imprimé, le document repasse en brouillon pour une nouvelle signature
- Le type ne change plus après la publication ou la première candidature
- La date de publication d'un appel en ligne ne peut pas dépasser aujourd'hui

Autres actions :

- La validation du document vaut aussi pour un appel publié pendant sa nouvelle signature
- Un appel publié puis supprimé disparaît aussi du site du CSM

### Documents de séance : préparation

| Action                                             | Endpoint                                        | Membre | Secrétariat général | Administrateur | Journal |
| -------------------------------------------------- | ----------------------------------------------- | ------ | ------------------- | -------------- | ------- |
| Lister les documents d'une session                 | `GET /docs/v1/sessions/:sessionId/docs`         | -      | ✓                   | ✓              | -       |
| Savoir si une session est prête pour les documents | `GET /docs/v1/sessions/:sessionId/readiness`    | -      | ✓                   | ✓              | -       |
| Lister les dossiers d'une session pour un document | `GET /docs/v1/sessions/:sessionId/propositions` | -      | ✓                   | ✓              | -       |
| Lister les membres pour un document                | `GET /docs/v1/membres`                          | -      | ✓                   | ✓              | -       |
| Lister les secrétaires de séance                   | `GET /docs/v1/secretaires-de-seance`            | -      | ✓                   | ✓              | -       |
| Rechercher un représentant de la DSJ               | `GET /docs/v1/representants-dsj`                | -      | ✓                   | ✓              | -       |
| Ajouter un représentant de la DSJ                  | `POST /docs/v1/representants-dsj`               | -      | ✓                   | ✓              | -       |

### Ordres du jour

| Action                             | Endpoint                                                                           | Membre | Secrétariat général | Administrateur | Journal                                                  |
| ---------------------------------- | ---------------------------------------------------------------------------------- | ------ | ------------------- | -------------- | -------------------------------------------------------- |
| Créer un ordre du jour             | `POST /docs/v1/sessions/:sessionId/ordres-du-jour`                                 | -      | ✓                   | ✓              | Génération initiale d'un document de séance              |
| Voir l'ordre du jour d'une session | `GET /docs/v1/sessions/:sessionId/ordres-du-jour/:ordreDuJourId`                   | -      | ✓                   | ✓              | -                                                        |
| Voir les métadonnées               | `GET /docs/v1/ordres-du-jour/:ordreDuJourId`                                       | -      | ✓                   | ✓              | -                                                        |
| Modifier les métadonnées           | `PUT /docs/v1/ordres-du-jour/:ordreDuJourId/metadata`                              | -      | ✓                   | ✓              | Modification des métadonnées d'un document de séance     |
| Voir les dossiers                  | `GET /docs/v1/ordres-du-jour/:ordreDuJourId/propositions`                          | -      | ✓                   | ✓              | -                                                        |
| Modifier les dossiers              | `PUT /docs/v1/ordres-du-jour/:ordreDuJourId/propositions`                          | -      | ✓                   | ✓              | Modification des propositions d'un ordre du jour         |
| Voir les blocs du document         | `GET /docs/v1/ordres-du-jour/:ordreDuJourId/blocks`                                | -      | ✓                   | ✓              | -                                                        |
| Retoucher le bloc d'un dossier     | `PATCH /docs/v1/ordres-du-jour/:ordreDuJourId/blocks/propositions/:propositionId`  | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir le bloc d'un dossier      | `DELETE /docs/v1/ordres-du-jour/:ordreDuJourId/blocks/propositions/:propositionId` | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Abandonner le brouillon            | `DELETE /docs/v1/ordres-du-jour/:ordreDuJourId/draft`                              | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Valider                            | `POST /docs/v1/ordres-du-jour/:ordreDuJourId/validation`                           | -      | ✓                   | ✓              | Validation d'un document de séance                       |
| Générer le HTML                    | `GET /docs/v1/ordres-du-jour/:ordreDuJourId.html`                                  | -      | ✓                   | ✓              | -                                                        |
| Supprimer                          | `DELETE /docs/v1/ordres-du-jour/:ordreDuJourId`                                    | -      | ✓                   | ✓              | Suppression d'un document de séance                      |

### Procès-verbaux

| Action                                                      | Endpoint                                                                                         | Membre | Secrétariat général | Administrateur | Journal                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------ | ------------------- | -------------- | -------------------------------------------------------- |
| Lister les ordres du jour utilisables pour un procès-verbal | `GET /docs/v1/sessions/:sessionId/new-proces-verbaux/ordres-du-jour`                             | -      | ✓                   | ✓              | -                                                        |
| Créer un procès-verbal                                      | `POST /docs/v1/sessions/:sessionId/proces-verbaux`                                               | -      | ✓                   | ✓              | Génération initiale d'un document de séance              |
| Voir le procès-verbal d'une session                         | `GET /docs/v1/sessions/:sessionId/proces-verbaux/:procesVerbalId`                                | -      | ✓                   | ✓              | -                                                        |
| Voir un procès-verbal                                       | `GET /docs/v1/proces-verbaux/:procesVerbalId`                                                    | -      | ✓                   | ✓              | -                                                        |
| Modifier un procès-verbal                                   | `PUT /docs/v1/proces-verbaux/:procesVerbalId`                                                    | -      | ✓                   | ✓              | Modification des métadonnées d'un document de séance     |
| Voir les blocs du document                                  | `GET /docs/v1/proces-verbaux/:procesVerbalId/blocks`                                             | -      | ✓                   | ✓              | -                                                        |
| Retoucher l'introduction                                    | `PATCH /docs/v1/proces-verbaux/:procesVerbalId/blocks/intro`                                     | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir l'introduction                                     | `DELETE /docs/v1/proces-verbaux/:procesVerbalId/blocks/intro`                                    | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retoucher la conclusion                                     | `PATCH /docs/v1/proces-verbaux/:procesVerbalId/blocks/conclusion`                                | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir la conclusion                                      | `DELETE /docs/v1/proces-verbaux/:procesVerbalId/blocks/conclusion`                               | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retoucher le titre d'une section                            | `PATCH /docs/v1/proces-verbaux/:procesVerbalId/blocks/:issue/title`                              | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retoucher l'introduction d'une section                      | `PATCH /docs/v1/proces-verbaux/:procesVerbalId/blocks/:issue/intro`                              | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir le bloc d'un dossier                               | `DELETE /docs/v1/proces-verbaux/:procesVerbalId/blocks/propositions/:propositionId`              | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Écrire la note sous une proposition                         | `PATCH /docs/v1/proces-verbaux/:procesVerbalId/blocks/propositions/:propositionId/note`          | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Retirer la note sous une proposition                        | `DELETE /docs/v1/proces-verbaux/:procesVerbalId/blocks/propositions/:propositionId/note`         | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir la mention du déport sous une proposition          | `DELETE /docs/v1/proces-verbaux/:procesVerbalId/blocks/propositions/:propositionId/note/edition` | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Abandonner le brouillon                                     | `DELETE /docs/v1/proces-verbaux/:procesVerbalId/draft`                                           | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Valider                                                     | `POST /docs/v1/proces-verbaux/:procesVerbalId/validation`                                        | -      | ✓                   | ✓              | Validation d'un document de séance                       |
| Générer le HTML                                             | `GET /docs/v1/proces-verbaux/:procesVerbalId.html`                                               | -      | ✓                   | ✓              | -                                                        |
| Supprimer                                                   | `DELETE /docs/v1/proces-verbaux/:procesVerbalId`                                                 | -      | ✓                   | ✓              | Suppression d'un document de séance                      |

### Notices de restitution

| Action                                | Endpoint                                                                    | Membre | Secrétariat général | Administrateur | Journal                                                  |
| ------------------------------------- | --------------------------------------------------------------------------- | ------ | ------------------- | -------------- | -------------------------------------------------------- |
| Lister les notices à restituer        | `GET /docs/v1/notices-de-restitution`                                       | -      | ✓                   | ✓              | -                                                        |
| Lister les notices restituées         | `GET /docs/v1/notices-de-restitution/restituees`                            | -      | ✓                   | ✓              | -                                                        |
| Lister les ordres du jour à restituer | `GET /docs/v1/notices-de-restitution/ordres-du-jour`                        | -      | ✓                   | ✓              | -                                                        |
| Créer une notice                      | `POST /docs/v1/notices-de-restitution`                                      | -      | ✓                   | ✓              | Génération initiale d'un document de séance              |
| Voir une notice                       | `GET /docs/v1/notices-de-restitution/:noticeDeRestitutionId`                | -      | ✓                   | ✓              | -                                                        |
| Modifier une notice                   | `PUT /docs/v1/notices-de-restitution/:noticeDeRestitutionId`                | -      | ✓                   | ✓              | Modification des métadonnées d'un document de séance     |
| Retoucher le document                 | `PATCH /docs/v1/notices-de-restitution/:noticeDeRestitutionId/html`         | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Rétablir le document                  | `DELETE /docs/v1/notices-de-restitution/:noticeDeRestitutionId/document`    | -      | ✓                   | ✓              | Dernière modification du contenu d'un document de séance |
| Valider                               | `POST /docs/v1/notices-de-restitution/:noticeDeRestitutionId/validation`    | -      | ✓                   | ✓              | Validation d'un document de séance                       |
| Marquer comme restituée               | `PUT /docs/v1/notices-de-restitution/:noticeDeRestitutionId/restitution`    | -      | ✓                   | ✓              | Restitution d'une notice                                 |
| Annuler la restitution                | `DELETE /docs/v1/notices-de-restitution/:noticeDeRestitutionId/restitution` | -      | ✓                   | ✓              | -                                                        |
| Générer le HTML                       | `GET /docs/v1/notices-de-restitution/:noticeDeRestitutionId.html`           | -      | ✓                   | ✓              | -                                                        |
| Télécharger le PDF                    | `GET /docs/v1/notices-de-restitution/:noticeDeRestitutionId/url`            | -      | ✓                   | ✓              | -                                                        |
| Supprimer                             | `DELETE /docs/v1/notices-de-restitution/:noticeDeRestitutionId`             | -      | ✓                   | ✓              | Suppression d'un document de séance                      |

### Centre d'aide

| Action                                               | Endpoint                                | Membre                       | Secrétariat général | Administrateur | Journal |
| ---------------------------------------------------- | --------------------------------------- | ---------------------------- | ------------------- | -------------- | ------- |
| Lire la page d'aide de son espace                    | `GET /help/v1/page`                     | ✓                            | ✓                   | ✓              | -       |
| Lire une page d'aide                                 | `GET /help/v1/pages/:page`              | ✓ si page de l'espace membre | ✓                   | ✓              | -       |
| Rédiger une page d'aide                              | `PUT /help/v1/pages/:page/content`      | -                            | -                   | ✓              | -       |
| Ajouter des captures ou des vidéos à une page d'aide | `POST /help/v1/pages/:page/screenshots` | -                            | -                   | ✓              | -       |

### Nouveautés

| Action                                        | Endpoint                          | Membre                     | Secrétariat général | Administrateur | Journal |
| --------------------------------------------- | --------------------------------- | -------------------------- | ------------------- | -------------- | ------- |
| Lire les éditions de nouveautés de son espace | `GET /news/v1`                    | ✓                          | ✓                   | ✓              | -       |
| Télécharger la capture d'une nouveauté        | `GET /news/v1/:newsId/screenshot` | ✓ si nouveauté des membres | ✓                   | ✓              | -       |
| Marquer les nouveautés comme lues             | `PUT /news/v1/read`               | ✓                          | ✓                   | ✓              | -       |

### Administration

| Action                               | Endpoint                                                          | Membre | Secrétariat général | Administrateur        | Journal                           |
| ------------------------------------ | ----------------------------------------------------------------- | ------ | ------------------- | --------------------- | --------------------------------- |
| Lister les utilisateurs              | `GET /administration/v1/users`                                    | -      | -                   | ✓                     | -                                 |
| Créer un compte                      | `POST /administration/v1/users`                                   | -      | -                   | ✓                     | Création d'un compte              |
| Voir un utilisateur                  | `GET /administration/v1/users/:userId`                            | -      | -                   | ✓                     | -                                 |
| Voir les rôles proposés              | `GET /administration/v1/roles`                                    | -      | -                   | ✓                     | -                                 |
| Voir les fonctions au CSM attribuées | `GET /administration/v1/fonctions-au-csm-attribuees`              | -      | -                   | ✓                     | -                                 |
| Modifier l'e-mail                    | `PUT /administration/v1/users/:userId/email`                      | -      | -                   | ✓                     | Modification de l'adresse e-mail  |
| Modifier le nom ou le prénom         | `PUT /administration/v1/users/:userId/name`                       | -      | -                   | ✓                     | -                                 |
| Modifier le mot de passe             | `PUT /administration/v1/users/:userId/password`                   | -      | -                   | ✓                     | Modification du mot de passe      |
| Modifier le rôle                     | `PUT /administration/v1/users/:userId/role`                       | -      | -                   | ✓                     | Changement de rôle                |
| Modifier le titre affiché            | `PUT /administration/v1/users/:userId/titre`                      | -      | -                   | ✓                     | -                                 |
| Modifier le titre déport             | `PUT /administration/v1/users/:userId/titre-de-deport`            | -      | -                   | ✓                     | -                                 |
| Donner le droit d'administrateur     | `PUT /administration/v1/users/:userId/promotion`                  | -      | -                   | ✓                     | Octroi du droit d'administrateur  |
| Retirer le droit d'administrateur    | `DELETE /administration/v1/users/:userId/promotion`               | -      | -                   | ✓                     | Retrait du droit d'administrateur |
| Marquer un compte technique          | `PUT /administration/v1/users/:userId/technical-account`          | -      | -                   | ✓                     | -                                 |
| Démarquer un compte technique        | `DELETE /administration/v1/users/:userId/technical-account`       | -      | -                   | ✓                     | -                                 |
| Désactiver un compte                 | `PUT /administration/v1/users/:userId/deactivation`               | -      | -                   | ✓                     | Désactivation d'un compte         |
| Réactiver un compte                  | `DELETE /administration/v1/users/:userId/deactivation`            | -      | -                   | ✓                     | Réactivation d'un compte          |
| Lister les traitements               | `GET /jobs/v1`                                                    | -      | -                   | ✓                     | -                                 |
| Voir un traitement                   | `GET /jobs/v1/:jobId`                                             | -      | -                   | ✓                     | -                                 |
| Lister les clients API               | `GET /administration/v1/api-clients`                              | -      | -                   | ✓ si compte technique | -                                 |
| Lire l'historique d'un client API    | `GET /administration/v1/api-clients/:clientId/changes`            | -      | -                   | ✓ si compte technique | -                                 |
| Créer un client API                  | `POST /administration/v1/api-clients`                             | -      | -                   | ✓ si compte technique | -                                 |
| Modifier un client API               | `PUT /administration/v1/api-clients/:clientId`                    | -      | -                   | ✓ si compte technique | -                                 |
| Lancer la rotation d'un secret       | `POST /administration/v1/api-clients/:clientId/secret-rotation`   | -      | -                   | ✓ si compte technique | -                                 |
| Clore la rotation d'un secret        | `DELETE /administration/v1/api-clients/:clientId/secret-rotation` | -      | -                   | ✓ si compte technique | -                                 |
| Révoquer un client API               | `PUT /administration/v1/api-clients/:clientId/revocation`         | -      | -                   | ✓ si compte technique | -                                 |
| Lire le journal des actions          | `GET /action-logs/v1`                                             | -      | -                   | ✓                     | -                                 |
| Voir les filtres du journal          | `GET /action-logs/v1/filters`                                     | -      | -                   | ✓                     | -                                 |

Le droit d'administrateur ne se donne qu'à une personne du Secrétariat général. Seul un compte technique peut rendre un autre compte technique et gérer les clients API.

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
| Lire les appels publiés                   | `GET /public/v1/appels-a-candidatures`                                | client API                | Site du CSM, toutes les 5 minutes                         |
| Télécharger un document d'un appel publié | `GET /public/v1/appels-a-candidatures/:appelId/documents/:documentId` | client API                | Site du CSM, quand le `updatedAt` du document change      |
| Envoyer une candidature                   | `PUT /public/v1/candidatures/:candidatureId`                          | client API                | Site du CSM, à chaque dépôt, modification ou retrait      |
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
