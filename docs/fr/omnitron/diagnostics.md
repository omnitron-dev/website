---
id: "fr/omnitron/diagnostics"
slug: "/fr/docs/omnitron/diagnostics"
title: "Diagnostics opérationnels"
description: "Interpréter un résultat de diagnostic, tracer ses preuves et vérifier le rétablissement dans la CLI ou la Console."
locale: "fr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Diagnostics opérationnels {#operational-diagnostics}

Un diagnostic doit indiquer ce qui a échoué, ce qui a été observé et ce qui peut rétablir le service. Omnitron utilise le même contrat de résultat dans les commandes, l’état de santé d’exécution et les adaptateurs de notification. La capture ne signifie pas le rétablissement, et l’acceptation par un courtier ne signifie pas qu’une personne a reçu le message.

`doctor` vérifie l’ensemble du schéma interne de la base de données, y compris la table `metrics_samples` de Titan. La vérification de type des tests standard s’assure que la liste des tables requises couvre les tables héritées des modules ainsi que les tables propres à Omnitron. Une table de métriques manquante constitue un résultat de diagnostic de base de données, et non un graphique vide sain.

## Enquêter sur une défaillance {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` inspecte à la demande les volumes hôtes montés (en les regroupant par empreinte de socket, périphérique et ID de système de fichiers, et en signalant `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` et `infra.health-probe`), tandis que `--compare-volumes <file>` compare un instantané de volume enregistré (`infra.volume-comparison`).

Les diagnostics de nœud de la Console affichent les mêmes indicateurs de santé que la CLI. L’indicateur `runtime-diagnostics` conserve les défaillances d’exécution non résolues. Développez **Preuves et rétablissement** pour voir les causes, le nombre d’occurrences et les étapes suivantes ; le lien vers les journaux conserve le nœud sélectionné. Le changement de nœud efface immédiatement les relevés du nœud précédent. La boîte de dialogue affiche un état de chargement jusqu’à ce que le nœud sélectionné réponde, et une requête plus ancienne ne peut pas écraser une vérification plus récente.

| Périmètre de défaillance | Preuves et réponse |
| --- | --- |
| Processus applicatif | Titan classifie les erreurs opérationnelles et contrôle l’arrêt ; Omnitron supervise l’état du processus et capture les journaux |
| Processus démon | Les rejets non gérés, exceptions non interceptées et échecs de démarrage produisent des diagnostics structurés et expurgés |
| Tâches planifiées | Le nettoyage des sessions, les métriques, l’évaluation des alertes, le battement de cœur de la flotte, la rotation des journaux et la réplication conservent l’état d’échec jusqu’à une exécution réussie |
| Dépendances de démarrage | Les migrations échouées, l’enregistrement manquant auprès du planificateur, la télémétrie, les traces et l’élection du leader restent visibles dans l’état de santé |
| Base de données | Le rejet de requête, les causes imbriquées, les codes de pilote, les échecs de transaction/annulation (rollback) et l’intégrité des migrations restent distinguables |
| Observateurs d’événements | Les échecs asynchrones standards et génériques (wildcard) remontent à l’appelant ; les échecs des observateurs du cycle de vie des notifications dégradent l’état de santé sans renvoyer les messages déjà remis |
| Remise des alertes | La boîte d’envoi d’alertes existante conserve les transitions en attente et enregistre les échecs de remise, y compris l’absence de consommateurs |
| Transport des notifications | L’adaptateur de diagnostic distingue les messages en file d’attente, les doublons, les consommateurs indisponibles et les publications échouées |

L’état de santé d’exécution est une projection bornée de ce processus démon, et non un second magasin d’événements persistant. Il conserve au maximum 100 codes de diagnostic actifs et comptabilise les répétitions. Le journal du démon constitue l’enregistrement persistant. Les enregistrements évincés sont signalés comme une perte de couverture de projection ; un redémarrage efface l’état local au processus, pas le journal. Les défaillances non gérées ne sont pas automatiquement déclarées comme rétablies. Les tâches périodiques n’effacent leur propre résultat qu’après leur prochaine exécution réussie.

