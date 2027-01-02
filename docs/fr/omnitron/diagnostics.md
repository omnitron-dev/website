---
id: "fr/omnitron/diagnostics"
slug: "/fr/docs/omnitron/diagnostics"
title: "Diagnostics opérationnels"
description: "Interpréter un constat de diagnostic, retracer ses preuves et vérifier le rétablissement dans la CLI ou la Console."
locale: "fr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# Diagnostics opérationnels {#operational-diagnostics}

Un diagnostic doit indiquer ce qui a échoué, ce qui a été observé et ce qui peut rétablir le service. Omnitron utilise le même contrat de constat dans les commandes, la santé d'exécution et les adaptateurs de notification. La capture ne signifie pas le rétablissement, et l'acceptation par le courtier ne signifie pas qu'une personne a reçu un message.

`doctor` vérifie l'intégralité du schéma de la base de données interne, y compris la table `metrics_samples` de Titan. La vérification de types des tests standards contrôle que la liste des tables requises couvre les tables des modules hérités ainsi que les propres tables d'Omnitron. Une table de métriques manquante constitue un constat de base de données, et non un graphique vide et sain.

## Examiner une défaillance {#investigate-a-failure}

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

`doctor --volumes-only` inspecte à la demande les volumes hôtes montés (en regroupant par empreinte de socket, périphérique et identifiant de système de fichiers, et en signalant `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` et `infra.health-probe`), `--compare-volumes <file>` compare avec un instantané de volume enregistré (`infra.volume-comparison`), et `--storage-job <file>` (mutuellement exclusif avec `--compare-volumes`) vérifie un JSON local `StorageJobPolicy` par rapport à une lecture `OmnitronInfra.observeStorage()` sans réserver d'espace ni vérifier les écritures (`data.jobCoverage`, `writeVerified: false`, constat `infra.storage-job` en cas de couverture incomplète ; `data.complete` continue de refléter uniquement les vérifications intégrées).

Les diagnostics de nœud de la Console affichent les mêmes indicateurs de santé que la CLI. L'indicateur `runtime-diagnostics` conserve les défaillances d'exécution non résolues. Développez **Preuves et rétablissement** pour voir les causes, le nombre d'occurrences et les prochaines étapes ; le lien vers les journaux conserve le nœud sélectionné. Changer de nœud efface immédiatement les relevés du nœud précédent. La boîte de dialogue affiche un état de chargement jusqu'à ce que le nœud sélectionné réponde, et une requête plus ancienne ne peut pas écraser une vérification plus récente.

| Limite de défaillance | Preuves et réponse |
| --- | --- |
| Processus applicatif | Titan classifie les erreurs opérationnelles et contrôle l'arrêt ; Omnitron supervise l'état des processus et capture les journaux |
| Processus démon | Les rejets non gérés, les exceptions non interceptées et les échecs de démarrage produisent des diagnostics structurés et expurgés |
| Tâches planifiées | Le nettoyage des sessions, les métriques, l'évaluation des alertes, le battement de cœur de la flotte, la rotation des journaux et la réplication conservent l'état d'échec jusqu'à une exécution réussie |
| Dépendances de démarrage | Les migrations échouées, l'enregistrement manquant du planificateur, la télémétrie, les traces et l'élection du leader restent visibles dans l'état de santé |
| Base de données | Le rejet de requête, les causes imbriquées, les codes de pilote, les échecs de transaction/annulation et l'intégrité des migrations restent identifiables |
| Observateurs d'événements | Les échecs asynchrones normaux et génériques atteignent l'appelant ; les échecs des observateurs du cycle de vie des notifications dégradent la santé sans renvoyer les messages déjà remis |
| Remise des alertes | La boîte d'envoi des alertes existante conserve les transitions en attente et enregistre les échecs de remise, y compris les consommateurs absents |
| Transport des notifications | L'adaptateur de diagnostic distingue les publications en file d'attente, en double, avec consommateur indisponible et en échec |

La santé d'exécution est une projection bornée de ce processus démon, et non un second magasin d'événements persistant. Elle conserve au maximum 100 codes de diagnostic actifs et comptabilise les répétitions. Le journal du démon constitue l'enregistrement persistant. Les enregistrements évincés sont signalés comme une perte de couverture de projection ; le redémarrage efface l'état local au processus, pas le journal. Les défaillances non gérées ne sont pas automatiquement déclarées rétablies. Les tâches périodiques n'effacent leur propre constat qu'après leur prochaine exécution réussie.

