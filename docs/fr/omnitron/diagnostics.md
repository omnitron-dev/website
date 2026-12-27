---
id: "fr/omnitron/diagnostics"
slug: "/fr/docs/omnitron/diagnostics"
title: "Diagnostics opérationnels"
description: "Interpréter un résultat de diagnostic, retracer ses preuves et vérifier le rétablissement dans la CLI ou la Console."
locale: "fr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Diagnostics opérationnels {#operational-diagnostics}

Un diagnostic doit indiquer ce qui a échoué, ce qui a été observé et ce qui peut rétablir le service. Omnitron utilise le même contrat de constat dans les commandes, l’état d’exécution et les adaptateurs de notification. La capture ne signifie pas le rétablissement, et l’acceptation par un courtier ne signifie pas qu’une personne a reçu un message.

`doctor` vérifie l’ensemble du schéma interne de la base de données, y compris la table `metrics_samples` de Titan. La vérification de types des tests normaux s’assure que la liste des tables requises couvre les tables héritées des modules ainsi que les propres tables d’Omnitron. Une table de métriques manquante constitue un constat de base de données, et non un graphique vide indiquant un état sain.

## Enquêter sur une défaillance {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Les diagnostics de nœud de la Console affichent les mêmes indicateurs d’état que la CLI. L’indicateur `runtime-diagnostics` conserve les défaillances d’exécution non résolues. Développez **Preuves et rétablissement** pour consulter les causes, le nombre d’occurrences et les étapes suivantes ; le lien vers les journaux conserve le nœud sélectionné. Changer de nœud efface immédiatement les relevés du nœud précédent. La boîte de dialogue affiche un état de chargement jusqu’à ce que le nœud sélectionné réponde, et une requête plus ancienne ne peut pas écraser une vérification plus récente.

| Périmètre de défaillance | Preuves et réponse |
| --- | --- |
| Processus applicatif | Titan classifie les erreurs opérationnelles et contrôle l’arrêt ; Omnitron supervise l’état du processus et capture les journaux |
| Processus démon | Les rejets non gérés, les exceptions non interceptées et les échecs de démarrage produisent des diagnostics structurés et expurgés |
| Tâches planifiées | Le nettoyage des sessions, les métriques, l’évaluation des alertes, le signal de vie de la flotte, la rotation des journaux et la réplication conservent l’état d’échec jusqu’à une exécution réussie |
| Dépendances de démarrage | Les migrations échouées, l’enregistrement manquant du planificateur, la télémétrie, les traces et l’élection du leader restent visibles dans l’état de santé |
| Base de données | Le rejet de requête, les causes imbriquées, les codes de pilote, les échecs de transaction/annulation et l’intégrité des migrations restent distinguables |
| Observateurs d’événements | Les échecs asynchrones standards et génériques remontent à l’appelant ; les échecs des observateurs du cycle de vie des notifications dégradent l’état de santé sans renvoyer les messages déjà remis |
| Remise des alertes | La boîte d’envoi d’alertes existante conserve les transitions en attente et enregistre les échecs de remise, y compris l’absence de consommateurs |
| Transport des notifications | L’adaptateur de diagnostic distingue les états en file d’attente, doublon, consommateur indisponible et publication échouée |

L’état de santé d’exécution est une projection bornée de ce processus démon, et non un second magasin d’événements persistant. Il conserve au plus 100 codes de diagnostic actifs et compte les répétitions. Le journal du démon constitue l’enregistrement persistant. Les enregistrements évincés sont signalés comme une perte de couverture de projection ; un redémarrage efface l’état local au processus, pas le journal. Les défaillances non gérées ne sont pas automatiquement déclarées rétablies. Les tâches périodiques n’effacent leur propre constat qu’après leur prochaine exécution réussie.

