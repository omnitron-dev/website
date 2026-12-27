---
sidebar_position: 4
id: "fr/titan/recipes/observability-stack"
slug: "/fr/docs/titan/recipes/observability-stack"
title: "Pile d'observabilité"
description: "Journaux, métriques, traces et santé : collectés et acheminés via le relais de télémétrie."
locale: "fr"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Pile d'observabilité {#observability-stack}

Composez les signaux dont votre application a besoin : journaux structurés,
métriques explicites, contexte de trace et vérifications de santé par
interrogation (pull). Le relais de télémétrie optionnel achemine les
enregistrements fournis par l'application vers un collecteur fourni par
l'application. Aucun de ces modules n'installe automatiquement de backend
d'observabilité externe.

## Structure {#shape}

| Composant | Ce que l'application obtient | Ce que l'application fournit |
| --- | --- | --- |
| Logger | Journaux structurés Pino, processeurs et transports | Destinations et tout processeur de contexte de trace |
| Metrics | Registre, échantillons de processus, file d'historique et adaptateurs de stockage | Instrumentation métier/RPC, étiquettes `app` personnalisées et connexion/schéma SQL |
| Tracing | Contexte de trace et propagation de portée asynchrone | Enregistrement/exportation des spans si nécessaire |
| Health | Résultats d'indicateurs et service RPC Netron optionnel | Routes de sonde HTTP et toute vérification de dépendance personnalisée |
| Relay | Tampon borné, WAL optionnel, gestion des tentatives/acquittements | Passerelles depuis les signaux, transport authentifié et collecteur durable |

## Architecture {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

Les flèches étiquetées comme configurées ou explicites nécessitent du code
applicatif. Le contexte de trace seul ne constitue pas une span de durée
exportée ; l'historique des métriques n'est pas alimenté par la simple lecture
du registre.

## `AppModule` — côté producteur {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

Cela démarre la collecte locale du processus lors de la création du fournisseur
de métriques. L'historique en mémoire disparaît au redémarrage. Pour la
persistance, fournissez l'adaptateur SQL, la connexion et le schéma décrits dans
[stockage des métriques](../modules/metrics.mdx#storage-and-commit-boundaries).
`collection.rpc` et `collection.custom` ne contrôlent pas l'instrumentation à
l'exécution.

## Raccordement du relais de télémétrie {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

Utilisez un identifiant de nœud stable et un répertoire persistant. `record`
admet initialement les données en mémoire ; les écritures dans le WAL ont lieu
lors du vidage. Les plantages avant cette limite, les pertes dues au tampon
borné et l'éviction de segments WAL peuvent entraîner la perte
d'enregistrements. Inspectez `stats()` pour surveiller ces conditions. Un WAL
est activé par défaut pour les rôles producer/both ; `wal: false` le désactive.
Le relais n'intègre ni transport Netron ni passerelle pour le logger ou les
métriques.

## Pod agrégateur {#aggregator-pod}

Implémentez `TelemetryAggregator.ingest(nodeId, entries)` et `query(filter)`, puis
passez l'objet à `relay.setAggregator(...)`. Un gestionnaire de réception
authentifié appelle `relay.receive(nodeId, entries)` ; le relais n'ouvre aucun
port.

Ne renvoyez le nombre d'éléments acquittés qu'après l'écriture durable requise.
Les lots réessayés peuvent contenir des enregistrements en double ; dédupliquez
donc les identifiants d'entrée stables par producteur authentifié. Un
acquittement partiel conserve l'intégralité de l'instantané pour une nouvelle
tentative. Il n'existe aucun exportateur intégré pour OTLP, Loki, Tempo ou
Prometheus remote-write ; l'utilisation de ces protocoles nécessite une
implémentation de collecteur distincte.

## Propagation des traces dans votre code {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` crée le contexte ; `withTrace` en délimite la portée pour le
travail asynchrone. Netron transporte ce contexte à travers les appels RPC pris
en charge. La lecture de `currentTrace()` dans un processeur de logger permet
d'attacher les identifiants de manière cohérente. Cela ne mesure pas la durée
des spans et n'envoie pas de trace vers un collecteur externe.

## Un service instrumenté typique {#a-typical-instrumented-service}

Ce wrapper peut être appelé par un service autour de l'opération qu'il souhaite
mesurer :

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

Conservez un ensemble borné de valeurs pour `method`. `recordTyped` écrit à la
fois dans le registre et dans la file d'historique ; `await metrics.flush()`
rend les observations acceptées disponibles pour les requêtes d'historique. Les
observations de compteur stockées ici sont des incréments, tandis que le
registre expose leur somme cumulée. `@Metrics` suit un chemin différent :
attachez le service explicitement et attendez-vous à une sortie limitée au
registre.

## Notes sur le raccordement inter-modules {#cross-module-wiring-notes}

| Sujet | Limite |
| --- | --- |
| Mesure RPC | Instrumentation explicite ; aucun gestionnaire automatique n'est installé par `collection.rpc` |
| Sondes de santé | `isAlive()` renvoie vrai lorsque l'application est appelable ; `isReady()` rejette `unhealthy` et accepte `degraded` ; le routage HTTP relève du code applicatif |
| Texte des métriques | `getPrometheusText()` est un export optionnel du registre, distinct de l'historique SQL |
| Relais | L'application appelle les émetteurs ou fournit une passerelle ; aucun abonnement automatique aux métriques, journaux ou spans |
| Livraison SQL vs relais | La validation des métriques et l'acquittement du relais sont des opérations distinctes ; utilisez une boîte d'envoi transactionnelle lorsque leur atomicité est critique |

## Liste de contrôle pour la production {#production-checklist}

- Vérifiez une observation personnalisée tout au long du circuit normal d'enregistrement, de vidage et de requête.
- Contrôlez les compteurs de perte/erreur de la file et validez la reprise après redémarrage pour le stockage choisi.
- Vérifiez les routes de sonde et la politique d'accès depuis un véritable client.
- Arrêtez les producteurs avant de drainer le relais ; laissez le temps aux écritures en attente de se terminer.
- Testez l'acquittement du collecteur, les nouvelles tentatives et la gestion des doublons lors d'une panne simulée.
- Ne configurez un scraper ou un exportateur externe que lorsque le déploiement en a besoin.

## Voir aussi {#see-also}

- [Journalisation / Vue d'ensemble](../logging/overview.md) et les références par page
- [Traçage](../tracing.md) — référence complète des primitives de traçage
- [`titan-metrics`](../modules/metrics.mdx) — référence complète des métriques
- [`titan-health`](../modules/health.mdx) — référence complète de la santé
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — référence du relais
- [Bonnes pratiques / Observabilité](../best-practices/observability.md)
