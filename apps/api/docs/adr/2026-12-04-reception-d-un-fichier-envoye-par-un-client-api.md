---
title: Fondation reçoit un fichier d'un client API en flux vers le stockage, le premier envoi faisant foi
author:
  - github.com/kornifex
date: 2026-12-04
---

## En une phrase

Un client API envoie un fichier sous un identifiant qu'il choisit, par un `PUT` dont le corps part
en flux vers S3 sans passer en mémoire ; Fondation garde le premier envoi reçu, ignore les renvois
par un 204, et supprime le fichier qu'aucune ressource ne cite 7 jours après sa réception.

## Contexte

Le site du CSM envoie la pièce jointe d'une candidature (100 Mio au plus, PDF, Word ou texte)
avant la candidature qui la cite (FON-913). Le motif de
[la réception d'une ressource](2026-12-02-reception-d-une-ressource-envoyee-par-un-client-api.md)
ne s'applique pas tel quel : un fichier n'a pas de `changedAt`, il ne se modifie pas, et son corps
n'est pas du JSON. Les envois de fichiers existants passent par multer, qui garde tout le fichier
en mémoire : vingt envois simultanés de 100 Mio ne tiennent pas dans un conteneur.

## Décision

- **Fichier immuable, premier envoi gagnant** : `PUT /api/public/v1/attachments/:attachmentId`, un
  UUID tiré par le site. Un identifiant déjà reçu répond 204 sans lire le corps, ni le comparer, ni
  le réécrire : le site renvoie le fichier quand il n'a pas eu la réponse. Un autre contenu se
  dépose sous un autre identifiant. `fondation.attachment.outcome` (`STORED` ou `IGNORED`) le dit
  dans l'évènement de requête.
- **En flux, hors transaction** : Nest n'analyse que le JSON et les formulaires, le corps arrive
  intact dans la requête. `pipeline(request, checkedContent(format, max))` passe à `Objects.put`, qui
  l'envoie à S3 par parties de 5 Mo. Seule l'insertion de la ligne finale est transactionnelle.
- **Refus avant puis pendant la lecture** : `Content-Type` hors liste → 415 `UNSUPPORTED_FORMAT`,
  `Content-Length` au-delà de la limite → 413 `FILE_TOO_LARGE`, avant de lire un octet. Pendant le
  flux, `checkedContent` compte les octets (transfert découpé ou `Content-Length` mensonger) et
  vérifie la signature des premiers octets (fichier vide compris). Son erreur fait échouer l'envoi,
  qui abandonne les parties déjà parties : rien ne reste sur le stockage, et le refus gardé par
  `checkedContent` remplace l'erreur générique du stockage. La réponse ferme la connexion
  (`Connection: close`) quand le corps n'a pas été lu jusqu'au bout.
- **Une table `application_attachment` à côté de `files`** : son `id` est celui du site, son
  `file_id` un `FileId` neuf à chaque envoi, qui nomme aussi l'objet sur S3. Deux envois
  simultanés du même identifiant téléversent chacun ; celui dont l'insertion ne passe pas
  (`skipDuplicates`) supprime son propre objet et répond 204.
- **Cité par la ressource** : la candidature porte `attachment_id` (clé étrangère `RESTRICT`) et le
  nom du fichier, qu'elle seule donne ; une candidature qui cite un fichier pas encore reçu est
  refusée par `MISSING_ATTACHMENT`.
- **Purge par `delete-unused-files`** : la commande nocturne supprime un fichier qu'aucune
  candidature ne cite, 7 jours après sa réception (`purgeUncitedAttachmentsBefore`), comme elle le
  fait déjà pour les autres fichiers sans lien.

### Écarté

- multer ou tout autre lecture en mémoire : 100 Mio par requête.
- `files.id` égal à l'identifiant du site : deux envois simultanés écriraient le même objet S3, et
  le perdant ne pourrait pas supprimer le sien sans effacer celui du gagnant.
- Une commande de purge à part : `delete-unused-files` doit de toute façon connaître la relation,
  sans quoi elle supprimerait une pièce citée au bout d'un jour ; deux commandes tiendraient deux
  inventaires des fichiers sans lien.
- Nettoyer le fichier par ghostscript à la réception : le `Sanitizer` lit tout en mémoire ;
  décidé avec FON-915.

## Conséquences

- Le site ne remplace pas le contenu d'une pièce reçue : il en envoie une autre et la cite. La
  précédente, plus citée, part 7 jours après sa réception.
- Une candidature qui cite une pièce pendant que la purge la supprime l'en empêche par le
  `RESTRICT` ; la pièce reste.
- Une panne entre le téléversement et l'insertion laisse une ligne `files` qu'aucune pièce ne
  nomme : `delete-unused-files` la supprime la nuit suivante, comme tout fichier sans lien. Un envoi
  multipart interrompu avec le processus relève d'une règle `AbortIncompleteMultipartUpload` sur le
  bucket.
- Un prochain fichier envoyé par un client API reprend ce motif : identifiant du client, flux vers
  `Objects.put` à travers un `Transform` qui vérifie, renvoi ignoré, purge des fichiers non cités.
