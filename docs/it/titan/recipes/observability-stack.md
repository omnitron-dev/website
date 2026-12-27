---
sidebar_position: 4
id: "it/titan/recipes/observability-stack"
slug: "/it/docs/titan/recipes/observability-stack"
title: "Stack di osservabilità"
description: "Log, metriche, tracce, stato di salute — raccolti e inviati tramite il relay di telemetria."
locale: "it"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Stack di osservabilità {#observability-stack}

Componi i segnali di cui l'applicazione ha bisogno: log strutturati, metriche esplicite,
contesto di traccia e controlli di integrità (health check) di tipo pull. Il relay di telemetria opzionale
trasferisce i record forniti dall'applicazione verso un sink fornito dall'applicazione. Nessuno di questi
moduli installa automaticamente un backend di osservabilità esterno.

## Struttura {#shape}

| Componente | Cosa ottiene l'applicazione | Cosa fornisce l'applicazione |
| --- | --- | --- |
| Logger | Log Pino strutturati, processori e trasporti | Destinazioni ed eventuali processori per il contesto di traccia |
| Metriche | Registro, campioni di processo, coda della cronologia e adattatori di archiviazione | Strumentazione business/RPC, etichette `app` personalizzate e connessione/schema SQL |
| Tracing | Contesto di traccia e propagazione dello scope asincrono | Registrazione/esportazione degli span se necessario |
| Health | Risultati degli indicatori e servizio RPC Netron opzionale | Route per probe HTTP ed eventuali controlli di dipendenza personalizzati |
| Relay | Buffer limitato, WAL opzionale, gestione retry/ack | Bridge dai segnali, trasporto autenticato e sink durevole |

## Architettura {#architecture}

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

Le frecce etichettate come configurate o esplicite richiedono codice dell'applicazione. Il solo
contesto di traccia non costituisce uno span di durata esportato; la cronologia delle metriche non viene popolata
leggendo il registro.

## `AppModule` — lato producer {#appmodule--producer-side}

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

Questo avvia la raccolta locale del processo alla creazione del provider delle metriche. La
cronologia in memoria scompare al riavvio. Per la persistenza, fornisci l'adattatore SQL,
la connessione e lo schema descritti in [archiviazione delle metriche](../modules/metrics.mdx#storage-and-commit-boundaries).
`collection.rpc` e `collection.custom` non controllano la strumentazione a runtime.

## Collegamento del relay di telemetria {#wiring-the-telemetry-relay}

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

Usa un ID nodo stabile e una directory persistente. `record` inizialmente accetta i dati
in memoria; le scritture su WAL avvengono al flush. Crash prima di tale confine, scarti dovuti al
buffer limitato ed espulsione (eviction) dei segmenti WAL possono causare la perdita di record. Ispeziona `stats()` per rilevare queste
condizioni. Un WAL è abilitato per impostazione predefinita per i ruoli producer/both; `wal: false`
lo disabilita. Il relay non dispone di un trasporto Netron integrato né di un bridge per logger/metriche.

## Pod aggregatore {#aggregator-pod}

Implementa `TelemetryAggregator.ingest(nodeId, entries)` e `query(filter)`, quindi
passa l'oggetto a `relay.setAggregator(...)`. Un handler di ricezione autenticato
chiama `relay.receive(nodeId, entries)`; il relay non apre alcuna porta.

Restituisci il conteggio confermato (acknowledged) solo dopo la scrittura durevole richiesta. I batch ritentati
possono ripetere i record, quindi deduplica gli ID stabili delle voci per ciascun producer
autenticato. Una conferma parziale mantiene l'intero snapshot per un nuovo tentativo. Non
sono inclusi exporter OTLP, Loki, Tempo o Prometheus remote-write predefiniti; l'utilizzo di
tali protocolli richiede un'implementazione separata del sink.

## Propagazione delle tracce nel tuo codice {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` crea il contesto; `withTrace` lo associa allo scope del lavoro asincrono. Netron
trasporta tale contesto attraverso le chiamate RPC supportate. Leggere `currentTrace()` in un
processore del logger permette di allegare gli ID in modo coerente. Questo non misura la durata dello span
né invia una traccia a un collector esterno.

## Un tipico servizio strumentato {#a-typical-instrumented-service}

Questo wrapper può essere chiamato da un servizio attorno all'operazione che desidera misurare:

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

Mantieni limitati i valori di `method`. `recordTyped` scrive sia nel registro sia nella
coda della cronologia; `await metrics.flush()` rende le osservazioni accettate disponibili per le
query sulla cronologia. Le osservazioni dei contatori memorizzate qui sono incrementi, mentre il
registro espone la loro somma cumulativa. `@Metrics` segue un percorso diverso: collega il
servizio esplicitamente e aspettati un output solo sul registro.

## Note sul collegamento tra moduli {#cross-module-wiring-notes}

| Aspetto | Confine |
| --- | --- |
| Misurazione RPC | Strumentazione esplicita; nessun handler automatico installato da `collection.rpc` |
| Probe di salute | `isAlive()` restituisce true quando invocabile; `isReady()` rifiuta `unhealthy`, accetta `degraded`; il routing HTTP è codice dell'applicazione |
| Testo delle metriche | `getPrometheusText()` è un'esportazione opzionale del registro, separata dalla cronologia SQL |
| Relay | L'applicazione chiama gli emitter o fornisce un bridge; nessuna sottoscrizione automatica a metriche/log/span |
| Consegna SQL vs relay | Il commit delle metriche e la conferma del relay sono operazioni separate; usa un outbox transazionale dove l'atomicità è importante |

## Checklist per la produzione {#production-checklist}

- Verifica un'osservazione personalizzata attraverso il normale percorso di registrazione, flush e query.
- Controlla le letture di perdita/errore della coda e verifica il ripristino al riavvio per lo store selezionato.
- Verifica le route dei probe e le policy di accesso da un client reale.
- Ferma i producer prima di svuotare (drain) il relay; lascia tempo sufficiente per le scritture in sospeso.
- Testa la conferma del sink, i nuovi tentativi e la gestione dei duplicati durante un'interruzione simulata.
- Configura uno scraper o un exporter esterno solo quando il deployment ne ha effettivamente bisogno.

## Vedi anche {#see-also}

- [Logging / Panoramica](../logging/overview.md) e riferimenti per singola pagina
- [Tracing](../tracing.md) — riferimento completo delle primitive di tracing
- [`titan-metrics`](../modules/metrics.mdx) — riferimento completo delle metriche
- [`titan-health`](../modules/health.mdx) — riferimento completo sullo stato di salute
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — riferimento del relay
- [Best practice / Osservabilità](../best-practices/observability.md)
