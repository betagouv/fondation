# Nouveautés

Chaque fichier de ce dossier annonce une nouveauté aux utilisateurs. Ils la lisent avec le bouton "Nouveautés" du header.

On écrit le fichier avant la mise en production qui livre le changement. Le déploiement le publie. Les nouveautés publiées le même jour forment une édition. [L'ADR](../../../docs/adr/2026-12-09-nouveautes-ecrites-dans-le-depot.md) explique ce choix.

## Quand en écrire une

- Avant chaque mise en production, une seule PR sur `develop` ajoute les nouveautés de tout ce qui part
  - La liste des tickets vient de `node scripts/changelog.js origin/develop origin/production`
  - Staging publie les nouveautés et le product owner les relit avant la mise en production
- Une fonctionnalité livrée en plusieurs PR s'annonce une seule fois, quand elle est finie
- Une correction s'annonce seulement si les utilisateurs ont pu remarquer le défaut. Celle d'une fonctionnalité pas encore en production ne s'annonce donc pas
- Corriger une faute dans un texte publié ne renotifie personne
- Supprimer le fichier retire la nouveauté

## Le fichier

Le fichier s'appelle `FON-<n>.json`, avec le numéro du ticket livré. Un ticket qui annonce deux choses ajoute `FON-<n>-2.json`.

Ce nom identifie la nouveauté :

- On ne renomme pas un fichier publié. Le déploiement suivant le publierait à nouveau et tous ses lecteurs le reverraient comme nouveau
- Une nouveauté retirée puis remise plus tard prend un nouveau nom, par exemple `FON-<n>-2.json`. Sous l'ancien nom, elle reviendrait dans une ancienne édition et personne ne la verrait signalée comme nouvelle

```json
{
  "audiences": ["SECRETARIAT_GENERAL"],
  "category": "FEATURE",
  "help": true,
  "route": "/secretariat-general/csm/appels-a-candidature",
  "screenshot": {
    "alt": "La liste des fichiers joints sous la description de l'appel",
    "file": "FON-891.png"
  },
  "text": "Vous pouvez désormais **joindre des fichiers** à un appel à candidatures. Les candidats trouvent ainsi tous les documents au même endroit."
}
```

| Champ        | Obligatoire | Contenu                                                                                                     |
| ------------ | ----------- | ----------------------------------------------------------------------------------------------------------- |
| `audiences`  | oui         | `MEMBRE`, `SECRETARIAT_GENERAL` ou les deux. Chacun ne voit que les nouveautés qui lui sont adressées       |
| `category`   | oui         | `FEATURE` (nouvelle fonctionnalité), `IMPROVEMENT` (amélioration) ou `FIX` (correction)                     |
| `text`       | oui         | Deux phrases au plus, en texte brut. Seul `**...**` met en gras. Les emojis sont permis                     |
| `help`       | non         | `true` ajoute un lien vers le centre d'aide du lecteur quand le détail y est décrit                         |
| `route`      | non         | Un lien "Voir" vers l'écran concerné. C'est un chemin de `ROUTE_PATHS` sans paramètre (`:id`)               |
| `screenshot` | non         | Une capture (`.png`, `.jpg` ou `.webp`) posée dans ce dossier avec sa description pour les lecteurs d'écran |

Deux contrôles vérifient chaque fichier :

- L'API le valide dans un test et au démarrage. Un fichier invalide l'empêche de démarrer
- Le test des routes du client (`apps/client/src/routes.test.ts`, lancé au `pre-push`) vérifie que chaque `route` existe et que chaque public de `audiences` peut l'ouvrir

En local, `pnpm --filter api local:publish-news` publie sur la base de dev les fichiers qui ne le sont pas encore, avec le tag `local`.

## Rédaction

Les nouveautés s'adressent d'abord aux magistrats, qui ne sont pas tous à l'aise avec l'informatique. Chaque texte est écrit en langage clair :

- Des phrases courtes, au vouvoiement, disent ce que l'utilisateur peut faire et où. Par exemple : "Dans l'onglet Dossiers, vous pouvez désormais..."
- Les mots affichés à l'écran (noms des boutons et des onglets) sont entre guillemets pour que l'utilisateur les retrouve
- Aucun terme technique ni anglicisme comme "bug", "serveur", "cache" ou "interface"
- Une correction décrit ce que l'utilisateur voyait de travers, pas sa cause

Le détail va dans le centre d'aide. Le product owner relit chaque texte sur staging en testant le ticket. Staging publie ses propres éditions.
