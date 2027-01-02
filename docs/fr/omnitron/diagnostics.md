---
id: "fr/omnitron/diagnostics"
slug: "/fr/docs/omnitron/diagnostics"
title: "Diagnostics opérationnels"
description: "Interpréter un résultat de diagnostic, retracer ses preuves et vérifier le rétablissement dans la CLI ou la Console."
locale: "fr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Diagnostics opérationnels {#operational-diagnostics}

Un diagnostic doit indiquer ce qui a échoué, ce qui a été observé et ce qui peut rétablir
le service. Omnitron utilise le même contrat de résultat dans les commandes, l'état de santé d'exécution et
les adaptateurs de notification. La capture ne signifie pas le rétablissement, et l'acceptation par le courtier
ne signifie pas qu'une personne a reçu un message.

`doctor` vérifie l'ensemble du schéma de base de données interne, y compris la table
`metrics_samples` de Titan. La vérification de type des tests normaux garantit que la liste
des tables requises couvre les tables de modules héritées ainsi que les propres tables d'Omnitron.
Une table de métriques manquante constitue un résultat de base de données, et non un graphique vide sain.

## Enquêter sur une défaillance {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` inspecte à la demande les volumes hôtes montés (en regroupant par empreinte
de socket, périphérique et identifiant de système de fichiers, et en signalant `capacityVaries`, `infra.minio-capacity`,
`infra.storage-reserve`, `infra.volume-capacity` et `infra.health-probe`),
`--compare-volumes <file>` compare un instantané de volume enregistré (`infra.volume-comparison`),
et `--storage-job <file>` (mutuellement exclusif avec `--compare-volumes`) vérifie
un fichier JSON `StorageJobPolicy` local par rapport à une lecture `OmnitronInfra.observeStorage()`
sans réserver d'espace ni vérifier les écritures (`data.jobCoverage`,
`writeVerified: false`, résultat `infra.storage-job` en cas de couverture incomplète ;
`data.complete` continue de refléter uniquement les vérifications intégrées).

Les diagnostics de nœud de la Console affichent les mêmes indicateurs de santé que la CLI. L'indicateur
`runtime-diagnostics` conserve les défaillances d'exécution non résolues. Développez
**Preuves et rétablissement** pour voir les causes, le nombre d'occurrences et les étapes suivantes ; le
lien vers les journaux conserve le nœud sélectionné. Changer de nœud efface immédiatement les lectures
du nœud précédent. La boîte de dialogue affiche un état de chargement jusqu'à ce que le nœud sélectionné
réponde, et une requête plus ancienne ne peut pas écraser une vérification plus récente.

| Périmètre de défaillance | Preuves et réponse |
| --- | --- |
| Processus applicatif | Titan classifie les erreurs opérationnelles et contrôle l'arrêt ; Omnitron supervise l'état du processus et capture les journaux |
| Processus démon | Les rejets non gérés, les exceptions non interceptées et les échecs de démarrage produisent des diagnostics structurés et expurgés |
| Tâches planifiées | Le nettoyage des sessions, les métriques, l'évaluation des alertes, le battement de cœur de la flotte, la rotation des journaux et la réplication conservent l'état d'échec jusqu'à une exécution réussie |
| Dépendances de démarrage | Les migrations échouées, l'enregistrement de planificateur manquant, la télémétrie, les traces et l'élection du leader restent visibles dans l'état de santé |
| Base de données | Le rejet de requête, les causes imbriquées, les codes du pilote, les échecs de transaction/restauration et l'intégrité des migrations restent identifiables |
| Observateurs d'événements | Les défaillances asynchrones régulières et par joker atteignent l'appelant ; les défaillances d'observateurs du cycle de vie des notifications dégradent la santé sans renvoyer les messages déjà remis |
| Remise des alertes | La boîte d'envoi d'alertes existante conserve les transitions en attente et consigne les échecs de remise, y compris les consommateurs absents |
| Transport de notification | L'adaptateur de diagnostic distingue les publications en file d'attente, en double, avec consommateur indisponible et en échec |

L'état de santé d'exécution est une projection bornée de ce processus démon, et non un second
magasin d'événements persistant. Il conserve au maximum 100 codes de diagnostic actifs et compte
les répétitions. Le journal du démon constitue l'enregistrement persistant. Les enregistrements évincés sont signalés comme
une perte de couverture de projection ; le redémarrage efface l'état local au processus, pas le journal.
Les défaillances non gérées ne sont pas automatiquement déclarées rétablies. Les tâches périodiques n'effacent
leur propre résultat qu'après leur prochaine exécution réussie.

