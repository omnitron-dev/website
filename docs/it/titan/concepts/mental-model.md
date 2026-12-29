---
sidebar_position: 3
id: "it/titan/concepts/mental-model"
slug: "/it/docs/titan/concepts/mental-model"
title: "Modello mentale"
description: "Come ragionare su un'applicazione Titan in esecuzione."
locale: "it"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "84801fe5682c1f12"
---

# Modello mentale {#mental-model}

Una rappresentazione di un'applicazione Titan in esecuzione, da tre punti di vista:

## Punto di vista 1 — Dall'esterno del processo {#viewpoint-1--from-outside-the-process}

Un servizio Titan, visto dalla rete, è **un insieme di metodi con nome
dietro un identificatore versionato**. L'identificatore è `name@semver`, i
metodi sono tutti quelli contrassegnati con `@Public` e il formato di
trasporto su rete è Netron: scegli tu il trasporto.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Al client non importa quale container DI abbia istanziato il servizio,
quale modulo lo abbia dichiarato o quale fase del ciclo di vita sia in
esecuzione. Gli interessa solo il contratto di rete. **Il contratto di
rete è l'interfaccia TypeScript.**

## Punto di vista 2 — Dall'interno di un metodo di servizio {#viewpoint-2--from-inside-a-service-method}

All'interno del corpo di un metodo, il tuo servizio è una normale classe TypeScript:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

- Il container ha istanziato questo oggetto esattamente una volta (scope
  predefinito: Singleton) e lo riutilizza per ogni chiamata.
- `this.logger` è associato al nome del servizio, quindi ogni riga di log
  include automaticamente `service: 'orders'`.
- Il parametro `id` è stato validato rispetto a `IdSchema` *prima*
  dell'esecuzione del corpo del metodo.
- Un contesto di trace è associato allo scope asincrono corrente; le
  chiamate da questo metodo verso altri servizi lo propagano.
- Qualsiasi cosa questo metodo sollevi raggiunge il client **con la propria
  classe originale**. Un `TitanError` arriva come `TitanError` con il proprio
  `code`, `message` e i relativi dettagli; un semplice `Error` arriva come
  `Error` e un `TypeError` come `TypeError`: il serializzatore registra gli
  errori standard insieme a `TitanError`, quindi l'identità della classe
  sopravvive al trasferimento su rete. Non esiste alcuna classe `NetronError`
  né alcun wrapper `InternalError`.

  Questo è importante per ciò che inserisci in un messaggio: **il messaggio
  attraversa la rete parola per parola**, quindi
  `throw new Error(\`bad password for ${user}\`)` invia esattamente quella
  stringa al chiamante. Gli stack trace sono la parte che viene rimossa per
  impostazione predefinita (vedi [Serializzazione](../netron/serialization.md));
  il messaggio no. Solleva un `TitanError` con un messaggio intenzionale per
  tutto ciò che un client dovrebbe vedere e registra i dettagli separatamente
  nei log.

Tu scrivi il metodo come se tutto ciò non esistesse. Il framework si occupa
di collegarlo.

## Punto di vista 3 — Dalla prospettiva del ciclo di vita {#viewpoint-3--from-the-lifecycles-perspective}

La macchina a stati del ciclo di vita vede l'applicazione come **un insieme
di provider ordinato topologicamente**:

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Il framework garantisce che:

- L'`onInit` di un provider venga chiamato solo dopo che l'`onInit` di
  ogni sua dipendenza è stato risolto.
- L'`onStop` di un provider venga chiamato prima dell'`onStop` di qualsiasi
  sua dipendenza.
- Un errore durante `onInit` interrompa l'intero avvio; ai provider
  parzialmente inizializzati viene chiamato `onStop` nella fase di cleanup.
- Un errore durante `onStop` non interrompa lo spegnimento; l'errore viene
  registrato nei log e viene eseguito l'`onStop` del provider successivo.

È la stessa garanzia offerta dai moderni framework di DI (Spring, Guice,
Dagger). L'implementazione dello stato del ciclo di vita è disponibile nel
[repository sorgente](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/titan/src/application/_internal/lifecycle-state.ts).
Tale file sorgente non è un import di pacchetto supportato; utilizza le
[API pubbliche di applicazione e ciclo di vita](../../reference/api-index.mdx).

## Tre concetti da interiorizzare {#three-things-to-internalise}

### 1. Il container è il mondo {#1-the-container-is-the-world}

Quando ti chiedi "da dove viene X?", la risposta è "il container lo ha
risolto da un provider dichiarato in qualche modulo." Sempre. Non ci sono
variabili globali. Non ci sono singleton memorizzati su `Object` o importati
da un file `state.ts`. Se ti ritrovi a ricorrere a uno stato a livello di
modulo, stai uscendo dal modello di Titan.

### 2. I metodi sono semplici metodi {#2-methods-are-just-methods}

Un metodo `@Public` non è diverso da un metodo privato, se non per il fatto
che Netron può instradarvi le chiamate. Puoi chiamare `this.findById(...)`
dall'interno della stessa classe: è una normale chiamata a metodo. Puoi
chiamare `other.findById(...)` da un altro servizio nello stesso processo: è
una normale chiamata a metodo. Solo quando la chiamata attraversa la rete
entra in gioco Netron — e il coinvolgimento di Netron è invisibile al
corpo del metodo.

Ecco perché testare i servizi Titan è semplice: istanzia la classe con
dipendenze mock e chiama direttamente i metodi. Non serve alcun "test client",
a meno che tu non stia testando il livello di rete stesso.

### 3. Il framework si fa da parte {#3-the-framework-gets-out-of-the-way}

Una volta avviata una `Application`, il framework non fa quasi nulla durante
una richiesta. Netron decodifica un pacchetto, cerca un servizio in una
mappa, valida i parametri, chiama il metodo e codifica il risultato. Il
container non viene consultato a ogni chiamata (i servizi sono singleton per
impostazione predefinita; le loro istanze sono già in memoria). Il ciclo di
vita non viene consultato (ha terminato `onStart` ed è in attesa di `onStop`).

Stai eseguendo un metodo TypeScript su un processo Node.js. Il framework è
l'impalcatura circostante, non un interprete eseguito a ogni chiamata.

## Cosa significa per le prestazioni {#what-this-means-for-performance}

Il percorso critico (hot path) di un servizio Titan è:

1. Il trasporto riceve i byte.
2. msgpack deserializza in una richiesta.
3. Ricerca del descrittore del servizio (una ricerca in una Map).
4. Validazione dei parametri (validatore Zod precompilato).
5. Invocazione del metodo.
6. Serializzazione del risultato.
7. Il trasporto invia i byte.

I passaggi 3–6 sono codice del framework. Hanno complessità O(1) per chiamata.
Il container DI non è sul percorso critico. Il ciclo di vita non è sul
percorso critico. L'event bus non è sul percorso critico.

Quando ottimizzi Titan per il throughput, stai ottimizzando il corpo dei tuoi
metodi, i tuoi schemi di validazione e la configurazione del trasporto. Il
framework in sé è pressoché invisibile a runtime.

Vedi [bootstrap dell'applicazione](../application/bootstrap.md) per l'ordine in cui Titan costruisce il container e avvia i trasporti.
