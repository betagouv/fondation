# Base de données

Prisma ne couvre pas toutes les fonctionnalités de [PostgreSQL](https://www.postgresql.org/). Pour le moment, on accepte ces limites.

## Modèles

- Chaque modèle appartient à un schéma de la base (`@@schema`)
- Les noms sont en snake case dans la base et en camelCase dans Prisma
- Les lignes d'un modèle suivent toujours le même ordre, avec une ligne vide entre les groupes. Le test `prisma-schemas.spec.ts` le vérifie :
  1. La clé primaire (`@id`) puis les autres colonnes par ordre alphabétique
  2. Les relations par ordre alphabétique
  3. Les attributs du modèle : `@@id`, `@@unique`, `@@index`, `@@map` et `@@schema`

```prisma
model User {
  id String @id @db.Uuid
  email String
  firstName String @map("first_name")
  lastName String @map("last_name")

  @@map("user")
  @@schema("identity_and_access_context")
}
```

## Clés

- Une entité principale a un UUID comme clé primaire : `id String @id @db.Uuid`
- Une sous-entité qui la référence a une clé composée : `@@id([userId, sessionId])`
- Les clés primaires et étrangères gardent les noms proposés par Prisma
- Si une clé composée a besoin d'un nom dans Prisma, on l'appelle `primaryKey` :

```prisma
model SessionAttachment {
  name String
  sessionId String @db.Uuid

  @@id([sessionId, name], name: "primaryKey")
}
```

## Enums

- Un enum s'appelle `PrismaXXXEnum`
- Ses valeurs gardent leur ordre car PostgreSQL trie selon leur déclaration

```prisma
enum PrismaStatusEnum {
  IDLE
  RUNNING
  FAILED
  SUCCEEDED
  CANCELED

  @@map("status_enum")
  @@schema("public")
}
```

## Forme des données

- En stockage, préférer la [troisième forme normale](https://en.wikipedia.org/wiki/Database_normalization) et éviter les tableaux et les objets JSON. Seule exception : un problème de performance à la lecture
- En lecture, les tableaux et les objets JSON sont conseillés quand ils donnent au client la forme la plus utile

## Requêtes SQL

- Les requêtes vivent dans le dossier [sql](sql)
- Leur nom est un nom de fonction JavaScript valide
- Les paramètres scalaires se documentent en haut du fichier avec la syntaxe de Prisma :

```sql
-- @param {String} $1:sessionId
```