La limite d'urgence sur stderr utilise des écritures synchrones natives. Un disque plein, un tube fermé ou un descripteur non accessible en écriture ne peut pas émettre d'erreur de flux non gérée et mettre fin au propriétaire pendant qu'il signale une autre défaillance. Les écritures échouées conservent leur compteur, leur dernière erreur et leur horodatage dans la santé de `runtime-diagnostics`, même après la résolution du constat d'origine. Ces enregistrements restent en mémoire bornée ; un stockage indisponible signifie qu'ils ne sont pas enregistrés de manière durable. La prochaine tentative de sortie réussie efface l'erreur de sortie actuelle, tandis que le compteur d'échecs est conservé. La santé du collecteur de journaux Titan et le journal durable des logs signalent leurs propres échecs asynchrones et accusés de validation ; accepter un appel de journalisation ne prouve pas la persistance.

Le moniteur de processus observe les exceptions sans remplacer la politique d'arrêt de Titan. Une exception fatale ne devient pas sans danger du simple fait d'être journalisée. Un statut sain ne prouve pas non plus l'exactitude de l'application : enregistrez des vérifications de santé métier et surveillez leur couverture. Les anciens démons dépourvus de l'indicateur d'exécution apparaissent comme une couverture non examinée dans `doctor`.

## Un hôte en cours d'exécution avec un disque défaillant {#host-storage-health}

*Disponible à partir d'Omnitron 0.4.15.*

Un serveur peut continuer à répondre aux requêtes après avoir perdu un côté d'un miroir à deux disques. Le disque restant assure les lectures et les écritures, mais une autre défaillance peut mettre la grappe hors ligne. Un graphique d'espace libre ou une vérification réussie de la santé applicative ne peut pas vous indiquer combien de copies des données subsistent.

Chaque démon Linux lit son propre inventaire de stockage noyau selon l'intervalle de surveillance. La règle intégrée **Stockage Linux dégradé** ouvre une alerte critique dès la première panne confirmée. Pour un miroir RAID1, ces trois observations peuvent apparaître dans le même incident.

| Observation du noyau | Interprétation pour l'opérateur |
| --- | --- |
| `md0` signale `degraded=1` et un membre sur deux synchronisé | Le miroir a perdu sa redondance. |
| `nvme1` signale `state=dead` | Linux ne peut plus utiliser ce contrôleur. |
| `nvme1n1` signale `sectors=0` | L'espace de noms n'expose actuellement aucune capacité utilisable. |

Ouvrez **Alertes** pour identifier le nœud émetteur. Avec un accès en lecture système, **Inspecter le stockage** vous amène directement à l'onglet **Stockage** de cet hôte. Utilisez `omnitron --json system --node <node-id>` pour obtenir les mêmes données via le maillage authentifié. Une erreur noyau identifie les périphériques concernés. Un technicien matériel peut utiliser ces observations pour distinguer un disque défaillant de problèmes liés à l'emplacement, au contrôleur ou à l'alimentation électrique.

Des échantillons répétés mettent à jour le même incident. Un nœud déconnecté, un périphérique illisible ou un miroir encore en cours de reconstruction ne peut pas confirmer le rétablissement. Dès que le démon observe la restauration des périphériques concernés ou de leurs miroirs associés, il enregistre une transition résolue. Le démon d'origine transmet les transitions critiques via son collecteur d'alertes configuré. Le contrôleur affiche l'incident lorsque le nœud se synchronise. Mettez d'abord à jour le contrôleur, puis les nœuds surveillés. Les anciens démons peuvent signaler l'espace libre sans signaler la santé matérielle.

## Processus, santé et prérequis de démarrage {#process-health-and-start-prerequisites}

`stack list`, `stack status` et la Console affichent le cycle de vie des processus séparément de la santé applicative. **En cours d'exécution** signifie que les processus attendus ont été observés en ligne ; cela ne prouve pas que leurs vérifications métier ont réussi. **Sain**, **Avertissement de santé**, **Défaillant** et **Santé inconnue** décrivent ces vérifications. Une application délibérément arrêtée présente un état de santé **Arrêté**, plutôt qu'un échec de sonde inventé.

