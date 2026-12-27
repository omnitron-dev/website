---
sidebar_position: 2
id: "it/titan/recipes/api-service"
slug: "/it/docs/titan/recipes/api-service"
title: "Stack di servizi API"
description: "Componi l'infrastruttura API con confini espliciti per autenticazione, caching, health e strumentazione."
locale: "it"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Stack di servizi API {#api-service-stack}

Questa ricetta compone i provider per un'applicazione API. L'importazione dei moduli
non espone un server HTTP, non autorizza le richieste né strumenta ogni metodo.
L'applicazione deve collegare questi provider ai propri percorsi di servizio e di trasporto.

## Struttura {#shape}

| Requisito | Confine di implementazione |
| --- | --- |
| Autenticazione | Configura l'autenticazione Netron e l'autorizzazione dell'applicazione; `titan-auth` fornisce le primitive di verifica |
| Database | Fornisci una connessione, uno schema e una policy di repository |
| Cache | Inizia con una cache locale; la L2 condivisa richiede un `IL2CacheAdapter` |
| Limiti di frequenza | Verifica una chiave derivata dall'identità verificata del chiamante; lo storage condiviso deve essere effettivamente connesso |
| Health | Registra gli indicatori di dipendenza ed esponi esplicitamente eventuali route di probe HTTP |
| Metriche | Registra le osservazioni dell'applicazione e scegli lo storage per la cronologia; l'output testuale opzionale è separato |

## Architettura {#architecture}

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

L'applicazione implementa le frecce dalla gestione delle richieste al rate limiting,
alla cache e alle metriche. Configura gli indicatori di health per le dipendenze richieste
dalla policy di readiness; le importazioni dei moduli non registrano automaticamente ogni dipendenza.

## `AppModule` {#appmodule}

Questa configurazione dei provider presuppone la disponibilità di PostgreSQL e Redis. Utilizza
una cache e una cronologia delle metriche in memoria affinché il loro ciclo di vita sia esplicito.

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

Valida la configurazione richiesta prima dell'avvio. Registra i provider di servizio
dell'applicazione e configura l'[autenticazione Netron](../netron/authentication.md)
prima di esporre un listener. Consulta [auth](../modules/auth.mdx) per la configurazione
della verifica; importare questo modulo da solo non autentica le chiamate Netron.

La factory di rate-limit utilizza il servizio Redis predefinito. Se non riesce a ottenere un
client, la sua factory può ricorrere alla memoria come fallback, quindi verifica lo storage selezionato
nell'applicazione in esecuzione. I nomi Redis non assegnano implicitamente client ad altri
moduli. Aggiungi la persistenza delle metriche SQL utilizzando il [contratto dell'adapter di storage](../modules/metrics.mdx#storage-and-commit-boundaries).

## Un `@Service` tipico {#a-typical-service}

Un servizio può creare questo reader una sola volta e invocarlo dopo l'autorizzazione e il rate
limiting. Il chiamante fornisce la cache, il provider delle metriche e la lookup del repository;
questo helper è codice applicativo, non un export di Titan.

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

Per i risultati dipendenti dal tenant, includi il tenant verificato nella chiave e applica
la policy di accesso del repository prima di restituire i dati. Non memorizzare nella cache un risultato sotto
una chiave condivisa da chiamanti con visibilità diversa. Invalida le chiavi interessate dopo
una scrittura riuscita. L'helper accorpa i caricamenti concorrenti solo all'interno di quella istanza
dell'helper; non è una transazione distribuita né un registro di idempotenza.

`recordTyped` aggiorna il registry e accoda un campione nella cronologia. `@Metrics`, invece,
richiede `attachMetricsService(instance, service)` e aggiorna solo il registry.
Nessuno dei due percorsi viene installato automaticamente da `collection.rpc`.

## Note sul collegamento cross-module {#cross-module-wiring-notes}

| Aspetto | Collegamento richiesto |
| --- | --- |
| Cache condivisa | Implementa/fornisci `IL2CacheAdapter`; un client `ioredis` grezzo non soddisfa il contratto dell'adapter di cache |
| Health del database | Fornisci `execute`, `raw` o `query` tramite un adapter; un oggetto Kysely non può essere passato direttamente |
| Health di Redis | Passa esplicitamente il client selezionato all'indicatore |
| Revoca JWT | La scadenza della cache di verifica non equivale alla revoca del token; implementa separatamente la policy di revoca/sessione richiesta |
| Decoratore di autenticazione sul metodo | `@RequireAuth` richiede `__authMiddleware__` e un argomento simile a una request con header; argomenti RPC arbitrari non forniscono tale contesto |
| Decoratore di rate-limit | Risolve `__rateLimitService__` o il servizio configurato nel contesto; un servizio assente consente la chiamata. Usa l'identità verificata per la chiave |
| Endpoint di health | `HealthService` fornisce i risultati; le route dell'applicazione scelgono lo stato HTTP, l'accesso e la policy di liveness/readiness |
| Pulizia | Ferma i producer e attendi la persistenza; invoca esplicitamente la pulizia richiesta dal [contratto del ciclo di vita](../modules/lifecycle-reference.mdx) |

## Checklist di produzione {#production-checklist}

- Verifica il percorso autenticato del client e il rifiuto delle operazioni non autorizzate.
- Esercita cache miss, scritture, invalidazione e separazione dei tenant attraverso il servizio.
- Verifica i limiti di frequenza tra le istanze dell'applicazione utilizzando l'effettivo backend condiviso.
- Registra e testa gli indicatori di health delle dipendenze; non segnalare la readiness basandoti solo sui controlli di memoria.
- Registra, esegui il flush e interroga una metrica nota; la cronologia in memoria scompare al riavvio.
- Testa lo spegnimento e il ripristino utilizzando lo storage e i proprietari delle connessioni selezionati.

In questi moduli non è integrato alcun listener HTTP `/metrics`, `/healthz` o `/readyz`.
Esponi e proteggi le route di cui il deployment ha effettivamente bisogno.

## Vedi anche {#see-also}

- [Flotta di worker](./worker-fleet.md) — quando il carico di lavoro è costituito da job
  asincroni e non da handler di richieste
- [Stack di osservabilità](./observability-stack.md) — oltre alle metriche:
  tracce + telemetry-relay per la spedizione cross-pod
- [SaaS multi-tenant](./multi-tenant-saas.md) — estende questo stack
  con l'isolamento dei tenant tramite RLS