La frontière d’urgence sur stderr utilise des écritures synchrones natives. Un disque plein, un tube fermé ou un descripteur non accessible en écriture ne peut pas émettre une erreur de flux non gérée et terminer le propriétaire pendant qu’il signale une autre défaillance. Les écritures échouées conservent leur compteur, leur dernière erreur et leur horodatage dans l’état de santé `runtime-diagnostics`, même après la résolution du constat initial. Ces enregistrements restent dans une mémoire bornée ; un stockage indisponible signifie qu’ils ne sont pas enregistrés de manière durable. La prochaine tentative de sortie réussie efface l’erreur de sortie courante, tandis que le compteur d’échecs est conservé. L’état de santé du récepteur de journalisation Titan et le journal durable signalent leurs propres échecs asynchrones et accusés de validation ; accepter un appel de journalisation ne prouve pas la persistance.

Le moniteur de processus observe les exceptions sans remplacer la politique d’arrêt de Titan. Une exception fatale ne devient pas sans danger du fait d’être journalisée. Un statut sain ne prouve pas non plus l’exactitude applicative : enregistrez des contrôles de santé métier et surveillez leur couverture. Les démons plus anciens dépourvus de l’indicateur d’exécution apparaissent comme une couverture non examinée dans `doctor`.

## Un hôte en cours d’exécution avec un disque défaillant {#host-storage-health}

*Disponible à partir d’Omnitron 0.4.15.*

Un serveur peut continuer à répondre aux requêtes après avoir perdu un côté d’un miroir à deux disques. Le disque restant assure les lectures et les écritures, mais une autre défaillance peut mettre la grappe hors ligne. Un graphique d’espace libre ou un contrôle de santé applicatif réussi ne peut pas vous indiquer combien de copies des données subsistent.

Chaque démon Linux lit son propre inventaire de stockage du noyau à chaque intervalle de surveillance. La règle intégrée **Stockage Linux dégradé** ouvre une alerte critique dès la première panne confirmée. Pour un miroir RAID1, ces trois observations peuvent apparaître dans le même incident.

| Observation du noyau | Interprétation pour l’opérateur |
| --- | --- |
| `md0` signale `degraded=1` et un membre sur deux synchronisé | Le miroir a perdu sa redondance. |
| `nvme1` signale `state=dead` | Linux ne peut plus utiliser ce contrôleur. |
| `nvme1n1` signale `sectors=0` | L’espace de noms n’expose actuellement aucune capacité utilisable. |

Ouvrez **Alertes** pour identifier le nœud émetteur. Avec un accès en lecture système, **Inspecter le stockage** vous amène directement à l’onglet **Stockage** de cet hôte. Utilisez `omnitron --json system --node <node-id>` pour obtenir les mêmes données via le maillage authentifié. Une panne du noyau identifie les périphériques concernés. Un technicien matériel peut utiliser ces observations pour distinguer un disque défaillant d’un problème d’emplacement, de contrôleur ou d’alimentation.

Les échantillons répétés mettent à jour le même incident. Un nœud déconnecté, un périphérique illisible ou un miroir encore en cours de reconstruction ne peut pas confirmer le rétablissement. Une fois que le démon observe la restauration des périphériques concernés ou de leurs miroirs associés, il enregistre une transition vers l’état résolu. Le démon d’origine transmet les transitions critiques via son récepteur d’alertes configuré. Le contrôleur affiche l’incident lorsque le nœud se synchronise. Mettez d’abord à jour le contrôleur, puis les nœuds surveillés. Les démons plus anciens peuvent signaler l’espace libre sans signaler l’état de santé du matériel.

## Processus, état de santé et prérequis de démarrage {#process-health-and-start-prerequisites}

`stack list`, `stack status` et la Console affichent le cycle de vie des processus séparément de l’état de santé applicatif. **En cours d’exécution** signifie que les processus attendus ont été observés en ligne ; cela ne prouve pas que leurs contrôles métier ont réussi. **Sain**, **Avertissement de santé**, **Défaillant** et **Santé inconnue** décrivent ces contrôles. Une application arrêtée volontairement affiche un état de santé **À l’arrêt**, plutôt qu’un échec de sonde inventé.