La limite stderr d'urgence utilise des écritures synchrones natives. Un disque plein, un tube
fermé ou un descripteur non accessible en écriture ne peut pas émettre une erreur de flux non gérée et terminer
le propriétaire pendant qu'il signale une autre défaillance. Les écritures échouées conservent leur compteur,
leur dernière erreur et leur horodatage dans l'état de santé `runtime-diagnostics`, même après la résolution
du résultat d'origine. Ces enregistrements restent dans une mémoire bornée ; un stockage indisponible
signifie qu'ils ne sont pas enregistrés durablement. La tentative d'écriture suivante réussie efface
l'erreur de sortie actuelle, tandis que le compteur d'échecs est conservé. L'état de santé du collecteur de journaux Titan
et le journal de consignation durable signalent leurs propres échecs asynchrones et
accusés de validation ; accepter un appel de journalisation ne prouve pas la persistance.

Le moniteur de processus observe les exceptions sans remplacer la politique d'arrêt de Titan.
Une exception fatale n'est pas rendue sûre par sa journalisation. Un état sain ne prouve pas
non plus l'exactitude de l'application : enregistrez des contrôles de santé métier et
surveillez leur couverture. Les anciens démons dépourvus de l'indicateur d'exécution apparaissent comme
une couverture non examinée dans `doctor`.

## Un hôte en cours d'exécution avec un disque défaillant {#host-storage-health}

*Disponible à partir d'Omnitron 0.4.15.*

Un serveur peut continuer à répondre aux requêtes après avoir perdu un côté d'un miroir à deux disques. Le disque restant assure les lectures et les écritures, mais une autre défaillance peut mettre la grappe hors ligne. Un graphique d'espace libre ou un contrôle de santé applicatif réussi ne peut pas vous indiquer combien de copies des données subsistent.

Chaque démon Linux lit son propre inventaire de stockage noyau selon l'intervalle de surveillance. La règle intégrée **Linux storage degraded** ouvre une alerte critique dès la première panne confirmée. Pour un miroir RAID1, ces trois observations peuvent apparaître dans le même incident.

| Observation du noyau | Interprétation par l'opérateur |
| --- | --- |
| `md0` signale `degraded=1` et un membre synchronisé sur deux | Le miroir a perdu sa redondance. |
| `nvme1` signale `state=dead` | Linux ne peut plus utiliser ce contrôleur. |
| `nvme1n1` signale `sectors=0` | L'espace de noms n'expose actuellement aucune capacité utilisable. |

Ouvrez **Alertes** pour identifier le nœud émetteur. Avec un accès en lecture système, **Inspecter le stockage** vous amène directement à l'onglet **Stockage** de cet hôte. Utilisez `omnitron --json system --node <node-id>` pour obtenir les mêmes données via le maillage authentifié. Une panne noyau identifie les périphériques affectés. Un technicien matériel peut utiliser ces observations pour distinguer un disque défaillant de problèmes liés à l'emplacement, au contrôleur ou à l'alimentation électrique.

Les échantillons répétés mettent à jour le même incident. Un nœud déconnecté, un périphérique illisible ou un miroir encore en cours de reconstruction ne peut pas confirmer le rétablissement. Une fois que le démon observe la restauration des périphériques affectés ou de leurs miroirs associés, il enregistre une transition résolue. Le démon d'origine délivre les transitions critiques via son collecteur d'alertes configuré. Le contrôleur affiche l'incident lorsque le nœud se synchronise. Mettez d'abord à jour le contrôleur, puis les nœuds surveillés. Les anciens démons peuvent signaler l'espace libre sans signaler l'état de santé matériel.

## Processus, santé et prérequis de démarrage {#process-health-and-start-prerequisites}

`stack list`, `stack status` et la Console affichent le cycle de vie des processus séparément de
la santé de l'application. **En cours d'exécution** signifie que les processus attendus ont été observés en ligne ;
cela ne prouve pas que leurs contrôles métier ont réussi. **Sain**, **Avertissement de santé**,
**Défaillant** et **Santé inconnue** décrivent ces contrôles. Une application délibérément arrêtée
a un état de santé **À l'arrêt**, plutôt qu'un échec de sonde inventé.

