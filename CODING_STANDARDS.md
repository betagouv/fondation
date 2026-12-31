# Standards de code

La forme du code et les points à vérifier en revue. Une revue applique ces règles au diff qu'elle lit et cite le fichier et la ligne. Les conventions de conception vivent dans [CLAUDE.md](CLAUDE.md) et dans le `CLAUDE.md` de chaque application.

## Style

- Préférer un style orienté objet quand c'est cohérent. Un composant React reste une fonction
- Utiliser ce que les frameworks proposent au lieu de les contourner
- Préférer un code lisible aux commentaires. Un commentaire dit seulement ce que le code ne peut pas dire : un piège, une décision métier ou une contrainte extérieure
- Trier par ordre alphabétique les propriétés des objets, les clés des types et les attributs JSX. Oxlint vérifie les objets avec `sort-keys` et les corrige avec `oxlint --fix`. Le reste se vérifie en revue
  - L'ordre d'une documentation officielle passe avant l'alphabet
    - Une story commence par `title`, `component`, `parameters`, `tags`, `argTypes` et `args`. Oxlint ne trie pas les stories
    - `queryFn` précède `getNextPageParam` car TypeScript les lit dans cet ordre
    - `deleteMany` précède `createMany` car Prisma les exécute dans l'ordre où ils sont écrits
  - Une ligne vide sépare deux groupes triés chacun de leur côté
  - Un ordre qui a un effet, comme celui d'une liste affichée, porte `// oxlint-disable-next-line sort-keys -- la raison`
- Donner aux secrets de test, de story ou de seed une valeur visiblement factice comme `'secret-de-test'`. Une valeur réaliste déclenche GitGuardian

## TypeScript

1. Préférer `type` à `interface` sauf dans trois cas :
   - le type contient des fonctions
   - on a besoin de l'effacement propre aux interfaces
   - des sous-classes implémentent l'interface (à éviter)
2. Préférer la composition à l'héritage
3. Éviter les abstractions prématurées, interfaces comprises
4. Nommer les choses telles qu'elles sont, sans les généraliser (voir le point 3)
5. Préférer des types stricts en entrée et plus souples en sortie : `readonly [string, ...string[]]` en entrée et `string[]` en sortie
6. Ne pas proposer d'emblée une solution générique
7. S'inspirer des noms de [Zod](https://zod.dev) et de [RxJS](https://rxjs.dev)
8. Exploiter les API standards ESNext
9. Muter un objet est permis pour la performance si la mutation reste locale
10. Utiliser les unions discriminées
11. Préférer une liste de chaînes aux enums natives :

```ts
const COLORS = ['RED', 'BLUE', 'GREEN'] as const;
export type Color = (typeof COLORS)[number];
```

12. Utiliser des type guards et enrichir les types quand c'est cohérent :

```ts
function withRequirements<T>(files: readonly T[]): (T & { requirements: string[] })[] {
  return files.map((f) => ({ ...f, requirements: [] }));
}

function withDefinedUser<T extends { user: { id: string } | undefined }>(
  sessions: readonly T[],
): (Omit<T, 'user'> & { user: { id: string } })[] {
  return sessions.filter((u): u is Omit<T, 'user'> & { user: { id: string } } => !!u.user);
}
```

13. Importer le type nommé quand il existe au lieu d'écrire `Parameters<typeof fn>[0]` ou `ReturnType<typeof fn>`
14. Tester avec `Number.isFinite` quand 0 est une valeur valide. Une garde sur les valeurs falsy l'écarte

## Points de revue

Les défauts relevés plusieurs fois en revue. Une revue répond à chaque question.

### La mutation refuse-t-elle ce que la query interdit ?

La mutation revérifie chaque capacité servie au client (`canX`, `xRequired` ou un statut) avec la même règle du domaine. Masquer un bouton n'empêche pas l'appel. Voir [l'ADR](docs/adr/2026-10-19-regles-metier-servies-comme-capacites.md).

Défauts types :

- une proposition verrouillée affiche un menu dont l'action finit en 409
- l'API accepte d'affecter un membre grisé dans la liste

### Cette règle de gestion existe-t-elle déjà ailleurs ?

Un tri, une garde ou une condition d'affichage s'écrit une seule fois, dans le domaine. Chercher son vocabulaire dans le code avant d'en ajouter une. Deux implémentations finissent par diverger.

Défaut type : l'ordre protocolaire trié en SQL et en TypeScript donne deux résultats différents sur les accents.

### Chaque nouvelle lecture en base passe-t-elle dans un e2e ?

Au moins un scénario de [apps/api-e2e](apps/api-e2e) exerce chaque finder ou query ajouté. Les tests unitaires du domaine reçoivent des données déjà préparées et ne voient pas une jointure fausse.

### Les textes disent-ils ce que fait le code ?

Les commentaires, les messages de commit, les libellés et les toasts décrivent un comportement présent dans le diff, jamais un comportement prévu ou supposé.

Défaut type : une modale promet une "lecture seule" que l'API n'applique pas.

### Une donnée personnelle part-elle vers Sentry ?

Les messages, les tags et le contexte envoyés à Sentry ne contiennent ni nom ni adresse électronique ni adresse IP. On y met des identifiants techniques.