Le détail de la pile conserve l’application, le nœud physique ainsi que les contrôles en échec ou en avertissement. Une réplique saine ne peut pas masquer une réplique non observée sur un autre nœud. Les mesures manquantes et les lectures échouées du propriétaire ou du nœud restent inconnues. Les lecteurs locaux concurrents d’une pile partagent une même observation du propriétaire, et un processus remplacé pendant cette lecture ne peut pas hériter de l’état de santé du processus précédent. La CLI et la Console utilisent la même lecture.

**Prérequis de démarrage** (`stack diagnose`) est une vérification préalable distincte en lecture seule : elle explique ce que le démarrage exigerait ou modifierait. Elle ne démarre pas les applications et ne peut pas établir l’état de santé d’un lancement futur.

## Propriété de l’infrastructure de la pile {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` et le diagnostic de pile de la Console inspectent l’autorité de provisionnement avant de vérifier les services déduits. Pour une propriété d’infrastructure `controller` et `external`, **Propriété de l’infrastructure** explique qui détient la responsabilité du provisionnement et des migrations, et **Connexions applicatives** reste **inconnu** tant que l’accessibilité du point de terminaison, les identifiants et le schéma n’ont pas été effectivement vérifiés. Le nœud ne crée pas de bases de données ni de conteneurs de substitution pour faire passer cette lecture au vert. Des déclarations d’infrastructure contradictoires ou une liaison source de contrôleur manquante bloquent le diagnostic avec un motif de configuration. Voir [propriété de l’infrastructure](./infrastructure.md#infrastructure-ownership).

## Connexion RPC et réplication {#rpc-connection-and-replication}

Exécutez `omnitron node check <id>` ou ouvrez **Nœuds → Diagnostics**. Les deux utilisent la même lecture de connexion. Une application en cours d’exécution, une machine joignable en SSH et une session RPC authentifiée fonctionnelle sont des observations distinctes.

Les vues de pile et de version signalent **Inventaire observé** ou **Inventaire indisponible**. Ce dernier indique que le contrôleur n’a pas pu lire la propriété des applications ; cela ne prouve pas que l’hôte ou le transport est hors ligne. La topologie conserve ce nœud comme **inconnu**, et `stack status` signale son inventaire comme **non observé**. Utilisez les diagnostics de nœud pour distinguer une panne de connexion d’un propriétaire de processus indisponible ; la réplication peut rester active alors que l’inventaire applicatif est indisponible.

| Observation | Signification et étape suivante |
| --- | --- |
| Connecté directement / via SSH | Signal de vie RPC récent et identifiant de service vérifié ; vérifiez la réplication séparément |
| Ouverture / authentification | L’établissement de la connexion est en cours |
| Déconnecté / nouvelle tentative | Lisez l’erreur de transport, l’erreur de nettoyage, l’heure de la prochaine tentative et le numéro de tentative |
| Signal de vie périmé | L’accessibilité actuelle est inconnue ; un ancien ping réussi ne reflète pas l’état de santé actuel |
| Rattrapage en cours | La remise est active, mais la plus ancienne entrée en attente date d’au moins 60 secondes |
| Remise active, âge indisponible | Un nœud plus ancien signale des accusés de réception mais ne peut pas prouver l’âge de la file ; mettez-le à niveau pour vérifier le retard |
| Réplication en retard | Des entrées attendent et aucun accusé de réception n’est arrivé depuis 60 secondes |
| Réplication en échec | Inspectez l’erreur de lecture, d’ingestion ou d’accusé de réception signalée ; les entrées en file restent en attente |
| Réplication inconnue | Aucune connexion authentifiée récente ni lecture de réplication fraîche n’est disponible |

