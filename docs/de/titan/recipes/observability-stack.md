---
sidebar_position: 4
id: "de/titan/recipes/observability-stack"
slug: "/de/docs/titan/recipes/observability-stack"
title: "Observability-Stack"
description: "Logs, Metriken, Traces, Health – erfasst und weitergeleitet über das Telemetrie-Relay."
locale: "de"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Observability-Stack {#observability-stack}

Stellen Sie die Signale zusammen, die Ihre Anwendung benötigt: strukturierte Logs, explizite Metriken, Trace-Kontext und Pull-basierte Health-Checks. Das optionale Telemetrie-Relay überträgt von der Anwendung bereitgestellte Datensätze an eine von der Anwendung bereitgestellte Datensenke (Sink). Keines dieser Module installiert automatisch ein externes Observability-Backend.

## Aufbau {#shape}

| Komponente | Was die Anwendung erhält | Was die Anwendung bereitstellt |
| --- | --- | --- |
| Logger | Strukturierte Pino-Logs, Prozessoren und Transports | Ziele und eventuelle Trace-Kontext-Prozessoren |
| Metriken | Registry, Prozess-Samples, History-Queue und Storage-Adapter | Business-/RPC-Instrumentierung, benutzerdefinierte `app`-Labels sowie SQL-Verbindung/-Schema |
| Tracing | Trace-Kontext und Propagation über asynchrone Scopes | Span-Aufzeichnung/-Export bei Bedarf |
| Health | Indikatorergebnisse und optionaler Netron-RPC-Service | HTTP-Probe-Routen und benutzerdefinierte Abhängigkeitsprüfungen |
| Relay | Begrenzter Puffer, optionales WAL, Retry-/Ack-Handling | Bridges von Signalen, authentifizierter Transport und persistente Sink |

## Architektur {#architecture}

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

Die als konfiguriert oder explizit gekennzeichneten Pfeile erfordern Anwendungscode. Ein Trace-Kontext allein ist noch kein exportierter Duration-Span; die Metrik-Historie wird durch das Auslesen der Registry nicht befüllt.

## `AppModule` — Producer-Seite {#appmodule--producer-side}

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

Dadurch wird beim Erstellen des Metrics-Providers die lokale Prozesserfassung gestartet. Die In-Memory-Historie geht bei einem Neustart verloren. Für Persistenz stellen Sie den SQL-Adapter, die Verbindung und das Schema bereit, wie unter [Metrik-Speicherung](../modules/metrics.mdx#storage-and-commit-boundaries) beschrieben. `collection.rpc` und `collection.custom` steuern nicht die Runtime-Instrumentierung.

## Telemetrie-Relay einbinden {#wiring-the-telemetry-relay}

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

Verwenden Sie eine stabile Node-ID und ein persistentes Verzeichnis. `record` nimmt Daten zunächst in den Arbeitsspeicher auf; WAL-Schreibvorgänge erfolgen beim Flush. Abstürze vor dieser Grenze, Verwürfe durch den begrenzten Puffer (Bounded-Buffer-Drops) und die Verdrängung von WAL-Segmenten können zu Datenverlust führen. Prüfen Sie `stats()` auf solche Zustände. Für die Rollen Producer und Both ist ein WAL standardmäßig aktiviert; `wal: false` deaktiviert es. Das Relay verfügt über keinen integrierten Netron-Transport und keine Logger-/Metrik-Bridge.

## Aggregator-Pod {#aggregator-pod}

Implementieren Sie `TelemetryAggregator.ingest(nodeId, entries)` sowie `query(filter)` und übergeben Sie das Objekt anschließend an `relay.setAggregator(...)`. Ein authentifizierter Empfangs-Handler ruft `relay.receive(nodeId, entries)` auf; das Relay öffnet selbst keinen Port.

Geben Sie die Anzahl der bestätigten Einträge erst nach dem erforderlichen persistenten Schreibvorgang zurück. Wiederholte Batches können Datensätze erneut enthalten; deduplizieren Sie daher stabile Entry-IDs pro authentifiziertem Producer. Eine Teilbestätigung behält den gesamten Snapshot für einen erneuten Versuch bei. Es gibt keine vorpaketierten Exporter für OTLP, Loki, Tempo oder Prometheus Remote-Write; die Nutzung dieser Protokolle erfordert eine separate Sink-Implementierung.

## Trace-Propagation in Ihrem Code {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` erzeugt einen Kontext; `withTrace` bindet ihn an asynchrone Vorgänge. Netron überträgt diesen Kontext über unterstützte RPC-Aufrufe hinweg. Das Auslesen von `currentTrace()` in einem Logger-Prozessor ermöglicht das konsistente Anhängen von IDs. Dadurch wird weder die Span-Dauer gemessen noch ein Trace an einen externen Collector gesendet.

## Ein typischer instrumentierter Service {#a-typical-instrumented-service}

Dieser Wrapper kann von einem Service rund um die zu messende Operation aufgerufen werden:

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

Halten Sie die Werte für `method` begrenzt. `recordTyped` schreibt sowohl in die Registry als auch in die History-Queue; `await metrics.flush()` macht akzeptierte Beobachtungen für History-Abfragen verfügbar. Die hier gespeicherten Counter-Beobachtungen sind Inkremente, während die Registry deren kumulative Summe bereitstellt. `@Metrics` stellt einen anderen Pfad dar: Binden Sie den Service explizit an und rechnen Sie ausschließlich mit einer Ausgabe über die Registry.

## Hinweise zur modulübergreifenden Anbindung {#cross-module-wiring-notes}

| Bereich | Abgrenzung |
| --- | --- |
| RPC-Messung | Explizite Instrumentierung; durch `collection.rpc` wird kein automatischer Handler installiert |
| Health-Probes | `isAlive()` gibt true zurück, wenn der Aufruf möglich ist; `isReady()` lehnt `unhealthy` ab und akzeptiert `degraded`; das HTTP-Routing erfolgt im Anwendungscode |
| Metrik-Text | `getPrometheusText()` ist ein optionaler Registry-Export, getrennt von der SQL-Historie |
| Relay | Die Anwendung ruft Emitter auf oder stellt eine Bridge bereit; keine automatische Subscription auf Metriken, Logs oder Spans |
| SQL- vs. Relay-Auslieferung | Metrik-Commit und Relay-Bestätigung sind getrennte Vorgänge; verwenden Sie eine transaktionale Outbox, wenn deren Atomarität erforderlich ist |

## Produktions-Checkliste {#production-checklist}

- Überprüfen Sie eine benutzerdefinierte Beobachtung über den regulären Pfad aus Erfassung, Flush und Abfrage.
- Kontrollieren Sie die Queue-Verlust- und Fehlerwerte und weisen Sie die Wiederherstellung nach einem Neustart für den gewählten Store nach.
- Verifizieren Sie Probe-Routen und Zugriffsrichtlinien von einem realen Client aus.
- Stoppen Sie Producer, bevor Sie das Relay leeren (Drain); planen Sie Zeit für ausstehende Schreibvorgänge ein.
- Testen Sie Sink-Bestätigung, Retries und Duplikatbehandlung während eines simulierten Ausfalls.
- Konfigurieren Sie einen Scraper oder externen Exporter nur dann, wenn das Deployment einen benötigt.

## Siehe auch {#see-also}

- [Logging / Übersicht](../logging/overview.md) und Referenzen der einzelnen Seiten
- [Tracing](../tracing.md) — vollständige Referenz der Tracing-Primitive
- [`titan-metrics`](../modules/metrics.mdx) — vollständige Metrik-Referenz
- [`titan-health`](../modules/health.mdx) — vollständige Health-Referenz
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — Relay-Referenz
- [Best Practices / Observability](../best-practices/observability.md)
