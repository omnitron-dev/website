---
sidebar_position: 2
id: "it/titan/logging/transports"
slug: "/it/docs/titan/logging/transports"
title: "Trasporti di log"
description: "Dove vanno i record di log — stdout asincrono, stream di destinazione aggiuntivi e il sink asincrono ITransport."
locale: "it"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Trasporti di log {#log-transports}

Il logger di Titan è Pino. Ogni riga di log va su stdout (in modo asincrono, oppure tramite `multistream` quando sono presenti sink aggiuntivi). Oltre a questo, hai **due** modi per distribuire i record altrove:

- **`destinations`** — stream Pino grezzi. Ciascuno riceve la riga JSON serializzata come `Buffer`/chunk e viene collegato direttamente al `multistream` di Pino.
- **`transports`** (`ITransport`) — oggetti il cui metodo `write(log)` riceve ogni **record completamente serializzato e nuovamente parsato in un oggetto**, consegnato **fuori** dall'hot path di Pino e **isolato** in un blocco try/catch. `flush()` viene atteso con `await` da `LoggerService.flush()`.

Entrambi sono funzionali. Questa pagina tratta il percorso di scrittura, poi `destinations`, quindi `transports` e infine quando usare l'uno o l'altro.

## Il percorso di scrittura reale: stream Pino asincroni {#the-real-write-path-async-pino-streams}

Quando il modulo si avvia (`LoggerModule.forRoot(...)`), `LoggerService` costruisce il logger Pino root in una di queste configurazioni:

- **Nessun `destinations`, nessun `transports`, output JSON** — Pino scrive su una **destinazione stdout asincrona** (`pino.destination({ dest: 1, sync: false })`). Le chiamate di log non bloccano l'event loop sulla syscall `write()`. Questa è la configurazione predefinita per quasi tutte le applicazioni in produzione.
- **Output pretty, nessun sink aggiuntivo** — Pino scrive tramite uno stream `pino-pretty` direttamente su stdout (vedi [Formato di output](./overview.md)).
- **`destinations` e/o `transports` configurati** — Pino scrive tramite `multistream` sullo stream stdout **più** ogni stream in `destinations` **più** (quando è registrato almeno un transport) un singolo stream di fan-out che alimenta i sink `ITransport`. Ogni stream `destinations` fornito dall'utente viene incapsulato in un forwarder asincrono in modo che un consumer lento o completamente sincrono non possa bloccare l'hot path di Pino né gli stream fratelli.

Sorgente: il ramo di selezione dello stream in `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) e il forwarder `wrapAsyncStream` nello stesso file.

### Distribuire verso stream aggiuntivi con `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` è l'approccio basato su stream grezzi per inviare le stesse righe di log JSON altrove oltre a stdout — un file, un socket, un secondo sink. Ogni voce è un `WritableStream` raw oppure `{ stream, level }` e riceve il JSON formattato da Pino come chunk:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

Lo stream stdout è sempre incluso come primo stream; le tue voci vengono aggiunte accanto ad esso. Usa `pino.destination()` o `fs.createWriteStream()` per destinazioni su file. L'opzione è tipizzata su `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` in `logger.types.ts`).

### Stdout asincrono e shutdown {#async-stdout-and-shutdown}

Quando stdout è la destinazione asincrona, le righe nel buffer possono andare perse se il processo viene terminato bruscamente. Per recuperare il possibile in caso di uscita pulita, `LoggerService` installa un hook di flush a livello di processo su `beforeExit`, `SIGTERM` e `SIGINT` che chiama `flushSync()` su ogni destinazione asincrona registrata (`LoggerService.installFlushOnExit`). `SIGKILL` causa comunque la perdita dei dati non ancora svuotati dal buffer — non esiste alcun ripristino in user-space per questo caso.

L'hook di flush viene installato **una sola volta per processo** e tiene traccia della destinazione di ogni istanza di `LoggerService` in un `Set` condiviso, così inizializzazioni ripetute (test, hot-reload) non saltano il flush né lo eseguono due volte.

## L'interfaccia `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Solo `name` e `write` sono obbligatori; `flush` è opzionale. Non esistono un metodo `dispose()`, un hook `filter`, né opzioni `bufferSize`/`flushEveryMs`. (Definizione: l'interfaccia `ITransport` in `logger.types.ts`.)

### Come viene invocato `write()` {#how-write-is-driven}

Il metodo `write()` di un transport registrato **viene chiamato per ogni riga di log**, con queste garanzie (`LoggerService.createTransportFanout`):

- **Riceve il record completamente serializzato, nuovamente parsato in un oggetto.**
  Lo stream di fan-out risiede nel `multistream` di Pino, quindi riceve esattamente ciò che Pino emette — JSON, che il servizio elabora con `JSON.parse` prima di chiamare `write(record)`. (Se per qualche motivo una riga non è JSON valido, viene passata la stringa grezza.)
- **Dopo la pipeline di processor e dopo il filtro di livello.** I record arrivano dopo che la [pipeline dei processor](./processors.md) li ha trasformati o scartati, e solo per i log che hanno superato il filtro di livello.
- **Fuori dall'hot path.** La consegna viene posticipata di un macrotask (`setImmediate`), quindi un `transport.write` lento o sincrono non può mai bloccare l'hot path di Pino (il `setImmediate` in `createTransportFanout`).
- **Isolato dagli errori.** Ogni transport viene eseguito nel proprio blocco try/catch e le Promise rifiutate vengono intercettate e ignorate — un transport che lancia un'eccezione o rigetta una Promise non può mai compromettere il logging né influenzare i transport fratelli (il try/catch per singolo transport in `createTransportFanout`).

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

`LoggerService.flush()` attende con `await` il metodo `flush()` su ogni transport registrato che ne definisce uno (`LoggerService.flush`). Chiamalo allo shutdown per svuotare tutto ciò che un transport ha accumulato nel buffer.

### Avvertenza: configura i transport in `forRoot` {#caveat-configure-transports-at-forroot}

Lo stream di fan-out che alimenta i transport viene creato **all'inizializzazione**, e solo quando almeno un transport era già registrato in quel momento — è il ramo multistream a collegarlo (il ramo multistream di `LoggerService.initialize`).
Conseguenze:

- **Configura i transport in `forRoot`** (o tramite il costruttore) per avere la consegna garantita. La lista attiva `this.transports` viene letta a ogni scrittura, quindi tutti i transport aggiunti all'inizializzazione ricevono i record.
- **`addTransport()` dopo l'inizializzazione** viene rispettato **solo se il logger è stato inizializzato con almeno un transport** (è ciò che ha creato lo stream di fan-out; la lista attiva che legge include poi anche il nuovo transport). Se il logger è partito con **zero** transport, non esiste alcuno stream di fan-out, quindi un `addTransport()` successivo registrerà il transport (e il suo `flush()` continuerà a essere eseguito), ma il suo `write()` non riceverà alcun record. Nel dubbio, registra i transport fin dall'inizio.

## Transport integrato {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

L'unico transport di esempio incluso nel pacchetto. Il suo costruttore accetta un `ILogger` **opzionale** (posizionale — non esiste alcun oggetto di opzioni, e nessuna opzione `pretty`/`stderr`/`filter`), e `write(log)` inoltra a `logger?.info({ log }, 'Console transport log')`. Senza un logger è una no-op. (Sorgente: `ConsoleTransport` in `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

È più un'implementazione di riferimento che un sink di produzione — per l'output ordinario non ti serve alcun transport (stdout è l'impostazione predefinita, e `destinations` copre gli stream grezzi aggiuntivi). Non esiste alcun **`FileTransport`** né alcuna rotazione integrata: usa `destinations` con uno stream a rotazione oppure (la scelta comune in produzione) scrivi JSON su stdout e lascia che un log shipper a livello di sistema operativo gestisca file e rotazione.

## `destinations` vs `transports`: quale usare {#destinations-vs-transports-which-to-use}

Entrambi distribuiscono i record all'esterno; differiscono in ciò che ricevono e in come vengono eseguiti:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Cosa riceve | chunk JSON grezzo serializzato (`Buffer`) | **oggetto** record parsato |
| Collegamento | un ramo `multistream` di Pino | uno stream di fan-out → `write(record)` |
| Scheduling | `multistream` di Pino (stream utente incapsulati in modo asincrono) | sempre posticipato di un macrotask |
| Gestione errori | un `_write` che lancia un'eccezione emerge come errore dello stream | try/catch isolato per singolo transport |
| Ciclo di vita | `flushSync()` all'uscita (solo stdout asincrono) | `flush()` atteso da `LoggerService.flush()` |
| Aggiunta dinamica | n/d (impostato in `forRoot`) | `addTransport()` funziona **se e solo se** ≥1 transport all'init |
| Ideale per | sink di byte grezzi ad alto throughput (file, socket) | sink strutturati che richiedono l'oggetto parsato + isolamento degli errori |

Regola pratica: scegli **`destinations`** quando vuoi i byte JSON grezzi su uno stream (rotazione file, un socket, un log shipper di sistema operativo); scegli **`transports`** quando vuoi l'oggetto record parsato, vuoi la consegna isolata dall'hot path e dagli altri sink, oppure hai bisogno di un hook `flush()` per il ciclo di vita.

## Anti-pattern {#anti-patterns}

- **Aggiungere il primo transport dopo l'inizializzazione.** Con zero transport in `forRoot`, non esiste alcuno stream di fan-out, quindi un `addTransport()` successivo non consegnerà le chiamate a `write()`. Registra almeno un transport fin dall'inizio.
- **Lavoro sincrono pesante in `write()`.** La consegna avviene fuori dall'hot path, ma un transport bloccante impegna comunque l'event loop nel proprio macrotask. Raggruppa in batch e invia in modo asincrono (vedi `flush()`).
- **Scritture sincrone su file in uno stream `destinations`.** Bloccano l'event loop. Preferisci uno stream asincrono insieme a un log shipper a livello di sistema operativo.
- **Scrivere record strutturati come testo.** Un sink che esegue `String(log)` vanifica il logging strutturato. Mantieni intatto il JSON o l'oggetto.
- **Fare affidamento su un `FileTransport` / rotazione integrati.** Non ne esistono. Usa `destinations` con uno stream a rotazione, oppure invia stdout tramite un log shipper.