Le maître effectue normalement une extraction toutes les 15 secondes. **Synchronisé** signifie une file d’attente vide. **À jour** exige à la fois un accusé de réception récent et une plus ancienne entrée en attente de moins de 60 secondes. Un accusé de réception récent seul ne peut pas le prouver : un arriéré volumineux et ancien peut encore être en cours de rattrapage. Les nœuds plus anciens sans preuve d’âge de file affichent **remise active, âge de file indisponible**, plutôt qu’un état de synchronisation vert. Le détail du diagnostic inclut `oldestPendingAgeMs`, `lastSyncAgeMs` local au nœud (pour éviter le décalage d’horloge), et `deliveryRatePerSecond` sur une fenêtre glissante de 60 secondes, temps d’inactivité compris. Seules les lignes nouvellement acquittées contribuent ; les accusés de réception en double ne font pas progresser l’avancement. Les échecs de lecture en base de données se propagent comme indisponibles, jamais comme une file vide. L’ancien champ `connected` de l’esclave représente son canal push optionnel et ne constitue pas une preuve concernant la réplication pilotée par le maître. Une demande de statut échouée s’affiche comme **indisponible**, avec sa raison.

Le relais de télémétrie optionnel dispose de sa propre observation explicite. Un contrôleur utilisant un agrégateur de base de données local signale **base de données locale** sans nécessiter de transport distant. Un relais arrêté, une destination manquante, une défaillance de transport ou des entrées abandonnées restent visibles. Les workers signalent **non applicable** car leurs journaux et métriques utilisent la boîte d’envoi de réplication durable ; inspectez ses preuves d’accusé de réception ci-dessus. Il s’agit d’une réponse explicite du nœud, jamais d’une déduction à partir d’une erreur de service manquant. Les nœuds plus anciens dépourvus de ce contrat, les échecs d’authentification et les lectures échouées restent **indisponibles** avec une raison, sans compteurs fabriqués à zéro perte.

Les événements de déconnexion Netron et les échecs de signal de vie déclenchent une reconnexion avec temporisation exponentielle de 5 secondes à 2 minutes. Le nettoyage du pair et du tunnel SSH s’exécutent indépendamment et disposent d’un délai combiné de cinq secondes, de sorte qu’une fermeture bloquée ne peut pas désactiver les nouvelles tentatives. Une connexion de remplacement s’authentifie à nouveau. `authenticated` ne devient vrai qu’après que ce pair a accepté l’identifiant de service, et est réinitialisé lors de la déconnexion. Les réponses de l’ancien pair ne peuvent pas écraser son état ni acquitter de nouveaux travaux. Les opérations RPC ne sont pas rejouées implicitement ; seules les opérations explicitement réessayables et idempotentes activent les nouvelles tentatives.

`OmnitronNodes.getMeshStatus()` inclut `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` et `lastPullAt`. Ces horodatages décrivent des observations, et non des garanties entre les interrogations. La Console actualise une boîte de dialogue de diagnostic ouverte toutes les cinq secondes et met les requêtes en pause lorsqu’elle est masquée ou occupée.

## Services classiques et travail accompli {#classic-services-and-completed-work}

Les applications lancées via `script` déclarent `readiness` dans leur entrée
d'écosystème. Sans cela, elles restent à l'état `degraded` avec
`readiness_not_configured` : le statut `online` seul n'établit pas la disponibilité.
Les applications à amorçage natif utilisent `hooks.onHealthCheck` ; des sondes
HTTP optionnelles peuvent compléter ce verdict.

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

Une sonde HTTP exige le code de statut attendu (200 par défaut), refuse les
redirections et compare éventuellement des champs JSON de premier niveau exacts.
Cela vérifie un contrat déclaré, et non l'ensemble des opérations métier.
Utilisez `/` sans `expect` pour un frontend ; utilisez des champs métier pour
un service. Les réponses sont limitées à 64 Kio ; les diagnostics n'incluent
jamais les corps de réponse ni les chaînes de requête d'URL. Les identifiants
dans les URL sont refusés.

