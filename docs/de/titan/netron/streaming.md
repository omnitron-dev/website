---
sidebar_position: 5
id: "de/titan/netron/streaming"
slug: "/de/docs/titan/netron/streaming"
title: "Datenstreaming"
description: "AsyncIterable-Methoden, Server-Push und Backpressure."
locale: "de"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Datenstreaming {#streaming}

Netron unterstützt Server-Streaming-Methoden. Auf dem Server schreiben Sie einen
`async *`-Generator (oder geben direkt einen `NetronReadableStream` zurück). Wenn
eine Methode einen asynchronen Generator zurückgibt und der Aufrufer entfernt (remote) ist,
verpackt der Service-Stub den Generator in einen `NetronWritableStream` und leitet
ihn weiter (`stream.pipeFrom(generator)`), wobei eine `StreamReference` über
die Leitung zurückgegeben wird (der `isAsyncGenerator`-Zweig von `ServiceStub.call`). Der empfangende Peer baut
die andere Hälfte als `NetronReadableStream` wieder auf (`TYPE_STREAM` in `RemotePeer.handlePacket`).

Die Stream-Primitive basieren auf dem **Paket `readable-stream`**
(der Userland-Implementierung von Node.js-Streams), nicht auf der WHATWG Web
Streams API und nicht auf nativen Async-Iterables: `NetronReadableStream
extends Readable` und `NetronWritableStream extends Writable`, beide im
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`). Da der empfangene Stream ein
`Readable` ist, können Sie ihn entweder über Stream-Events
(`.on('data')` / `.on('end')`) oder mit `for await` konsumieren — ein `Readable` ist
async-iterierbar. Die folgenden Beispiele verwenden der Kürze halber `for await`.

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

Streaming erfordert einen WebSocket-, TCP- oder Unix-Transport. Der HTTP-Transport
öffnet keinen Streaming-Kanal — stattdessen **sammelt er einen
`async *`-Generator in einem Array**, bevor er die Antwort sendet
(`collectAsyncGeneratorValues` in `netron/transport/http/server.ts`).
Die Sammlung ist durch `maxAsyncGeneratorItems` begrenzt (eine Server-Option,
Standardwert `10000`, die Konstante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Überschreitet der Generator dieses
Limit, wirft der Server einen `TitanError` mit dem Code `PAYLOAD_TOO_LARGE`
(aus derselben Methode); andere Iterationsfehler (die kein `TitanError` sind) geben
die bisher gesammelten Teilergebnisse zurück, anstatt die gesamte Anfrage fehlschlagen zu lassen.
Über HTTP erhalten Sie also einen begrenzten Batch und keinen Live-Stream — verwenden Sie
WS/TCP/Unix für echtes Streaming oder paginieren Sie.

## Eine Streaming-Methode definieren {#defining-a-streaming-method}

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

Die Methode ist ein asynchroner Generator (`async *`). Jedes `yield` wird zu einem
Wert, der an den Client gesendet wird.

## Einen Stream konsumieren {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Die `for await`-Schleife läuft, solange der Server Werte per `yield` liefert. Wenn der
Generator des Servers zurückkehrt, endet die Schleife. Wenn der Server einen Fehler wirft,
wirft die Schleife ebenfalls einen Fehler.

## Backpressure {#backpressure}

Backpressure ist real. Der Producer wird in einen `NetronWritableStream` verpackt,
der die Standard-Schleife `write()` → `await once('drain')` verwendet; da
`sendPacket` auch bei Stream-Paketen auf den Socket-Send-Callback wartet
(behoben in T#43), spürt der Producer eine echte Socket-Überlastung und der
`async *`-Generator pausiert effektiv bei `yield`.

Es *gibt* jedoch begrenzte Puffer: Die lesende Seite unterhält einen
Reorder-Puffer (`MAX_BUFFER_SIZE`, 10.000 Chunks) und **zerstört den
Stream** mit einem Backpressure-Fehler, wenn dieser überläuft; zudem gibt es
Obergrenzen für die Anzahl der Streams pro Peer. Ein Überlauf ist also ein behandelter Fehlerfall, keine
Unmöglichkeit.

Das bedeutet, dass ein langsamer Client einen schnellen Producer ausbremsen kann. Wenn Sie ein
Producer-seitiges Draining benötigen (zum Beispiel, weil der Producer eine Queue ist, die
überlaufen würde), implementieren Sie eine explizite Drop-oder-Disconnect-Logik:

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

## Abbruch {#cancellation}

Der Abbruch ist **auf der Leitung unidirektional**, und die Richtung
ist entscheidend.

Die Richtung **Producer → Consumer** ist verdrahtet. Wenn der
`NetronWritableStream` des Servers beendet wird (`end()`), sendet er einen abschließenden
End-of-Stream-Chunk; wenn er mit `destroy()` zerstört wird, sendet er ein explizites
`TYPE_STREAM_CLOSE`-Paket (`NetronWritableStream.finalizing`),
und das `Readable` des Consumers reagiert darauf mit einer erzwungenen Schließung
(`TYPE_STREAM_CLOSE` in `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Beides
schließt sich gegenseitig aus — ein reguläres Ende verwendet den EOS-Chunk, ein Destroy
verwendet das Close-Paket (der `finalizing`-Guard in `writable-stream.ts`
verhindert, dass beides gesendet wird).

Die Richtung **Consumer → Producer** ist *nicht* verdrahtet. Der empfangene
Stream ist ein `NetronReadableStream`, und sein `destroy()`
(`NetronReadableStream.destroy`) räumt nur lokal auf — es
sendet **kein** Paket zurück an den Producer. Es gibt keinen Codepfad, über den ein
unterbrochenes/zerstörtes `Readable` das `Writable` auf der Gegenseite benachrichtigt. Ein sauberes
`break` des Clients aus der `for await`-Schleife signalisiert dem Server also **nichts**:
Der Generator wird weiter abgerufen, bis das nächste
`sendStreamChunk`-Schreiben gegen den toten Socket fehlschlägt (oder die
Verbindung abbricht). Erst dann fängt `pipeFrom` den Fehler ab und
zerstört das `Writable`. Verlassen Sie sich bei einem `break` des Clients nicht auf einen sofortigen
serverseitigen Abbau — betrachten Sie den Abbau als verzögert (eventual), ausgelöst durch den fehlgeschlagenen
Schreibvorgang, nicht als unmittelbar.

Da der Generator *tatsächlich* abgewickelt wird, wenn die Schreibseite fehlschlägt (oder die
Verbindung abbricht), sollten Sie Ressourcen immer in einem `finally`-Block freigeben:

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

Für einen deterministischen Abbruch sollten Sie dem Client eine explizite
„unsubscribe“- bzw. „stop“-Methode auf dem Service bereitstellen, anstatt sich auf den
Abbau des Iterators zu verlassen.

## Wiederverbindung {#reconnection}

WebSocket verbindet sich automatisch neu (über den Client konfigurierbar). Bei einer
Wiederverbindung **werden Streams nicht fortgesetzt** — der Client muss sich erneut abonnieren.
Das ist beabsichtigt: Der Server kann nicht wissen, was der Client verpasst hat.

Für fortsetzbare Streams sollte Ihr Vertrag einen Checkpoint akzeptieren:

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

Der Client übergibt zum Fortsetzen die zuletzt gesehene ID:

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

## Bidirektionales Streaming {#bidirectional-streaming}

Es gibt keinen *Duplex*-Syntactic-Sugar für eine einzelne Methode — eine Methode gibt keinen
Zwei-Wege-Kanal auf einmal zurück. Die Primitive für Vollduplex sind jedoch vorhanden: Ein
`NetronWritableStream` streamt **Client→Server**, und ein Stream
(Readable oder Writable) kann **als Methodenargument übergeben werden** —
Netron serialisiert ihn als Stream-Referenz und baut auf der Gegenseite wieder einen Live-Stream
auf.

Für Vollduplex-Protokolle (kollaboratives Editieren, Mehrspieler-Spiele)
kombinieren Sie daher unidirektionale Streams: Geben Sie einen Server→Client-Stream
zurück und/oder übergeben Sie einen Client→Server-Stream als Argument.

## Leistung {#performance}

Jeder Stream verfügt über:

- Eine persistente Verbindung (WS / TCP / Unix).
- Eine Nachrichten-Korrelations-ID pro Stream.
- Einen asynchronen Iterator auf jeder Seite.

Die Kosten pro `yield` entsprechen denen eines unären Aufrufs — Msgpack-Kodierung +
Schreibvorgang. Der Durchsatz wird durch den Transport begrenzt.

## Anti-Patterns {#anti-patterns}

- **Einen Stream aus trivialen Werten zurückgeben.** Ein Stream aus Strings,
  einer pro `yield`, ist verschwenderisch — der Overhead pro Nachricht übersteigt
  die Nutzlast. Fassen Sie Werte nach Möglichkeit in Arrays zusammen (Batching).
- **Kein `finally` zur Ressourcenfreigabe.** Jeder Stream muss beim
  Abbruch aufräumen. Vergisst man dies, entstehen Lecks, die sich über
  Wiederverbindungen hinweg summieren.
- **Unbegrenzte Puffer.** Puffern Sie keine Werte ohne Backpressure.
  Liefern Sie direkt per `yield` aus dem Quell-Iterator und lassen Sie den Transport
  Backpressure anwenden.
- **Streaming einsetzen, wo Polling ausreichen würde.** Ein Stream, der
  alle 30 Sekunden ein `yield` ausführt, ist im Grunde nur Polling mit mehr Zustand. Verwenden Sie eine unäre
  Methode, die über einen Timer aufgerufen wird.
