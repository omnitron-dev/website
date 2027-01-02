---
sidebar_position: 2
id: "de/titan/recipes/api-service"
slug: "/de/docs/titan/recipes/api-service"
title: "API-Service-Stack"
description: "Stellen Sie eine API-Infrastruktur mit expliziten Grenzen für Authentifizierung, Caching, Health-Checks und Instrumentierung zusammen."
locale: "de"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# API-Service-Stack {#api-service-stack}

Dieses Rezept stellt Provider für eine API-Anwendung zusammen. Der Import der
Module stellt noch keinen HTTP-Server bereit, autorisiert keine Anfragen und
instrumentiert nicht automatisch jede Methode. Die Anwendung muss diese Provider
selbst mit ihren Service- und Transportpfaden verbinden.

## Aufbau {#shape}

| Anforderung | Implementierungsgrenze |
| --- | --- |
| Authentifizierung | Konfigurieren Sie die Netron-Authentifizierung und die Anwendungsautorisierung; `titan-auth` liefert die Verifizierungs-Primitive |
| Datenbank | Stellen Sie eine Verbindung, ein Schema und eine Repository-Richtlinie bereit |
| Cache | Starten Sie mit einem lokalen Cache; ein gemeinsam genutzter L2-Cache erfordert einen `IL2CacheAdapter` |
| Rate-Limits | Prüfen Sie einen aus der verifizierten Aufrufer-Identität abgeleiteten Schlüssel; der gemeinsam genutzte Speicher muss tatsächlich verbunden sein |
| Health | Registrieren Sie Abhängigkeitsindikatoren und geben Sie alle HTTP-Probe-Routen explizit frei |
| Metriken | Erfassen Sie Anwendungsbeobachtungen und wählen Sie den Verlaufsspeicher; eine optionale Textausgabe erfolgt separat |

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

Die Anwendung implementiert die Pfeile von der Anfrageverarbeitung zu
Rate-Limiting, Cache und Metriken. Konfigurieren Sie Health-Indikatoren für die
Abhängigkeiten, die Ihre Readiness-Richtlinie benötigt; Modulimporte
registrieren nicht automatisch jede Abhängigkeit.

## `AppModule` {#appmodule}

Diese Provider-Konfiguration setzt voraus, dass PostgreSQL und Redis verfügbar
sind. Sie verwendet einen In-Memory-Cache und einen In-Memory-Metrikverlauf,
sodass deren Lebensdauer explizit ist.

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

Validieren Sie die erforderliche Konfiguration vor dem Start. Registrieren Sie
die Service-Provider der Anwendung und konfigurieren Sie deren
[Netron-Authentifizierung](../netron/authentication.md), bevor Sie einen
Listener bereitstellen. Hinweise zur Verifizierungskonfiguration finden Sie
unter [auth](../modules/auth.mdx); der Import dieses Moduls allein
authentifiziert noch keine Netron-Aufrufe.