Le détail de la pile conserve l'application, le nœud physique ainsi que les vérifications en échec ou en avertissement. Une réplique saine ne peut pas masquer une réplique non observée sur un autre nœud. Les mesures manquantes et les lectures échouées du propriétaire ou du nœud restent inconnues. Les lecteurs locaux concurrents d'une pile partagent une même observation du propriétaire, et un processus remplacé pendant cette lecture ne peut pas hériter de la santé du processus précédent. La CLI et la Console utilisent la même lecture via `stackHealthReading` et `healthLabel` de `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prérequis de démarrage** (`stack diagnose`) est un contrôle préalable distinct et en lecture seule : il explique ce que le démarrage nécessiterait ou modifierait. Il ne démarre pas les applications et ne peut pas établir la santé d'un lancement futur.

## Propriété de l'infrastructure de la pile {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` et le diagnostic de pile de la Console inspectent l'autorité de provisionnement avant de vérifier les services déduits. Pour la propriété d'infrastructure `controller` et `external`, **Propriété de l'infrastructure** explique qui détient la responsabilité du provisionnement et des migrations, et **Connexions applicatives** reste **inconnu** tant que l'accessibilité du point de terminaison, les identifiants et le schéma n'ont pas été effectivement vérifiés. Le nœud ne crée pas de bases de données ni de conteneurs de substitution pour faire passer cet indicateur au vert. Des déclarations d'infrastructure contradictoires ou une liaison de source de contrôleur manquante bloquent le diagnostic avec un motif de configuration. Voir [propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership).

## Connexion RPC et réplication {#rpc-connection-and-replication}

Exécutez `omnitron node check <id>` ou ouvrez **Nœuds → Diagnostics**. Les deux utilisent la même mesure de connexion. Une application en cours d'exécution, une machine joignable via SSH et une session RPC authentifiée fonctionnelle constituent des observations distinctes.

Les vues de pile et de version indiquent **Inventaire observé** ou **Inventaire indisponible**. Ce dernier état signifie que le contrôleur n'a pas pu lire l'appartenance des applications ; cela ne prouve pas que l'hôte ou le transport soit hors ligne. La topologie conserve ce nœud comme **inconnu**, et `stack status` signale son inventaire comme **non observé**. Utilisez les diagnostics du nœud pour distinguer une défaillance de connexion d'un propriétaire de processus indisponible ; la réplication peut rester active lorsque l'inventaire des applications est indisponible.

| Observation | Signification et étape suivante |
| --- | --- |
| Connecté directement / via SSH | Battement de cœur RPC récent et justificatif de service vérifié ; vérifiez la réplication séparément |
| Ouverture / authentification | L'établissement de la connexion est en cours |
| Déconnecté / nouvelle tentative | Lisez l'erreur de transport, l'erreur de nettoyage, l'heure de la prochaine tentative et le numéro de tentative |
| Battement de cœur obsolète | La joignabilité actuelle est inconnue ; un ancien ping réussi ne reflète pas l'état de santé actuel |
| Rattrapage en cours | La livraison est active, mais l'entrée en attente la plus ancienne date d'au moins 60 secondes |
| Livraison active, âge indisponible | Un nœud plus ancien signale des acquittements mais ne peut pas prouver l'âge de la file d'attente ; mettez-le à niveau pour vérifier le retard |
| Réplication en retard | Des entrées sont en attente et aucun acquittement n'est arrivé depuis 60 secondes |
| Échec de réplication | Inspectez l'erreur de lecture, d'ingestion ou d'acquittement signalée ; les entrées en file restent en attente |
| Réplication inconnue | Aucune connexion authentifiée récente ni aucune mesure de réplication fraîche n'est disponible |

Le maître effectue normalement un tirage (pull) toutes les 15 secondes. **Synchronisé** signifie une file d'attente vide. **À jour** exige à la fois un acquittement récent et une entrée en attente la plus ancienne datant de moins de 60 secondes. Un acquittement récent seul ne suffit pas à le prouver : un arriéré ancien et volumineux peut encore être en cours de rattrapage. Les nœuds plus anciens sans preuve d'âge de la file affichent **livraison active, âge de la file indisponible**, plutôt qu'un état de synchronisation vert. Le détail diagnostique inclut `oldestPendingAgeMs`, `lastSyncAgeMs` local au nœud (pour éviter la dérive d'horloge) et `deliveryRatePerSecond` sur une fenêtre glissante de 60 secondes, temps d'inactivité compris. Seules les lignes nouvellement acquittées contribuent ; les acquittements en double ne réinitialisent pas la progression. Les échecs de lecture en base de données se propagent comme indisponibles, jamais comme une file d'attente vide. Le champ historique `connected` de l'esclave représente son canal de poussée (push) optionnel et ne constitue pas une preuve concernant la réplication pilotée par le maître. Une demande d'état échouée s'affiche comme **indisponible**, avec sa raison.

