---
id: "it/reference/protocol"
slug: "/it/docs/reference/protocol"
title: "Primitive di protocollo e HTTP"
description: "Contratti wire e meccanismi HTTP condivisi utilizzati dal server e dai client browser."
locale: "it"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Primitive di protocollo e HTTP {#protocol-and-http-primitives}

Due pacchetti contengono le definizioni condivise da Titan e dal client browser.
La maggior parte delle applicazioni utilizza le API di livello superiore
[server](../titan/netron.md) e [client](../frontend/netron/browser.md).
Questi pacchetti sono rilevanti quando si sviluppa un adapter, si ispeziona
il contratto wire o si diagnostica la compatibilità.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famiglia di export | Scopo |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratti di servizio tipizzati come unica fonte di verità condivisi tra `@Service(...)`, `netron-browser` e `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generazione di identificatori e relativo limite sul wire |
| `Definition`, `Reference` | Definizioni di servizio e riferimenti remoti |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipi condivisi per la descrizione dei servizi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Costruzione dei pacchetti, codici operativi e tipi di stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Tassonomia degli errori, decodifica delle risposte di errore HTTP e helper per il ritardo `Retry-After` condivisi da entrambe le estremità |
| `TitanError`, `AggregateError`, `ErrorPool` | Errori strutturati (`TitanError.responseStatus` conserva lo stato di trasporto HTTP grezzo separatamente da `httpStatus` mappato, escluso dagli envelope wire RPC) |
| `createError`, `ensureError`, `isErrorCode` | Costruzione degli errori e type narrowing |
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

Il pacchetto non ha dipendenze runtime. È più di un semplice insieme di costanti
numeriche: anche le definizioni dei servizi, la struttura dei pacchetti e la
gerarchia degli errori sono condivise. Consulta l'[indice delle API](./api-index.mdx)
per conoscere gli export esatti nell'albero dei sorgenti corrente.

Un pacchetto compatibile non stabilisce l'autenticazione né convalida un
payload applicativo. Mantieni tali responsabilità entro i rispettivi confini
documentati. Non assegnare significati privati a un codice operativo esistente;
entrambi i peer devono concordare su qualsiasi estensione del protocollo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilità |
| --- | --- |
| `HttpCacheManager` | Meccanismi condivisi della cache HTTP: `scope` generazionale ruotato su `clear()`, coalescenza single-flight con corrispondenza delle policy in `getShared()` con guardia di vitalità `canContinue`, `captureEntry()`, eviction `maxEntries` + `maxSizeBytes` in ordine di scrittura (ignorando le singole voci fuori misura) e distacco delle invalidazioni in corso |
| `RetryManager` | Tentativi e circuit breaker a finestra mobile: richiede `idempotent: true` per HTTP `429` così come per `408`, `5xx`, reset e timeout (rispettando `retryDelayFloorMs` fino a `maxDelay` e `2_147_483_647` ms), convalida i limiti del timer con `RangeError`, isola le eccezioni degli observer e delimita i probe half-open |
| `QueryBuilder` | Configurazione fluida delle query: crea snapshot delle opzioni e clona `methodInput` per i retry o i refresh `.background(interval)`, rifiuta `.optimistic()` + `.background()`, definisce lo scope di `.dedupe(intentId)` su trasporto/cache-scope/servizio/metodo/intento/optimistic (senza mai deduplicare le scritture ottimistiche solo tramite chiave di cache) e applica `.invalidateOn(tags)` in caso di successo |
| `ConfigurableProxy` | Configurazione fluida delle richieste attorno a un esecutore |
| `IHttpRequestExecutor` | Contratto dell'adapter per eseguire una richiesta configurata |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipi di richiesta condivisi dagli adapter |
| `HttpCoreLogger` | Contratto minimale di logging |

I tipi complementari includono `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` e `QueryOptions`.
Questo entry point non esporta un `RequestBatcher`.

Preferisci l'[interfaccia HTTP del client browser](../frontend/netron/browser.md)
a meno che tu non stia implementando un esecutore. Definisci chiaramente la
titolarità per l'invalidazione della cache, la cancellazione e il rilascio delle
risorse. Ripeti una richiesta con effetti collaterali solo quando il contratto
di idempotenza dell'operazione lo consente.

## Aggiornare server e client in modo deliberato {#upgrade-server-and-client-deliberately}

Fissa le dipendenze dell'applicazione e preserva il lockfile. Compila rispetto
al contratto previsto, quindi verifica una chiamata reale e un round trip di
errore. I client già distribuiti non acquisiscono un nuovo contratto quando il
server viene ricompilato. Consulta [compatibilità](./compatibility.md) e
[serializzazione](../titan/netron/serialization.md).
