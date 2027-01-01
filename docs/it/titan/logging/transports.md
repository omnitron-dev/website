---
sidebar_position: 2
id: "it/titan/logging/transports"
slug: "/it/docs/titan/logging/transports"
title: "Transport dei log"
description: "Dove vengono inviati i record di log — stdout asincrono, stream di destinazione aggiuntivi e il sink asincrono ITransport."
locale: "it"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Transport dei log {#log-transports}

Il logger di Titan è Pino. Ogni riga di log viene inviata a stdout (in modo asincrono, oppure
tramite `multistream` quando sono presenti sink aggiuntivi). Oltre a questo, hai
**due** modi per instradare i record altrove:

- **`destinations`** — stream Pino grezzi. Ciascuno riceve la riga JSON
  serializzata come `Buffer`/chunk ed è collegato direttamente al
  `multistream` di Pino.
- **`transports`** (`ITransport`) — oggetti il cui metodo `write(log)` riceve
  ciascun **record completamente serializzato e ri-parsato in un oggetto**, consegnato
  **fuori** dall'hot path di Pino e **isolato** in un blocco try/catch. `flush()` viene
  atteso con `await` da `LoggerService.flush()`.

Entrambi sono funzionanti. Questa pagina illustra il percorso di scrittura, poi `destinations`,
quindi `transports`, e infine quando usare l'uno o l'altro.

## Il percorso di scrittura reale: stream Pino asincroni {#the-real-write-path-async-pino-streams}

Quando il modulo si avvia (`LoggerModule.forRoot(...)`), `LoggerService`
costruisce il logger Pino radice in una di queste configurazioni:

- **Nessun `destinations`, nessun `transports`, output JSON** — Pino scrive su
  una **destinazione stdout asincrona** (`pino.destination({ dest: 1, sync:
  false })`). Le chiamate di log non bloccano l'event loop sulla syscall `write()`.
  Questa è l'impostazione predefinita per quasi tutte le app in produzione.
- **Output formattato (pretty), nessun sink aggiuntivo** — Pino scrive tramite uno stream `pino-pretty`
  direttamente su stdout (vedi [Formato dell'output](./overview.md)).
- **`destinations` e/o `transports` configurati** — Pino scrive
  tramite `multistream` sullo stream stdout **più** ogni
  stream `destinations` **più** (quando è registrato almeno un transport) un
  singolo stream di fan-out che alimenta i sink `ITransport`. Ogni
  stream `destinations` fornito dall'utente è avvolto in **`LogSinkGuard`**
  (`packages/titan/src/modules/logger/sink-guard.ts`), che supporta
  `delivery?: 'sync' | 'async'`, limita i dati bufferizzati in attesa a **1 MiB**
  (`MAX_PENDING_BYTES`), impone un timeout di conferma della scrittura (ack) di **30 s**,
  e isola gli errori dello stream in modo che un sink lento o difettoso non porti mai il wrapper
  nello stato di errore di `Writable` né blocchi gli stream fratelli.

Sorgente: il ramo di selezione dello stream in `LoggerService.initialize`
(`packages/titan/src/modules/logger/logger.service.ts`) e `LogSinkGuard`
(`packages/titan/src/modules/logger/sink-guard.ts`).

### Distribuzione su stream aggiuntivi con `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` è la modalità basata su stream grezzi per inviare le stesse righe di log JSON
altrove oltre a stdout — un file, un socket, un secondo sink. Ogni voce
è un `WritableStream` grezzo oppure `{ stream, level?, delivery?: 'sync' | 'async' }`,
e riceve il JSON formattato da Pino come chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Puoi ispezionare buffering, scarti ed errori per singolo sink a runtime tramite
`loggerService.getSinkHealth(): LogSinkHealth[]`.

Lo stream stdout è sempre incluso come primo stream; le tue voci
vengono aggiunte insieme ad esso. Usa `pino.destination()` o
`fs.createWriteStream()` per destinazioni su file. L'opzione è tipizzata su
`ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` in `logger.types.ts`).

### Stdout asincrono e arresto {#async-stdout-and-shutdown}

Quando stdout è la destinazione asincrona, le righe bufferizzate possono andare perse se il
processo viene terminato forzatamente. Per recuperare il possibile in caso di uscita pulita,
`LoggerService` installa un hook di flush a livello di processo su `beforeExit`,
`SIGTERM` e `SIGINT` che chiama `flushSync()` su ogni destinazione asincrona registrata
(`LoggerService.installFlushOnExit`). `SIGKILL` causa comunque la perdita dei dati non
ancora scaricati — non esiste alcun meccanismo di recupero in user-space per questo segnale.

L'hook di flush viene installato **una sola volta per processo** e tiene traccia della destinazione
di ogni istanza `LoggerService` in un `Set` condiviso, così inizializzazioni ripetute
(test, hot-reload) non saltano il flush né lo eseguono due volte.

## L'interfaccia `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Solo `name` e `write` sono obbligatori; `flush` è opzionale. Non esistono
metodi `dispose()`, hook `filter`, né opzioni `bufferSize`/`flushEveryMs`.
(Definizione: l'interfaccia `ITransport` in `logger.types.ts`.)

### Come viene invocato `write()` {#how-write-is-driven}

Il metodo `write()` di un transport registrato **viene chiamato per ogni riga di log**,
con queste garanzie (`LoggerService.createTransportFanout`):

- **Riceve il record completamente serializzato, ri-parsato in un oggetto.**
  Lo stream di fan-out risiede nel `multistream` di Pino, quindi ottiene esattamente
  ciò che Pino emette — JSON, su cui il servizio esegue `JSON.parse` prima di chiamare
  `write(record)`. (Se per qualche motivo una riga non è un JSON valido, viene
  passata invece la stringa grezza.)
- **Post-processor, post-filtro di livello.** I record arrivano dopo che la
  [pipeline dei processor](./processors.md) li ha trasformati o scartati,
  e solo per i log che hanno superato il filtro di livello.
- **Fuori dall'hot path.** La consegna è differita di un macrotask
  (`setImmediate`), quindi un `transport.write` lento o sincrono non può
  mai bloccare l'hot path di Pino (il `setImmediate` in `createTransportFanout`).
- **Limitato e isolato dagli errori.** Ogni transport viene eseguito tramite `deliverTransport()`
  nel proprio try/catch con un timeout di conferma (ack) di **5 s** (scartando le scritture
  durante le finestre in-flight/backoff invece di far crescere code illimitate);
  le promise rifiutate vengono registrate sullo stato di salute del sink senza far crashare il logging né
  influenzare i transport fratelli.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` conferma tutte le `destinations` protette da guard e attende con `await`
`flush()` su ogni transport registrato che ne definisce uno
(`LoggerService.flush`). Se una qualsiasi destinazione o transport presenta byte non confermati,
byte scartati o errori di consegna registrati, **`flush()` lancia un `AggregateError`**
invece di terminare silenziosamente con successo. Puoi ispezionare i contatori dei sink in
qualsiasi momento tramite `loggerService.getSinkHealth(): LogSinkHealth[]`.

### Avvertenza: configurare i transport in `forRoot` {#caveat-configure-transports-at-forroot}

Lo stream di fan-out che alimenta i transport viene creato **all'inizializzazione (init)**, e
solo se in quel momento è stato registrato almeno un transport — è
il ramo multistream a collegarlo (il ramo multistream di `LoggerService.initialize`).
Conseguenze:

- **Configura i transport in `forRoot`** (o tramite il costruttore) per
  garantire la consegna. L'elenco live `this.transports` viene letto a ogni
  scrittura, quindi i transport aggiunti all'init ricevono tutti i record.
- **`addTransport()` dopo l'init** viene rispettato **solo se il logger è stato
  inizializzato con almeno un transport** (è ciò che ha creato lo
  stream di fan-out; l'elenco live che legge includerà poi quello nuovo). Se
  il logger è partito con **zero** transport, non esiste alcuno stream di
  fan-out, quindi un `addTransport()` successivo raccoglierà il transport (e
  il suo `flush()` verrà comunque eseguito) ma il suo `write()` non riceverà record.
  In caso di dubbio, registra i transport fin dall'inizio.

## Transport integrato {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

L'unico transport di esempio incluso. Il suo costruttore accetta un
`ILogger` **opzionale** (posizionale — non c'è alcun oggetto opzioni, né
opzioni `pretty`/`stderr`/`filter`), e `write(log)` inoltra a
`logger?.info({ log }, 'Console transport log')`. Senza un logger è una
no-op. (Sorgente: `ConsoleTransport` in `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

È un'implementazione di riferimento più che un sink di produzione — per
l'output ordinario non ti serve affatto un transport (stdout è l'impostazione predefinita,
e `destinations` copre gli stream grezzi aggiuntivi). **Non esiste alcun
`FileTransport`** né rotazione integrata: usa `destinations` con uno
stream di scrittura rotante oppure (la scelta comune in produzione) scrivi JSON su
stdout e lascia che un shipper a livello di sistema operativo gestisca file e rotazione.

## `destinations` vs `transports`: quale scegliere {#destinations-vs-transports-which-to-use}

Entrambi distribuiscono i record all'esterno; differiscono per ciò che ricevono e per come vengono eseguiti:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Riceve | chunk JSON serializzato grezzo (`Buffer`) | **oggetto** record parsato |
| Collegamento | un ramo `multistream` di Pino | uno stream di fan-out → `write(record)` |
| Schedulazione | multistream di Pino avvolto in `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, limite 1 MiB, timeout ack 30 s) | Macrotask differito con timeout ack di 5 s e scarto in-flight/backoff |
| Gestione errori | Isolata da `LogSinkGuard` (non entra mai nello stato di errore di `Writable`; tracciata in `getSinkHealth()`) | Isolata tramite try/catch per singolo transport (tracciata in `getSinkHealth()`) |
| Ciclo di vita | `flushSync()` all'uscita (stdout asincrono) + confermato da `LoggerService.flush()` (lancia `AggregateError` su scarti/errori) | `flush()` atteso con `await` da `LoggerService.flush()` (lancia `AggregateError` su scarti/errori) |
| Aggiunta dinamica | n/d (impostato in `forRoot`) | `addTransport()` funziona **se e solo se** ≥1 transport all'init |
| Ideale per | sink di byte grezzi ad alto throughput (file, socket) | sink strutturati che necessitano dell'oggetto parsato + isolamento degli errori |

Regola pratica: scegli **`destinations`** quando vuoi i byte JSON grezzi
su uno stream (rotazione file, un socket, un shipper di sistema operativo); scegli
**`transports`** quando vuoi l'oggetto record parsato, vuoi una consegna
isolata dall'hot path e dai sink fratelli, oppure ti serve un hook `flush()`
nel ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Aggiungere il primo transport dopo l'init.** Con zero transport in
  `forRoot`, non esiste alcuno stream di fan-out, quindi un `addTransport()` successivo
  non consegnerà `write()`. Registra almeno un transport fin dall'inizio.
- **Lavoro sincrono pesante in `write()`.** La consegna è fuori dall'hot path,
  ma un transport che blocca impegna comunque l'event loop nel proprio
  macrotask. Aggrega in batch e invia in modo asincrono (vedi `flush()`).
- **Scritture sincrone su file in uno stream `destinations`.** Bloccano
  l'event loop. Preferisci uno stream asincrono affiancato da un log shipper a livello di sistema operativo.
- **Scrivere record strutturati come testo.** Un sink che esegue `String(log)`
  vanifica il logging strutturato. Mantieni intatto il JSON / l'oggetto.
- **Affidarsi a un `FileTransport` / rotazione integrati.** Non ne esistono.
  Usa `destinations` con uno stream rotante, oppure esporta stdout.
