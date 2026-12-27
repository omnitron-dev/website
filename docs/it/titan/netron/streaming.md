---
sidebar_position: 5
id: "it/titan/netron/streaming"
slug: "/it/docs/titan/netron/streaming"
title: "Streaming di dati"
description: "Metodi AsyncIterable, push dal server e contropressione."
locale: "it"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Streaming di dati {#streaming}

Netron supporta i metodi di streaming dal server. Sul server si scrive un
generatore `async *` (oppure si restituisce direttamente un `NetronReadableStream`). Quando
un metodo restituisce un generatore asincrono e il chiamante è remoto, lo
stub del servizio incapsula il generatore in un `NetronWritableStream` e lo
collega in pipe (`stream.pipeFrom(generator)`), restituendo un `StreamReference` sulla
rete (il ramo `isAsyncGenerator` di `ServiceStub.call`). Il peer ricevente ricostruisce
l'altra metà come `NetronReadableStream` (`TYPE_STREAM` in `RemotePeer.handlePacket`).

Le primitive di streaming sono costruite sul **pacchetto `readable-stream`**
(l'implementazione userland degli stream di Node.js), non sulle WHATWG Web
Streams API né sugli async iterable nativi: `NetronReadableStream
extends Readable` e `NetronWritableStream extends Writable`, entrambi in
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`). Poiché lo stream ricevuto è
un `Readable`, puoi consumarlo sia tramite gli eventi dello stream
(`.on('data')` / `.on('end')`) sia con `for await`: un `Readable` è
iterabile in modo asincrono. Gli esempi seguenti usano `for await` per brevità.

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
HTTP non apre un canale di streaming — invece **raccoglie un
generatore `async *` in un array** prima di inviare la risposta
(`collectAsyncGeneratorValues` in `netron/transport/http/server.ts`).
La raccolta è limitata da `maxAsyncGeneratorItems` (un'opzione del server,
predefinita `10000`, la costante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Quando il generatore supera tale
limite, il server lancia un `TitanError` con codice `PAYLOAD_TOO_LARGE`
(dallo stesso metodo); altri errori di iterazione (non-`TitanError`) restituiscono
i risultati parziali raccolti fino a quel momento anziché far fallire l'intera
richiesta. Pertanto su HTTP si ottiene un batch limitato, non uno stream dal vivo — usa
WS/TCP/Unix per un vero streaming, oppure usa la paginazione.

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

Il ciclo `for await` continua finché il server emette valori. Quando il
generatore del server termina, il ciclo si conclude. Se il server lancia un'eccezione,
anche il ciclo lancia un'eccezione.

## Contropressione (backpressure) {#backpressure}

La backpressure è reale. Il produttore è incapsulato in un `NetronWritableStream`,
che utilizza il ciclo standard `write()` → `await once('drain')`; poiché
`sendPacket` attende la callback di invio su socket anche per i pacchetti di stream
(risolto in T#43), il produttore percepisce l'effettiva congestione del socket e il
generatore `async *` si mette effettivamente in pausa su `yield`.

Esistono comunque buffer limitati: il lato leggibile mantiene un
buffer di riordino (`MAX_BUFFER_SIZE`, 10 000 chunk) e **distrugge lo
stream** con un errore di backpressure in caso di overflow, e sono presenti
limiti al numero di stream per peer. Pertanto l'overflow è una modalità di errore gestita, non
un'eventualità impossibile.

Questo significa che un client lento può rallentare un produttore veloce. Se hai bisogno
di svuotamento lato produttore (ad esempio, il produttore è una coda che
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

La cancellazione è **unidirezionale sulla rete** e la direzione
è fondamentale.

La direzione **produttore → consumatore** è collegata. Quando il
`NetronWritableStream` del server termina (`end()`), invia un chunk finale
di fine stream; quando viene distrutto tramite `destroy()`, invia un pacchetto esplicito
`TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`),
e il lato leggibile del consumatore reagisce forzando la chiusura
(`TYPE_STREAM_CLOSE` in `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Le due modalità
sono mutualmente esclusive — una terminazione controllata utilizza il chunk EOS, una distruzione
utilizza il pacchetto di chiusura (la guardia `finalizing` in `writable-stream.ts`
impedisce di emetterli entrambi).

La direzione **consumatore → produttore** *non* è collegata. Lo stream
ricevuto è un `NetronReadableStream` e il suo `destroy()`
(`NetronReadableStream.destroy`) esegue solo il teardown locale — non
invia **alcun** pacchetto indietro al produttore. Non esiste alcun percorso nel codice in cui un
readable interrotto/distrutto notifichi il writable a monte. Pertanto un'uscita pulita del
client tramite `break` dal ciclo `for await` **non** invia alcun segnale al
server: il generatore continua a essere letto finché la successiva
scrittura `sendStreamChunk` non fallisce sul socket chiuso (o la
connessione cade), momento in cui `pipeFrom` intercetta l'errore e
distrugge il writable. Non fare affidamento su una terminazione immediata lato server a seguito di un
`break` del client — considera il teardown come eventuale, guidato dal fallimento della
scrittura, e non immediato.

Poiché il generatore *viene comunque chiuso* quando il lato di scrittura fallisce (o la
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
di "unsubscribe"/"stop" sul servizio anziché affidarti al
teardown dell'iteratore.

## Riconnessione {#reconnection}

WebSocket si riconnette automaticamente (configurabile tramite il client). Alla
riconnessione, **gli stream non riprendono** — il client deve effettuare nuovamente la sottoscrizione.
Questo comportamento è intenzionale: il server non può sapere cosa si è perso il client.

Per stream riprendibili, il tuo contratto dovrebbe accettare un checkpoint:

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

Non esiste un costrutto sintetico *duplex* su singolo metodo — un metodo non restituisce un
canale bidirezionale unico. Tuttavia le primitive per il full duplex esistono: un
`NetronWritableStream` trasmette in streaming da **client→server**, e uno stream
(readable o writable) può essere **passato come argomento di un metodo** —
Netron lo serializza come riferimento di stream e ricostruisce uno stream attivo
dall'altro lato.

Quindi per i protocolli full-duplex (editing collaborativo, giochi
multiplayer) si compongono stream unidirezionali: si restituisce uno stream server→client
e/o si passa uno stream client→server come argomento.

## Prestazioni {#performance}

Ogni stream ha:

- Una connessione persistente (WS / TCP / Unix).
- Un ID di correlazione dei messaggi per singolo stream.
- Un iteratore asincrono su ciascun lato.

Il costo per singolo yield è lo stesso di una chiamata unaria — codifica msgpack +
scrittura. Il throughput è limitato dal trasporto.

## Anti-pattern {#anti-patterns}

- **Restituire uno stream di valori banali.** Uno stream di stringhe,
  una per ogni yield, è dispendioso — l'overhead per singolo messaggio supera
  il payload. Raggruppa i valori in array quando possibile.
- **Mancanza di `finally` per il rilascio delle risorse.** Ogni stream deve eseguire la pulizia
  alla cancellazione. Dimenticarlo causa leak che si accumulano tra una
  riconnessione e l'altra.
- **Buffer illimitati.** Non bufferizzare valori senza backpressure.
  Emetti direttamente dall'iteratore sorgente e lascia che sia il trasporto
  ad applicare la backpressure.
- **Usare lo streaming dove basterebbe il polling.** Uno stream che emette
  ogni 30 secondi è semplicemente polling, con più stato. Usa un metodo
  unario invocato su un timer.
