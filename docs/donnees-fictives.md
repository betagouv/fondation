# Données fictives

Le local et staging ne contiennent aucune personne réelle. On y ingère une archive LOLFI fictive qui est
toujours la même. Ses volumes sont calqués sur la prod au 06/11/2026. La transparence de décembre 2026 est
ajoutée pour avoir une session encore ouverte aux observations. Le script qui remplit les écrans repousse sa date de clôture.

Les juridictions et les fonctions sont réelles alors que les magistrats sont inventés. L'archive contient
toujours les cas rares que l'application traite à part (audition, fiche de juridiction, détachement,
outre-mer).

Le poste actuel de chaque magistrat suit le nombre de titulaires par sorte de poste relevé en prod au
12/11/2026. Les titulaires de la veille des postes (Cour de cassation, premiers présidents de cour d'appel,
présidents de tribunal judiciaire) sont placés exactement comme en prod. Ils ont les mêmes âges, la même
ancienneté et les mêmes positions administratives. Leurs chiffres sont dans
[veille-des-postes-shape.ts](../packages/lolfi/fictitious-archive/veille-des-postes-shape.ts).

```bash
pnpm --filter lolfi generate:fictitious-archive
```

La commande écrit deux archives dans `packages/lolfi`.

- `LOLFI_CSM_fictitious.zip` s'envoie d'abord
- `LOLFI_CSM_fictitious_departures.zip` s'envoie une fois la première ingestion terminée

La seconde archive retire 444 magistrats comme dans la prod. Ils deviennent alors inactifs. Elle retire aussi
six vœux de la transparence de décembre. Renvoyer la première archive rend les magistrats de nouveau actifs et
les vœux de nouveau présents.

Un import peut désactiver au plus 2 % des magistrats actifs par défaut. Les 444 départs dépassent cette
limite. Il faut donc `LOLFI_MAX_DEACTIVATION_RATIO=0.05` dans l'environnement de l'API. Sans cette variable
l'extraction est considérée comme incomplète. Personne ne devient inactif et une alerte part sur Tchap.

Les archives s'envoient avec un compte administrateur par le menu "Administration" puis "Importer une archive
LOLFI" ([/admin/lolfi](http://localhost:5173/admin/lolfi) en local). Le suivi est sur `/admin/ingestions`.

Sur staging un job peut rester plusieurs minutes "en attente" de son conteneur. Envoyer la seconde archive
avant le succès de la première peut les faire passer dans le désordre.

## Remplir les écrans

L'import donne des sessions vierges. Le script
[fictitious-data](../apps/api-e2e/src/fictitious-data/index.ts) les remplit pour montrer les écrans dans
leurs différents états. Les dates sont calculées à partir du jour où il tourne.

Il écrit :

- une session archivée, une session en cours, une session en préparation, une session sans affectation et une
  session importée de Lodam
- les affectations, les issues, les priorités, les déports, les rapports et les synthèses
- les observations et les auditions
- les ordres du jour, les procès-verbaux et les notices en brouillon, validés ou dépassés par un changement
- les appels à candidatures de chaque type et leurs candidatures
- une vacance de chaque motif dans la veille des postes
- les numéros de téléphone et les adresses électroniques des magistrats

Il se lance une seule fois après l'import des deux archives. Il refuse un second passage et toute autre adresse
que celle du local ou de staging.

```bash
read "ADMIN_EMAIL?Adresse : " && read -s "ADMIN_PASSWORD?Mot de passe : " && export ADMIN_EMAIL ADMIN_PASSWORD
pnpm --filter api-e2e seed:fictitious-data
```

Le compte demandé est un compte technique administrateur. Le script crée ses propres comptes fictifs qui se
terminent par `.exemple@exemple.fr`. Il les réutilise au passage suivant. Le président de la formation et le
secrétaire général déjà en place gardent leur fonction.

Sur staging il faut aussi l'adresse de l'API et l'adresse IP publique du poste. Le script joue le rôle du site des
candidats et l'API n'accepte ce site que depuis une adresse IP connue. Cet accès est révoqué à la fin.

```bash
export API_URL=https://fondation-api-staging.osc-secnum-fr1.scalingo.io MY_IP=<adresse IP publique>
```

Ces données servent à regarder l'application. Les fixtures des tests e2e ne servent qu'aux tests qui créent
chacun leurs données.

## Remesurer la prod

Deux séries de chiffres se relèvent en prod et en lecture seule.

- les titulaires par sorte de poste (`magistrats` de
  [poste-kinds.json](../packages/lolfi/fictitious-archive/referential/poste-kinds.json))
- les chiffres de la veille des postes

Le dépôt est public. On relève seulement des comptes, des parts et des déciles. On ne relève jamais une valeur
propre à une personne. Les déciles se publient seulement pour un groupe d'au moins 30 magistrats.

Chaque requête s'écrit dans un fichier puis se lance depuis un terminal. La commande force la transaction en
lecture seule.

```bash
scalingo --region osc-secnum-fr1 --app fondation-api-production run --file requete.sql \
  'PGOPTIONS="-c default_transaction_read_only=on" psql -P pager=off "$SCALINGO_POSTGRESQL_URL" -f /tmp/uploads/requete.sql'
```

Titulaires actifs par sorte de poste :

