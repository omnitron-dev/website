---
sidebar_position: 3
id: "it/titan/concepts/mental-model"
slug: "/it/docs/titan/concepts/mental-model"
title: "Modello mentale"
description: "Come ragionare su un'applicazione Titan in esecuzione."
locale: "it"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "92f493d7bc17eae7"
---

# Modello mentale {#mental-model}

Un quadro di un'applicazione Titan in esecuzione, da tre punti di vista:

## Punto di vista 1 — Dall'esterno del processo {#viewpoint-1--from-outside-the-process}

Un servizio Titan, visto dalla rete, è **un insieme di metodi con nome
dietro un identificatore versionato**. L'identificatore è `name@semver`, i
metodi sono tutti quelli contrassegnati con `@Public` e il formato su rete è
Netron — scegli il tuo trasporto.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

A un client non importa quale container DI abbia istanziato il servizio,
quale modulo lo abbia dichiarato o quale fase del ciclo di vita sia in esecuzione. Gli interessa
il contratto su rete. **Il contratto su rete è l'interfaccia TypeScript.**

## Punto di vista 2 — Dall'interno di un metodo di servizio {#viewpoint-2--from-inside-a-service-method}

All'interno del corpo di un metodo, il tuo servizio è una normale classe TypeScript:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Ciò che *non* è visibile dal corpo del metodo — ma è reale:

- Il container ha istanziato questo oggetto esattamente una volta (scope predefinito:
  Singleton) e lo riutilizza per ogni chiamata.
- `this.logger` proviene da `LoggerModule` (e può essere delimitato tramite
  `logger.child({ service: 'orders' })` oppure `@Logger('orders')`).
- Poiché `@Contract(OrdersContract)` si trova sopra `@Service`, Netron valida
  l'argomento `id` rispetto a `IdSchema` *prima* che venga eseguito il corpo del metodo (lanciando
  `TitanError` `400 INVALID_ARGUMENT` in caso di mancata corrispondenza; per `@Validate` o la validazione di `output`
  con `422 ValidationError`, avvolgi con `ValidationMiddleware`).
- Se installi `@omnitron-dev/titan/tracing` nel tuo middleware di ingresso
  (`extractTraceparent` + `withTrace`), `currentTrace()` rimane associato lungo l'intero
  scope asincrono (nota che Netron non propaga automaticamente gli header `traceparent` nella
  `v0.4.47` — collega esplicitamente gli header in uscita tramite `formatTraceparent`).
- Il comportamento su rete degli errori dipende dal trasporto:
  - Un `TitanError` (comprese sottoclassi come `NetronError`, `HttpError`,
    `ValidationError`) viaggia intatto con i suoi `code`, `httpStatus`, `message`
    e `details` su tutti i trasporti.
  - Un normale `Error` / `TypeError` lanciato su **HTTP** passa attraverso
    `toTitanError` e viene restituito come `500 INTERNAL_ERROR`. Sui **trasporti
    binari** (WebSocket, TCP, Unix), il serializzatore msgpack codifica le
    sottoclassi standard di `Error` tramite ext `126`, preservando l'identità della classe e il
    messaggio ed eliminando per impostazione predefinita gli stack trace (vedi
    [Serializzazione](../netron/serialization.md)).

  Questo è importante per ciò che inserisci in un messaggio: sui trasporti binari **il
  messaggio passa così com'è**, quindi `throw new Error(\`bad password for ${user}\`)`
  invia quella stringa al chiamante. Lancia un `TitanError` con un messaggio pensato appositamente
  per il client nel caso di errori attesi e registra separatamente i dettagli
  sensibili.

Scrivi il metodo come se tutto ciò non ci fosse. È il framework a
collegarlo.

## Punto di vista 3 — Dalla prospettiva del ciclo di vita {#viewpoint-3--from-the-lifecycles-perspective}

La macchina a stati del ciclo di vita vede l'applicazione come **un insieme di provider
ordinato topologicamente**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Il framework garantisce:

- `onInit` di un provider viene chiamato solo dopo che `onInit` di ogni
  sua dipendenza è stato risolto.