Die Rate-Limit-Factory verwendet den Standard-Redis-Service, wenn
`storageType: 'redis'` konfiguriert ist. Ist kein Standard-Titan-Redis-Client
registriert, wirft die Factory einen Fehler (sie fällt **nicht** auf Memory
zurück). Registrieren Sie daher `TitanRedisModule`, bevor Sie Redis-gestütztes
Rate-Limiting einsetzen. Redis-Namen weisen Clients nicht implizit anderen
Modulen zu. Ergänzen Sie die SQL-Metrikpersistenz gemäß dem
[Storage-Adapter-Vertrag](../modules/metrics.mdx#storage-and-commit-boundaries).

## Ein typischer `@Service` {#a-typical-service}

Ein Service kann diesen Reader einmalig erstellen und nach der Autorisierung
sowie dem Rate-Limiting aufrufen. Der Aufrufer stellt den Cache, den
Metrik-Provider und das Repository-Lookup bereit; dieser Helper ist
Anwendungscode und kein Export von Titan.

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

Nehmen Sie bei mandantenabhängigen Ergebnissen den verifizierten Mandanten in
den Schlüssel auf und setzen Sie die Zugriffsrichtlinie des Repositorys durch,
bevor Daten zurückgegeben werden. Cachen Sie kein Ergebnis unter einem
Schlüssel, den Aufrufer mit unterschiedlicher Sichtbarkeit teilen. Invalidieren
Sie betroffene Schlüssel nach einem erfolgreichen Schreibvorgang. Der Helper
fasst gleichzeitige Ladevorgänge nur innerhalb dieser Helper-Instanz zusammen;
er ist weder eine verteilte Transaktion noch ein Idempotenz-Ledger.

`recordTyped` aktualisiert die Registry und reiht einen Verlaufsmesspunkt in
die Warteschlange ein. `@Metrics` hingegen erfordert
`attachMetricsService(instance, service)` und aktualisiert ausschließlich die
Registry. Keiner der beiden Pfade wird automatisch durch `collection.rpc`
eingerichtet.

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Bereich | Erforderliche Verdrahtung |
| --- | --- |
| Gemeinsamer Cache | Implementieren bzw. übergeben Sie `IL2CacheAdapter`; ein roher `ioredis`-Client erfüllt den Cache-Adapter-Vertrag nicht |
| Datenbank-Health | Stellen Sie `execute`, `raw` oder `query` über einen Adapter bereit; ein Kysely-Objekt kann nicht direkt übergeben werden |
| Redis-Health | Übergeben Sie den ausgewählten Client explizit an den Indikator |
| JWT-Widerruf | Der Ablauf des Verifizierungs-Caches ist kein Token-Widerruf; implementieren Sie die erforderliche Widerrufs-/Session-Richtlinie separat |
| Methoden-Auth-Decorator | `@RequireAuth` benötigt `__authMiddleware__` und ein Request-ähnliches Argument mit Headern; beliebige RPC-Argumente liefern diesen Kontext nicht |
| Rate-Limit-Decorator | Löst `__rateLimitService__` oder den im Kontext konfigurierten Service auf; fehlt der Service, wird der Aufruf zugelassen. Verwenden Sie die verifizierte Identität für den Schlüssel |
| Health-Endpunkte | `HealthService` liefert Ergebnisse; Anwendungsrouten legen HTTP-Status, Zugriff sowie Liveness-/Readiness-Richtlinie fest |
| Bereinigung | Stoppen Sie Producer und warten Sie die Persistierung ab; rufen Sie die vom [Lifecycle-Vertrag](../modules/lifecycle-reference.mdx) geforderte Bereinigung explizit auf |

## Checkliste für den Produktivbetrieb {#production-checklist}

- Überprüfen Sie den authentifizierten Client-Pfad sowie die Ablehnung nicht autorisierter Operationen.
- Testen Sie Cache-Misses, Schreibvorgänge, Invalidierung und Mandantentrennung über den Service.
- Überprüfen Sie Rate-Limits über mehrere Anwendungsinstanzen hinweg mit dem tatsächlichen gemeinsam genutzten Backend.
- Registrieren und testen Sie Abhängigkeits-Health-Indikatoren; leiten Sie Readiness nicht allein aus Speicherprüfungen ab.
- Erfassen, flushen und fragen Sie eine bekannte Metrik ab; der In-Memory-Verlauf geht bei einem Neustart verloren.
- Testen Sie Herunterfahren und Wiederherstellung mit dem ausgewählten Speicher und den Connection-Ownern.

Diese Module enthalten keinen integrierten HTTP-Listener für `/metrics`,
`/healthz` oder `/readyz`. Geben Sie die Routen, die das Deployment tatsächlich
benötigt, explizit frei und sichern Sie sie ab.

## Siehe auch {#see-also}

- [Worker-Flotte](./worker-fleet.md) — wenn die Arbeitslast aus asynchronen
  Jobs und nicht aus Request-Handlern besteht
- [Observability-Stack](./observability-stack.md) — über Metriken hinaus:
  Traces + telemetry-relay für den Pod-übergreifenden Versand
- [Mandantenfähiges SaaS](./multi-tenant-saas.md) — erweitert diesen Stack
  um eine RLS-gestützte Mandantenisolation
