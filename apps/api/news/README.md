# Nouveautés

Chaque fichier de ce dossier est une nouveauté annoncée aux utilisateurs dans « Nouveautés », le bouton du header. On l'écrit avant la mise en production qui livre le changement ; le déploiement la publie, et les nouveautés publiées un même jour forment une édition. Le pourquoi : [l'ADR](../../../docs/adr/2026-12-09-nouveautes-ecrites-dans-le-depot.md).

## Quand en écrire une

- Avant chaque mise en production, une seule PR sur `develop` ajoute les nouveautés de tout ce qui part. La liste des tickets vient de `node scripts/changelog.js origin/develop origin/production`. Staging les publie, le product owner les relit avant la mise en production.
- Une fonctionnalité livrée en plusieurs PR s'annonce une fois, quand elle est finie.
- Une correction n'est annoncée que si les utilisateurs ont pu remarquer le défaut : la correction d'une fonctionnalité pas encore en production ne s'annonce pas.
- Corriger une faute dans un texte publié ne renotifie personne. Supprimer le fichier retire la nouveauté.

## Le fichier

`FON-<n>.json`, du ticket livré. Un ticket qui annonce deux choses ajoute `FON-<n>-2.json`. Le nom identifie la nouveauté : on ne renomme pas un fichier publié, le déploiement suivant le publierait à nouveau et tous ses lecteurs la reverraient comme nouvelle.

À l'inverse, une nouveauté retirée (fichier supprimé, PR annulée) puis remise plus tard prend un nouveau nom, par exemple `FON-<n>-2.json`. Sous son ancien nom, elle garderait la date de sa première publication : elle reviendrait dans une ancienne édition, et personne ne la verrait signalée comme nouvelle.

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

| Champ        | Obligatoire | Contenu                                                                                                    |
| ------------ | ----------- | ---------------------------------------------------------------------------------------------------------- |
| `audiences`  | oui         | `MEMBRE`, `SECRETARIAT_GENERAL` ou les deux : chacun ne voit que les nouveautés qui lui sont adressées     |
| `category`   | oui         | `FEATURE` (nouvelle fonctionnalité), `IMPROVEMENT` (amélioration) ou `FIX` (correction)                    |
| `text`       | oui         | Deux phrases au plus, en texte brut. Seul `**…**` met en gras ; les emojis sont permis                     |
| `help`       | non         | `true` ajoute un lien vers le centre d'aide du lecteur, quand le détail y est décrit                       |
| `route`      | non         | Un lien « Voir » vers l'écran concerné : un chemin de `ROUTE_PATHS` sans paramètre (`:id`)                 |
| `screenshot` | non         | Une capture (`.png`, `.jpg` ou `.webp`) posée dans ce dossier, et sa description pour les lecteurs d'écran |

L'API valide chaque fichier dans un test et au démarrage : un fichier invalide l'empêche de démarrer. Le test des routes du client (`apps/client/src/routes.test.ts`, lancé au `pre-push`) vérifie que chaque `route` existe et que chaque public de `audiences` peut l'ouvrir. En local, `pnpm --filter api local:publish-news` publie sur la base de dev les fichiers qui ne le sont pas encore, avec le tag `local`.

## Rédaction

Les nouveautés s'adressent d'abord aux magistrats, qui ne sont pas tous à l'aise avec l'informatique. Chaque texte est écrit en langage clair :

- des phrases courtes, au vouvoiement, qui disent ce que l'utilisateur peut faire et où (« Dans l'onglet « Dossiers », vous pouvez désormais… ») ;
- les mots affichés à l'écran (noms des boutons, des onglets) entre guillemets, pour que l'utilisateur les retrouve ;
- aucun terme technique ni anglicisme (« bug », « serveur », « cache », « interface ») ;
- une correction décrit ce que l'utilisateur voyait de travers, pas sa cause.

Le détail va dans le centre d'aide. Le product owner relit chaque texte sur staging en testant le ticket : staging publie ses propres éditions.