Le relais de télémétrie optionnel dispose de sa propre observation explicite, interprétée de manière identique par la CLI et la Console via `relayReading(data)` depuis `@omnitron-dev/omnitron/relay-reading`. Un contrôleur utilisant un agrégateur de base de données local signale **base de données locale** sans nécessiter de transport distant. Un relais arrêté, une destination manquante, une défaillance de transport ou des entrées abandonnées restent visibles. Les workers signalent **non applicable** car leurs journaux et métriques utilisent la boîte d'envoi de réplication durable ; inspectez ses preuves d'acquittement ci-dessus. Il s'agit d'une réponse explicite du nœud, jamais d'une déduction tirée d'une erreur de service manquant. Les nœuds plus anciens dépourvus de ce contrat, les échecs d'authentification et les lectures échouées restent **indisponibles** avec une raison, sans compteurs de perte nulle fabriqués.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Les événements de déconnexion Netron et les défaillances de battement de cœur déclenchent une reconnexion avec temporisation exponentielle de 5 secondes à 2 minutes. Le nettoyage du pair et du tunnel SSH s'exécutent indépendamment et disposent d'un délai combiné de cinq secondes, afin qu'une fermeture bloquée ne puisse pas désactiver les nouvelles tentatives. Une connexion de remplacement s'authentifie à nouveau. `authenticated` ne devient vrai qu'après que ce pair a accepté le justificatif de service, et est réinitialisé lors de la déconnexion. Les réponses de l'ancien pair ne peuvent pas écraser son état ni acquitter un nouveau travail. Les opérations RPC ne sont pas rejouées implicitement ; seules les opérations idempotentes explicitement réessayables activent la nouvelle tentative.

`OmnitronNodes.getMeshStatus()` inclut `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` et `lastPullAt`. Ces horodatages décrivent des observations, et non des garanties entre les interrogations. La Console actualise une boîte de dialogue de diagnostic ouverte toutes les cinq secondes et suspend les requêtes lorsqu'elle est masquée ou occupée.

## Services classiques et travail accompli {#classic-services-and-completed-work}

Les applications lancées via `script` déclarent `readiness` dans leur entrée d'écosystème. Sans cela, elles restent `degraded` avec `readiness_not_configured` : `online` seul n'établit pas la disponibilité. Les applications à amorçage natif utilisent `hooks.onHealthCheck` ; des sondes HTTP optionnelles peuvent compléter ce verdict.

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

Une sonde HTTP exige le statut attendu (200 par défaut), refuse les redirections et vérifie optionnellement la correspondance exacte de champs JSON de premier niveau. Cela vérifie un contrat déclaré, et non l'ensemble des opérations métier. Utilisez `/` sans `expect` pour un frontend ; utilisez des champs métier pour un service. Les réponses sont limitées à 64 Kio ; les diagnostics n'incluent jamais les corps de réponse ni les chaînes de requête d'URL. Les justificatifs dans les URL sont refusés.

Pour un worker d'arrière-plan classique, déclarez une sonde `heartbeat` :

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Signalez **après un travail réellement accompli**, et non selon un minuteur indépendant de ce travail :

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Les échecs doivent publier `unhealthy` avec les vérifications en échec nommées et un indice de reprise. Un premier rapport `degraded` peut expliquer que le premier cycle est toujours en attente. Attendez chaque écriture ; l'assistant remplace atomiquement un fichier en mode 0600. C'est une opération sans effet en dehors du superviseur lorsqu'aucun chemin de rapport n'est configuré. Il n'y a pas de battement de cœur sain automatique. Réglez la limite de fraîcheur pour couvrir le travail réel ainsi que son intervalle d'inactivité normal ; un rapport manquant, obsolète, mal formé ou daté dans le futur fait échouer la disponibilité.

