---
title: Les exports Excel s'écrivent avec exceljs, derrière `Spreadsheet`
author:
  - github.com/kornifex
date: 2026-12-10
---

## En une phrase

Un export Excel décrit ses feuilles (titre, colonnes typées, lignes, compte, texte d'export vide)
et `Spreadsheet`, dans `framework/files`, les écrit avec exceljs dans un classeur mis en forme
pour l'écran et l'impression, dont il construit aussi le nom.

## Contexte

Les cinq exports Excel (dossiers d'une session, évaluations manquantes, auditions, suivi des
observations, avis des utilisateurs) passaient par `build` de `node-xlsx`, qui embarque SheetJS
Community. Cette édition n'écrit ni styles ni volets figés (réservés à SheetJS Pro, payant) : les
fichiers sortaient sans titre ni mise en forme, avec des dates et des numéros en texte, des listes
jointes par des virgules et des noms de fichier datés en UTC, la veille entre minuit et 2 h à
Paris. Le Secrétariat général les imprime (FON-628) et a validé une grille commune le 2026-12-09 :
titre, sous-titre (compte, heure de l'export, filtres), en-tête figé et filtrable, lignes zébrées,
vraies dates et vrais nombres, Arial 11, paysage ajusté à la largeur.

## Décision

- **exceljs écrit, `node-xlsx` ne fait plus que lire** (import LODAM, tests e2e). exceljs écrit
  styles, cellules fusionnées, volets figés, filtres automatiques, mise en forme conditionnelle,
  mise en page et pied de page.
- **Un seul point d'entrée, `Spreadsheet`** (`framework/files/spreadsheet.ts`) :
  `toFile({ fileName, sheets: [Spreadsheet.sheet<T>({ … }), …] })`, la même forme pour un ou
  plusieurs onglets. `sheet<T>` vérifie à la compilation que chaque colonne lit le type des lignes
  de sa feuille et rend une feuille opaque ; chaque feuille a son nom d'onglet, son titre, son
  compte, son texte vide et ses filtres. Une colonne a un type (`text`, `longText`, `number`,
  `date`, `time`) qui décide de la cellule : `date` ne prend qu'un `DateOnly` (un instant se
  convertit avant, par `DateOnly.fromInstantInParis` ; `whenEmpty` écrit un texte à la place d'une
  date absente qui a un sens, comme une audition à programmer), `time` un `TimeOnly`, écrit en vraie heure
  Excel, une liste s'écrit une valeur par ligne.
- **Le rendu est commun** : Arial 11 partout, titre en 14 bleu France, en-tête gris figé avec le
  titre, nombres, dates et heures centrés, zébrage par mise en forme conditionnelle sur une colonne jamais
  vide (`SUBTOTAL`, juste après un tri ou un filtre), paysage A4 ajusté à la largeur, marges
  étroites, en-tête répété sur chaque page, pied de page « Fondation · exporté le … » et
  « Page n / N ». Chaque export règle ses largeurs de colonnes, autour de 200 caractères au total
  pour rester lisible une fois ajusté à la page.
- **Le nom du fichier** est construit par `Spreadsheet` : `<objet>[-<contexte>]-<aaaa-mm-jj>.xlsx`,
  sans accents, daté au calendrier de Paris par `Clock`, préfixé de `TEST-` hors production
  (recette et e2e compris) pour qu'un fichier de test ne passe pas pour un vrai.
- **exceljs est épinglé à `4.4.0`**, et deux sous-dépendances sont forcées dans
  `pnpm-workspace.yaml` : `exceljs>unzipper: 0.12.5` et `exceljs>uuid: 11.1.1`, des versions qui
  corrigent les alertes de sécurité (unzipper ≤ 0.12.3, uuid < 11.1.1). Les plages d'exceljs les
  excluent, et aucune version d'exceljs ne les relèvera. unzipper ne sert qu'au lecteur en flux
  d'exceljs, que l'api n'utilise pas ; uuid 11 se charge encore en CommonJS.

### Écarté

- **Écrire le XML du format à la main**, compressé par `node:zlib` : environ 250 lignes à
  maintenir, et les pièges du format (styles partagés, cellules fusionnées, noms définis pour
  l'impression, échappements) à notre charge.
- **xlsx-js-style**, la copie de SheetJS qui écrit les styles : abandonnée, sans version depuis 2022.
- **SheetJS Pro** : payant, pour une fonction que des bibliothèques libres offrent.
- **Un tableau Excel** (`addTable`) pour le zébrage et les filtres : il impose les thèmes d'Excel,
  pas les couleurs du DSFR.

## Conséquences

- exceljs n'a plus de version depuis la 4.4.0 (octobre 2023) : l'argument opposé à xlsx-js-style
  vaut en partie pour lui. `Spreadsheet` est le seul fichier qui l'importe : le remplacer ne
  toucherait pas les exports. La règle `no-restricted-imports` d'oxlint (`apps/api/.oxlintrc.json`)
  le garantit : exceljs n'est permis que dans `framework/files/spreadsheet*.ts`, `node-xlsx` que
  pour `parse`, et SheetJS (`xlsx`) nulle part.
- Ses sous-dépendances vieillissent sans lui. `glob@7`, déprécié, reste, tiré par archiver, et
  son alerte (GHSA-c6wh-w8c3-cv3g, un motif `ignore` contourné) est acceptée : archiver ne sert
  qu'à l'écriture en flux d'exceljs, que l'api n'utilise pas (`writeBuffer` passe par JSZip), et
  `glob` n'y lit que des fichiers sur disque. Une nouvelle alerte
  sur une sous-dépendance d'exceljs se traite de même : override si une version corrigée se charge
  encore, sinon justification.
- Les overrides de `unzipper` et `uuid` sortent de `pnpm-workspace.yaml` si exceljs publie une
  version qui les relève, ou si on le remplace.
- Le rendu réel dans Excel et à l'impression ne se vérifie pas en test : le test unitaire de
  `Spreadsheet` relit le classeur avec exceljs (valeurs, types, polices, alignements, zébrage, pied
  de page, onglets, nom du fichier) ; les e2e relisent avec `node-xlsx` les exports des dossiers,
  des évaluations manquantes, des auditions et du suivi des observations (requête, colonnes,
  titre), et le test unitaire de `ListSurveysAsExcelQuery` celui de l'avis des utilisateurs.
