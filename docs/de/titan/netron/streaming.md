---
sidebar_position: 5
id: "de/titan/netron/streaming"
slug: "/de/docs/titan/netron/streaming"
title: "Datenstreaming"
description: "AsyncIterable-Methoden, Server-Push und Backpressure."
locale: "de"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Datenstreaming {#streaming}

Netron unterstützt Server-Streaming-Methoden. Auf dem Server schreiben Sie einen
`async *`-Generator (oder geben direkt einen `NetronReadableStream` zurück). Wenn
eine Methode einen asynchronen Generator zurückgibt und der Aufrufer entfernt ist,
verpackt der Service-Stub den Generator in einen `NetronWritableStream` und leitet
ihn weiter (`stream.pipeFrom(generator)`), wobei eine `StreamReference` über die
Leitung zurückgegeben wird (der `isAsyncGenerator`-Zweig von `ServiceStub.call`). Der empfangende Peer rekonstruiert
die andere Hälfte als `NetronReadableStream` (`TYPE_STREAM` in `RemotePeer.handlePacket`).

Die Stream-Primitive bauen auf dem **`readable-stream`-Paket** auf
(der Userland-Implementierung der Node.js-Streams), nicht auf der WHATWG Web
Streams API und nicht auf nativen Async-Iterables: `NetronReadableStream
extends Readable` und `NetronWritableStream extends Writable`, beide im
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` exportiert
außerdem den Guard `isNetronStream(value)`). Da der empfangene Stream ein
`Readable` ist, können Sie ihn entweder mit Stream-Events
(`.on('data')` / `.on('end')`) oder mit `for await` konsumieren — ein `Readable` ist
async-iterable. Die folgenden Beispiele verwenden der Kürze halber `for await`.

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
`async *`-Generator in einem Array**, bevor die Antwort gesendet wird
(`collectAsyncGeneratorValues` in `netron/transport/http/server.ts`).
Die Sammlung ist durch `maxAsyncGeneratorItems` begrenzt (eine Server-Option,
Standardwert `10000`, die Konstante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Überschreitet der Generator dieses
Limit, wirft der Server einen `TitanError` mit dem Code `PAYLOAD_TOO_LARGE`
(aus derselben Methode); andere (nicht-`TitanError`-)Iterationsfehler geben
die bis dahin gesammelten Teilergebnisse zurück, anstatt die gesamte
Anfrage fehlschlagen zu lassen. Über HTTP erhalten Sie also einen begrenzten Batch und keinen Live-Stream — verwenden Sie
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

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

Die `for await`-Schleife läuft so lange, wie der Server Werte liefert. Wenn der
Generator des Servers zurückkehrt, endet die Schleife. Wirft der Server einen Fehler,
wirft auch die Schleife.

## Backpressure {#backpressure}

Backpressure ist echt. Der Producer wird in einen `NetronWritableStream` verpackt,
der die Standard-Schleife `write()` → `await once('drain')` nutzt; da
`sendPacket` auch bei Stream-Paketen auf den Socket-Send-Callback wartet
(behoben in T#43), spürt der Producer echte Socket-Überlastung und der
`async *`-Generator pausiert effektiv bei `yield`.

Es gibt *jedoch* begrenzte Puffer: Die Reorder- und Paused-Reader-Warteschlange
auf der lesenden Seite ist durch **sowohl** `10,000` Pakete (`MAX_BUFFER_SIZE`)
als auch `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`) begrenzt. Wird eines der beiden Limits überschritten, wird **der Stream** mit einem
Backpressure-Fehler **zerstört**, und die Leerung wird in `_read()` fortgesetzt,
sobald wieder Nachfrage vom Reader besteht. Doppelte oder erneut übertragene Pakete werden ignoriert,
ohne Fristen zurückzusetzen, und ungültige Indizes, nicht-finale null-Payloads oder
inkonsistente Beendigungen werden zurückgewiesen. `streamTimeout` wird bei
Lücken durch fehlende Frames auch für `isLive: true`-Streams durchgesetzt (zusammenhängende Live-Streams können
weiterhin unbegrenzt im Leerlauf bleiben, und spätere Pakete können eine frühere Frist
für einen fehlenden Frame nicht verlängern). `closeStream()` leert zusammenhängende gepufferte Pakete und zerstört den
Stream mit `streamClosed`, falls Frames in einer Lücke fehlen, während `forceClose()`
mit `streamClosed` zerstört, falls noch gepufferte Frames unzugestellt verbleiben; und
`StreamReference.to` verwendet
einen bestehenden Eager-Receiver wieder, wenn Chunks vor dem RPC-Ergebnis eintreffen. Außerdem gibt es
Obergrenzen für die Anzahl der Streams pro Peer, sodass ein Überlauf ein behandelter Fehlerzustand ist und keine Unmöglichkeit.

Das bedeutet, dass ein langsamer Client einen schnellen Producer ausbremsen kann. Wenn Sie
Producer-seitiges Draining benötigen (zum Beispiel, wenn der Producer eine Queue ist, die
überlaufen wird), implementieren Sie eine explizite Drop-oder-Disconnect-Logik:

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

Der Abbruch erfolgt **auf der Leitung nur in eine Richtung**, und diese Richtung
ist entscheidend.

Die Richtung **Producer → Consumer** ist verdrahtet. Sowohl `NetronReadableStreamOptions`
als auch `NetronWritableStreamOptions` akzeptieren ein optionales `signal?: AbortSignal`
(und werfen einen Fehler, wenn es bereits abgebrochen ist). Wenn der `NetronWritableStream` des Servers regulär beendet wird
(`end()`), sendet er einen finalen End-of-Stream-Chunk; wird er mittels `destroy()` zerstört oder
abgebrochen, sendet er ein explizites `TYPE_STREAM_CLOSE`-Paket
(`NetronWritableStream.finalizing`), und `pipeFrom` bricht blockierte
`iterator.next()`- und `'drain'`-Wartevorgänge sofort ab — indem es `source.destroy()`
oder `iterator.return()` aufruft, ohne den Teardown an einer hängenden Quelle zu blockieren — während der
Readable des Consumers zwangsgeschlossen wird (`TYPE_STREAM_CLOSE` in
`RemotePeer.handlePacket` → `stream.forceClose(reason)`). Beide Mechanismen schließen sich gegenseitig aus — ein reguläres Ende verwendet den EOS-Chunk, ein Destroy verwendet das Close-Paket
(der `finalizing`-Guard in `writable-stream.ts` verhindert, dass beide gesendet werden).

Die Richtung **Consumer → Producer** ist *nicht* verdrahtet. Der empfangene
Stream ist ein `NetronReadableStream`, und sein `destroy()`
(`NetronReadableStream.destroy`) baut nur lokal ab — es
sendet **kein** Paket zurück an den Producer. Es gibt keinen Codepfad, über den ein
unterbrochener oder zerstörter Readable den vorgelagerten Writable benachrichtigt. Ein sauberes
clientseitiges `break` aus der `for await`-Schleife signalisiert dem
Server also **nichts**: Der Generator wird weiter abgefragt, bis der nächste
`sendStreamChunk`-Schreibvorgang gegen den toten Socket fehlschlägt (oder die
Verbindung abbricht), woraufhin `pipeFrom` den Fehler abfängt und
den Writable zerstört. Verlassen Sie sich bei einem clientseitigen `break` nicht auf einen sofortigen serverseitigen Teardown — betrachten Sie den Teardown als verzögert, ausgelöst durch den fehlgeschlagenen
Schreibvorgang, nicht als unmittelbar.

Da der Generator *tatsächlich* abgewickelt wird, sobald die Schreibseite fehlschlägt (oder die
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
„unsubscribe“-/„stop“-Methode auf dem Service bereitstellen, statt sich auf
den Teardown des Iterators zu verlassen.

## Wiederverbindung {#reconnection}

WebSocket stellt die Verbindung automatisch wieder her (konfigurierbar über den Client). Bei
einer Wiederverbindung **werden Streams nicht fortgesetzt** — der Client muss sich erneut abonnieren.
Das ist beabsichtigt: Der Server kann nicht wissen, was der Client verpasst hat.

Für fortsetzbare Streams sollte Ihr Contract einen Checkpoint akzeptieren:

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

Der Client übergibt die zuletzt gesehene ID, um fortzufahren:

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

## Bidirektionales Streaming {#bidirectional-streaming}

Es gibt keinen syntaktischen Zucker für eine einzelne *Duplex*-Methode — eine Methode gibt keinen
einzelnen Zwei-Wege-Kanal zurück. Aber die Primitive für Vollduplex sind vorhanden: Ein
`NetronWritableStream` streamt **Client→Server**, und ein Stream
(Readable oder Writable) kann **als Methodenargument übergeben werden** —
Netron serialisiert ihn als Stream-Referenz und baut auf der Gegenseite wieder einen Live-Stream
auf.

Für Vollduplex-Protokolle (kollaboratives Bearbeiten, Mehrspieler-Spiele)
kombinieren Sie daher unidirektionale Streams: Geben Sie einen Server→Client-Stream zurück
und/oder übergeben Sie einen Client→Server-Stream als Argument.

## Leistung {#performance}

Jeder Stream besitzt:

- Eine persistente Verbindung (WS / TCP / Unix).
- Eine Nachrichten-Korrelations-ID pro Stream.
- Einen asynchronen Iterator auf jeder Seite.

Die Kosten pro Yield entsprechen denen eines unären Aufrufs — msgpack-Codierung +
Schreibvorgang. Der Durchsatz wird durch den Transport begrenzt.

## Anti-Patterns {#anti-patterns}

- **Einen Stream trivialer Werte zurückgeben.** Ein Stream von Strings,
  ein Wert pro Yield, ist verschwenderisch — der Overhead pro Nachricht übersteigt
  die Nutzlast. Fassen Sie Werte nach Möglichkeit zu Arrays zusammen.
- **Kein `finally` zur Ressourcenfreigabe.** Jeder Stream muss beim Abbruch
  aufräumen. Wird das vergessen, entstehen Leaks, die sich über
  Wiederverbindungen hinweg summieren.
- **Unbegrenzte Puffer.** Puffern Sie keine Werte ohne Backpressure.
  Liefern Sie Werte direkt aus dem Quell-Iterator per Yield und lassen Sie den Transport
  Backpressure anwenden.
- **Streaming dort einsetzen, wo Polling ausreicht.** Ein Stream, der
  alle 30 Sekunden einen Wert liefert, ist einfach nur Polling mit mehr Zustand. Verwenden Sie eine unäre
  Methode, die über einen Timer aufgerufen wird.