Pour un worker d'arrière-plan classique, déclarez une sonde `heartbeat` :

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Signalez l'état **après un véritable travail accompli**, et non sur une
minuterie indépendante de ce travail :

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Les échecs doivent publier `unhealthy` avec des contrôles en échec nommés et
une piste de reprise. Un premier rapport `degraded` peut expliquer que le
premier cycle est encore en attente. Attendez (`await`) chaque écriture ;
l'assistant remplace atomiquement un fichier en mode 0600. C'est une opération
sans effet en dehors du superviseur lorsqu'aucun chemin de rapport n'est
configuré. Il n'y a pas de battement de cœur sain automatique. Définissez la
limite de fraîcheur pour couvrir le travail réel plus son intervalle normal
d'inactivité ; un rapport manquant, périmé, mal formé ou daté dans le futur
fait échouer la disponibilité.

Omnitron transmet `OMNITRON_HEALTH_FILE` (résolu par rapport au `cwd` de
l'application) et un nouvel `OMNITRON_RUN_ID` à chaque lancement classique.
Les wrappers doivent hériter de ces variables. Un rapport provenant d'un
lancement précédent est rejeté. D'autres langages peuvent publier atomiquement
le même contrat JSON en UTF-8 :

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` correspond à l'heure Unix en millisecondes au moment de l'achèvement ;
utilisez l'heure réelle, pas cet exemple. Les rapports acceptent de 1 à 32
contrôles nommés et au maximum 64 Kio. Les liens symboliques et les fichiers
spéciaux sont refusés. Un échec global ne peut pas être masqué par des contrôles
réussis. Les workers à amorçage natif utilisent le hook de santé de Titan plutôt
que des fichiers de battement de cœur.

Les mesures sont déclenchées à la demande par les lecteurs d'état de santé. Les
lectures concurrentes partagent une même sonde ; les résultats sont mis en cache
pendant `intervalMs` (5 secondes par défaut). Une modification de configuration
ou un nouveau lancement invalide ce cache. Les transitions d'état produisent
des événements de journal daemon `application.readiness.changed`. La commande
CLI `health`, les sondes `health-check` déclarées et la Console utilisent ces
mêmes mesures. Après avoir ajouté une déclaration de battement de cœur,
redémarrez son worker pour recevoir les variables du canal.

### Versions immuables {#immutable-releases}

Un opérateur peut ajouter la disponibilité HTTP sans modifier une version
installée. Dans le fichier `~/.omnitron/config.json` du nœud,
`applicationReadiness` associe des noms d'application qualifiés exacts au même
contrat de sonde. Par exemple :

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Fusionnez ce champ dans la configuration existante du daemon ; ne remplacez pas
les autres paramètres. Un redémarrage contrôlé du daemon l'active. Les
caractères génériques et l'injection de battement de cœur sont refusés. Il
s'agit d'un repli lorsque l'application ne possède pas de déclaration de
disponibilité ; une déclaration appartenant à l'application est prioritaire. La
santé métier native est toujours préservée. Une nouvelle version de
l'application devrait déclarer son propre contrat, permettant ainsi de retirer
ce repli opérateur lors d'un déploiement normal.

## État des conteneurs et intention de la stack {#container-state-and-stack-intent}

L'indicateur Docker lit Docker et le registre local des stacks. Les conteneurs
d'une stack locale activée ou en cours d'exécution sont requis : les conteneurs
manquants ou arrêtés font échouer l'état de santé. Les contrôles de santé
`unhealthy` ou `starting` restent visibles. Un conteneur proprement arrêté
d'une stack locale connue et désactivée est signalé comme intentionnellement
inactif ; son ancien contrôle de santé en échec n'est pas traité comme un échec
actuel. Cela ne démarre, ne supprime ni ne recrée jamais de conteneurs. Un
conteneur arrêté omis de l'**inventaire actuel du réconciliateur** de sa stack
active est signalé comme retiré. Un nom de stack correspondant seul ne peut pas
prouver le retrait. Un conteneur retiré qui tourne encore reste un avertissement,
et les conteneurs requis manquants restent en échec.

Une appartenance inconnue constitue un avertissement, et non la preuve qu'un
conteneur est inutile. Une configuration non chargée, des stacks non
enregistrées et des lectures d'état souhaité en échec restent explicites.
Inspectez la configuration du projet, le démarrage de la stack et les journaux
des conteneurs avant de modifier l'intention. L'indisponibilité de Docker fait
échouer l'indicateur même lorsqu'un état de réconciliateur en cache annonçait
la disponibilité. Toutes les raisons d'échec simultanées sont conservées.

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
n'est pas transmis en tant que contrôle de diagnostic. Le daemon préfixe les
noms d'application et de processus et transmet ces mêmes messages à
`omnitron health <app>` ainsi qu'à la vue de santé applicative de la Console.

- Sondez le travail réussi et la fraîcheur, pas uniquement la connectivité.
  Redis peut répondre à `PING` tout en rejetant les écritures avec une erreur
  OOM ; un collecteur peut recevoir des événements sans en valider aucun.
- Tenez compte de chaque flux requis. Des résultats manquants, des cycles
  périmés et des réponses illisibles ne doivent pas devenir sains via une liste
  vide ou un statut par défaut.
- Préservez le verdict d'échec d'un worker lors de l'adaptation d'un ancien
  format de santé. Ne le promouvez pas simplement parce que l'adaptateur ne
  parvient pas à identifier la cause.
- Journalisez les transitions d'échec et de reprise avec le logger structuré de
  Titan. Incluez l'identité de la ressource et les preuves, supprimez les
  interrogations saines inchangées et évitez les secrets ainsi que les charges
  utiles de requête brutes.
- Ne rétablissez l'état de santé qu'après la réussite du travail requis. La
  reconnexion d'une source peut laisser une fenêtre de données incomplète
  pendant plusieurs minutes ; conservez cette explication jusqu'à ce que la
  fenêtre soit exploitable. N'effacez pas les preuves d'échec et n'inventez pas
  de données manquantes.

Pour les expériences enregistrées, placez les adaptateurs de diagnostic en
dehors des artefacts immuables du worker. Vérifiez les artefacts épinglés
avant et après l'activation, et ne redémarrez que le worker concerné. La reprise
opérationnelle ne doit pas créer silencieusement une nouvelle implémentation
sous une identité d'expérience existante.

## Superviser la maintenance avec le même contrat de santé {#supervise-maintenance-with-the-same-health-contract}

Déclarez la maintenance d'infrastructure comme une application d'écosystème
lorsqu'elle nécessite un cycle de vie indépendant. Utilisez Titan Scheduler pour
les intervalles, la prévention des chevauchements et l'arrêt. Retournez des
contrôles nommés via `onHealthCheck`, afin que la CLI et la Console rapportent
la même politique, la dernière tentative terminée, la capacité des dépendances et
l'action de reprise. Un battement du planificateur seul ne prouve pas que son
opération a réussi.

Pour un pipeline de flux durable, une politique de nettoyage sûre nécessite à la
fois une borne d'âge et l'acquittement par chaque groupe de consommateurs.
Inspectez les positions des groupes et les entrées en attente de manière
atomique avec la suppression ; une borne calculée par une observation
précédente peut déjà être périmée. Refusez le nettoyage lorsque le consommateur
de journal requis est manquant. Bornez le travail par cycle et réessayez en
recalculant la borne après une réponse perdue. Configurez par défaut un
composant de maintenance réutilisable en mode observation ; faites de la
suppression active une politique de déploiement explicite.

La récupération de capacité doit rester possible lorsque les écritures normales
sont rejetées. Par exemple, le découpage en ligne d'un flux attaché à `XADD` ne
peut pas libérer de mémoire lorsque Redis rejette l'écriture entière avec OOM.
Testez le nettoyage indépendant sous cette défaillance réelle, ainsi qu'avec des
entrées en attente, un arriéré non lu, plusieurs consommateurs et la création
d'un consommateur entre l'observation et l'exécution. Un indicateur de capacité
doit lire le budget d'écriture et conserver l'échec jusqu'à ce que le travail
utile reprenne.

Journalisez les transitions d'état et des résumés bornés du travail effectué, et
non chaque interrogation réussie. Affichez le mode observation seule et le
nettoyage bloqué comme une disponibilité dégradée, avec la raison pour laquelle
les données ont été conservées. Gardez la maintenance séparée des artefacts
d'application immuables lorsque le changement de politique opérationnelle ne doit
pas modifier l'implémentation enregistrée d'une expérience. Documentez également
les propres limites de rétention du producteur ; une garde de maintenance ne
peut pas promettre des garanties plus fortes que l'ensemble du pipeline.

## Un contrat indépendant du transport {#one-transport-independent-contract}

Importez depuis `@omnitron-dev/omnitron/diagnostics`, ou depuis
`@omnitron-dev/titan/diagnostics` dans une application Titan autonome.

- `DiagnosticFinding` : `id` stable, gravité, titre, preuve et remède optionnel.
- `DiagnosticEvent` : un constat plus `eventId`, horodatage, source, état
  levé/résolu et identifiants optionnels de corrélation/ressource.
- `DiagnosticSink.deliver(event)` : retourne un reçu de mise en file ou de
  doublon, ou rejette.
- `describeError` : formatage borné et protégé contre les cycles des causes
  imbriquées, incluant `AggregateError` et les codes des pilotes de base de
  données. `describeError(error, 0, sensitiveValues)` masque également les
  valeurs d'identifiants fournies avant de tronquer les messages ou les causes
  imbriquées ; utilisez-le lorsqu'une erreur de sous-processus peut inclure des
  identifiants en arguments positionnels.
- `sanitizeDiagnostic` : valide le contrat, filtre les champs selon une liste
  blanche, masque les formes courantes d'identifiants et borne le texte et les
  preuves avant la livraison.

N'envoyez que des faits opérationnels. Le masquage des identifiants est une
défense, pas une autorisation d'inclure des corps de requête, des données
personnelles, des littéraux SQL ou des métadonnées arbitraires. Les piles
brutes, les en-têtes et les objets de charge utile ne sont pas transmis par
l'adaptateur.

## Adaptateur de notification Titan optionnel {#optional-titan-notification-adapter}

Les intégrations spécifiques aux messageries sont délibérément séparées. Le
pont universel utilise un transport `titan-notifications` configuré, sa file, sa
politique de réessai et sa DLQ. Il ne crée aucun moteur de livraison concurrent
et n'envoie rien tant qu'il n'est pas explicitement raccordé et invoqué.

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

Enregistrez un consommateur avant de publier. Les messages utilisent le type
`operational.diagnostic` et les métadonnées `schemaVersion: 1`. Le canal par
défaut est `diagnostics.operational` ; les événements critiques ou d'erreur
demandent une priorité urgente ou haute. La déduplication utilise l'identité de
l'événement et la transition avec une fenêtre de transport de 24 heures.
Réutilisez la même identité entre les réessais. Une livraison en dehors de cette
fenêtre peut produire des doublons, et les destinataires doivent rester
idempotents. Un reçu de mise en file n'acquitte que le courtier. L'acquittement
par le consommateur, les réessais et le traitement en DLQ déterminent la
livraison ultérieure ; aucune garantie de livraison exactement une fois de bout
en bout n'est revendiquée.

`DiagnosticDeliveryError` signifie l'absence de consommateur ou une publication
non confirmée. Un flux en échec rejette l'ensemble de la diffusion multiple,
même si d'autres flux l'ont acceptée. Réessayez avec la même identité
d'événement : les flux confirmés dédupliquent le réessai, tandis que les flux en
échec peuvent l'accepter. Les échecs Redis et les acquittements invalides ne
comptent jamais comme des doublons. Les causes de transport sont conservées avec
masquage des identifiants, y compris lorsqu'un observateur d'erreur échoue en
parallèle de la publication. Cela permet à un producteur durable existant de
conserver son enregistrement en attente jusqu'à ce que tous les flux
correspondants acquittent l'événement.

Les clés de déduplication explicites conservent la ponctuation par encodage en
pourcentage. Lors d'une mise à niveau, les clés précédemment modifiées par
substitution de tirets bas démarrent une nouvelle fenêtre de déduplication du
courtier. L'idempotence du consommateur doit couvrir les réessais qui traversent
cette frontière de déploiement.

## Connecter la boîte d'envoi d'alertes Omnitron existante {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` convertit la charge utile de
`monitoring.alertSink` vers le contrat partagé. Appelez-la depuis la méthode
exposée configurée comme votre récepteur d'alertes. Elle préserve des identités
stables entre les réessais et produit des identités d'événement distinctes pour
le déclenchement et la résolution.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

La boîte d'envoi d'alertes livre actuellement les transitions d'alerte critiques
aux récepteurs configurés. Cet adaptateur ne transmet pas automatiquement
toutes les lignes de journal ni tous les constats d'exécution. Son horodatage
enregistre la réception au niveau de l'adaptateur ; l'identité d'alerte
d'origine reste disponible pour la corrélation. Le routage messagerie, les
identifiants, la politique de destinataires et l'escalade relèvent de la
responsabilité du consommateur et doivent être ajoutés séparément.

## Liste de contrôle pour l'injection de pannes {#failure-injection-checklist}

Testez un accès refusé, une base de données inaccessible, un échec de rollback, un consommateur d'alertes manquant, un gestionnaire d'événements rejeté ainsi que la reprise après chaque défaillance transitoire. Vérifiez la cause d'origine, l'état de santé et le code de sortie, puis assurez-vous que les nouvelles tentatives ne répètent pas des effets déjà validés. [Les garanties de migration](migrations.md) décrivent les limites de transaction et de somme de contrôle utilisées par toutes les couches du framework.


## Épuisement du stockage et propriété de l'exécution {#storage-exhaustion-and-execution-ownership}

Une écriture d'état en arrière-plan qui échoue est immédiatement observée et conservée par le propriétaire résident. Elle ne se transforme pas en rejet de promesse non géré. Les instantanés du propriétaire signalent les écritures en attente, le nombre d'écritures échouées et l'erreur de persistance en cours ; `execution.state-persistence` met ce même constat à disposition dans l'état de santé de la CLI et de la Console. Un instantané **complet** ou un effacement réussi ultérieurement peut restaurer la durabilité de l'état actuel. D'ici là, le vidage d'état du propriétaire est rejeté et un arrêt propre ne peut pas être certifié.

L'indicateur de santé `log-sinks` signale les défaillances des destinations du backend ainsi que les lacunes d'octets. `execution.log-sinks` rapporte les éléments équivalents du propriétaire résident. Les journaux sains continuent de recevoir les enregistrements lorsqu'une autre destination est pleine. Des écritures ultérieures réussies n'effacent pas les octets précédemment non confirmés ou perdus, et le texte d'erreur de transport personnalisé est exclu de la réponse de santé. Inspectez la capacité des puits et les journaux conservés avant d'affirmer l'exhaustivité de l'historique.

Un code de sortie nul du backend ne suffit pas à prouver un arrêt intentionnel de la plateforme. Lorsque le propriétaire a disparu, le superviseur exige un reçu `clean:true` correspondant au PID du propriétaire qu'il a observé et au démarrage actuel de l'hôte avant de se terminer avec l'état arrêté. Un reçu non propre, manquant ou périmé maintient le gardien bloqué avec un motif de réconciliation ; il ne lance jamais un autre propriétaire par-dessus des processus applicatifs encore actifs. Si le propre fichier d'état du superviseur ne peut pas être écrit, son statut privé conserve cet échec de persistance en mémoire.
