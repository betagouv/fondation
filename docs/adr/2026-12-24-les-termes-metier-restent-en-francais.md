---
title: Les termes métier restent en français
author:
  - github.com/jessicakossibale
date: 2026-12-24
---

## En une phrase

Le code reste en anglais pour la technique. Les termes métier gardent leur nom français dans le code
comme en base.

## Contexte

L'ADR [Emploi de l'anglais](./2026-06-emploi-de-l-anglais.md) ne garde le français que pour un terme
métier sans équivalent anglais. Les autres termes métier ont été traduits. Chaque traduction oblige à
passer d'un vocabulaire à l'autre entre les échanges avec le CSM et le code.

L'agenda des événements du CSM a montré le coût de ces traductions. Dans le code `Agenda` désigne
l'ordre du jour alors que le métier appelle "agenda" le calendrier des séances. Le même mot
désignerait deux choses.

D'autres traductions disent autre chose que le métier. `RecusedMember` traduit membre déporté alors
que la récusation et le déport sont deux choses différentes en droit. `DEPUTY_PRESIDENT` traduit
président suppléant alors que "deputy" veut dire adjoint.

## Décision

- Un terme métier garde son nom français. Le reste du nom suit l'anglais (`findOrdreDuJourQuery`).
- Le nom français s'écrit en mots complets et sans sigle (`OrdreDuJour`, `ordre-du-jour.ts`).
- Seule exception : CSM, le nom que le Conseil supérieur de la magistrature et ses interlocuteurs
  emploient eux-mêmes (`fonctionAuCsm`). L'écrire en entier ne le rendrait pas plus clair.
- La base est renommée elle aussi (tables, colonnes, contraintes, valeurs d'enum) pour que le SQL
  parle comme le code.
- Le code existant se renomme un terme à la fois. Chaque terme a son ticket et sa PR qui ne fait que
  renommer.

## Termes à renommer

Les termes dont la traduction trompe passent en premier. Le tableau suit l'ordre prévu des tickets.

| Code actuel                                                                    | Métier                                                                                  |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `Agenda`                                                                       | Ordre du jour                                                                           |
| `title`, `duty`, `FIRST_SECRETARY`, `SECRETARY`, `DEPUTY_PRESIDENT`, `OFFICER` | Fonction au CSM, secrétaire général, SGA, président suppléant, agent du pôle nomination |
| `displayTitle`, `recusalTitle`                                                 | Titre, titre de déport                                                                  |
| `chairman`, `secretary`                                                        | Président de séance, secrétaire de séance                                               |
| `OfficialReport`                                                               | Procès-verbal                                                                           |
| `JusticePresentationPlan`                                                      | Notice de restitution                                                                   |
| `RecusedMember`                                                                | Membre déporté                                                                          |
| `Member`                                                                       | Membre                                                                                  |
| `Reporter`                                                                     | Rapporteur                                                                              |
| `JusticeDepartmentContact`                                                     | Représentant de la DSJ                                                                  |
| `Report`                                                                       | Rapport                                                                                 |
| `Application`                                                                  | Candidature                                                                             |
| `DossierDeNomination` et `NominationFile`                                      | Proposition                                                                             |
| `PropositionOutcome`                                                           | Issue d'une proposition                                                                 |
| `VALIDATED`, `NON_VALIDATED`                                                   | Avis conforme ou favorable, avis non conforme ou défavorable                            |
| `SUSPENDED`, `WITHDRAWN`, `REMOVED`                                            | Sursis à statuer, désistement, retrait                                                  |
| `Position`, `ProfiledPost`, `AdministrativePosition`                           | Poste, poste profilé, position administrative                                           |
| `Function`                                                                     | Fonction                                                                                |
| `Pool`                                                                         | Vivier                                                                                  |
| `CourtOfCassation`, `CourtOfAppeal`, `JudicialCourt`                           | Cour de cassation, cour d'appel, tribunal judiciaire                                    |
| `Court`, `Jurisdiction`                                                        | Juridiction                                                                             |
| `CallForApplications`, `callId`                                                | Appel à candidatures                                                                    |
| `Summary`                                                                      | Synthèse                                                                                |
| `SessionMeeting`                                                               | Séance                                                                                  |
| `observers`                                                                    | Observants annoncés par la DSJ                                                          |
| `NEW`, `IN_PROGRESS`, `READY_TO_SUPPORT`, `SUPPORTED`                          | Nouveau, en cours, prêt à soutenir, soutenu (états du rapport)                          |
| `PriorityEnum`, `priorities`                                                   | Priorité                                                                                |

`NominationFile` devait devenir "Dossier". Pour le CSM le dossier est celui du magistrat (son
parcours et ses évaluations). La ligne d'une transparence est une proposition de nomination.

Le type de l'issue s'appelle `IssueProposition` et non `Issue` qui se lirait "problème" en anglais.

Les autres termes métier traduits suivront.

## Alternatives écartées

- **Garder l'anglais et tenir un glossaire**. Le glossaire ne se lit pas en lisant le code. La
  traduction revient à chaque lecture.
- **Ne garder le français que quand l'anglais trompe** (faux ami, confusion avec un autre terme,
  deux noms pour un même concept). Il y aurait moins de renommages. En revanche chaque terme se jugerait
  au cas par cas et la frontière se rediscuterait à chaque nouveau terme.
- **Tout renommer en une fois**. La PR toucherait presque tout le code et entrerait en conflit avec
  toutes les autres.

## Conséquences

- Un nouveau terme métier se nomme directement en français.
- Le code mêle les deux langues le temps des renommages.
- Une migration écrite à la main accompagne chaque renommage. Prisma supprimerait puis recréerait les
  tables et perdrait les données.
