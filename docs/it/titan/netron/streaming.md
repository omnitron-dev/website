---
sidebar_position: 5
id: "it/titan/netron/streaming"
slug: "/it/docs/titan/netron/streaming"
title: "Streaming dei dati"
description: "Metodi AsyncIterable, server-push e contropressione."
locale: "it"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Streaming dei dati {#streaming}

Netron supporta metodi di streaming lato server. Sul server si scrive un
generatore `async *` (oppure si restituisce direttamente un `NetronReadableStream`). Quando
un metodo restituisce un generatore asincrono e il chiamante è remoto, lo
stub del servizio incapsula il generatore in un `NetronWritableStream` e lo
inoltra (`stream.pipeFrom(generator)`), restituendo un `StreamReference` sulla
rete (il ramo `isAsyncGenerator` di `ServiceStub.call`). Il peer ricevente ricostruisce
l'altra metà come un `NetronReadableStream` (`TYPE_STREAM` in `RemotePeer.handlePacket`).

Le primitive di stream si basano sul **pacchetto `readable-stream`**
(l'implementazione userland degli stream di Node.js), non sulla WHATWG Web
Streams API né sugli async iterable nativi: `NetronReadableStream
extends Readable` e `NetronWritableStream extends Writable`, entrambi in
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` esporta anche
la guardia `isNetronStream(value)`). Poiché lo stream ricevuto è
un `Readable`, puoi consumarlo sia tramite gli eventi dello stream
(`.on('data')` / `.on('end')`) sia con `for await` — un `Readable` è
asincronicamente iterabile. Gli esempi seguenti usano `for await` per brevità.

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Transport (WS/TCP/Unix)
  participant S as Server (async generator)

  C->>T: queryInterface + call watchAll()
  T->>S: open stream
  loop while server yields
    S-->>T: yield event
    T-->>C: chunk
    C->>C: process
  end
  alt client stops reading
    C->>C: destroy received stream (no upstream signal)
    Note over S: server unwinds only when its<br/>next write to the socket fails
    S->>S: finally { release resources }
  else server done
    S-->>T: close
    T-->>C: end of stream
  end
```

Lo streaming richiede il trasporto WebSocket, TCP o Unix. Il trasporto
HTTP non apre un canale di streaming: invece **raccoglie un
generatore `async *` in un array** prima di inviare la risposta
(`collectAsyncGeneratorValues` in `netron/transport/http/server.ts`).
La raccolta è limitata da `maxAsyncGeneratorItems` (un'opzione del server,
predefinita a `10000`, la costante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Quando il generatore supera tale
limite il server lancia un `TitanError` con codice `PAYLOAD_TOO_LARGE`
(da quello stesso metodo); altri errori di iterazione (non-`TitanError`) restituiscono
i risultati parziali raccolti fino a quel momento invece di far fallire l'intera
richiesta. Quindi su HTTP si ottiene un batch limitato, non uno stream in tempo reale: usa
WS/TCP/Unix per un vero streaming, oppure ricorri alla paginazione.

## Definire un metodo in streaming {#defining-a-streaming-method}

```typescript
@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async *watchAll(): AsyncIterable<Order> {
    for await (const event of this.queue.subscribe('orders.*')) {
      yield event.order;
    }
  }
}
```

Il metodo è un generatore asincrono (`async *`). Ogni `yield` diventa un
valore inviato al client.

## Consumare uno stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Il ciclo `for await` continua finché il server produce valori. Quando il
generatore del server termina, il ciclo si conclude. Se il server lancia un'eccezione,
il ciclo lancia un'eccezione.

## Contropressione (Backpressure) {#backpressure}

La contropressione è reale. Il produttore è incapsulato in un `NetronWritableStream`,
che usa il ciclo standard `write()` → `await once('drain')`; poiché
`sendPacket` attende la callback di invio sul socket anche per i pacchetti di stream
(risolto in T#43), il produttore percepisce l'effettiva congestione del socket e il
generatore `async *` si mette di fatto in pausa su `yield`.

Esistono *comunque* dei buffer limitati: il lato leggibile mantiene un
buffer di riordino (`MAX_BUFFER_SIZE`, 10.000 chunk) e **distrugge lo
stream** con un errore di backpressure in caso di overflow, e ci sono
limiti sul numero di stream per peer. L'overflow è quindi una modalità di guasto gestita, non
un'impossibilità.

Ciò significa che un client lento può rallentare un produttore veloce. Se hai bisogno
di uno svuotamento lato produttore (ad esempio, il produttore è una coda che
andrebbe in overflow), implementa una logica esplicita di scarto o disconnessione:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  for await (const event of this.queue.subscribe('orders.*')) {
    if (this.queue.depth() > 10_000) {
      // Disconnect slow client; let them reconnect with a checkpoint.
      throw Errors.unavailable('client too slow; reconnect with cursor');
    }
    yield event.order;
  }
}
```

## Cancellazione {#cancellation}

La cancellazione è **unidirezionale sulla rete**, e la direzione
è fondamentale.

La direzione **produttore → consumatore** è collegata. Quando il
`NetronWritableStream` del server termina (`end()`) invia un chunk finale di
fine stream; quando viene distrutto (`destroy()`) invia un pacchetto esplicito
`TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`),
e il readable del consumatore reagisce chiudendosi forzatamente
(`TYPE_STREAM_CLOSE` in `RemotePeer.handlePacket` → `stream.forceClose(reason)`). I due meccanismi
sono mutualmente esclusivi: una chiusura ordinata usa il chunk EOS, una distruzione
usa il pacchetto di chiusura (la guardia `finalizing` in `writable-stream.ts`
impedisce di emetterli entrambi).

La direzione **consumatore → produttore** *non* è collegata. Lo stream
ricevuto è un `NetronReadableStream`, e il suo `destroy()`
(`NetronReadableStream.destroy`) esegue la chiusura solo localmente — non
invia **alcun** pacchetto indietro al produttore. Non esiste alcun percorso di codice in cui un
readable interrotto o distrutto notifichi il writable a monte. Pertanto, un `break` pulito del
client dal ciclo `for await` **non** segnala nulla al
server: il generatore continua a essere interrogato fino a quando la successiva
scrittura `sendStreamChunk` non fallisce sul socket morto (o la
connessione cade), momento in cui `pipeFrom` cattura l'errore e
distrugge il writable. Non fare affidamento su una chiusura tempestiva lato server a partire da un
`break` del client: considera la chiusura come eventuale, guidata dalla scrittura
fallita, non immediata.

Poiché il generatore *si svolge comunque* quando il lato di scrittura fallisce (o la
connessione cade), rilascia sempre le risorse in un blocco `finally`:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  const sub = this.queue.subscribe('orders.*');
  try {
    for await (const event of sub) {
      yield event.order;
    }
  } finally {
    await sub.unsubscribe();          // runs when the generator unwinds
  }
}
```

Per una cancellazione deterministica, fornisci al client un metodo esplicito
di "unsubscribe"/"stop" sul servizio invece di affidarti alla
chiusura dell'iteratore.

## Riconnessione {#reconnection}

WebSocket si riconnette automaticamente (configurabile tramite il client). Alla
riconnessione, **gli stream non riprendono** — il client deve sottoscriversi nuovamente.
È intenzionale: il server non può sapere cosa si è perso il client.

Per stream riprendibili, il contratto dovrebbe accettare un checkpoint:

```typescript
@Public()
async *watchAll(since?: string): AsyncIterable<Order> {
  // Replay from `since`, then live-tail.
  if (since) {
    for await (const o of this.repo.findAfter(since)) yield o;
  }
  for await (const event of this.queue.subscribe('orders.*')) {
    yield event.order;
  }
}
```

Il client passa l'ultimo ID visto per riprendere:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    for await (const order of orders.watchAll(lastSeen)) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## Streaming bidirezionale {#bidirectional-streaming}

Non esiste uno zucchero sintattico *duplex* a metodo singolo: un metodo non restituisce un unico
canale bidirezionale. Ma esistono le primitive per il full duplex: un
`NetronWritableStream` trasmette in streaming **client→server**, e uno stream
(readable o writable) può essere **passato come argomento di un metodo** —
Netron lo serializza come riferimento a stream e ricostruisce uno stream attivo
sul lato opposto.

Quindi, per protocolli full-duplex (editing collaborativo, giochi
multi-partecipante) si compongono stream unidirezionali: si restituisce uno stream server→client
e/o si passa uno stream client→server come argomento.

## Prestazioni {#performance}

Ogni stream ha:

- Una connessione persistente (WS / TCP / Unix).
- Un ID di correlazione dei messaggi per singolo stream.
- Un iteratore asincrono su ciascun lato.

Il costo per singolo yield è uguale a quello di una chiamata unaria — codifica msgpack +
scrittura. Il throughput è limitato dal trasporto.

## Anti-pattern {#anti-patterns}

- **Restituire uno stream di valori banali.** Uno stream di stringhe,
  una per yield, è inefficiente — l'overhead per messaggio supera
  il payload. Raggruppa in array ove possibile.
- **Nessun `finally` per il rilascio delle risorse.** Ogni stream deve fare pulizia
  alla cancellazione. Dimenticarlo causa leak che si accumulano tra le
  riconnessioni.
- **Buffer illimitati.** Non bufferizzare valori senza backpressure.
  Emetti direttamente dall'iteratore sorgente e lascia che sia il trasporto
  ad applicare la backpressure.
- **Usare lo streaming dove basterebbe il polling.** Uno stream che emette valori
  ogni 30 secondi è semplicemente polling, con più stato. Usa un metodo
  unario invocato da un timer.