```sql
SELECT p.fonction_id, p.juridiction_type_id, p.grade_id, COUNT(m.id) AS magistrats
FROM data_administration_context.poste AS p
  INNER JOIN data_administration_context.magistrat AS m
    ON m.current_poste_id = p.id::TEXT AND m.status = 'ACTIVE'
GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;
```

Chiffres de la veille des postes par poste :

```sql
WITH veille AS (
  SELECT p.fonction_id || ' ' || p.juridiction_type_id AS poste, m.*,
    EXTRACT(EPOCH FROM AGE(m.birth_date)) / 31557600 AS age,
    EXTRACT(EPOCH FROM AGE(m.installation_date)) / 31557600 AS anciennete
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context.poste AS p ON p.id = NULLIF(m.current_poste_id, '')::INT
  WHERE m.status = 'ACTIVE' AND (
    (p.juridiction_type_id = 'CC' AND p.fonction_id IN ('ACC', 'C', 'C SE', 'CR', 'PC', 'PP'))
    OR (p.juridiction_type_id = 'CA' AND p.fonction_id = 'PP')
    OR (p.juridiction_type_id = 'TJ' AND p.fonction_id = 'P'))
)
SELECT poste, COUNT(*) AS titulaires,
  ROUND(100.0 * COUNT(installation_date) / COUNT(*)) AS pct_dates,
  PERCENTILE_CONT(ARRAY[0.1, 0.5, 0.9]) WITHIN GROUP (ORDER BY age)::NUMERIC(4, 1)[] AS ages,
  PERCENTILE_CONT(ARRAY[0.1, 0.5, 0.9]) WITHIN GROUP (ORDER BY anciennete)::NUMERIC(4, 1)[] AS anciennete,
  COUNT(*) FILTER (WHERE age >= 67) AS au_dela_de_67,
  COUNT(*) FILTER (WHERE anciennete BETWEEN 6.5 AND 7) AS pres_de_7_ans,
  COUNT(*) FILTER (WHERE EXISTS (
    SELECT 1 FROM data_administration_context.transparence AS t WHERE t.magistrat_id = veille.external_id
  )) AS en_session
FROM veille GROUP BY 1 ORDER BY 1;
```

La même table `veille` donne les positions administratives (`GROUP BY position_administrative`). Dans un
groupe de moins de 30 magistrats on écrit seulement les comptes dans le générateur.

## Remettre à zéro

Le script [empty-local-or-staging-except-accounts.mjs](../apps/api/scripts/empty-local-or-staging-except-accounts.mjs)
vide les sessions et ce qui en découle.

Il efface :

- les copies LOLFI et les magistrats
- les dossiers, les rapports et les documents
- les observations et les auditions
- les ingestions et leurs fichiers
- les juridictions et les magistrats exclus des membres
- les adresses électroniques rattachées à un magistrat ou non reconnues

Il garde :

- les comptes de connexion et les clients API
- le centre d'aide et ses fichiers
- les retours et les avis
- les représentants de la DSJ

Il refuse toute autre base que celle du local ou de staging. Il n'efface rien sans `--confirm` suivi du nom de
la base. Ne jamais le lancer pendant une ingestion.

### En local

```bash
pnpm --filter api local:empty-except-accounts                      # affiche ce qui serait effacé
pnpm --filter api local:empty-except-accounts --confirm fondation  # efface
```

Réingérer ensuite les deux archives puis remplir les écrans.

### Sur staging

Le script se lance depuis un poste car il n'est pas livré sur Scalingo. Ouvrir d'abord un tunnel vers la base
dans un premier terminal avec la clé SSH déclarée sur Scalingo.

```bash
scalingo --region osc-secnum-fr1 --app fondation-api-staging db-tunnel -i ~/.ssh/<clé> --port 10055 SCALINGO_POSTGRESQL_URL
```

Lancer ensuite les commandes suivantes dans un second terminal depuis la racine du dépôt.

```bash
staging() { scalingo --region osc-secnum-fr1 --app fondation-api-staging "$@"; }

# 1. Sauvegarder la base (l'identifiant de l'addon est donné par `staging addons`)
staging --addon <addon> backups-create

# 2. Pointer le script sur staging à travers le tunnel
export DATABASE_URL=$(staging env-get SCALINGO_POSTGRESQL_URL | sed -E 's#@[^/]+/#@127.0.0.1:10055/#; s#\?.*##')
export S3_BUCKET=$(staging env-get S3_BUCKET)
export S3_ACCESS_KEY=$(staging env-get S3_ACCESS_KEY)
export S3_SECRET_KEY=$(staging env-get S3_SECRET_KEY)

# 3. Copier les comptes hors du dépôt pour pouvoir les remettre en cas de problème
pg_dump "$DATABASE_URL" --data-only --column-inserts -t identity_and_access_context.users > ~/comptes-staging.sql

# 4. Vérifier ce qui serait effacé puis effacer
node apps/api/scripts/empty-local-or-staging-except-accounts.mjs
node apps/api/scripts/empty-local-or-staging-except-accounts.mjs --confirm fondation_a_3234
```

Pour finir :

- envoyer les deux archives dans l'ordre par la page "Importer une archive LOLFI" de staging
- remplir les écrans
- supprimer `~/comptes-staging.sql` car il contient les empreintes des mots de passe
- fermer les deux terminaux
