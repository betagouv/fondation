---
title: Emploi de l'anglais
authors:
  - github.com/jquagliatini
  - github.com/jessicakossibale
date: 2026-06-15
---

Au fil des changements d'équipe, le code est passé de l'anglais au français, puis revient à
l'anglais.

> [!IMPORTANT]
> **En résumé :** l'anglais est la langue principale du code. Les termes métier gardent leur nom
> français.

## Pourquoi

1. Le code reste homogène avec les termes techniques, déjà en anglais. Le mélange des deux
   langues ne disparaît pas. Il diminue, ce qui réduit la charge cognitive[^1] (voir
   [Points négatifs](#points-négatifs)).

2. Le code est plus cohérent avec les outils, par exemple avec Vitest : `it('should ...')` se lit
   plus simplement.

3. Le choix oblige à tenir un glossaire métier.

[^1]: https://github.com/zakirullin/cognitive-load

## Points négatifs

Les discussions se tiennent en français alors que le code est en anglais. Passer de l'un à
l'autre peut augmenter la charge cognitive[^1].

## Cas particuliers

_Quand ne pas utiliser l'anglais ?_

1. Lorsque le produit pilote : certains tests, par exemple, reprennent directement les
   discussions avec le produit.

2. Un terme métier garde son nom français (voir l'ADR
   [Les termes métier restent en français](./2026-12-24-les-termes-metier-restent-en-francais.md)).

3. Dans les documents rédigés, comme celui-ci.

## Glossaire métier

Les termes métier et leur nom français sont listés dans le vocabulaire de [CLAUDE.md](../../CLAUDE.md).

## Termes non traduits

1. **Transparence** : le code emploie `Session` qui vaut pour tout type de saisine et `SessionTransparence` pour
   ce qui n'existe que pour une transparence.

2. **Magistrat**

3. **Veille des postes** : faute d'équivalent anglais, le module garde son nom (`veille-des-postes`).

4. **Ordre du jour** (`OrdreDuJour`). `Agenda` se confondait avec l'agenda des événements du CSM.

5. **Vivier** (`Vivier`) : les candidatures en cours pour un poste, tous appels confondus. `Pool` ne disait rien
   au métier et désigne déjà les connexions à la base.
