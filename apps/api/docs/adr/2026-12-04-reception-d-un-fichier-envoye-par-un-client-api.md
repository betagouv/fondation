---
title: Fondation reçoit un fichier d'un client API en flux vers le stockage, le premier envoi faisant foi
author:
  - github.com/kornifex
date: 2026-12-04
---

## En une phrase

Un client API envoie un fichier sous un identifiant qu'il choisit, par un `PUT` dont le corps part
en flux vers S3, une seule partie de 5 Mio en mémoire à la fois ; Fondation garde le premier envoi
reçu, ignore les renvois par un 204, et supprime le fichier qu'aucune ressource ne cite 7 jours
après sa réception.

## Contexte

Le site du CSM envoie la pièce jointe d'une candidature (100 Mio au plus, PDF, Word ou texte)
avant la candidature qui la cite (FON-913). Le motif de
[la réception d'une ressource](2026-12-02-reception-d-une-ressource-envoyee-par-un-client-api.md)
ne s'applique pas tel quel : un fichier n'a pas de `changedAt`, il ne se modifie pas, et son corps
n'est pas du JSON. Les envois de fichiers existants passent par multer, qui garde tout le fichier
en mémoire : vingt envois simultanés de 100 Mio ne tiennent pas dans un conteneur.

## Décision

- **Fichier immuable, premier envoi gagnant** : `PUT /api/public/v1/attachments/:attachmentId`, un
  UUID tiré par le site, de toute version, comme les autres routes de l'API publique le lisent
  (`ParseUUIDPipe`) ; la candidature le cite avec la même règle (`z.guid()`). Un identifiant déjà
  reçu répond 204 sans traiter le corps, ni le comparer, ni le réécrire : le site renvoie le fichier
  quand il n'a pas eu la réponse. Le gestionnaire ne lit pas ce corps, mais Node le vide après la
  réponse pour garder la connexion (keep-alive), jusqu'à 100 Mio. `Content-Type` et
  `Content-Length` sont vérifiés avant, même pour un renvoi (415, 413), et le contrat le dit. Un
  autre contenu se dépose sous un autre identifiant. `fondation.attachment.outcome` (`STORED` ou
  `IGNORED`) le dit dans l'évènement de requête.
- **En flux, hors transaction** : Nest n'analyse que le JSON et les formulaires, le corps arrive
  intact dans la requête. `pipeline(request, checkedContent(format, max))` passe à `Objects.put`, qui
  l'envoie à S3 par parties de 5 Mio, une seule en mémoire à la fois (`queueSize: 1`, option de
  `Objects.put` ; 4 par défaut pour les autres appelants). Seule l'insertion de la ligne finale est
  transactionnelle.
- **Refus avant puis pendant la lecture** : `Content-Type` hors liste → 415 `UNSUPPORTED_FORMAT`,
  `Content-Length` au-delà de la limite → 413 `FILE_TOO_LARGE`, avant de lire un octet. Pendant le
  flux, `checkedContent` compte les octets (transfert découpé ou `Content-Length` mensonger) et
  vérifie les 1 024 premiers octets : l'en-tête `%PDF-` parmi eux pour un PDF, comme l'acceptent
  ses lecteurs ; la signature au début pour un DOC ou un DOCX ; pour un texte, aucun octet NUL, sauf
  s'il commence par une marque d'ordre UTF-16 (`FF FE` ou `FE FF`) ; un fichier vide est refusé.
  Son erreur fait échouer l'envoi, qui abandonne les parties déjà parties : rien ne reste sur le
  stockage, et le refus gardé par `checkedContent` remplace l'erreur générique du stockage. La
  réponse ferme la connexion (`Connection: close`) quand le corps n'a pas été lu jusqu'au bout.
- **Le site qui part en plein fichier n'est pas une panne** : passé ses 120 s, le site coupe la
  connexion. L'envoi abandonne ses parties, la route ne répond rien à une connexion fermée et ne
  lève pas d'erreur : ni Sentry, ni ligne d'erreur, l'évènement de requête porte
  `fondation.request.interrupted`. Le stockage ne journalise en erreur que ses propres pannes : un
  contenu qui échoue (refus, client parti) n'y est qu'un avertissement, son appelant dit pourquoi.
- **Une table `application_attachment` à côté de `files`** : son `id` est celui du site, son
  `file_id` un `FileId` neuf à chaque envoi, qui nomme aussi l'objet sur S3. Deux envois
  simultanés du même identifiant téléversent chacun ; celui dont l'insertion ne passe pas
  (`skipDuplicates`) supprime son propre fichier par `Files.deleteNow` (l'objet S3, puis sa ligne
  `files`) et répond 204.