La frontière d’urgence stderr utilise des écritures synchrones natives. Un disque plein, un tube fermé ou un descripteur non accessible en écriture ne peut pas émettre une erreur de flux non gérée et mettre fin au propriétaire pendant qu’il signale une autre défaillance. Les écritures échouées conservent leur compteur, la dernière erreur et l’horodatage dans l’état de santé `runtime-diagnostics`, même après la résolution du résultat initial. Ces enregistrements restent dans une mémoire bornée ; un stockage indisponible signifie qu’ils ne sont pas enregistrés de manière durable. La tentative d’écriture suivante réussie efface l’erreur de sortie courante, tandis que le compteur d’échecs est conservé. L’état de santé du récepteur de journalisation Titan et le journal persistant signalent leurs propres échecs asynchrones et accusés de validation ; accepter un appel de journalisation ne prouve pas la persistance.

Le moniteur de processus observe les exceptions sans remplacer la politique d’arrêt de Titan. Une exception fatale ne devient pas inoffensive du simple fait d’être journalisée. Un statut sain ne prouve pas non plus le bon fonctionnement applicatif : enregistrez des vérifications de santé métier et surveillez leur couverture. Les démons plus anciens dépourvus de l’indicateur d’exécution apparaissent comme couverture non examinée dans `doctor`.

## Un hôte actif avec un disque défaillant {#host-storage-health}

*Disponible à partir d’Omnitron 0.4.15.*

Un serveur peut continuer à répondre aux requêtes après avoir perdu un côté d’un miroir à deux disques. Le disque restant assure les lectures et les écritures, mais une autre panne peut mettre la grappe hors ligne. Un graphique d’espace libre ou une vérification de santé applicative réussie ne peuvent pas vous indiquer combien de copies des données subsistent.

Chaque démon Linux lit son propre inventaire de stockage du noyau à chaque intervalle de surveillance. La règle intégrée **Stockage Linux dégradé** ouvre une alerte critique dès la première panne confirmée. Pour un miroir RAID1, ces trois observations peuvent apparaître dans le même incident.

| Observation du noyau | Interprétation pour l’opérateur |
| --- | --- |
| `md0` signale `degraded=1` et un membre sur deux synchronisé | Le miroir a perdu sa redondance. |
| `nvme1` signale `state=dead` | Linux ne peut plus utiliser ce contrôleur. |
| `nvme1n1` signale `sectors=0` | L’espace de noms n’expose actuellement aucune capacité utilisable. |

Ouvrez **Alertes** pour identifier le nœud émetteur. Avec un accès en lecture système, **Inspecter le stockage** vous amène directement à l’onglet **Stockage** de cet hôte. Utilisez `omnitron --json system --node <node-id>` pour obtenir les mêmes données sur le maillage authentifié. Une erreur noyau identifie les périphériques concernés. Un technicien matériel peut utiliser ces observations pour distinguer un disque défaillant d’un problème d’emplacement, de contrôleur ou d’alimentation électrique.

Des échantillons répétés mettent à jour le même incident. Un nœud déconnecté, un périphérique illisible ou un miroir encore en cours de reconstruction ne peuvent pas confirmer le rétablissement. Une fois que le démon observe la restauration des périphériques concernés ou de leurs miroirs associés, il enregistre une transition résolue. Le démon d’origine transmet les transitions critiques via son récepteur d’alertes configuré. Le contrôleur affiche l’incident lorsque le nœud se synchronise. Mettez d’abord à jour le contrôleur, puis les nœuds surveillés. Les démons plus anciens peuvent signaler l’espace libre sans signaler l’état de santé matériel.

## Processus, santé et prérequis de démarrage {#process-health-and-start-prerequisites}

`stack list`, `stack status` et la Console affichent le cycle de vie des processus séparément de l’état de santé de l’application. **En cours d’exécution** signifie que les processus attendus ont été observés en ligne ; cela ne prouve pas que leurs vérifications métier ont réussi. **Sain**, **Avertissement de santé**, **Défaillant** et **Santé inconnue** décrivent ces vérifications. Une application arrêtée volontairement affiche un état de santé **Arrêtée**, plutôt qu’un échec de sonde inventé.

