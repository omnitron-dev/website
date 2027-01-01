---
sidebar_position: 5
id: "it/titan/netron/streaming"
slug: "/it/docs/titan/netron/streaming"
title: "Streaming dei dati"
description: "Metodi AsyncIterable, push dal server e gestione della backpressure."
locale: "it"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Streaming dei dati {#streaming}

Netron supporta i metodi in streaming lato server. Sul server si scrive un
generatore `async *` (oppure si restituisce direttamente un `NetronReadableStream`).
Quando un metodo restituisce un generatore asincrono e il chiamante è remoto, lo
stub del servizio avvolge il generatore in un `NetronWritableStream` e lo collega
tramite pipe (`stream.pipeFrom(generator)`), restituendo un `StreamReference` sulla
rete (il ramo `isAsyncGenerator` di `ServiceStub.call`). Il peer ricevente ricostruisce
l'altra metà come `NetronReadableStream` (`TYPE_STREAM` in `RemotePeer.handlePacket`).

Le primitive di streaming sono costruite sul **pacchetto `readable-stream`**
(l'implementazione userland degli stream di Node.js), non sulle Web Streams API
WHATWG né sugli iterabili asincroni nativi: `NetronReadableStream extends Readable`
e `NetronWritableStream extends Writable`, entrambi in `objectMode`
(`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`;
`@omnitron-dev/titan/netron` esporta inoltre il type guard `isNetronStream(value)`).
Poiché lo stream ricevuto è un `Readable`, è possibile consumarlo sia tramite gli
eventi dello stream (`.on('data')` / `.on('end')`) sia con `for await`: un
`Readable` è infatti iterabile in modo asincrono. Gli esempi seguenti utilizzano
`for await` per brevità.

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

Lo streaming richiede il trasporto WebSocket, TCP o Unix. Il trasporto HTTP
non apre un canale di streaming: invece **raccoglie un generatore `async *` in un
array** prima di inviare la risposta (`collectAsyncGeneratorValues` in
`netron/transport/http/server.ts`). La raccolta è limitata da
`maxAsyncGeneratorItems` (un'opzione del server, valore predefinito `10000`,
corrispondente alla costante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Quando il
generatore supera tale limite, il server solleva un `TitanError` con codice
`PAYLOAD_TOO_LARGE` (dallo stesso metodo); altri errori di iterazione
(non-`TitanError`) restituiscono i risultati parziali raccolti fino a quel momento
anziché far fallire l'intera richiesta. Pertanto, su HTTP si ottiene un batch
limitato e non uno stream in tempo reale: utilizzate WS/TCP/Unix per un vero
streaming, oppure ricorrete alla paginazione.

## Definizione di un metodo in streaming {#defining-a-streaming-method}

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

## Consumo di uno stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Il ciclo `for await` continua finché il server produce valori con `yield`. Quando
il generatore del server termina con `return`, il ciclo si conclude. Se il server
solleva un'eccezione, il ciclo la propaga.

## Gestione della backpressure {#backpressure}

La backpressure è reale. Il produttore è avvolto in un `NetronWritableStream`,
che utilizza il ciclo standard `write()` → `await once('drain')`; poiché
`sendPacket` attende la callback di invio sul socket anche per i pacchetti dello
stream (corretto in T#43), il produttore percepisce la congestione effettiva del
socket e il generatore `async *` si mette effettivamente in pausa su `yield`.

Esistono *tuttavia* buffer limitati: la coda di riordino e dei lettori in pausa
sul lato leggibile è limitata **sia** a `10,000` pacchetti (`MAX_BUFFER_SIZE`)
sia a `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **distruggendo lo stream** con un
errore di backpressure se uno dei due limiti viene superato, e riprende lo
svuotamento in `_read()` quando torna la richiesta dal lettore. I pacchetti
duplicati o ritrasmessi vengono ignorati senza reimpostare le scadenze, mentre
gli indici non validi, i payload null non finali o una terminazione incoerente
vengono rifiutati. `streamTimeout` viene applicato alle lacune dovute a frame
mancanti anche per gli stream con `isLive: true` (gli stream live contigui possono
comunque restare inattivi indefinitamente e i pacchetti successivi non possono
estendere la scadenza di un frame mancante precedente). `close()` e `forceClose()`
distruggono lo stream con un errore `streamClosed` se ci sono ancora frame mancanti
o non consegnati, e `StreamReference.to` riutilizza un ricevitore eager esistente
quando i chunk arrivano prima del risultato RPC. Esistono inoltre limiti al
numero di stream per peer, quindi l'overflow è una modalità di errore gestita,
non un'impossibilità.

Ciò significa che un client lento può rallentare un produttore veloce. Se avete
bisogno di svuotamento lato produttore (ad esempio, se il produttore è una coda
che rischia di traboccare), implementate una logica esplicita di scarto o
disconnessione:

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

La cancellazione è **unidirezionale sulla rete**, e la direzione è
fondamentale.

La direzione **produttore → consumatore** è collegata. Sia `NetronReadableStreamOptions`
sia `NetronWritableStreamOptions` accettano un parametro opzionale `signal?: AbortSignal`
(che solleva un'eccezione se è già stato interrotto). Quando il `NetronWritableStream`
del server termina (`end()`), invia un chunk finale di fine stream; quando viene
distrutto (`destroy()`) o interrotto, invia un pacchetto esplicito
`TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), e `pipeFrom` annulla
immediatamente le attese bloccate di `iterator.next()` e `'drain'` — chiamando
`source.destroy()` o `iterator.return()` senza bloccare la chiusura su una
sorgente bloccata — mentre il lato leggibile del consumatore forza la chiusura
(`TYPE_STREAM_CLOSE` in `RemotePeer.handlePacket` → `stream.forceClose(reason)`).
I due meccanismi sono mutuamente esclusivi: una chiusura ordinata usa il chunk EOS,
una distruzione usa il pacchetto di chiusura (la guardia `finalizing` in
`writable-stream.ts` impedisce di emetterli entrambi).

La direzione **consumatore → produttore** *non* è collegata. Lo stream ricevuto
è un `NetronReadableStream` e il suo `destroy()` (`NetronReadableStream.destroy`)
esegue la chiusura solo localmente, senza inviare **alcun** pacchetto al produttore.
Non esiste alcun percorso nel codice in cui un readable interrotto o distrutto
notifichi il writable a monte. Pertanto, un `break` pulito sul client per uscire
dal ciclo `for await` **non** segnala nulla al server: il generatore continua a
essere interrogato finché la successiva scrittura `sendStreamChunk` non fallisce
sul socket chiuso (o finché la connessione non cade), momento in cui `pipeFrom`
intercetta l'errore e distrugge il writable. Non fate affidamento su una chiusura
tempestiva lato server a seguito di un `break` del client: considerate la chiusura
come eventuale, guidata dalla scrittura fallita, e non immediata.

Poiché il generatore si srotola comunque quando il lato di scrittura fallisce (o
la connessione cade), rilasciate sempre le risorse in un blocco `finally`:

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

Per una cancellazione deterministica, fornite al client un metodo esplicito di
"unsubscribe"/"stop" sul servizio anziché affidarvi alla chiusura dell'iteratore.

## Riconnessione {#reconnection}

WebSocket si riconnette automaticamente (configurabile tramite il client). Alla
riconnessione, **gli stream non riprendono**: il client deve effettuare
nuovamente la sottoscrizione. Questo comportamento è intenzionale: il server non
può sapere cosa abbia perso il client.

Per stream riprendibili, il vostro contratto dovrebbe accettare un checkpoint:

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

Non esiste una sintassi abbreviata per un singolo metodo *duplex*: un metodo
non restituisce un unico canale bidirezionale. Tuttavia esistono le primitive per
il full duplex: un `NetronWritableStream` trasmette in streaming **client→server**
e uno stream (readable o writable) può essere **passato come argomento di un
metodo**: Netron lo serializza come riferimento allo stream e ricostruisce uno
stream attivo dall'altro lato.

Pertanto, per protocolli full-duplex (editing collaborativo, giochi multiplayer)
si compongono stream unidirezionali: restituite uno stream server→client e/o
passate uno stream client→server come argomento.

## Prestazioni {#performance}

Ogni stream dispone di:

- Una connessione persistente (WS / TCP / Unix).
- Un ID di correlazione dei messaggi per singolo stream.
- Un iteratore asincrono su ciascun lato.

Il costo per ogni yield è lo stesso di una chiamata unaria: codifica msgpack +
scrittura. Il throughput è limitato dal trasporto.

## Anti-pattern da evitare {#anti-patterns}

- **Restituire uno stream di valori banali.** Uno stream di stringhe, una per ogni
  yield, è uno spreco: l'overhead per messaggio supera il payload. Raggruppate
  in array ove possibile.
- **Assenza di `finally` per il rilascio delle risorse.** Ogni stream deve
  eseguire la pulizia alla cancellazione. Dimenticarlo provoca leak che si
  accumulano tra una riconnessione e l'altra.
- **Buffer illimitati.** Non bufferizzate valori senza backpressure. Emettete
  direttamente con yield dall'iteratore sorgente e lasciate che sia il trasporto
  ad applicare la backpressure.
- **Usare lo streaming quando basterebbe il polling.** Uno stream che emette un
  valore ogni 30 secondi è semplicemente polling con più stato. Usate un metodo
  unario chiamato da un timer.