Les détails de la pile conservent l'application, le nœud physique et les contrôles en échec ou en
avertissement. Une réplique saine ne peut pas masquer une réplique non observée sur un autre nœud.
Les mesures manquantes et les lectures de propriétaire/nœud échouées restent inconnues. Les lecteurs locaux
simultanés de la pile partagent une même observation du propriétaire, et un processus remplacé pendant cette lecture
ne peut pas hériter de l'état de santé du processus précédent. La CLI et la Console utilisent la même lecture
via `stackHealthReading` et `healthLabel` depuis `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prérequis de démarrage** (`stack diagnose`) est un contrôle préalable distinct en lecture seule :
il explique ce que le démarrage nécessiterait ou modifierait. Il ne démarre pas d'applications
et ne peut pas établir la santé d'un lancement futur.

## Propriété de l'infrastructure de pile {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` et le diagnostic de pile de la Console inspectent
l'autorité de provisionnement avant de vérifier les services inférés. Pour une propriété d'infrastructure
`controller` et `external`, **Propriété de l'infrastructure** explique qui
détient le provisionnement et les migrations, et **Connexions applicatives** reste **inconnu**
tant que l'accessibilité des points de terminaison, les identifiants et le schéma n'ont pas été effectivement vérifiés.
Le nœud ne crée pas de bases de données ni de conteneurs de substitution pour rendre cette lecture
verte. Des déclarations d'infrastructure conflictuelles ou une liaison source de contrôleur manquante
bloquent le diagnostic avec une raison de configuration. Voir
[la propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership).

## Connexion RPC et réplication {#rpc-connection-and-replication}

Exécutez `omnitron node check <id>` ou ouvrez **Nodes → Diagnostics**. Les deux utilisent la même lecture de connexion. Une application en cours d'exécution, une machine joignable en SSH et une session RPC authentifiée fonctionnelle constituent des observations distinctes.

Les vues de stack et de release affichent **Inventory observed** ou **Inventory unavailable**. Ce dernier état signifie que le contrôleur n'a pas pu lire la propriété des applications ; cela ne prouve pas que l'hôte ou le transport soit hors ligne. La topologie conserve ce nœud comme **unknown**, et `stack status` signale son inventaire comme **unobserved**. Utilisez les diagnostics du nœud pour distinguer une défaillance de connexion d'un propriétaire de processus indisponible ; la réplication peut rester active même lorsque l'inventaire des applications est indisponible.

| Observation | Signification et étape suivante |
| --- | --- |
| Connecté directement / via SSH | Heartbeat RPC récent et justificatif de service vérifié ; vérifiez la réplication séparément |
| Ouverture / authentification | L'établissement de la connexion est en cours |
| Déconnecté / nouvelle tentative | Consultez l'erreur de transport, l'erreur de nettoyage, l'heure de la prochaine tentative et le numéro de tentative |
| Heartbeat obsolète | L'accessibilité actuelle est inconnue ; un ancien ping réussi ne reflète pas l'état de santé actuel |
| Rattrapage en cours | La livraison est active, mais la plus ancienne entrée en attente date d'au moins 60 secondes |
| Livraison active, âge indisponible | Un nœud plus ancien signale des acquittements mais ne peut pas prouver l'âge de la file ; mettez-le à niveau pour vérifier le retard |
| Réplication en retard | Des entrées sont en attente et aucun acquittement n'est arrivé depuis 60 secondes |
| Réplication en échec | Inspectez l'erreur de lecture, d'ingestion ou d'acquittement signalée ; les entrées en file restent en attente |
| Réplication inconnue | Aucune connexion authentifiée récente ni mesure de réplication fraîche n'est disponible |

