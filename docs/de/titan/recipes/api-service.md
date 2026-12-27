---
sidebar_position: 2
id: "de/titan/recipes/api-service"
slug: "/de/docs/titan/recipes/api-service"
title: "Stack für API-Services"
description: "Stellen Sie eine API-Infrastruktur mit klaren Grenzen für Authentifizierung, Caching, Health-Checks und Instrumentierung zusammen."
locale: "de"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Stack für API-Services {#api-service-stack}

Dieses Rezept kombiniert Provider für eine API-Anwendung. Durch das Importieren der Module werden weder ein HTTP-Server bereitgestellt noch Anfragen autorisiert oder jede Methode instrumentiert. Die Anwendung muss diese Provider selbst mit ihren Service- und Transportpfaden verbinden.

## Aufbau {#shape}

| Anforderung | Implementierungsgrenze |
| --- | --- |
| Authentifizierung | Konfigurieren Sie die Netron-Authentifizierung und die Anwendungsautorisierung; `titan-auth` stellt Verifizierungsprimitive bereit |
| Datenbank | Stellen Sie eine Verbindung, ein Schema und eine Repository-Richtlinie bereit |
| Cache | Beginnen Sie mit einem lokalen Cache; ein gemeinsam genutzter L2-Cache erfordert einen `IL2CacheAdapter` |
| Rate-Limits | Prüfen Sie einen Schlüssel, der aus der verifizierten Aufrufer-Identität abgeleitet wird; ein gemeinsam genutzter Speicher muss tatsächlich verbunden sein |
| Health | Registrieren Sie Abhängigkeits-Indikatoren und stellen Sie etwaige HTTP-Probe-Routen explizit bereit |
| Metriken | Erfassen Sie Anwendungsbeobachtungen und wählen Sie den Verlaufsspeicher aus; eine optionale Textausgabe erfolgt separat |

## Architektur {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

Die Anwendung implementiert die Pfeile von der Anfrageverarbeitung hin zu Rate-Limiting, Cache und Metriken. Konfigurieren Sie Health-Indikatoren für die Abhängigkeiten, die Ihre Readiness-Richtlinie benötigt; Modulimporte registrieren nicht automatisch jede Abhängigkeit.

## `AppModule` {#appmodule}

Diese Provider-Konfiguration setzt voraus, dass PostgreSQL und Redis verfügbar sind. Sie verwendet einen In-Memory-Cache und einen In-Memory-Metrikverlauf, sodass deren Lebensdauer explizit bleibt.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Validieren Sie die erforderliche Konfiguration vor dem Booten. Registrieren Sie die Service-Provider der Anwendung und konfigurieren Sie deren [Netron-Authentifizierung](../netron/authentication.md), bevor Sie einen Listener verfügbar machen. Siehe [auth](../modules/auth.mdx) für die Verifizierungskonfiguration; das bloße Importieren dieses Moduls authentifiziert keine Netron-Aufrufe.

Die Rate-Limit-Factory verwendet den Standard-Redis-Service. Wenn sie keinen Client beziehen kann, kann die Factory auf den Arbeitsspeicher ausweichen – überprüfen Sie daher den ausgewählten Speicher in der laufenden Anwendung. Redis-Namen weisen anderen Modulen nicht implizit Clients zu. Fügen Sie SQL-Metrikpersistenz über den [Speicheradapter-Vertrag](../modules/metrics.mdx#storage-and-commit-boundaries) hinzu.

## Ein typischer `@Service` {#a-typical-service}

Ein Service kann diesen Reader einmalig erstellen und ihn nach der Autorisierung und dem Rate-Limiting aufrufen. Der Aufrufer stellt den Cache, den Metrik-Provider und das Repository-Lookup bereit; dieser Helper ist Anwendungscode und kein Titan-Export.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Bei mandantenabhängigen Ergebnissen nehmen Sie den verifizierten Mandanten in den Schlüssel auf und setzen die Zugriffsrichtlinie des Repositorys durch, bevor Sie Daten zurückgeben. Cachen Sie kein Ergebnis unter einem Schlüssel, der von Aufrufern mit unterschiedlicher Sichtbarkeit gemeinsam genutzt wird. Invalidieren Sie betroffene Schlüssel nach einem erfolgreichen Schreibvorgang. Der Helper führt gleichzeitige Ladevorgänge nur innerhalb dieser Helper-Instanz zusammen; er ist weder eine verteilte Transaktion noch ein Idempotenz-Ledger.

`recordTyped` aktualisiert die Registry und stellt ein Verlaufs-Sample in die Warteschlange. `@Metrics` erfordert stattdessen `attachMetricsService(instance, service)` und aktualisiert nur die Registry. Keiner der beiden Pfade wird automatisch durch `collection.rpc` installiert.

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Thema | Erforderliche Verdrahtung |
| --- | --- |
| Gemeinsamer Cache | Implementieren/liefern Sie `IL2CacheAdapter`; ein roher `ioredis`-Client erfüllt den Cache-Adapter-Vertrag nicht |
| Datenbank-Health | Stellen Sie `execute`, `raw` oder `query` über einen Adapter bereit; ein Kysely-Objekt kann nicht direkt übergeben werden |
| Redis-Health | Übergeben Sie den ausgewählten Client explizit an den Indikator |
| JWT-Widerruf | Der Ablauf des Verifizierungs-Caches ist kein Token-Widerruf; implementieren Sie die erforderliche Widerrufs-/Session-Richtlinie separat |
| Methoden-Auth-Decorator | `@RequireAuth` benötigt `__authMiddleware__` und ein Request-ähnliches Argument mit Headern; beliebige RPC-Argumente liefern diesen Kontext nicht |
| Rate-Limit-Decorator | Löst `__rateLimitService__` oder den umgebend konfigurierten Service auf; fehlt ein Service, wird der Aufruf zugelassen. Verwenden Sie die verifizierte Identität für den Schlüssel |
| Health-Endpunkte | `HealthService` liefert Ergebnisse; Anwendungsrouten legen HTTP-Status, Zugriff sowie Liveness-/Readiness-Richtlinie fest |
| Bereinigung | Stoppen Sie Producer und warten Sie auf die Persistierung; rufen Sie die durch den [Lifecycle-Vertrag](../modules/lifecycle-reference.mdx) erforderliche Bereinigung explizit auf |

## Checkliste für den Produktivbetrieb {#production-checklist}

- Überprüfen Sie den authentifizierten Client-Pfad und die Ablehnung nicht autorisierter Operationen.
- Testen Sie Cache-Misses, Schreibvorgänge, Invalidierung und Mandantentrennung über den Service.
- Überprüfen Sie Rate-Limits über mehrere Anwendungsinstanzen hinweg mithilfe des tatsächlichen gemeinsam genutzten Backends.
- Registrieren und testen Sie Abhängigkeits-Health-Indikatoren; leiten Sie die Readiness nicht allein aus Arbeitsspeicherprüfungen ab.
- Erfassen, flushen und fragen Sie eine bekannte Metrik ab; der Verlauf im Arbeitsspeicher geht bei einem Neustart verloren.
- Testen Sie Shutdown und Wiederherstellung mit den ausgewählten Speicher- und Connection-Ownern.

Diese Module enthalten keinen integrierten HTTP-Listener für `/metrics`, `/healthz` oder `/readyz`. Stellen Sie die Routen, die Ihr Deployment tatsächlich benötigt, explizit bereit und sichern Sie diese ab.

## Siehe auch {#see-also}

- [Worker-Flotte](./worker-fleet.md) — wenn der Workload aus asynchronen Jobs statt aus Request-Handlern besteht
- [Observability-Stack](./observability-stack.md) — über Metriken hinaus: Traces + telemetry-relay für Pod-übergreifendes Shipping
- [Mandantenfähiges SaaS](./multi-tenant-saas.md) — erweitert diesen Stack um RLS-gesteuerte Mandantenisolation
