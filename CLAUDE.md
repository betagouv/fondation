Chaque proposition doit :

- Être succincte : moins de code = moins de bugs
- Prendre en compte la performance : il faut un temps de réponse raisonnable (autour de 1 s) pour servir une vingtaine d'utilisateurs simultanément
- Séparer les problématiques plutôt que tout réunir dans une seule et même fonction, classe ou fichier
- Écrire en anglais sauf les termes métier qui gardent leur nom français (voir [l'ADR](docs/adr/2026-12-24-les-termes-metier-restent-en-francais.md))
- Limiter l'ajout de dépendances, en préférant la bibliothèque standard de Node.js 24 LTS
- Ne pas avoir peur de répéter une requête plutôt que de créer une abstraction trop tôt. Un DTO ou une règle de gestion n'existe en revanche qu'à un seul endroit

Le projet est un monorepo pnpm. Chaque dossier a ses conventions, chargées quand on y travaille :

- le back-end : [apps/api/CLAUDE.md](apps/api/CLAUDE.md)
- la base de données : [apps/api/prisma/CLAUDE.md](apps/api/prisma/CLAUDE.md)
- le front-end : [apps/client/CLAUDE.md](apps/client/CLAUDE.md)

La forme du code et les points de revue vivent dans @CODING_STANDARDS.md, importé ici pour s'appliquer aussi à l'écriture.

## Contrat d'API

- On génère une spécification OpenAPI 3.1, utilisée par le front-end pour générer son client (via la commande `pnpm run openapi:generate`)
- Cette spécification suit les bonnes pratiques de Nest.js avec les décorateurs `@Api...` et exploite `nestjs-zod` pour le typage fort
- Les DTO se nomment ainsi :
  - En entrée, du nom de l'action à effectuer suivi de `Dto`. Par exemple, pour l'action "supprimer une session" : `DeleteSessionDto`
  - En sortie, du participe passé de l'action. Dans l'exemple précédent : `DeletedSessionDto`
  - Chaque DTO est unique dans toute l'application
- Une liste affichée se charge par pages. La page suivante arrive au défilement (`onEndReached` du `DataTable`)
  - Jamais de remontée illimitée ni de bouton "Voir plus"
  - Seule exception : un bouton qui charge la suite pour le clavier et les technologies d'assistance. Il se place à côté de la sentinelle observée, jamais dedans

### DTO

- Ne mettre dans un DTO que ce que le client affiche : masquer une donnée dans l'interface ne la protège pas, elle reste lisible dans l'onglet Réseau
- Réutiliser la forme existante d'un concept avant d'en inventer une : par exemple, l'issue d'une proposition voyage partout en `{ value, comment }`
- Préférer un statut à un booléen, des sous-objets à un `extend`, des objets `{ id, ... }` à des chaînes dans les tableaux et des noms compréhensibles hors de leur contexte (`session: { id, name, date }` plutôt que `dateTransparence`)
- Les libellés d'affichage voyagent dans le DTO (`{ id, label }`) : ils ne sont ni reconstruits par jointure côté front ni concaténés en SQL
- Le front ne décide pas de ce que l'utilisateur peut ou doit faire avec un `if` sur une valeur métier. Le domaine du back calcule cette capacité et le contrat la sert : `canX`, `xRequired` ou un statut (voir [l'ADR](docs/adr/2026-10-19-regles-metier-servies-comme-capacites.md))

## Tests

- Le domaine est testé unitairement au maximum
- Les e2e de l'API vivent dans [apps/api-e2e](apps/api-e2e) et testent les cas nominaux, un scénario par test
  - Les 401 et les 403 ne se testent pas fonctionnalité par fonctionnalité : les gardes sont centrales et testées ailleurs
  - Pas d'assertion triviale
- Les tests Playwright ([apps/client/tests](apps/client/tests)) couvrent le chemin nominal d'un parcours, sur plusieurs écrans et parfois plusieurs rôles : les droits, les règles et les cas limites restent au domaine, aux e2e de l'API et à Vitest
  - Les sélecteurs passent par `getByRole` et `getByLabel`, `getByText` à défaut, jamais par `data-testid`
  - Chaque test crée ses données par l'API (`sessions.createOne()`), n'utilise l'interface que pour l'étape qu'il vérifie et ne dépend d'aucun autre, même dans son fichier
  - L'application s'ouvre par la fixture du rôle (`app`, `siegeMembreApp`...). Un test qui modifie un compte crée le sien
  - Un test qui ne réussit qu'au réessai, annoté dans la PR par la CI, donne lieu à un ticket
- Le hook `pre-push` lance `pnpm run prepush`, qui demande un client Prisma généré
  - Il vérifie le lint, le formatage et les types
  - Il lance aussi `routes.test.ts` du client : une route oubliée dans `docs/droits-par-role.md` se voit avant le push
- Après une modification d'un schéma Prisma ou d'une requête SQL, lancer `pnpm --filter api prisma:generate`
- Si un contrat change, lancer ensuite `pnpm run openapi:generate` avec l'API démarrée sur le port 3000
- Les dossiers `generated` du client et des e2e ne se modifient jamais à la main

## Façon de travailler

- Un défaut préexistant se corrige dans la PR en cours, dans un commit séparé, une fois vérifié dans le code
- `// TODO: see ...` marque une convergence future entre deux implémentations parallèles

## Vocabulaire métier

Ces termes restent en français partout : le code, la base de données, le contrat d'API et la documentation.

- Appel à candidatures
- Avis conforme
- Avis défavorable
- Avis favorable
- Avis non conforme
- Candidat
- Candidature
- Chambre
- Désistement
- Destinataire
- Fonction
- Garde des Sceaux
- Issue
- Juridiction
- Lignes directrices de gestion
- Magistrat
- Membre
- Membre déporté
- Mouvement
- Notice de restitution
- Observant
- Observant annoncé
- Ordre du jour
- Position administrative
- Poste
- Poste profilé
- Président de séance
- Prêt à soutenir
- Priorité
- Procès-verbal
- Proposition
- Rapport
- Rapporteur
- Représentant de la DSJ
- Retrait
- Séance
- Secrétaire de séance
- Secrétariat général
- Session
- Signataire
- Soutenu
- Sursis à statuer
- Synthèse
- Transparence
- Vacance
- Vivier

## Décisions

Certaines décisions sont documentées dans [docs/adr](docs/adr) pour le transverse, [apps/api/docs/adr](apps/api/docs/adr) pour le back-end et [apps/client/docs/adr](apps/client/docs/adr) pour le front-end.