Le maître effectue normalement une récupération (pull) toutes les 15 secondes. **En synchronisation** signifie que la file est vide. **À jour** exige à la fois un acquittement récent et une plus ancienne entrée en attente de moins de 60 secondes. Un acquittement récent seul ne peut le prouver : un arriéré volumineux et ancien peut encore être en cours de rattrapage. Les nœuds plus anciens dépourvus de preuve d'âge de file affichent **livraison active, âge de la file indisponible**, plutôt qu'un état de synchronisation vert. Le détail du diagnostic inclut `oldestPendingAgeMs`, `lastSyncAgeMs` local au nœud (pour éviter les décalages d'horloge) et `deliveryRatePerSecond` sur une fenêtre glissante de 60 secondes, temps d'inactivité compris. Seules les lignes nouvellement acquittées comptent ; les acquittements en double ne mettent pas à jour la progression. Les échecs de lecture en base de données se propagent comme indisponibles, jamais comme une file vide. L'ancien champ `connected` de l'esclave représente son canal push optionnel et ne constitue pas une preuve de la réplication pilotée par le maître. Une requête d'état en échec est affichée comme **indisponible**, avec sa raison.

Le relais de télémétrie optionnel dispose de sa propre observation explicite, interprétée à l'identique par la CLI et la Console via `relayReading(data)` depuis `@omnitron-dev/omnitron/relay-reading`. Un contrôleur utilisant un agrégateur de base de données local signale **base de données locale** sans nécessiter de transport distant. Un relais arrêté, une destination manquante, une défaillance de transport ou des entrées abandonnées restent visibles. Les workers signalent **non applicable** car leurs journaux et métriques utilisent la boîte d'envoi durable de réplication ; inspectez ses preuves d'acquittement ci-dessus. Il s'agit d'une réponse explicite du nœud, jamais d'une déduction tirée d'une erreur de service manquant. Les nœuds plus anciens sans ce contrat, les échecs d'authentification et les échecs de lecture restent **indisponibles** avec une raison, sans compteurs fabriqués indiquant zéro perte.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Les événements de déconnexion Netron et les échecs de heartbeat déclenchent une reconnexion avec temporisation exponentielle de 5 secondes à 2 minutes. Le nettoyage du pair et du tunnel SSH s'exécute indépendamment et dispose d'un délai combiné de cinq secondes, de sorte qu'une fermeture bloquée ne peut pas désactiver les nouvelles tentatives. Une connexion de remplacement s'authentifie de nouveau. `authenticated` ne devient vrai qu'après que ce pair a accepté le justificatif de service, et est réinitialisé à la déconnexion. Les réponses de l'ancien pair ne peuvent pas écraser son état ni acquitter de nouveaux travaux. Les opérations RPC ne sont pas rejouées implicitement ; seules les opérations explicitement réessayables et idempotentes activent les nouvelles tentatives.

`OmnitronNodes.getMeshStatus()` inclut `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` et `lastPullAt`. Ces horodatages décrivent des observations, et non des garanties entre deux interrogations. La Console actualise une fenêtre de diagnostic ouverte toutes les cinq secondes et met les requêtes en pause lorsqu'elle est masquée ou occupée.

## Services classiques et travaux terminés {#classic-services-and-completed-work}

Les applications lancées via `script` déclarent `readiness` dans leur entrée d'écosystème. Sans cela, elles restent à l'état `degraded` avec `readiness_not_configured` : `online` seul n'établit pas la disponibilité. Les applications à amorçage natif utilisent `hooks.onHealthCheck` ; des sondes HTTP optionnelles peuvent compléter ce verdict.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Une sonde HTTP exige le statut attendu (200 par défaut), refuse les redirections et vérifie optionnellement la correspondance exacte de champs JSON de premier niveau. Cela vérifie un contrat déclaré, et non l'ensemble des opérations métier. Utilisez `/` sans `expect` pour un frontend ; utilisez des champs métier pour un service. Les réponses sont limitées à 64 Kio ; les diagnostics n'incluent jamais les corps de réponse ni les chaînes de requête des URL. Les identifiants dans les URL sont refusés.

Pour un worker d'arrière-plan classique, déclarez une sonde `heartbeat` :

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Effectuez le signalement **après un travail réellement terminé**, et non sur un minuteur indépendant de ce travail :

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Les échecs doivent publier `unhealthy` avec des vérifications en échec nommées et une indication de reprise. Un premier rapport `degraded` peut expliquer que le premier cycle est encore en attente. Attendez chaque écriture ; l'assistant remplace atomiquement un fichier en mode 0600. C'est une opération sans effet en dehors du superviseur lorsqu'aucun chemin de rapport n'est configuré. Il n'y a pas de heartbeat sain automatique. Définissez la limite de fraîcheur pour couvrir le travail réel plus son intervalle d'inactivité normal ; un rapport manquant, obsolète, mal formé ou daté dans le futur fait échouer la disponibilité.

Omnitron transmet `OMNITRON_HEALTH_FILE` (résolu par rapport au `cwd` de l'application) et un nouveau `OMNITRON_RUN_ID` à chaque lancement classique. Les wrappers doivent hériter de ces variables. Un rapport provenant d'un lancement précédent est rejeté. D'autres langages peuvent publier atomiquement le même contrat JSON en UTF-8 :

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` est le temps Unix en millisecondes au moment de l'achèvement ; utilisez l'heure réelle, et non cet exemple. Les rapports acceptent de 1 à 32 vérifications nommées et au maximum 64 Kio. Les liens symboliques et les fichiers spéciaux sont refusés. Un échec global ne peut pas être masqué par des vérifications réussies. Les workers à amorçage natif utilisent le hook de santé de Titan plutôt que des fichiers de heartbeat.

Les mesures sont déclenchées à la demande par les lecteurs d'état de santé. Les lectures concurrentes partagent une même sonde ; les résultats sont mis en cache pendant `intervalMs` (5 secondes par défaut). Une modification de configuration ou un nouveau lancement invalide ce cache. Les transitions d'état produisent des événements de journal daemon `application.readiness.changed`. La commande CLI `health`, les sondes `health-check` déclarées et la Console utilisent ces mêmes mesures. Après avoir ajouté une déclaration de heartbeat, redémarrez son worker afin qu'il reçoive les variables du canal.

### Releases immuables {#immutable-releases}

Un opérateur peut ajouter une sonde de disponibilité HTTP sans modifier une release installée. Dans le fichier `~/.omnitron/config.json` du nœud, `applicationReadiness` associe des noms d'applications qualifiés exacts au même contrat de sonde. Par exemple :

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Fusionnez ce champ dans la configuration existante du daemon ; ne remplacez pas les autres paramètres. Un redémarrage contrôlé du daemon l'active. Les jokers et l'injection de heartbeat sont refusés. Il s'agit d'une solution de repli lorsque l'application ne possède pas de déclaration de disponibilité ; une déclaration propre à l'application prévaut. La santé métier native est toujours préservée. Une nouvelle release de l'application devrait déclarer son propre contrat, permettant de retirer cette solution de repli opérateur lors d'un déploiement normal.

## État des conteneurs et intention du stack {#container-state-and-stack-intent}

L'indicateur Docker lit Docker et le registre local des stacks. Les conteneurs d'un stack local activé ou en cours d'exécution sont requis : les conteneurs manquants ou arrêtés font échouer l'état de santé. Les contrôles de santé en état `unhealthy` ou `starting` restent visibles. Un conteneur proprement arrêté d'un stack local connu comme désactivé est signalé comme intentionnellement inactif ; son ancien contrôle de santé en échec n'est pas traité comme une défaillance actuelle. Cela ne démarre, ne supprime ni ne recrée jamais de conteneurs. Un conteneur arrêté omis de l'**inventaire actuel du réconciliateur** de son stack actif est signalé comme retiré. Un nom de stack correspondant seul ne peut pas prouver le retrait. Un conteneur retiré qui continue de tourner reste un avertissement, et les conteneurs requis manquants continuent de provoquer un échec.

Une propriété inconnue constitue un avertissement, et non la preuve qu'un conteneur est inutile. Une configuration non chargée, des stacks non enregistrés et des lectures d'état souhaité en échec restent explicites. Inspectez la configuration du projet, le démarrage du stack et les journaux des conteneurs avant de modifier l'intention. L'indisponibilité de Docker fait échouer l'indicateur même lorsqu'un état en cache du réconciliateur indiquait que tout était prêt. Toutes les raisons d'échec simultanées sont conservées.

## Disponibilité métier {#domain-readiness}

L'état du processus et la disponibilité répondent à des questions différentes. `online` signifie que le processus supervisé est en cours d'exécution. Un worker disposant d'une boucle d'événements fonctionnelle peut tout de même être incapable de valider des données ou de mener à bien son opération métier.

Implémentez `hooks.onHealthCheck(app)` dans l'amorçage et retournez le contrat public `AppHealthAnswer` :

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Nommez la dépendance ou le flux en échec. Incluez le code d'erreur stable, la condition observée, l'effet sur le service et la prochaine vérification utile. Retournez ces informations dans `checks[].message` ; un objet privé `details` n'est pas transmis en tant que vérifications de diagnostic. Le daemon préfixe les noms d'application/de processus et achemine les mêmes messages vers `omnitron health <app>` et la vue de santé des applications de la Console.

- Sondez le succès effectif du travail et la fraîcheur des données, et non la connectivité seule. Redis peut répondre à `PING` tout en rejetant les écritures avec une erreur OOM ; un collecteur peut recevoir des événements sans en valider aucun.
- Tenez compte de chaque flux requis. Des résultats manquants, des cycles obsolètes et des réponses illisibles ne doivent pas devenir sains par le biais d'une liste vide ou d'un statut par défaut.
- Préservez le verdict d'échec d'un worker lors de l'adaptation d'un ancien format de santé. Ne le promouvez pas simplement parce que l'adaptateur ne peut pas identifier la cause.
- Journalisez les transitions d'échec et de rétablissement avec le logger structuré de Titan. Incluez l'identité de la ressource et les preuves, supprimez les sondages sains inchangés, et évitez les secrets ainsi que les charges utiles brutes des requêtes.
- Ne rétablissez l'état sain qu'après la réussite du travail requis. La reconnexion d'une source peut laisser une fenêtre de données incomplète pendant plusieurs minutes ; conservez cette explication jusqu'à ce que la fenêtre soit exploitable. N'effacez pas les preuves d'échec et n'inventez pas de données manquantes.

Pour agréger des vérifications métier déjà terminées en une seule réponse `AppHealthAnswer` sans répéter les sondes (tout en préservant les échecs non critiques tolérés), utilisez `aggregateAppHealth(checks, { running, nonCritical })` exporté depuis `@omnitron-dev/omnitron/health`.

Pour vérifier les tables, colonnes et clés étrangères PostgreSQL requises au démarrage sans embarquer le runtime du daemon Omnitron, importez le vérificateur de schéma autonome depuis `@omnitron-dev/omnitron/readiness` (réexporté depuis `@omnitron-dev/titan-database/readiness`) :

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Pour les expérimentations enregistrées, placez les adaptateurs de diagnostic en dehors des artefacts immuables des workers. Vérifiez les artefacts épinglés avant et après l'activation, et ne redémarrez que le worker concerné. La reprise opérationnelle ne doit pas créer silencieusement une nouvelle implémentation sous une identité d'expérimentation existante.

## Superviser la maintenance avec le même contrat de santé {#supervise-maintenance-with-the-same-health-contract}

Déclarez la maintenance d'infrastructure en tant qu'application de l'écosystème lorsqu'elle nécessite un cycle de vie indépendant. Utilisez Titan Scheduler pour les intervalles, la prévention des chevauchements et l'arrêt. Retournez des vérifications nommées via `onHealthCheck`, afin que la CLI et la Console signalent la même politique, la dernière tentative terminée, la capacité des dépendances et l'action de récupération. Un déclenchement du planificateur seul ne prouve pas que son opération a réussi.

Pour un pipeline de flux durable, une politique de nettoyage sûre nécessite à la fois une limite d'âge et un acquittement par chaque groupe de consommateurs. Inspectez les positions des groupes et les entrées en attente de manière atomique avec la suppression ; une limite calculée lors d'une observation précédente peut déjà être obsolète. Refusez le nettoyage lorsque le consommateur de journal requis est absent. Bornez le travail par cycle et réessayez en recalculant la limite après une réponse perdue. Configurez par défaut un composant de maintenance réutilisable en mode observation ; faites de la suppression active une politique de déploiement explicite.

La récupération de capacité doit rester possible lorsque les écritures normales sont rejetées. Par exemple, le rognage de flux en ligne attaché à `XADD` ne peut pas libérer de mémoire lorsque Redis rejette l'intégralité de l'écriture pour cause de manque de mémoire (OOM). Testez le nettoyage indépendant dans ces conditions réelles de défaillance, ainsi qu'avec des entrées en attente, un arriéré non lu, plusieurs consommateurs et la création de consommateurs entre l'observation et l'exécution. Un indicateur de capacité doit lire le budget d'écriture et conserver l'état de défaillance jusqu'à la reprise d'un travail utile.

Journalisez les transitions d'état et des résumés bornés du travail effectué, plutôt que chaque interrogation réussie. Affichez le mode observation uniquement et le nettoyage bloqué comme une disponibilité dégradée, avec la raison pour laquelle les données ont été conservées. Gardez la maintenance séparée des artefacts applicatifs immuables lorsqu'un changement de politique opérationnelle ne doit pas modifier l'implémentation enregistrée d'une expérience. Documentez également les propres limites de rétention du producteur ; une garde de maintenance ne peut pas promettre des garanties plus fortes que l'ensemble du pipeline.

## Un contrat indépendant du transport {#one-transport-independent-contract}

Importez depuis `@omnitron-dev/omnitron/diagnostics`, ou depuis `@omnitron-dev/titan/diagnostics` dans une application Titan autonome.

- `DiagnosticFinding` : `id` stable, gravité, titre, preuves et remède optionnel.
- `DiagnosticEvent` : un constat accompagné de `eventId`, d'un horodatage, d'une source, d'un état levé/résolu et d'identifiants optionnels de corrélation ou de ressource.
- `DiagnosticSink.deliver(event)` : retourne un reçu de mise en file d'attente ou de doublon, ou rejette.
- `describeError` : formatage borné et protégé contre les cycles des causes imbriquées, incluant `AggregateError` et les codes des pilotes de base de données. `describeError(error, 0, sensitiveValues)` caviarde également les valeurs d'identifiants fournies avant de tronquer les messages ou les causes imbriquées ; utilisez-le lorsqu'une erreur de sous-processus peut contenir des identifiants en tant qu'arguments positionnels.
- `sanitizeDiagnostic` : valide le contrat, filtre les champs par liste blanche, caviarde les formes courantes d'identifiants et borne le texte et les preuves avant la livraison.

N'envoyez que des faits opérationnels. Le caviardage des identifiants est une défense, pas une autorisation d'inclure des corps de requête, des données personnelles, des littéraux SQL ou des métadonnées arbitraires. Les piles brutes, les en-têtes et les objets de charge utile ne sont pas transmis par l'adaptateur.

## Adaptateur de notification Titan optionnel {#optional-titan-notification-adapter}

Les intégrations spécifiques aux messageries sont délibérément séparées. Le pont universel utilise un transport `titan-notifications` configuré, sa file d'attente, sa politique de nouvelle tentative et sa DLQ. Il ne crée aucun moteur de livraison concurrent et n'envoie rien tant qu'il n'est pas explicitement câblé et invoqué.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Enregistrez un consommateur avant de publier. Les messages utilisent le type `operational.diagnostic` et les métadonnées `schemaVersion: 1`. Le canal par défaut est `diagnostics.operational` ; les événements critiques ou d'erreur demandent une priorité urgente ou élevée. La déduplication utilise l'identité et la transition de l'événement avec une fenêtre de transport de 24 heures. Réutilisez la même identité lors des nouvelles tentatives. Une livraison en dehors de cette fenêtre peut entraîner des doublons, et les récepteurs doivent rester idempotents. Un reçu de mise en file d'attente n'acquitte que le courtier. L'acquittement du consommateur, les nouvelles tentatives et la gestion de la DLQ déterminent la livraison ultérieure ; aucune garantie de livraison exactement une fois de bout en bout n'est revendiquée.

`DiagnosticDeliveryError` signifie l'absence de consommateur ou une publication non confirmée. Un flux en échec rejette l'ensemble de la diffusion, même si d'autres flux l'ont acceptée. Réessayez avec la même identité d'événement : les flux confirmés dédupliquent la nouvelle tentative, tandis que les flux en échec peuvent l'accepter. Les pannes Redis et les acquittements invalides ne comptent jamais comme des doublons. Les causes liées au transport sont conservées avec caviardage des identifiants, y compris lorsqu'un observateur d'erreur échoue parallèlement à la publication. Cela permet à un producteur durable existant de conserver son enregistrement en attente jusqu'à ce que tous les flux correspondants acquittent l'événement.

Les clés de déduplication explicites conservent la ponctuation grâce à l'encodage pourcentage. Lors d'une mise à niveau, les clés précédemment modifiées par substitution de tiret bas démarrent une nouvelle fenêtre de déduplication du courtier. L'idempotence du consommateur doit couvrir les nouvelles tentatives qui traversent cette limite de déploiement.

## Connecter la boîte d'envoi d'alertes Omnitron existante {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` convertit la charge utile de `monitoring.alertSink` vers le contrat partagé. Appelez-le depuis la méthode exposée configurée comme votre récepteur d'alertes. Il conserve des identités stables entre les nouvelles tentatives et produit des identités d'événement distinctes pour le déclenchement et la résolution.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

La boîte d'envoi d'alertes livre actuellement les transitions d'alertes critiques aux récepteurs configurés. Cet adaptateur ne transmet pas automatiquement toutes les lignes de journal ni tous les constats d'exécution. Son horodatage enregistre la réception au niveau de l'adaptateur ; l'identité d'alerte d'origine reste disponible pour la corrélation. Le routage de messagerie, les identifiants, la politique de destinataires et l'escalade relèvent de la responsabilité du consommateur et doivent être ajoutés séparément.

## Liste de contrôle pour l'injection de pannes {#failure-injection-checklist}

Testez un accès refusé, une base de données inaccessible, un échec de restauration (rollback), un consommateur d'alertes absent, un gestionnaire d'événements rejeté ainsi que la reprise après chaque défaillance transitoire. Vérifiez la cause d'origine, l'état de santé et le code de sortie, puis assurez-vous que les nouvelles tentatives ne répètent pas les effets déjà validés. Les [garanties de migration](migrations.md) décrivent les limites de transaction et de somme de contrôle utilisées par toutes les couches du framework.


## Épuisement du stockage et propriété de l'exécution {#storage-exhaustion-and-execution-ownership}

Une écriture d'état en arrière-plan qui échoue est observée immédiatement et conservée par le propriétaire résident. Elle ne devient pas un rejet de promesse non géré. Les instantanés du propriétaire signalent les écritures en attente, le nombre d'écritures échouées et l'erreur de persistance en cours ; `execution.state-persistence` met ce même constat à disposition dans l'état de santé de la CLI et de la Console. Un instantané **complet** ultérieur réussi ou une réinitialisation peut restaurer la durabilité de l'état courant. D'ici là, le vidage d'état du propriétaire échoue et un arrêt propre ne peut pas être certifié.

L'indicateur de santé `log-sinks` signale les défaillances des destinations backend et les pertes d'octets. `execution.log-sinks` signale les preuves équivalentes du propriétaire résident. Les journaux sains continuent de recevoir des enregistrements lorsqu'une autre destination est pleine. Des écritures ultérieures réussies n'effacent pas les octets précédemment non confirmés ou abandonnés, et le texte d'erreur personnalisé du transport est exclu de la réponse de santé. Inspectez la capacité des récepteurs et les journaux conservés avant d'affirmer l'exhaustivité de l'historique.

Un code de sortie nul du backend seul ne prouve pas un arrêt intentionnel de la plateforme. Lorsque le propriétaire a disparu, le superviseur exige un reçu `clean:true` correspondant au PID du propriétaire qu'il a observé et au démarrage actuel de l'hôte avant de se terminer à l'état arrêté. Un reçu sale, manquant ou obsolète maintient le gardien bloqué avec un motif de réconciliation ; il ne lance jamais un autre propriétaire par-dessus des processus applicatifs survivants. Si le propre fichier d'état du superviseur ne peut pas être écrit, son statut privé conserve cet échec de persistance en mémoire.

Sur les maîtres gérés dotés de `storageRoots` virtuels, `ControllerMetricsStorage` protège les réserves de l'hôte en différant les écritures de métriques PostgreSQL en dessous du seuil de réserve `1/16` (tout en maintenant les balayages de rétention actifs) et en limitant les jauges périodiques répétées (`sampledOut` vs `droppedSamples` ; voir la [protection des réserves d'hôtes virtuels](./observability.md#virtual-host-reserve-protection)). Les planificateurs de lots de confiance adossés à [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lèvent `StorageJournalFullError` (`reason: 'limit' | 'storage'`) lorsque le quota du journal ou la limite d'emplacements est atteint, conservent les réservations versionnées prêtes malgré les refus de capacité jusqu'au retrait vérifié via `declineReady`, exposent `recoverCommitted` (avec attribution optionnelle de session de réception exclusive via `guardStorageRecovery` / `readStorageRecovery` et `storageRecoveryDigest`), proposent en option des reçus de validation `retainCommit: true` (`readCommitted` et `acknowledgeStorageCommit` partageant 256 emplacements de contrôleur), ainsi que `readObligation` et `readClaim` en lecture seule (pour les approbations `storage-job/2` étayées par preuves) sur `TrustedJournal`, réconcilient les soumissions interrompues via `reconcile(id)` sur le descripteur `bindStorageJob(...)` sans émettre de nouvelles réservations, et rattachent des travailleurs de confiance dédiés via `@omnitron-dev/omnitron/storage-bootstrap`.