Omnitron transmet `OMNITRON_HEALTH_FILE` (résolu par rapport au `cwd` de l'application) et un nouvel `OMNITRON_RUN_ID` à chaque lancement classique. Les wrappers doivent hériter de ces variables. Un rapport provenant d'un lancement précédent est rejeté. D'autres langages peuvent publier atomiquement le même contrat JSON UTF-8 :

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` correspond à l'heure Unix en millisecondes à l'achèvement ; utilisez l'heure réelle, et non cet exemple. Les rapports acceptent de 1 à 32 vérifications nommées et au plus 64 Kio. Les liens symboliques et les fichiers spéciaux sont refusés. Un échec global ne peut pas être masqué par des vérifications réussies. Les workers amorcés utilisent le hook de santé de Titan au lieu des fichiers de battement de cœur.

Les mesures sont déclenchées à la demande par les lecteurs de santé. Les lectures concurrentes partagent une sonde ; les résultats sont mis en cache pendant `intervalMs` (5 secondes par défaut). Une modification de configuration ou un lancement invalide ce cache. Les transitions d'état produisent des événements de journal du démon `application.readiness.changed`. La commande CLI `health`, les sondes `health-check` déclarées et la Console utilisent ces mêmes mesures. Après avoir ajouté une déclaration de battement de cœur, redémarrez son worker pour recevoir les variables du canal.

### Versions immuables {#immutable-releases}

Un opérateur peut ajouter une disponibilité HTTP sans modifier une version installée. Dans le fichier `~/.omnitron/config.json` du nœud, `applicationReadiness` associe les noms d'application qualifiés exacts au même contrat de sonde. Par exemple :

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Fusionnez ce champ dans la configuration existante du démon ; ne remplacez pas les autres paramètres. Un redémarrage contrôlé du démon l'active. Les jokers et l'injection de battement de cœur sont refusés. Il s'agit d'une solution de repli lorsque l'application n'a pas de déclaration de disponibilité ; une déclaration appartenant à l'application prévaut. La santé native du domaine est toujours préservée. Une nouvelle version de l'application devrait déclarer son propre contrat, permettant ainsi de supprimer cette solution de repli opérateur lors d'un déploiement normal.

## État des conteneurs et intention de la pile {#container-state-and-stack-intent}

L'indicateur Docker lit Docker et le registre local des piles. Les conteneurs d'une pile locale activée ou en cours d'exécution sont requis : des conteneurs manquants ou arrêtés font échouer la santé. Les vérifications de santé en état malsain ou en cours de démarrage restent visibles. Un conteneur arrêté proprement appartenant à une pile locale connue comme désactivée est signalé comme intentionnellement inactif ; son ancienne vérification de santé en échec n'est pas traitée comme une défaillance actuelle. Cela ne démarre, ne supprime ni ne recrée jamais de conteneurs. Un conteneur arrêté omis de l'**inventaire actuel du réconciliateur** de sa pile active est signalé comme retiré. Un nom de pile correspondant ne suffit pas à lui seul à prouver le retrait. Un conteneur retiré qui continue de fonctionner reste un avertissement, et les conteneurs requis manquants restent en échec.

Une appartenance inconnue est un avertissement, pas la preuve qu'un conteneur est inutile. Une configuration non chargée, des piles non enregistrées et des lectures d'état souhaité en échec restent explicites. Inspectez la configuration du projet, le démarrage de la pile et les journaux des conteneurs avant de modifier l'intention. L'indisponibilité de Docker fait échouer l'indicateur même lorsqu'un état mis en cache du réconciliateur déclarait la disponibilité. Toutes les raisons d'échec simultanées sont conservées.

## Disponibilité du domaine {#domain-readiness}

L'état du processus et la disponibilité répondent à des questions différentes. `online` signifie que le processus supervisé est en cours d'exécution. Un worker doté d'une boucle d'événements fonctionnelle peut néanmoins être incapable de valider des données ou de mener à bien son opération métier.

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

Nommez la dépendance ou le flux en échec. Incluez le code d'erreur stable, la condition observée, l'effet sur le service et la prochaine vérification utile. Retournez ces informations dans `checks[].message` ; un objet privé `details` n'est pas transmis en tant que vérifications diagnostiques. Le démon préfixe les noms d'application/de processus et transmet les mêmes messages à `omnitron health <app>` ainsi qu'à la vue de santé des applications de la Console.

- Sondez le travail réussi et la fraîcheur, pas uniquement la connectivité. Redis peut répondre à `PING` tout en rejetant les écritures pour cause de dépassement mémoire (OOM) ; un collecteur peut recevoir des événements sans en valider aucun.
- Tenez compte de chaque flux requis. Des résultats manquants, des cycles obsolètes et des réponses illisibles ne doivent pas devenir sains via une liste vide ou un statut par défaut.
- Préservez le verdict d'échec d'un worker lors de l'adaptation d'un ancien format de santé. Ne le promouvez pas sous prétexte que l'adaptateur ne peut pas identifier la cause.
- Journalisez les transitions d'échec et de reprise avec le journaliseur structuré de Titan. Incluez l'identité de la ressource et les preuves, supprimez les interrogations saines inchangées, et évitez les secrets ainsi que les charges utiles brutes des requêtes.
- Ne restaurez la santé qu'après la réussite du travail requis. La reconnexion d'une source peut laisser une fenêtre de données incomplète pendant plusieurs minutes ; conservez cette explication jusqu'à ce que la fenêtre soit exploitable. N'effacez pas les preuves d'échec et n'inventez pas de données manquantes.

Pour agréger des vérifications du domaine déjà effectuées en un seul `AppHealthAnswer` sans répéter les sondes (tout en préservant les échecs non critiques tolérés), utilisez `aggregateAppHealth(checks, { running, nonCritical })` exporté depuis `@omnitron-dev/omnitron/health`.

Pour vérifier les tables, colonnes et clés étrangères PostgreSQL requises au démarrage sans importer le runtime du démon Omnitron, importez le vérificateur de schéma autonome depuis `@omnitron-dev/omnitron/readiness` (réexporté depuis `@omnitron-dev/titan-database/readiness`) :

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

Pour les expérimentations enregistrées, placez les adaptateurs de diagnostic en dehors des artefacts de worker immuables. Vérifiez les artefacts épinglés avant et après l'activation, et ne redémarrez que le worker concerné. La reprise opérationnelle ne doit pas créer silencieusement une nouvelle implémentation sous une identité d'expérimentation existante.

## Superviser la maintenance avec le même contrat de santé {#supervise-maintenance-with-the-same-health-contract}

Déclarez la maintenance de l'infrastructure en tant qu'application de l'écosystème lorsqu'elle nécessite un cycle de vie indépendant. Utilisez Titan Scheduler pour les intervalles, la prévention des chevauchements et l'arrêt. Retournez des vérifications nommées via `onHealthCheck`, afin que la CLI et la Console signalent la même politique, la dernière tentative achevée, la capacité des dépendances et l'action de reprise. Un battement du planificateur ne prouve pas à lui seul que son opération a réussi.

Pour un pipeline de flux durable, une politique de nettoyage sûre requiert à la fois une limite d'âge et l'acquittement par chaque groupe de consommateurs. Inspectez les positions des groupes et les entrées en attente de manière atomique avec la suppression ; une limite calculée lors d'une observation précédente peut déjà être obsolète. Refusez le nettoyage lorsque le consommateur de journal requis est absent. Bornez le travail par cycle et réessayez en recalculant la limite après une réponse perdue. Configurez par défaut un composant de maintenance réutilisable en mode observation ; faites de la suppression active une politique de déploiement explicite.

La récupération de capacité doit rester possible lorsque les écritures normales sont rejetées. Par exemple, le rognage de flux en ligne attaché à `XADD` ne peut pas libérer de mémoire lorsque Redis rejette l'intégralité de l'écriture avec une erreur OOM. Testez le nettoyage indépendant dans ces conditions réelles de défaillance, ainsi qu'avec des entrées en attente, un arriéré non lu, plusieurs consommateurs et la création d'un consommateur entre l'observation et l'exécution. Un indicateur de capacité doit lire le budget d'écriture et conserver l'état d'échec jusqu'à ce qu'un travail utile reprenne.

Journalisez les transitions d'état et des résumés bornés du travail effectué, et non chaque interrogation réussie. Affichez le mode observation seule et le nettoyage bloqué comme une disponibilité dégradée, avec la raison pour laquelle les données ont été conservées. Gardez la maintenance séparée des artefacts d'application immuables lorsqu'un changement de politique opérationnelle ne doit pas modifier l'implémentation enregistrée d'une expérience. Documentez également les propres limites de rétention du producteur ; une garde de maintenance ne peut pas promettre des garanties plus fortes que l'ensemble du pipeline.

## Un contrat unique indépendant du transport {#one-transport-independent-contract}

Importez depuis `@omnitron-dev/omnitron/diagnostics`, ou depuis `@omnitron-dev/titan/diagnostics` dans une application Titan autonome.

- `DiagnosticFinding` : `id` stable, gravité, titre, preuve et remède optionnel.
- `DiagnosticEvent` : un constat accompagné de `eventId`, d'un horodatage, d'une source, d'un état déclenché/résolu et d'identifiants de corrélation ou de ressource optionnels.
- `DiagnosticSink.deliver(event)` : retourne un accusé de mise en file ou de doublon, ou rejette la promesse.
- `describeError` : formatage borné et résistant aux cycles des causes imbriquées, incluant `AggregateError` et les codes de pilotes de base de données. `describeError(error, 0, sensitiveValues)` masque également les valeurs d'identifiants fournies avant de tronquer les messages ou les causes imbriquées ; utilisez-le lorsqu'une erreur de sous-processus peut inclure des identifiants en tant qu'arguments positionnels.
- `sanitizeDiagnostic` : valide le contrat, filtre les champs selon une liste d'autorisation, masque les formes courantes d'identifiants et borne le texte ainsi que les preuves avant l'envoi.

N'envoyez que des faits opérationnels. Le masquage des identifiants est une défense, pas une autorisation d'inclure des corps de requête, des données personnelles, des littéraux SQL ou des métadonnées arbitraires. Les piles brutes, les en-têtes et les objets de charge utile ne sont pas transmis par l'adaptateur.

## Adaptateur de notification Titan optionnel {#optional-titan-notification-adapter}

Les intégrations spécifiques aux messageries sont délibérément séparées. Le pont universel utilise un transport `titan-notifications` configuré, sa file d'attente, sa politique de nouvelle tentative et sa DLQ. Il ne crée aucun moteur de livraison concurrent et n'envoie rien tant qu'il n'est pas explicitement raccordé et invoqué.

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

Enregistrez un consommateur avant de publier. Les messages utilisent le type `operational.diagnostic` et les métadonnées `schemaVersion: 1`. Le canal par défaut est `diagnostics.operational` ; les événements critiques ou d'erreur demandent une priorité urgente ou élevée. La déduplication utilise l'identité de l'événement et la transition avec une fenêtre de transport de 24 heures. Réutilisez la même identité d'une tentative à l'autre. Une livraison en dehors de cette fenêtre peut entraîner des doublons, et les récepteurs doivent rester idempotents. Un accusé de mise en file n'acquitte que le courtier. L'acquittement du consommateur, les nouvelles tentatives et la gestion de la DLQ déterminent la livraison ultérieure ; aucune garantie de livraison exactement une fois de bout en bout n'est revendiquée.

`DiagnosticDeliveryError` signifie l'absence de consommateur ou une publication non confirmée. Un flux en échec rejette l'ensemble de la diffusion en éventail, même si d'autres flux l'ont acceptée. Réessayez avec la même identité d'événement : les flux confirmés dédupliquent la nouvelle tentative, tandis que les flux en échec peuvent l'accepter. Les défaillances Redis et les acquittements invalides ne comptent jamais comme des doublons. Les causes liées au transport sont conservées avec masquage des identifiants, y compris lorsqu'un observateur d'erreurs échoue parallèlement à la publication. Cela permet à un producteur durable existant de conserver son enregistrement en attente jusqu'à ce que tous les flux correspondants acquittent l'événement.

Les clés de déduplication explicites préservent la ponctuation grâce à l'encodage pour-cent. Lors d'une mise à niveau, les clés précédemment modifiées par substitution de tirets bas démarrent une nouvelle fenêtre de déduplication du courtier. L'idempotence du consommateur doit couvrir les nouvelles tentatives qui franchissent cette frontière de déploiement.

## Connecter la boîte d'envoi d'alertes Omnitron existante {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` convertit la charge utile de `monitoring.alertSink` vers le contrat partagé. Appelez-la depuis la méthode exposée configurée comme votre récepteur d'alertes. Elle préserve des identités stables d'une tentative à l'autre et produit des identités d'événements distinctes pour le déclenchement et la résolution.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

La boîte d'envoi d'alertes distribue actuellement les transitions d'alertes critiques aux récepteurs configurés. Cet adaptateur ne transfère pas automatiquement toutes les lignes de journal ni tous les constats d'exécution. Son horodatage enregistre la réception au niveau de l'adaptateur ; l'identité d'alerte d'origine reste disponible pour la corrélation. Le routage vers les messageries, les identifiants, la politique de destinataires et l'escalade relèvent de la responsabilité du consommateur et doivent être ajoutés séparément.

## Liste de contrôle pour l'injection de défaillances {#failure-injection-checklist}

Testez un accès refusé, une base de données inaccessible, un échec de restauration, un consommateur d'alertes manquant, un gestionnaire d'événements rejeté ainsi que la reprise après chaque défaillance transitoire. Vérifiez la cause d'origine, l'état de santé et le code de sortie, puis assurez-vous que les nouvelles tentatives ne répètent pas les effets déjà validés. Les [garanties de migration](migrations.md) décrivent les limites de transaction et de somme de contrôle utilisées par toutes les couches du framework.


## Épuisement du stockage et propriété d'exécution {#storage-exhaustion-and-execution-ownership}

Une écriture d'état en arrière-plan qui échoue est observée immédiatement et conservée par le propriétaire résident. Elle ne devient pas un rejet de promesse non géré. Les instantanés du propriétaire signalent les écritures en attente, le nombre d'écritures échouées et l'erreur de persistance en cours ; `execution.state-persistence` rend ce même constat disponible dans l'état de santé de la CLI et de la Console. Un instantané **complet** ou une réinitialisation réussis ultérieurement peuvent rétablir la durabilité de l'état actuel. D'ici là, le vidage d'état du propriétaire est rejeté et un arrêt propre ne peut pas être certifié.

L'indicateur de santé `log-sinks` signale les défaillances des destinations backend et les lacunes en octets. `execution.log-sinks` signale les preuves équivalentes du propriétaire résident. Les journaux sains continuent de recevoir des enregistrements lorsqu'une autre destination est pleine. Des écritures réussies ultérieures n'effacent pas les octets précédemment non confirmés ou perdus, et le texte d'erreur personnalisé du transport est exclu de la réponse de santé. Inspectez la capacité des récepteurs et les journaux conservés avant d'affirmer l'exhaustivité de l'historique.

Un code de sortie nul du backend ne prouve pas à lui seul un arrêt intentionnel de la plateforme. Lorsque le propriétaire a disparu, le superviseur exige un reçu `clean:true` correspondant au PID du propriétaire qu'il a observé et au démarrage actuel de l'hôte avant de se terminer comme arrêté. Un reçu sale, manquant ou obsolète maintient le gardien bloqué avec un motif de réconciliation ; il ne lance jamais un autre propriétaire par-dessus des processus applicatifs survivants. Si le propre fichier d'état du superviseur ne peut pas être écrit, son statut privé conserve en mémoire cet échec de persistance.

Sur les maîtres managés dotés de `storageRoots` virtuels, `ControllerMetricsStorage` protège les réserves de l'hôte en différant les écritures de métriques PostgreSQL sous le seuil de réserve de `1/16` (tout en maintenant les balayages de rétention actifs) et en régulant les jauges périodiques répétées (`sampledOut` par opposition à `droppedSamples` ; voir la [protection des réserves d'hôtes virtuels](./observability.md#virtual-host-reserve-protection)). Les planificateurs de lots de confiance adossés à [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lèvent une erreur `StorageJournalFullError` (`reason: 'limit' | 'storage'`) lorsque le quota du journal ou la limite d'emplacements est atteint, conservent les réservations versionnées prêtes malgré les refus de capacité jusqu'à leur retrait vérifié via `declineReady`, exposent `recoverCommitted` ainsi que les méthodes en lecture seule `readObligation` et `readClaim` (pour les approbations `storage-job/2` appuyées par des preuves) sur `TrustedJournal`, réconcilient les soumissions interrompues via `reconcile(id)` sur le descripteur `bindStorageJob(...)` sans émettre de nouvelles réservations, et rattachent des workers de confiance dédiés via `@omnitron-dev/omnitron/storage-bootstrap`.