- I provider vengono smontati (`onDestroy` / `dispose` / `@PreDestroy`) prima che
  i rispettivi moduli proprietari eseguano `onStop` / `onDestroy` in ordine inverso rispetto alle dipendenze
  tra moduli.
- Un errore durante l'`onInit` eager fa fallire `Application.create()`; un errore
  durante l'`onStart` di un modulo esegue il rollback dei moduli avviati tramite `onStop` e rilascia
  il container.
- Un errore durante `onStop` / `onDestroy` (senza timeout) viene registrato nei log e la
  pulizia prosegue per i moduli/provider rimanenti.

È la stessa garanzia offerta dai moderni framework DI (Spring, Guice, Dagger).
L'implementazione dello stato del ciclo di vita è disponibile nel
[repository sorgente](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/titan/src/application/_internal/lifecycle-state.ts).
Tale file sorgente non è un import di pacchetto supportato; utilizza le
[API di applicazione e ciclo di vita](../../reference/api-index.mdx) pubbliche.

## Tre concetti da interiorizzare {#three-things-to-internalise}

### 1. Il container è tutto {#1-the-container-is-the-world}

Quando ti chiedi "da dove viene X?", la risposta è "il
container lo ha risolto da un provider dichiarato in qualche modulo." Sempre.
Non esistono variabili globali. Non esistono singleton memorizzati su `Object` o
importati da un file `state.ts`. Se ti ritrovi a ricorrere a
uno stato a livello di modulo, stai uscendo dal modello di Titan.

### 2. I metodi sono semplici metodi {#2-methods-are-just-methods}

Un metodo `@Public` non è diverso da un metodo privato, se non per il fatto che
Netron può instradare chiamate verso di esso. Puoi chiamare `this.findById(...)`
dall'interno della stessa classe: è una normale chiamata a metodo. Puoi chiamare
`other.findById(...)` da un altro servizio nello stesso processo: è una
normale chiamata a metodo. Solo quando la chiamata attraversa la rete entra in gioco Netron
— e il coinvolgimento di Netron è invisibile al corpo del metodo.

Ecco perché testare i servizi Titan è semplice: istanzia la classe con
dipendenze mock, chiama direttamente i metodi. Non serve alcun "test client",
a meno che tu non stia testando il livello di rete stesso.

### 3. Il framework si fa da parte {#3-the-framework-gets-out-of-the-way}

Una volta avviata un'`Application`, il framework non fa quasi nulla
durante una richiesta. Netron decodifica un pacchetto, cerca un servizio in una
mappa, valida i parametri, chiama il metodo, codifica il risultato. Il
container non viene consultato a ogni chiamata (i servizi sono singleton per
impostazione predefinita; le loro istanze sono già in memoria). Il ciclo di vita non viene
consultato (ha completato `onStart` ed è in attesa di `onStop`).

Stai eseguendo un metodo TypeScript su un processo Node.js. Il
framework è l'impalcatura attorno ad esso, non un interprete per ogni singola chiamata.

## Cosa significa per le prestazioni {#what-this-means-for-performance}

Il percorso critico (hot path) di un servizio Titan è:

1. Il trasporto riceve i byte.
2. msgpack deserializza in una richiesta.
3. Ricerca del descrittore del servizio (una lookup in una Map).
4. Validazione dei parametri (validatore Zod precompilato).
5. Invocazione del metodo.
6. Serializzazione del risultato.
7. Il trasporto invia i byte.

I passaggi 3–6 sono codice del framework. Hanno complessità O(1) per chiamata. Il container DI
non è sull'hot path. Il ciclo di vita non è sull'hot path. L'event bus
non è sull'hot path.

Quando ottimizzi Titan per il throughput, stai ottimizzando il corpo del tuo metodo,
i tuoi schemi di validazione e la configurazione del trasporto. Il
framework in sé è pressoché invisibile a runtime.

Consulta [bootstrap dell'applicazione](../application/bootstrap.md) per l'ordine in cui Titan costruisce il container e avvia i trasporti.
