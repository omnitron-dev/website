---
id: "it/reference/protocol"
slug: "/it/docs/reference/protocol"
title: "Protocollo e primitive HTTP"
description: "Contratti di trasmissione condivisi e meccanismi HTTP utilizzati dal server e dai client browser."
locale: "it"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Protocollo e primitive HTTP {#protocol-and-http-primitives}

Due pacchetti contengono le definizioni condivise da Titan e dal client browser.
La maggior parte delle applicazioni utilizza le API di livello superiore del
[server](../titan/netron.md) e del [client](../frontend/netron/browser.md).
Questi pacchetti sono rilevanti quando si sviluppa un adapter, si ispeziona il
contratto di trasmissione o si effettua la diagnosi della compatibilità.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famiglia di export | Scopo |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Generazione degli identificatori e relativo limite sul wire |
| `Definition`, `Reference` | Definizioni di servizio e riferimenti remoti |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipi condivisi per la descrizione dei servizi |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Costruzione dei pacchetti, codici operativi e tipi di stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Tassonomia degli errori condivisa tra i due endpoint |
| `TitanError`, `AggregateError`, `ErrorPool` | Errori strutturati |
| `createError`, `ensureError`, `isErrorCode` | Costruzione degli errori e type narrowing |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classificazione per chiamanti e trasporti |
| `getErrorName`, `getDefaultMessage` | Nomi stabili e descrizioni di fallback |

Il pacchetto non ha dipendenze a runtime. È più di un semplice insieme di costanti
numeriche: anche le definizioni dei servizi, la struttura dei pacchetti e la gerarchia
degli errori sono condivise. Consulta l'[indice delle API](./api-index.mdx) per gli
export esatti presenti nell'albero dei sorgenti corrente.

Un pacchetto compatibile non stabilisce l'autenticazione né valida un payload di
business. Mantieni tali responsabilità ai rispettivi confini documentati. Non assegnare
significati privati a un codice operativo esistente; entrambi i peer devono concordare
qualsiasi estensione del protocollo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilità |
| --- | --- |
| `HttpCacheManager` | Meccanismi condivisi di cache HTTP |
| `RetryManager` | Gestione dei tentativi (retry) e comportamento del circuit-breaker |
| `QueryBuilder` | Configurazione delle query |
| `ConfigurableProxy` | Configurazione fluente delle richieste attorno a un esecutore |
| `IHttpRequestExecutor` | Contratto dell'adapter per l'esecuzione di una richiesta configurata |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipi di richiesta condivisi dagli adapter |
| `HttpCoreLogger` | Contratto minimo per il logging |

I tipi di supporto includono `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` e `QueryOptions`.
Questo entry point non esporta un `RequestBatcher`.

Preferisci l'[interfaccia HTTP del client browser](../frontend/netron/browser.md)
a meno che tu non stia implementando un esecutore. Definisci la responsabilità per
l'invalidazione della cache, la cancellazione e il rilascio delle risorse (disposal).
Ripeti una richiesta con effetti collaterali solo quando il contratto di idempotenza
dell'operazione lo consente.

## Aggiornare server e client in modo deliberato {#upgrade-server-and-client-deliberately}

Fissa le dipendenze dell'applicazione e preserva il lockfile. Compila rispetto
al contratto previsto, quindi testa una chiamata reale e un round trip con errore.
I client già distribuiti non acquisiscono un nuovo contratto quando il server viene
ricompilato. Vedi [compatibilità](./compatibility.md) e
[serializzazione](../titan/netron/serialization.md).
