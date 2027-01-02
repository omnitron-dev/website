---
sidebar_position: 5
id: "it/titan/netron/streaming"
slug: "/it/docs/titan/netron/streaming"
title: "Streaming dei dati"
description: "Metodi AsyncIterable, push dal server e backpressure."
locale: "it"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Streaming dei dati {#streaming}

Netron supporta metodi di streaming lato server. Sul server si scrive un
generatore `async *` (oppure si restituisce direttamente un
`NetronReadableStream`). Quando un metodo restituisce un generatore
asincrono e il chiamante è remoto, lo stub del servizio avvolge il
generatore in un `NetronWritableStream` e lo collega in pipe
(`stream.pipeFrom(generator)`), restituendo un `StreamReference` sulla
rete (il ramo `isAsyncGenerator` di `ServiceStub.call`). Il peer
ricevente ricostruisce l'altra metà come un `NetronReadableStream`
(`TYPE_STREAM` in `RemotePeer.handlePacket`).

Le primitive di streaming sono costruite sul **pacchetto `readable-stream`**
(l'implementazione userland degli stream di Node.js), non sulla WHATWG Web
Streams API e nemmeno sugli async iterable nativi: `NetronReadableStream
extends Readable` e `NetronWritableStream extends Writable`, entrambi in
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` esporta
anche la guard `isNetronStream(value)`). Poiché lo stream ricevuto è un
`Readable`, è possibile consumarlo sia tramite gli eventi dello stream
(`.on('data')` / `.on('end')`) sia con `for await`: un `Readable` è
infatti iterabile in modo asincrono. Gli esempi seguenti usano `for await`
per brevità.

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
HTTP non apre un canale di streaming: al contrario, **raccoglie i valori
di un generatore `async *` in un array** prima di inviare la risposta
(`collectAsyncGeneratorValues` in `netron/transport/http/server.ts`).
La raccolta è limitata da `maxAsyncGeneratorItems` (un'opzione del server,
valore predefinito `10000`, la costante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`).
Quando il generatore supera tale limite, il server solleva un `TitanError`
con codice `PAYLOAD_TOO_LARGE` (dallo stesso metodo); altri errori di
iterazione (diversi da `TitanError`) restituiscono i risultati parziali
raccolti fino a quel momento anziché far fallire l'intera richiesta.
Pertanto su HTTP si ottiene un batch limitato e non uno stream live: usa
WS/TCP/Unix per un vero streaming, oppure ricorri alla paginazione.

## Definizione di un metodo di streaming {#defining-a-streaming-method}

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

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

Il ciclo `for await` continua finché il server produce valori tramite
`yield`. Quando il generatore del server termina, il ciclo si conclude.
Se il server solleva un'eccezione, anche il ciclo solleva un'eccezione.

## Gestione della backpressure {#backpressure}

La backpressure è reale. Il produttore è avvolto in un `NetronWritableStream`,
che utilizza il ciclo standard `write()` → `await once('drain')`; poiché
`sendPacket` attende la callback di invio sul socket anche per i pacchetti
di stream (risolto in T#43), il produttore percepisce la congestione
effettiva del socket e il generatore `async *` si mette effettivamente in
pausa su `yield`.

Esistono tuttavia dei buffer limitati: sul lato readable, la coda di
riordino e dei lettori in pausa è limitata **sia** a `10,000` pacchetti
(`MAX_BUFFER_SIZE`) sia a `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`),
**distruggendo lo stream** con un errore di backpressure se uno qualsiasi
dei due limiti viene superato, e riprende lo svuotamento in `_read()`
quando il lettore torna a richiedere dati. I pacchetti duplicati o
ritrasmessi vengono ignorati senza reimpostare le scadenze, mentre gli
indici non validi, i payload non finali nulli o le terminazioni incoerenti
vengono rifiutati. `streamTimeout` viene applicato alle lacune di frame
mancanti anche per gli stream con `isLive: true` (gli stream live contigui
possono comunque restare inattivi indefinitamente e i pacchetti successivi
non possono estendere una scadenza precedente relativa a un frame mancante).
`closeStream()` svuota i pacchetti contigui nel buffer e distrugge lo
stream con `streamClosed` se mancano frame in una lacuna, mentre
`forceClose()` distrugge con `streamClosed` se rimangono frame nel buffer
non ancora consegnati; inoltre `StreamReference.to` riutilizza un ricevitore
eager esistente quando i chunk arrivano prima del risultato RPC. Esistono
anche limiti massimi al numero di stream per peer, quindi l'overflow è una
modalità di errore gestita e non un'eventualità impossibile.

Ciò significa che un client lento può rallentare un produttore veloce.
Se hai bisogno di drenaggio lato produttore (ad esempio, se il produttore
è una coda che rischia l'overflow), implementa una logica esplicita di
scarto o disconnessione:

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
importante.

La direzione **produttore → consumatore** è collegata. Sia
`NetronReadableStreamOptions` che `NetronWritableStreamOptions` accettano
un parametro opzionale `signal?: AbortSignal` (sollevando un'eccezione se
già annullato). Quando il `NetronWritableStream` del server termina
(`end()`), invia un chunk finale di fine stream; quando viene distrutto
tramite `destroy()` o annullato, invia un pacchetto esplicito
`TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), e `pipeFrom`
annulla immediatamente le attese bloccate di `iterator.next()` e `'drain'`
— chiamando `source.destroy()` o `iterator.return()` senza bloccare il
teardown su una sorgente bloccata — mentre il readable del consumatore
esegue una chiusura forzata (`TYPE_STREAM_CLOSE` in
`RemotePeer.handlePacket` → `stream.forceClose(reason)`). Le due modalità
sono mutualmente esclusive: una chiusura ordinata usa il chunk EOS, mentre
una distruzione usa il pacchetto di chiusura (la guard `finalizing` in
`writable-stream.ts` impedisce di emettere entrambi).

La direzione **consumatore → produttore** *non* è collegata. Lo stream
ricevuto è un `NetronReadableStream` e il suo metodo `destroy()`
(`NetronReadableStream.destroy`) esegue lo smantellamento solo localmente:
**non** invia alcun pacchetto indietro al produttore. Non esiste alcun
percorso di codice in cui un readable interrotto o distrutto notifichi il
writable a monte. Pertanto, un'uscita pulita del client tramite `break` dal
ciclo `for await` **non** segnala nulla al server: il generatore continua
a essere interrogato finché la successiva scrittura `sendStreamChunk` non
fallisce sul socket chiuso (o finché la connessione non cade), momento in
cui `pipeFrom` intercetta l'errore e distrugge il writable. Non fare
affidamento su un teardown immediato lato server a seguito di un `break`
del client: consideralo invece eventuale, guidato dal fallimento della
scrittura e non immediato.

Poiché il generatore *viene* comunque terminato quando il lato scrittura
fallisce (o la connessione cade), rilascia sempre le risorse in un blocco
`finally`:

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

Per una cancellazione deterministica, fornisci al client un metodo
esplicito di annullamento della sottoscrizione o arresto
("unsubscribe"/"stop") sul servizio invece di affidarti al teardown
dell'iteratore.

## Riconnessione {#reconnection}

WebSocket si riconnette automaticamente (configurabile tramite il client).
Alla riconnessione, **gli stream non riprendono**: il client deve
effettuare nuovamente la sottoscrizione. È una scelta intenzionale: il
server non può sapere cosa abbia perso il client.

Per ottenere stream riprendibili, il tuo contratto dovrebbe accettare un
checkpoint:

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
    const stream = await orders.watchAll(lastSeen);
    for await (const order of stream) {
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

Non esiste zucchero sintattico per un *duplex* a metodo singolo: un
metodo non restituisce un unico canale bidirezionale. Tuttavia esistono le
primitive per il full duplex: un `NetronWritableStream` trasmette in
streaming in direzione **client→server**, e uno stream (readable o
writable) può essere **passato come argomento di un metodo** — Netron lo
serializza come riferimento allo stream e ricostruisce uno stream attivo
dall'altro lato.

Pertanto, per i protocolli full-duplex (editing collaborativo, giochi
multiplayer), si compongono stream unidirezionali: si restituisce uno
stream server→client e/o si passa uno stream client→server come argomento.

## Prestazioni {#performance}

Ogni stream dispone di:

- Una connessione persistente (WS / TCP / Unix).
- Un ID di correlazione dei messaggi per singolo stream.
- Un iteratore asincrono su ciascun lato.

Il costo per ogni yield è lo stesso di una chiamata unaria: codifica
msgpack + scrittura. Il throughput è limitato dal trasporto.

## Anti-pattern {#anti-patterns}

- **Restituire uno stream di valori banali.** Uno stream di stringhe, una
  per ogni yield, è inefficiente: l'overhead per singolo messaggio supera
  il payload stesso. Raggruppa i valori in array quando possibile.
- **Assenza di `finally` per il rilascio delle risorse.** Ogni stream deve
  eseguire la pulizia al momento della cancellazione. Dimenticarlo causa
  leak che si accumulano tra una riconnessione e l'altra.
- **Buffer illimitati.** Non accumulare valori nel buffer senza
  backpressure. Produci valori direttamente con yield dall'iteratore
  sorgente e lascia che sia il trasporto ad applicare la backpressure.
- **Usare lo streaming quando basterebbe il polling.** Uno stream che
  produce un valore ogni 30 secondi è semplicemente polling con più stato
  da gestire. Usa invece un metodo unario invocato da un timer.
