---
id: "it/reference/protocol"
slug: "/it/docs/reference/protocol"
title: "Primitive di protocollo e HTTP"
description: "Contratti wire condivisi e meccanismi HTTP utilizzati dal server e dai client browser."
locale: "it"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Primitive di protocollo e HTTP {#protocol-and-http-primitives}

Due pacchetti contengono le definizioni condivise tra Titan e il client browser.
La maggior parte delle applicazioni utilizza le API di livello più alto
per il [server](../titan/netron.md) e per il [client](../frontend/netron/browser.md).
Questi pacchetti diventano rilevanti quando si sviluppa un adapter, si ispeziona il
contratto wire o si diagnosticano problemi di compatibilità.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famiglia di export | Scopo |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratti di servizio tipizzati come unica fonte di verità, condivisi tra `@Service(...)`, `netron-browser` e `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generazione di identificatori e relativo limite sul wire |
| `Definition`, `Reference` | Definizioni dei servizi e riferimenti remoti |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipi condivisi per la descrizione dei servizi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Costruzione dei pacchetti, codici operazione e tipi di stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Tassonomia degli errori e decodifica delle risposte di errore HTTP condivise da entrambe le estremità |
| `TitanError`, `AggregateError`, `ErrorPool` | Errori strutturati |
| `createError`, `ensureError`, `isErrorCode` | Costruzione e narrowing degli errori |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classificazione per chiamanti e livelli di trasporto |
| `getErrorName`, `getDefaultMessage` | Nomi stabili e descrizioni di fallback |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

Il pacchetto non ha dipendenze runtime. È più di un semplice insieme di
costanti numeriche: anche le definizioni dei servizi, la struttura dei pacchetti
e la gerarchia degli errori sono condivise. Consulta l'[indice delle API](./api-index.mdx)
per conoscere gli export esatti presenti nell'albero dei sorgenti corrente.

Un pacchetto compatibile non stabilisce l'autenticazione né valida un
payload di business. Mantieni queste responsabilità entro i rispettivi confini
documentati. Non assegnare significati privati a un codice operazione esistente;
entrambi i peer devono concordare su qualsiasi estensione del protocollo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilità |
| --- | --- |
| `HttpCacheManager` | Meccanismi condivisi per la cache HTTP |
| `RetryManager` | Tentativi di ripetizione e comportamento del circuit breaker |
| `QueryBuilder` | Configurazione delle query |
| `ConfigurableProxy` | Configurazione fluente delle richieste attorno a un executor |
| `IHttpRequestExecutor` | Contratto dell'adapter per l'esecuzione di una richiesta configurata |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipi di richiesta condivisi dagli adapter |
| `HttpCoreLogger` | Contratto minimale per il logging |

I tipi complementari includono `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` e `QueryOptions`.
Questo entry point non esporta un `RequestBatcher`.

Preferisci l'[interfaccia HTTP del client browser](../frontend/netron/browser.md)
a meno che tu non stia implementando un executor. Definisci chiaramente la responsabilità
per l'invalidazione della cache, la cancellazione e il rilascio delle risorse. Ritenta una richiesta
con effetti collaterali solo quando il contratto di idempotenza dell'operazione lo consente.

## Aggiorna server e client in modo deliberato {#upgrade-server-and-client-deliberately}

Fissa le versioni delle dipendenze dell'applicazione e preserva il lockfile. Compila
rispetto al contratto previsto, quindi verifica una chiamata reale e un round-trip di errore.
I client già distribuiti non acquisiscono un nuovo contratto quando il server
viene ricompilato. Consulta [compatibilità](./compatibility.md) e
[serializzazione](../titan/netron/serialization.md).
