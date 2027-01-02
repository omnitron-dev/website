---
id: "it/reference/protocol"
slug: "/it/docs/reference/protocol"
title: "Primitive di protocollo e HTTP"
description: "Contratti di trasmissione condivisi e meccanismi HTTP utilizzati dal server e dai client browser."
locale: "it"
canonicalId: "reference/protocol"
canonicalSha256: "6dfa8bfe430381a2"
---

# Primitive di protocollo e HTTP {#protocol-and-http-primitives}

Due pacchetti contengono definizioni condivise da Titan e dal client browser.
La maggior parte delle applicazioni utilizza le API di livello superiore per
[server](../titan/netron.md) e [client](../frontend/netron/browser.md).
Questi pacchetti sono rilevanti quando si sviluppa un adapter, si ispeziona il
contratto di trasmissione o si diagnostica la compatibilità.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famiglia di export | Scopo |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratti di servizio tipizzati come unica fonte di verità, condivisi tra `@Service(...)`, `netron-browser` e `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generazione degli identificatori e relativo limite sul formato di trasmissione |
| `Definition`, `Reference` | Definizioni di servizio e riferimenti remoti |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipi condivisi per la descrizione dei servizi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Costruzione dei pacchetti, codici operativi e tipi di stream |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Nomi espliciti dei task di trasmissione condivisi tra peer Titan e browser, così che le build minificate preservino i nomi di routing |
| `RemoteSubscriptions` | Coordinatore condiviso delle sottoscrizioni per connessione usato da `RemotePeer` di Titan e `WebSocketPeer` del browser: aggrega i listener concorrenti su un'unica chiamata `subscribe` remota, conferma i pacchetti `emit` in ingresso arrivati prima dell'accettazione accodando fino a `1000` eventi in sospeso (`maxQueued`) per la riproduzione ordinata, scarta gli eventi in coda in caso di rifiuto, instrada gli errori di riproduzione verso `onReplayError` e azzera o rifiuta le operazioni pendenti alla disconnessione |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Tassonomia degli errori, decodifica delle risposte di errore HTTP e helper per i ritardi `Retry-After` condivisi da entrambe le parti |
| `TitanError`, `AggregateError`, `ErrorPool` | Errori strutturati (`TitanError.responseStatus` conserva lo stato grezzo del trasporto HTTP separatamente da `httpStatus` mappato ed è escluso dalle buste di trasmissione RPC) |
| `createError`, `ensureError`, `isErrorCode` | Costruzione degli errori e type narrowing |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classificazione per chiamanti e trasporti |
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
costanti numeriche: vengono condivise anche le definizioni dei servizi, la
struttura dei pacchetti e la gerarchia degli errori. Consulta
l'[indice API](./api-index.mdx) per gli export esatti presenti nell'albero
dei sorgenti corrente.

Un pacchetto compatibile non stabilisce l'autenticazione né valida un payload
applicativo. Mantieni queste responsabilità ai rispettivi confini
documentati. Non assegnare significati privati a un codice operativo
esistente; entrambi i peer devono concordare su qualsiasi estensione del
protocollo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilità |
| --- | --- |
| `HttpCacheManager` | Meccanica condivisa della cache HTTP: `scope` generazionale ruotato su `clear()`, coalescing single-flight basato sulle policy in `getShared()` con guardia di liveness `canContinue`, `captureEntry()`, eviction in ordine di scrittura con `maxEntries` + `maxSizeBytes` (saltando singole voci fuori misura) e distacco dell'invalidazione per richieste in corso |
| `RetryManager` | Retry e circuit breaker a finestra mobile: richiede `idempotent: true` per HTTP `429` oltre che per `408`, `5xx`, reset e timeout (rispettando `retryDelayFloorMs` fino a `maxDelay` e `2_147_483_647` ms), valida i limiti dei timer con `RangeError`, isola le eccezioni degli observer e delimita le sonde in stato half-open |
| `QueryBuilder` | Configurazione fluente delle query: acquisisce uno snapshot delle opzioni e clona `methodInput` per i retry o i refresh `.background(interval)`, rifiuta `.optimistic()` + `.background()`, delimita `.dedupe(intentId)` su trasporto/scope-cache/servizio/metodo/intent/optimistic (senza mai deduplicare le scritture ottimistiche solo per chiave di cache) e applica `.invalidateOn(tags)` in caso di successo |
| `ConfigurableProxy` | Configurazione fluente delle richieste attorno a un executor |
| `IHttpRequestExecutor` | Contratto dell'adapter per l'esecuzione di una richiesta configurata |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipi di richiesta condivisi dagli adapter |
| `HttpCoreLogger` | Contratto minimale per il logging |

I tipi di supporto includono `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` e `QueryOptions` (nota che
`QueryOptions.customMiddleware` è dichiarato sul tipo ma non è implementato a
runtime nella `v0.4.49`).
Questo entry point non esporta `RequestBatcher`.

Preferisci l'[interfaccia HTTP del client browser](../frontend/netron/browser.md)
a meno che tu non stia implementando un executor. Definisci chiaramente la
titolarità per l'invalidazione della cache, la cancellazione e il rilascio delle
risorse. Ritenta una richiesta con effetti collaterali solo quando il contratto
di idempotenza dell'operazione lo consente.

## Aggiorna server e client in modo intenzionale {#upgrade-server-and-client-deliberately}

Fissa le versioni delle dipendenze applicative e preserva il lockfile. Compila
rispetto al contratto previsto, poi esegui una chiamata reale e un ciclo completo
di gestione dell'errore. I client già distribuiti non acquisiscono automaticamente
un nuovo contratto quando il server viene ricompilato. Consulta
[compatibilità](./compatibility.md) e
[serializzazione](../titan/netron/serialization.md).
