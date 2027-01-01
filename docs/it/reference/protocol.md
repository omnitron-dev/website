---
id: "it/reference/protocol"
slug: "/it/docs/reference/protocol"
title: "Protocollo e primitive HTTP"
description: "Contratti di trasmissione condivisi e meccanismi HTTP utilizzati dal server e dai client browser."
locale: "it"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Protocollo e primitive HTTP {#protocol-and-http-primitives}

Due pacchetti contengono le definizioni condivise tra Titan e il client browser.
La maggior parte delle applicazioni utilizza le API di livello superiore
per [server](../titan/netron.md) e [client](../frontend/netron/browser.md).
Questi pacchetti sono rilevanti quando si sviluppa un adapter, si ispeziona
il contratto di trasmissione o si diagnosticano problemi di compatibilità.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famiglia di export | Scopo |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratti di servizio tipizzati come unica fonte di verità, condivisi tra `@Service(...)`, `netron-browser` e `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generazione degli identificatori e relativo limite sul protocollo di trasmissione |
| `Definition`, `Reference` | Definizioni dei servizi e riferimenti remoti |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipi condivisi per la descrizione dei servizi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Costruzione dei pacchetti, codici operativi e tipi di stream |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Nomi espliciti dei task sul protocollo condivisi tra Titan e i peer browser affinché le build minificate preservino i nomi di instradamento |
| `RemoteSubscriptions` | Coordinatore condiviso delle sottoscrizioni per connessione utilizzato da `RemotePeer` di Titan e `WebSocketPeer` del browser: aggrega i listener concorrenti in un'unica `subscribe` remota, conferma i pacchetti `emit` in ingresso prima dell'accettazione e accoda fino a `1000` eventi in sospeso (`maxQueued`) per la riproduzione ordinata, scarta gli eventi accodati in caso di rifiuto, instrada gli errori di riproduzione verso `onReplayError` e ripulisce/rifiuta le operazioni in sospeso alla disconnessione |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Tassonomia degli errori, decodifica delle risposte di errore HTTP e helper per il ritardo `Retry-After` condivisi da entrambe le estremità |
| `TitanError`, `AggregateError`, `ErrorPool` | Errori strutturati (`TitanError.responseStatus` conserva lo stato HTTP grezzo del trasporto separatamente da `httpStatus` mappato, escluso dagli envelope RPC trasmessi) |
| `createError`, `ensureError`, `isErrorCode` | Costruzione e narrowing degli errori |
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

Il pacchetto non ha dipendenze a runtime. È molto più di un insieme di
costanti numeriche: vengono condivisi anche le definizioni dei servizi,
la struttura dei pacchetti e la gerarchia degli errori. Consulta
l'[indice delle API](./api-index.mdx) per gli export esatti presenti
nell'albero sorgente corrente.

Un pacchetto compatibile non stabilisce l'autenticazione né valida un
payload applicativo. Mantieni tali responsabilità ai rispettivi confini
documentati. Non assegnare significati privati a un codice operativo
esistente; entrambi i peer devono concordare su qualsiasi estensione del
protocollo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilità |
| --- | --- |
| `HttpCacheManager` | Meccanismi condivisi di cache HTTP: `scope` generazionale ruotato su `clear()`, coalescing single-flight in `getShared()` abbinato alle policy con guardia di vitalità `canContinue`, `captureEntry()`, rimozione in ordine di scrittura per `maxEntries` + `maxSizeBytes` (ignorando le singole voci fuori misura) e scollegamento delle invalidazioni in corso |
| `RetryManager` | Retry e circuit breaker a finestra scorrevole: richiede `idempotent: true` per HTTP `429` oltre che per `408`, `5xx`, reset e timeout (rispettando `retryDelayFloorMs` fino a `maxDelay` e `2_147_483_647` ms), valida i limiti dei timer con `RangeError`, isola le eccezioni degli observer e delimita le probe in stato half-open |
| `QueryBuilder` | Configurazione fluente delle query: crea snapshot delle opzioni e clona `methodInput` per i retry o gli aggiornamenti `.background(interval)`, rifiuta `.optimistic()` + `.background()`, delimita `.dedupe(intentId)` a trasporto/cache-scope/servizio/metodo/intent/optimistic (senza mai deduplicare le scritture ottimistiche solo tramite la chiave di cache) e applica `.invalidateOn(tags)` in caso di successo |
| `ConfigurableProxy` | Configurazione fluente delle richieste attorno a un executor |
| `IHttpRequestExecutor` | Contratto dell'adapter per l'esecuzione di una richiesta configurata |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipi di richiesta condivisi dagli adapter |
| `HttpCoreLogger` | Contratto minimo per il logging |

I tipi complementari includono `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` e `QueryOptions`.
Questo entry point non esporta alcun `RequestBatcher`.

Preferisci l'[interfaccia HTTP del client browser](../frontend/netron/browser.md)
a meno che tu non stia implementando un executor. Definisci chiaramente
la responsabilità per invalidazione della cache, cancellazione e rilascio
delle risorse. Ripeti una richiesta con effetti collaterali solo quando
il contratto di idempotenza dell'operazione lo consente.

## Aggiorna server e client in modo deliberato {#upgrade-server-and-client-deliberately}

Fissa le dipendenze dell'applicazione e preserva il lockfile. Compila
rispetto al contratto previsto, quindi verifica una chiamata reale e un
round trip di errore. I client già distribuiti non acquisiscono un nuovo
contratto quando il server viene ricompilato. Consulta
[compatibilità](./compatibility.md) e
[serializzazione](../titan/netron/serialization.md).