- **Cité par la ressource** : la candidature porte `attachment_id` (clé étrangère `RESTRICT`) et le
  nom du fichier, qu'elle seule donne. Un dépôt ou une modification qui cite un fichier pas encore
  reçu est refusé par `MISSING_ATTACHMENT`. Un retrait ne l'est jamais, le magistrat peut toujours
  se retirer : citant un fichier non reçu, il garde la pièce que la candidature avait, ou aucune.
- **Purge par `delete-unused-files`** : la commande nocturne supprime un fichier qu'aucune
  candidature ne cite, 7 jours après sa réception (`purgeUncitedAttachmentsBefore`), comme elle le
  fait déjà pour les autres fichiers sans lien. Les 7 jours et les 120 s sont écrits au contrat
  comme des propositions.
- **Lecture** : le pôle des nominations télécharge la pièce par la candidature,
  `GET /api/calls-for-applications/v1/:appelId/applications/:applicationId/attachment` (FON-915).
  Le nom de téléchargement est `attachment_name` de la candidature, pas `files.name`, qui vaut
  `<attachmentId>.<format>` ; le type MIME est celui du format vérifié à la réception, écrit dans
  le chemin de l'objet, pas celui de l'extension que le magistrat a saisie. Le fichier part en flux
  depuis S3, hors transaction. Absent du stockage, il répond le 404 JSON de
  `FileMissingFromStorage`, sans la page HTML de `/api/files/v1` : le client le télécharge en blob.

### Écarté

- multer ou tout autre lecture en mémoire : 100 Mio par requête.
- `files.id` égal à l'identifiant du site : deux envois simultanés écriraient le même objet S3, et
  le perdant ne pourrait pas supprimer le sien sans effacer celui du gagnant.
- `Objects.delete` pour l'envoi perdant : il supprime la ligne `files` d'abord et ignore l'échec de
  S3, qui garderait alors jusqu'à 100 Mio sans ligne, que la purge ne trouverait jamais.
- `Connection: close` sur le 204 d'un renvoi, pour ne pas vider son corps : un client encore en
  train d'envoyer pourrait recevoir un reset avant de lire la réponse, et renverrait.
- Une commande de purge à part : `delete-unused-files` doit de toute façon connaître la relation,
  sans quoi elle supprimerait une pièce citée au bout d'un jour ; deux commandes tiendraient deux
  inventaires des fichiers sans lien.
- Une adresse publique (`Files.getPublicUrls`) servie par `/api/files/v1` pour la lecture : elle
  nomme le fichier d'après `files.name`, commun à toutes les candidatures qui le citent, alors que
  chacune lui donne son propre nom, et le renommer pour l'une le renommerait pour les autres.
- Nettoyer le fichier par ghostscript à la réception : le `Sanitizer` lit tout en mémoire ;
  décidé avec FON-915.

## Conséquences

- Le site ne remplace pas le contenu d'une pièce reçue : il en envoie une autre et la cite. La
  précédente, plus citée, part 7 jours après sa réception.
- Une candidature qui cite une pièce pendant que la purge la supprime fait échouer la suppression
  par le `RESTRICT`. Mais `Files.deleteNow` supprime les objets S3 d'abord, puis toutes les lignes
  du lot dans une transaction : la ligne bloquée annule tout le lot, et le code ne remet les objets
  en place qu'en retirant leurs marqueurs de suppression. Le bucket de production est versionné
  (vérifié le 2026-12-04) : la pièce reste lisible, et les autres fichiers du lot partent la nuit
  suivante. Sans versionnement, la candidature citerait une ligne dont l'objet est perdu.
- Versionné, le bucket garde l'objet d'une pièce purgée en version non courante : la règle de cycle
  de vie `expire-deleted-files` du bucket de production l'efface 30 jours après la purge.
- Une panne entre le téléversement et l'insertion, ou de S3 quand l'envoi perdant supprime son
  objet, laisse une ligne `files` qu'aucune pièce ne nomme : `delete-unused-files` la supprime la
  nuit suivante, avec son objet, comme tout fichier sans lien. Un envoi multipart interrompu avec le
  processus est abandonné au bout d'un jour par `expire-deleted-files`.
- Un prochain fichier envoyé par un client API reprend ce motif : identifiant du client, flux vers
  `Objects.put` à travers un `Transform` qui vérifie, une partie en mémoire à la fois, renvoi
  ignoré, purge des fichiers non cités.
