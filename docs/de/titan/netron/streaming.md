---
sidebar_position: 5
id: "de/titan/netron/streaming"
slug: "/de/docs/titan/netron/streaming"
title: "Daten-Streaming"
description: "AsyncIterable-Methoden, Server-Push und Backpressure."
locale: "de"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Daten-Streaming {#streaming}

Netron unterstützt Server-Streaming-Methoden. Auf dem Server schreiben Sie einen
`async *`-Generator (oder geben direkt einen `NetronReadableStream` zurück). Wenn
eine Methode einen Async-Generator zurückgibt und der Aufrufer entfernt ist, umschließt
der Service-Stub den Generator mit einem `NetronWritableStream` und leitet
ihn weiter (`stream.pipeFrom(generator)`), wobei eine `StreamReference` über die Leitung
zurückgegeben wird (der `isAsyncGenerator`-Zweig von `ServiceStub.call`). Der empfangende Peer baut
die Gegenseite als `NetronReadableStream` wieder auf (`TYPE_STREAM` in `RemotePeer.handlePacket`).

Die Stream-Primitive basieren auf dem **`readable-stream`-Paket**
(der Userland-Implementierung von Node.js-Streams), nicht auf der WHATWG Web
Streams API und nicht auf nativen Async-Iterables: `NetronReadableStream
extends Readable` und `NetronWritableStream extends Writable`, beide im
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` exportiert zudem
den Guard `isNetronStream(value)`). Da der empfangene Stream ein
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
(aus derselben Methode); bei anderen (Nicht-`TitanError`-)Iterationsfehlern werden
die bis dahin gesammelten Teilergebnisse zurückgegeben, anstatt die gesamte
Anfrage fehlschlagen zu lassen. Über HTTP erhalten Sie also einen begrenzten Batch und keinen Live-Stream — verwenden Sie
für echtes Streaming WS/TCP/Unix oder paginieren Sie.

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

Die Methode ist ein Async-Generator (`async *`). Jedes `yield` wird zu einem
Wert, der an den Client gesendet wird.

## Einen Stream konsumieren {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Die `for await`-Schleife läuft, solange der Server Werte per `yield` liefert. Wenn
der Generator des Servers zurückkehrt, endet die Schleife. Wenn der Server eine Ausnahme wirft,
wirft auch die Schleife.

## Backpressure {#backpressure}

Backpressure (Rückstau) ist real. Der Producer ist in einen `NetronWritableStream` verpackt,
der die standardmäßige `write()` → `await once('drain')`-Schleife nutzt; da
`sendPacket` auch bei Stream-Paketen auf den Socket-Send-Callback wartet
(behoben in T#43), spürt der Producer echte Socket-Überlastung und der
`async *`-Generator pausiert effektiv bei `yield`.

Es *gibt* jedoch begrenzte Puffer: Die Reorder- und
Paused-Reader-Warteschlange auf der Leseseite ist **sowohl** durch `10,000` Pakete (`MAX_BUFFER_SIZE`)
**als auch** durch `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`) begrenzt. Wird eines der beiden Limits überschritten, wird **der Stream**
mit einem Backpressure-Fehler **zerstört**; das Leeren wird in `_read()` fortgesetzt,
sobald wieder Nachfrage vom Reader besteht. Doppelte oder erneut übertragene Pakete werden ignoriert,
ohne Fristen zurückzusetzen, und ungültige Indizes, `null`-Payloads bei nicht-finalen Paketen oder
inkonsistente Terminierungen werden abgelehnt. `streamTimeout` wird bei
fehlenden Frame-Lücken auch für Streams mit `isLive: true` durchgesetzt (zusammenhängende Live-Streams können
weiterhin unbegrenzt im Leerlauf bleiben, und spätere Pakete können eine frühere Frist für einen fehlenden Frame
nicht verlängern). `close()` und `forceClose()` zerstören den Stream mit einem `streamClosed`-Fehler,
falls noch Frames fehlen oder nicht zugestellt wurden, und `StreamReference.to` verwendet
einen vorhandenen Eager-Receiver wieder, wenn Chunks vor dem RPC-Ergebnis eintreffen. Zudem gibt es
Obergrenzen für die Anzahl der Streams pro Peer, sodass ein Überlauf ein behandelter Fehlerfall ist und keine Unmöglichkeit.

Das bedeutet, dass ein langsamer Client einen schnellen Producer ausbremsen kann. Wenn Sie ein
producer-seitiges Leeren benötigen (zum Beispiel, wenn der Producer eine Warteschlange ist, die
überlaufen würde), implementieren Sie eine explizite Drop-or-Disconnect-Logik:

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

Der Abbruch erfolgt **auf der Leitung nur in eine Richtung**, und die Richtung
ist entscheidend.

Die Richtung **Producer → Consumer** ist verdrahtet. Sowohl `NetronReadableStreamOptions`
als auch `NetronWritableStreamOptions` akzeptieren ein optionales `signal?: AbortSignal`
(und werfen einen Fehler, wenn es bereits abgebrochen wurde). Wenn der `NetronWritableStream` des Servers regulär endet
(`end()`), sendet er einen abschließenden End-of-Stream-Chunk; wird er per `destroy()` beendet oder
abgebrochen, sendet er ein explizites `TYPE_STREAM_CLOSE`-Paket
(`NetronWritableStream.finalizing`), und `pipeFrom` bricht blockierte
`iterator.next()`- und `'drain'`-Wartevorgänge sofort ab — durch Aufruf von `source.destroy()`
oder `iterator.return()`, ohne den Abbau durch eine blockierte Quelle zu verzögern —, während der
Readable des Consumers zwangsweise geschlossen wird (`TYPE_STREAM_CLOSE` in
`RemotePeer.handlePacket` → `stream.forceClose(reason)`). Beide Vorgänge schließen sich gegenseitig
aus — ein ordnungsgemäßes Ende verwendet den EOS-Chunk, ein `destroy` verwendet das Close-Paket
(der Guard `finalizing` in `writable-stream.ts` verhindert, dass beide gesendet werden).

Die Richtung **Consumer → Producer** ist *nicht* verdrahtet. Der empfangene
Stream ist ein `NetronReadableStream`, und sein `destroy()`
(`NetronReadableStream.destroy`) baut ihn nur lokal ab — es
sendet **kein** Paket zurück an den Producer. Es gibt keinen Codepfad, über den ein
abgebrochener/zerstörter Readable den Writable auf der Gegenseite benachrichtigt. Ein sauberes
clientseitiges `break` aus der `for await`-Schleife signalisiert dem
Server also **nichts**: Der Generator wird weiter abgerufen, bis der nächste
`sendStreamChunk`-Schreibvorgang gegen den toten Socket fehlschlägt (oder die
Verbindung abbricht), woraufhin `pipeFrom` den Fehler abfängt und
den Writable zerstört. Verlassen Sie sich nicht auf einen sofortigen serverseitigen Abbau durch ein
clientseitiges `break` — betrachten Sie den Abbau als verzögert, ausgelöst durch den fehlgeschlagenen
Schreibvorgang, nicht als unmittelbar.

Da sich der Generator jedoch *tatsächlich* abwickelt, sobald die Schreibseite fehlschlägt (oder die
Verbindung abbricht), geben Sie Ressourcen immer in einem `finally`-Block frei:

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

Für einen deterministischen Abbruch stellen Sie dem Client eine explizite
„unsubscribe“/„stop“-Methode auf dem Service zur Verfügung, anstatt sich auf den
Iterator-Abbau zu verlassen.

## Wiederverbindung {#reconnection}

WebSocket stellt die Verbindung automatisch wieder her (über den Client konfigurierbar). Bei einer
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

Der Client übergibt die zuletzt gesehene ID, um fortzusetzen:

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

Es gibt keinen syntaktischen Zucker für eine einzelne *Duplex*-Methode — eine Methode gibt keinen einzelnen
Zwei-Wege-Kanal zurück. Die Bausteine für Vollduplex sind jedoch vorhanden: Ein
`NetronWritableStream` streamt **Client → Server**, und ein Stream
(Readable oder Writable) kann **als Methodenargument übergeben werden** —
Netron serialisiert ihn als Stream-Referenz und baut auf der Gegenseite wieder einen Live-Stream auf.

Für Vollduplex-Protokolle (kollaboratives Bearbeiten, Mehrspieler-Spiele)
kombinieren Sie daher unidirektionale Streams: Geben Sie einen Server→Client-Stream
zurück und/oder übergeben Sie einen Client→Server-Stream als Argument.

## Leistung {#performance}

Jeder Stream verfügt über:

- Eine persistente Verbindung (WS / TCP / Unix).
- Eine Nachrichten-Korrelations-ID pro Stream.
- Einen Async-Iterator auf jeder Seite.

Die Kosten pro `yield` entsprechen denen eines unären Aufrufs — msgpack-Codierung +
Schreibvorgang. Der Durchsatz wird durch den Transport begrenzt.

## Anti-Patterns {#anti-patterns}

- **Einen Stream trivialer Werte zurückgeben.** Ein Stream aus Strings mit
  jeweils einem Wert pro `yield` ist verschwenderisch — der Overhead pro Nachricht übersteigt
  die Nutzlast. Fassen Sie Werte nach Möglichkeit in Arrays zusammen.
- **Kein `finally` zur Ressourcenfreigabe.** Jeder Stream muss bei
  einem Abbruch aufräumen. Wird dies vergessen, entstehen Speicher- oder Ressourcenlecks, die sich über
  Wiederverbindungen hinweg summieren.
- **Unbegrenzte Puffer.** Puffern Sie keine Werte ohne Backpressure.
  Liefern Sie Werte direkt per `yield` aus dem Quell-Iterator und lassen Sie den Transport
  die Backpressure anwenden.
- **Streaming, wo Polling ausreichen würde.** Ein Stream, der
  alle 30 Sekunden einen Wert liefert, ist im Grunde nur Polling mit zusätzlichem Zustand. Verwenden Sie stattdessen eine unäre
  Methode, die über einen Timer aufgerufen wird.