Le détail du stack conserve l’application, le nœud physique et les vérifications en échec ou en avertissement. Une réplique saine ne peut pas masquer une réplique non observée sur un autre nœud. Les mesures manquantes et les lectures échouées du propriétaire ou du nœud restent inconnues. Les lecteurs locaux concurrents de stack partagent une même observation du propriétaire, et un processus remplacé pendant cette lecture ne peut pas hériter de l’état de santé du processus précédent. La CLI et la Console utilisent la même lecture via `stackHealthReading` et `healthLabel` depuis `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Prérequis de démarrage** (`stack diagnose`) est un contrôle préalable distinct en lecture seule : il explique ce que le démarrage nécessiterait ou modifierait. Il ne démarre pas les applications et ne peut pas établir l’état de santé d’un lancement futur.

## Propriété de l’infrastructure du stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` et le diagnostic de stack de la Console inspectent l’autorité de provisionnement avant de vérifier les services inférés. Pour une propriété d’infrastructure `controller` et `external`, **Propriété de l’infrastructure** explique qui détient la responsabilité du provisionnement et des migrations, et **Connexions applicatives** reste **inconnu** tant que l’accessibilité du point de terminaison, les identifiants et le schéma n’ont pas été effectivement vérifiés. Le nœud ne crée pas de bases de données ni de conteneurs de substitution pour faire passer cet indicateur au vert. Des déclarations d’infrastructure conflictuelles ou une liaison source de contrôleur manquante bloquent le diagnostic avec un motif de configuration. Voir [propriété de l’infrastructure](./infrastructure.md#infrastructure-ownership).

## Connexion RPC et réplication {#rpc-connection-and-replication}

Exécutez `omnitron node check <id>` ou ouvrez **Nœuds → Diagnostics**. Les deux
utilisent la même lecture de connexion. Une application en cours d'exécution,
une machine joignable en SSH et une session RPC authentifiée fonctionnelle
constituent des observations distinctes.

Les vues de pile et de version signalent **Inventaire observé** ou **Inventaire
indisponible**. Ce dernier cas signifie que le contrôleur n'a pas pu lire la
propriété des applications ; cela ne prouve pas que l'hôte ou le transport soit
hors ligne. La topologie conserve ce nœud comme **inconnu**, et `stack status`
signale son inventaire comme **non observé**. Utilisez les diagnostics de nœud
pour distinguer une défaillance de connexion d'un propriétaire de processus
indisponible ; la réplication peut rester active alors que l'inventaire des
applications est indisponible.

| Observation | Signification et étape suivante |
| --- | --- |
| Connecté directement / via SSH | Signal de vie RPC récent et justificatif d'identité de service vérifié ; vérifiez la réplication séparément |
| Ouverture / authentification | L'établissement de la connexion est en cours |
| Déconnecté / nouvelle tentative | Consultez l'erreur de transport, l'erreur de nettoyage, l'heure de la prochaine tentative et le numéro de tentative |
| Signal de vie obsolète | L'accessibilité actuelle est inconnue ; un ancien ping réussi ne reflète pas l'état de santé actuel |
| Rattrapage en cours | La livraison est active, mais l'entrée en attente la plus ancienne date d'au moins 60 secondes |
| Livraison active, âge indisponible | Un nœud plus ancien signale des accusés de réception mais ne peut pas prouver l'âge de la file ; mettez-le à niveau pour vérifier le retard |
| Réplication en retard | Des entrées sont en attente et aucun accusé de réception n'est arrivé depuis 60 secondes |
| Réplication en échec | Inspectez l'erreur de lecture, d'ingestion ou d'accusé de réception signalée ; les entrées en file restent en attente |
| Réplication inconnue | Aucune connexion authentifiée récente ni aucune lecture de réplication fraîche n'est disponible |

Le nœud maître effectue normalement une récupération toutes les 15 secondes.
**Synchronisé** signifie une file vide. **À jour** exige à la fois un accusé de
réception récent et une entrée en attente la plus ancienne de moins de
60 secondes. Un accusé de réception récent ne suffit pas à lui seul à le prouver :
un important arriéré ancien peut encore être en cours de rattrapage. Les nœuds
plus anciens sans preuve de l'âge de la file affichent **livraison active, âge
de la file indisponible**, plutôt qu'un état de synchronisation au vert. Les
détails de diagnostic incluent `oldestPendingAgeMs`, `lastSyncAgeMs` local au
nœud (pour éviter les décalages d'horloge) et `deliveryRatePerSecond` sur une
fenêtre glissante de 60 secondes, temps d'inactivité compris. Seules les lignes
nouvellement acquittées sont comptabilisées ; les accusés de réception en double
ne rafraîchissent pas la progression. Les échecs de lecture de base de données
sont propagés comme indisponibles, jamais comme une file vide. Le champ hérité
`connected` de l'esclave représente son canal push optionnel et ne constitue pas
une preuve concernant la réplication pilotée par le maître. Une demande d'état
en échec s'affiche comme **indisponible**, avec sa raison.

Le relais de télémétrie optionnel dispose de sa propre observation explicite,
interprétée de manière identique par la CLI et la Console via `relayReading(data)`
depuis `@omnitron-dev/omnitron/relay-reading`. Un contrôleur utilisant un
agrégateur de base de données local signale **base de données locale** sans
nécessiter de transport distant. Un relais arrêté, une destination manquante,
une défaillance de transport ou des entrées abandonnées restent visibles. Les
workers signalent **non applicable** car leurs journaux et métriques utilisent la
boîte d'envoi de réplication durable ; inspectez ses preuves d'accusé de
réception ci-dessus. Il s'agit d'une réponse explicite du nœud, jamais d'une
déduction à partir d'une erreur de service manquant. Les nœuds plus anciens sans
ce contrat, les échecs d'authentification et les échecs de lecture restent
**indisponibles** avec une raison, sans compteurs de perte nulle fabriqués.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Les événements de déconnexion Netron et les échecs de signal de vie déclenchent
une reconnexion avec temporisation exponentielle de 5 secondes à 2 minutes. Le
nettoyage du pair et du tunnel SSH s'exécute indépendamment avec un délai
combiné de cinq secondes, de sorte qu'une fermeture bloquée ne puisse pas
désactiver les nouvelles tentatives. Une connexion de remplacement s'authentifie
à nouveau. `authenticated` ne devient vrai qu'après que ce pair a accepté le
justificatif de service, et est réinitialisé lors de la déconnexion. Les
réponses de l'ancien pair ne peuvent ni écraser son état ni acquitter de nouveaux
travaux. Les opérations RPC ne sont pas rejouées implicitement ; seules les
opérations explicitement réessayables et idempotentes activent les nouvelles
tentatives.

`OmnitronNodes.getMeshStatus()` inclut `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` et `lastPullAt`. Ces horodatages
décrivent des observations, et non des garanties entre les interrogations. La
Console actualise une boîte de dialogue de diagnostic ouverte toutes les cinq
secondes et met en pause les requêtes lorsqu'elle est masquée ou occupée.

## Services classiques et travail accompli {#classic-services-and-completed-work}

Les applications lancées via `script` déclarent `readiness` dans leur entrée
d'écosystème. Sans cela, elles restent `degraded` avec `readiness_not_configured` :
`online` seul n'établit pas la disponibilité. Les applications à amorçage natif
utilisent `hooks.onHealthCheck` ; des sondes HTTP optionnelles peuvent
compléter ce verdict.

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

Une sonde HTTP exige le statut attendu (200 par défaut), refuse les redirections
et compare éventuellement des champs JSON exacts de premier niveau. Cela vérifie
un contrat déclaré, pas l'ensemble des opérations métier. Utilisez `/` sans
`expect` pour un frontend ; utilisez des champs métier pour un service. Les
réponses sont limitées à 64 Kio ; les diagnostics n'incluent jamais le corps des
réponses ni les chaînes de requête d'URL. Les identifiants dans l'URL sont
refusés.

Pour un worker d'arrière-plan classique, déclarez une sonde `heartbeat` :

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Signalez **après un véritable travail accompli**, et non sur une minuterie
indépendante de ce travail :

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Les échecs doivent publier `unhealthy` avec les vérifications en échec nommées
et une indication de reprise. Un rapport initial `degraded` peut expliquer que
le premier cycle est encore en attente. Attendez chaque écriture ; l'assistant
remplace atomiquement un fichier en mode 0600. C'est une opération sans effet en
dehors du superviseur lorsqu'aucun chemin de rapport n'est configuré. Il n'y a
pas de signal de vie sain automatique. Définissez la limite de fraîcheur pour
couvrir le travail réel plus son intervalle d'inactivité normal ; un rapport
manquant, obsolète, malformé ou futur fait échouer la disponibilité.

Omnitron transmet `OMNITRON_HEALTH_FILE` (résolu par rapport au `cwd` de
l'application) et un nouvel `OMNITRON_RUN_ID` à chaque lancement classique. Les
enveloppes doivent hériter de ces variables. Un rapport issu d'un lancement
précédent est rejeté. D'autres langages peuvent publier atomiquement le même
contrat JSON UTF-8 :

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` est l'heure Unix en millisecondes à l'achèvement ; utilisez l'heure
réelle, pas cet exemple. Les rapports acceptent de 1 à 32 vérifications nommées
et au maximum 64 Kio. Les liens symboliques et les fichiers spéciaux sont
refusés. Un échec global ne peut pas être masqué par des vérifications réussies.
Les workers à amorçage natif utilisent le hook de santé de Titan au lieu des
fichiers de signal de vie.

Les mesures sont déclenchées à la demande par les lecteurs d'état de santé. Les
lectures concurrentes partagent une sonde ; les résultats sont mis en cache
pendant `intervalMs` (5 secondes par défaut). Une modification de configuration
ou un nouveau lancement invalide ce cache. Les transitions d'état produisent des
événements de journalisation démon `application.readiness.changed`. La commande
CLI `health`, les sondes `health-check` déclarées et la Console utilisent ces
mêmes mesures. Après avoir ajouté une déclaration de signal de vie, redémarrez
son worker pour recevoir les variables de canal.

### Versions immuables {#immutable-releases}

Un opérateur peut ajouter une vérification de disponibilité HTTP sans modifier
une version installée. Dans le fichier `~/.omnitron/config.json` du nœud,
`applicationReadiness` associe les noms exacts qualifiés des applications au
même contrat de sonde. Par exemple :

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Fusionnez ce champ dans la configuration existante du démon ; ne remplacez pas
les autres paramètres. Un redémarrage contrôlé du démon l'active. Les jokers et
l'injection de signaux de vie sont refusés. Il s'agit d'un repli lorsque
l'application ne possède pas de déclaration de disponibilité ; une déclaration
portée par l'application est prioritaire. La santé métier native est toujours
préservée. Une nouvelle version de l'application doit déclarer son propre
contrat, ce qui permet de supprimer ce repli opérateur lors d'un déploiement
normal.

## État des conteneurs et intention de pile {#container-state-and-stack-intent}

L'indicateur Docker lit Docker et le registre local des piles. Les conteneurs
d'une pile locale activée ou en cours d'exécution sont requis : les conteneurs
manquants ou arrêtés font échouer l'état de santé. Les contrôles de santé
défaillants ou en cours de démarrage restent visibles. Un conteneur arrêté
proprement appartenant à une pile locale connue et désactivée est signalé comme
intentionnellement inactif ; son ancien contrôle de santé en échec n'est pas
traité comme une défaillance actuelle. Cela ne démarre, ne supprime ni ne
recrée jamais de conteneurs. Un conteneur arrêté omis de **l'inventaire actuel du
réconciliateur** de sa pile active est signalé comme retiré. Une simple
correspondance de nom de pile ne suffit pas à prouver le retrait. Un conteneur
retiré qui tourne encore reste un avertissement, et les conteneurs requis
manquants continuent d'échouer.

Une propriété inconnue constitue un avertissement, et non la preuve qu'un
conteneur est inutile. Les configurations non chargées, les piles non
enregistrées et les échecs de lecture de l'état souhaité restent explicites.
Inspectez la configuration du projet, le démarrage de la pile et les journaux
des conteneurs avant de modifier l'intention. L'indisponibilité de Docker fait
échouer l'indicateur même lorsqu'un état mis en cache du réconciliateur
annonçait la disponibilité. Toutes les raisons d'échec simultanées sont
conservées.

## Disponibilité métier {#domain-readiness}

L'état du processus et la disponibilité répondent à des questions différentes.
`online` signifie que le processus supervisé est en cours d'exécution. Un worker
doté d'une boucle d'événements fonctionnelle peut tout de même être incapable de
valider des données ou de mener à bien son opération métier.

Implémentez `hooks.onHealthCheck(app)` dans l'amorçage et retournez le contrat
public `AppHealthAnswer` :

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

Nommez la dépendance ou le flux en échec. Incluez le code d'erreur stable, la
condition observée, l'effet sur le service et la prochaine vérification utile.
Retournez ces informations dans `checks[].message` ; un objet `details` privé
n'est pas transmis en tant que vérifications de diagnostic. Le démon préfixe les
noms d'application/de processus et transmet les mêmes messages à
`omnitron health <app>` ainsi qu'à la vue de santé des applications de la
Console.

- Sondez le travail accompli avec succès et la fraîcheur, pas uniquement la
  connectivité. Redis peut répondre à `PING` tout en rejetant les écritures pour
  cause d'OOM ; un collecteur peut recevoir des événements sans en valider aucun.
- Tenez compte de chaque flux requis. Les résultats manquants, les cycles
  obsolètes et les réponses illisibles ne doivent pas devenir sains via une
  liste vide ou un statut par défaut.
- Préservez le verdict d'échec d'un worker lors de l'adaptation d'une forme de
  santé plus ancienne. Ne le rehaussez pas simplement parce que l'adaptateur ne
  peut pas identifier la cause.
- Journalisez les transitions d'échec et de reprise avec le journaliseur
  structuré de Titan. Incluez l'identité et les preuves de la ressource,
  supprimez les interrogations saines inchangées, et évitez les secrets ainsi que
  les charges utiles brutes des requêtes.
- Ne rétablissez l'état de santé qu'après la réussite du travail requis. La
  reconnexion d'une source peut laisser une fenêtre de données incomplète
  pendant plusieurs minutes ; conservez cette explication jusqu'à ce que la
  fenêtre soit exploitable. N'effacez pas les preuves d'échec et n'inventez pas
  de données manquantes.

Pour regrouper des vérifications métier déjà effectuées en un seul
`AppHealthAnswer` sans répéter les sondes (tout en préservant les échecs non
critiques tolérés), utilisez
`aggregateAppHealth(checks, { running, nonCritical })` exporté depuis
`@omnitron-dev/omnitron/health`.

Pour vérifier les tables, colonnes et clés étrangères PostgreSQL requises au
démarrage sans importer le runtime du démon Omnitron, importez le vérificateur
de schéma autonome depuis `@omnitron-dev/omnitron/readiness` (réexporté depuis
`@omnitron-dev/titan-database/readiness`) :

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

Pour les expériences enregistrées, placez les adaptateurs de diagnostic en
dehors des artefacts immuables du worker. Vérifiez les artefacts épinglés avant
et après l'activation, et ne redémarrez que le worker concerné. La reprise
opérationnelle ne doit pas créer silencieusement une nouvelle implémentation
sous une identité d'expérience existante.

## Superviser la maintenance avec le même contrat de santé {#supervise-maintenance-with-the-same-health-contract}

Déclarez la maintenance de l'infrastructure en tant qu'application de l'écosystème lorsqu'elle nécessite un cycle de vie indépendant. Utilisez Titan Scheduler pour les intervalles, la prévention des chevauchements et l'arrêt. Retournez des vérifications nommées via `onHealthCheck`, afin que la CLI et la Console signalent la même politique, la dernière tentative terminée, la capacité des dépendances et l'action de récupération. Un simple déclenchement du planificateur ne prouve pas à lui seul que son opération a réussi.

Pour un pipeline de flux durables, une politique de nettoyage sûre exige à la fois une limite d'âge et un acquittement par chaque groupe de consommateurs. Inspectez les positions des groupes et les entrées en attente de manière atomique lors de la suppression ; une limite calculée par une observation précédente peut déjà être obsolète. Refusez le nettoyage lorsque le consommateur de journal requis est absent. Bornez le travail par cycle et réessayez en recalculant la limite après une réponse perdue. Par défaut, configurez un composant de maintenance réutilisable en mode observation ; faites de la suppression active une politique de déploiement explicite.

La récupération de capacité doit rester possible lorsque les écritures normales sont rejetées. Par exemple, le tronquage de flux en ligne attaché à `XADD` ne peut pas libérer de mémoire lorsque Redis rejette l'écriture complète avec une erreur OOM. Testez le nettoyage indépendant dans cette condition de défaillance réelle, ainsi qu'avec des entrées en attente, un arriéré non lu, plusieurs consommateurs et la création de consommateurs entre l'observation et l'exécution. Un indicateur de capacité doit lire le budget d'écriture et conserver l'état de défaillance jusqu'à ce que le travail utile reprenne.

Journalisez les transitions d'état et les résumés bornés du travail effectué, et non chaque interrogation réussie. Affichez le mode observation seule et le nettoyage bloqué comme une disponibilité dégradée, avec la raison pour laquelle les données ont été conservées. Séparez la maintenance des artefacts applicatifs immuables lorsque la modification d'une politique opérationnelle ne doit pas changer l'implémentation enregistrée d'une expérience. Documentez également les propres limites de rétention du producteur ; une garde de maintenance ne peut pas offrir de garanties plus fortes que l'ensemble du pipeline.

## Un contrat indépendant du transport {#one-transport-independent-contract}

Importez depuis `@omnitron-dev/omnitron/diagnostics`, ou depuis `@omnitron-dev/titan/diagnostics` dans une application Titan autonome.

- `DiagnosticFinding` : `id` stable, sévérité, titre, preuves et remède facultatif.
- `DiagnosticEvent` : un constat accompagné de `eventId`, d'un horodatage, de la source, de l'état déclenché/résolu et d'identifiants facultatifs de corrélation ou de ressource.
- `DiagnosticSink.deliver(event)` : retourne un accusé de mise en file ou de doublon, ou rejette.
- `describeError` : formatage borné et protégé contre les cycles des causes imbriquées, incluant `AggregateError` et les codes des pilotes de base de données. `describeError(error, 0, sensitiveValues)` caviarde également les valeurs d'identifiants fournies avant de tronquer les messages ou les causes imbriquées ; utilisez-le lorsqu'une erreur de sous-processus peut contenir des identifiants en tant qu'arguments positionnels.
- `sanitizeDiagnostic` : valide le contrat, filtre les champs selon une liste blanche, caviarde les formes courantes d'identifiants et borne le texte et les preuves avant la livraison.

N'envoyez que des faits opérationnels. Le caviardage des identifiants est une ligne de défense, pas une autorisation d'inclure des corps de requête, des données personnelles, des littéraux SQL ou des métadonnées arbitraires. Les traces de pile brutes, les en-têtes et les objets de charge utile ne sont pas transmis par l'adaptateur.

## Adaptateur de notification Titan facultatif {#optional-titan-notification-adapter}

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

Enregistrez un consommateur avant de publier. Les messages utilisent le type `operational.diagnostic` et les métadonnées `schemaVersion: 1`. Le canal par défaut est `diagnostics.operational` ; les événements critiques ou d'erreur demandent une priorité urgente ou élevée. La déduplication s'appuie sur l'identité de l'événement et la transition avec une fenêtre de transport de 24 heures. Réutilisez la même identité lors des nouvelles tentatives. Une livraison en dehors de cette fenêtre peut provoquer des doublons, et les récepteurs doivent rester idempotents. Un accusé de mise en file acquitte uniquement le courtier. L'acquittement du consommateur, les nouvelles tentatives et la gestion de la DLQ déterminent la livraison ultérieure ; aucune garantie de livraison exactement une fois de bout en bout n'est revendiquée.

`DiagnosticDeliveryError` signifie l'absence de consommateur ou une publication non confirmée. Un flux en échec rejette l'ensemble de la diffusion en éventail, même si d'autres flux l'ont acceptée. Réessayez avec la même identité d'événement : les flux confirmés dédupliquent la nouvelle tentative, tandis que les flux en échec peuvent l'accepter. Les pannes Redis et les acquittements invalides ne comptent jamais comme des doublons. Les causes liées au transport sont conservées avec caviardage des identifiants, y compris lorsqu'un observateur d'erreurs échoue parallèlement à la publication. Cela permet à un producteur durable existant de conserver son enregistrement en attente jusqu'à ce que tous les flux correspondants acquittent l'événement.

Les clés de déduplication explicites conservent la ponctuation grâce à l'encodage en pourcentage. Lors d'une mise à niveau, les clés précédemment modifiées par substitution de tiret bas démarrent une nouvelle fenêtre de déduplication côté courtier. L'idempotence du consommateur doit couvrir les nouvelles tentatives qui traversent cette frontière de déploiement.

## Connecter la boîte d'envoi d'alertes Omnitron existante {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` convertit la charge utile de `monitoring.alertSink` vers le contrat partagé. Appelez-la depuis la méthode exposée configurée comme votre récepteur d'alertes. Elle préserve des identités stables lors des nouvelles tentatives et produit des identités d'événement distinctes pour le déclenchement et la résolution.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

La boîte d'envoi d'alertes livre actuellement les transitions d'alertes critiques aux récepteurs configurés. Cet adaptateur ne transfère pas automatiquement toutes les lignes de journal ni tous les constats d'exécution. Son horodatage enregistre la réception au niveau de l'adaptateur ; l'identité d'alerte d'origine reste disponible pour la corrélation. Le routage vers la messagerie, les identifiants, la politique de destinataires et l'escalade relèvent de la responsabilité du consommateur et doivent être ajoutés séparément.

## Liste de contrôle pour l'injection de pannes {#failure-injection-checklist}

Testez un accès refusé, une base de données injoignable, un échec de restauration, un consommateur d'alertes manquant, un gestionnaire d'événements rejeté ainsi que la reprise après chaque défaillance transitoire. Vérifiez la cause d'origine, l'état de santé et le code de sortie, puis assurez-vous que les nouvelles tentatives ne répètent pas les effets déjà validés. Les [garanties de migration](migrations.md) décrivent les limites de transaction et de somme de contrôle utilisées par toutes les couches du framework.


## Épuisement du stockage et propriété d'exécution {#storage-exhaustion-and-execution-ownership}

Une écriture d'état en arrière-plan qui échoue est observée immédiatement et conservée par le propriétaire résident. Elle ne devient pas un rejet de promesse non géré. Les instantanés du propriétaire signalent les écritures en attente, le nombre d'écritures échouées et l'erreur de persistance courante ; `execution.state-persistence` met le même constat à disposition dans l'état de santé de la CLI et de la Console. Un instantané **complet** ou une réinitialisation réussie ultérieurement peut rétablir la durabilité de l'état courant. Jusque-là, le vidage d'état du propriétaire échoue et un arrêt propre ne peut pas être certifié.

L'indicateur de santé `log-sinks` signale les défaillances des destinations du backend et les écarts d'octets. `execution.log-sinks` rapporte les preuves équivalentes du propriétaire résident. Les journaux sains continuent de recevoir des enregistrements lorsqu'une autre destination est pleine. Des écritures ultérieures réussies n'effacent pas les octets précédemment non confirmés ou perdus, et le texte d'erreur personnalisé du transport est exclu de la réponse de santé. Inspectez la capacité des récepteurs et les journaux conservés avant d'affirmer que l'historique est complet.

Un code de sortie nul du backend ne prouve pas à lui seul un arrêt intentionnel de la plateforme. Lorsque le propriétaire a disparu, le superviseur exige un reçu `clean:true` correspondant au PID du propriétaire qu'il a observé et au démarrage actuel de l'hôte avant de se terminer comme arrêté. Un reçu sale, manquant ou obsolète maintient le gardien bloqué avec un motif de réconciliation ; il ne lance jamais un autre propriétaire par-dessus des processus applicatifs survivants. Si le propre fichier d'état du superviseur ne peut pas être écrit, son statut privé conserve cet échec de persistance en mémoire.

Sur les maîtres gérés dotés de `storageRoots` virtuels, `ControllerMetricsStorage` protège les réserves de l'hôte en différant les écritures de métriques PostgreSQL sous le seuil de réserve de `1/16` (tout en maintenant les balayages de rétention actifs) et en limitant les jauges périodiques répétées (`sampledOut` par opposition à `droppedSamples` ; voir [protection des réserves de l'hôte virtuel](./observability.md#virtual-host-reserve-protection)). Les planificateurs de lots de confiance adossés à [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lèvent une `StorageJournalFullError` (`reason: 'limit' | 'storage'`) lorsque le quota du journal ou la limite d'emplacements est atteint, et réconcilient les soumissions interrompues via `reconcile(id)` sans émettre de nouvelles réservations.
