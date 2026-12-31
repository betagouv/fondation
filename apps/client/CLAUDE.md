# Développement front-end

## Recommandations

À garder en tête :

- L'application doit être fluide (des temps de réponse courts) et compréhensible par différents profils d'utilisateurs, y compris ceux qui ont besoin d'une assistance
- On suit les préconisations ARIA et on préfère les implémentations natives du navigateur (Chrome)

Côté technique :

- Toujours privilégier l'inférence de type quand c'est possible. Par exemple, plutôt que d'écrire un composant React ainsi :

```tsx
type MyAwesomeComponentProps = { foo: string };
export const MyAwesomeComponent: React.FC<MyAwesomeComponentProps> = ({ foo }) => <p>{foo}</p>;
```

Préférer :

```tsx
export function MyAwesomeComponent(props: { foo: string }) {
  return <p>{props.foo}</p>;
}
```

- Importer les hooks et les types de React par leur nom : `useState` et `ReactNode`, jamais `React.useState` ni `React.ReactNode`
- Préférer un `Context` au prop drilling
- Croiser deux sources de données passe par un modèle construit une fois et partagé par un `Context`, pas par un hook appelé à chaque ligne
- Un nom de composant se suffit à lui-même, même dans un dossier déjà ciblé : `MagistratDetailsContent` plutôt que `DetailsContent`
- Le titre d'une story suit le dossier du composant : `Pages/...`, `Features/...`, `Shared/...` ou `Layout/...`
  - Exception : l'en-tête et les tableaux d'un pouvoir de proposition vont sous `Session/GDS/...` ou `Session/CSM/...`
  - Côté CSM, chaque écran a son dossier : `Session/CSM/VeilleDesPostes/...` et `Session/CSM/AppelsACandidatures/...`
- Une story montre un écran ou une brique en entier, jamais ses blocs un par un
  - Une seule story `Playground` suffit. Ses contrôles reprennent les valeurs de l'API pour passer d'un état à l'autre
  - Seule exception : une story `Usages` s'ajoute quand une galerie compare des variantes côte à côte (tailles, usages d'une icône)
- Utiliser TanStack Query pour gérer l'état asynchrone de l'application (voir [État asynchrone](#état-asynchrone))

## État asynchrone

La synchronisation entre le client et le serveur utilise TanStack Query et le SDK généré avec [hey-api](https://heyapi.dev/openapi-ts/plugins/sdk).

- Les queries et les mutations vivent dans le dossier [queries](src/queries)
- Chaque hook déclaré ici est responsable de sa propre API, avec ces règles :
  - Chaque query utilise une clé tirée d'un registre de clés déclaré en haut du fichier
  - Chaque clé doit pouvoir être identifiée pour invalider son contenu
  - Si une mutation rend une query périmée, elle l'invalide dans `onSettled` : un refus de l'API (409, 422) signale souvent que les données affichées ont changé entre-temps
- Une page de détail affiche un message "introuvable" sur une 404 et relance toute autre erreur vers `ErrorPage` tant qu'elle n'a pas de données à montrer (voir `MembreSessionLayout` et `SessionNotFound`)
