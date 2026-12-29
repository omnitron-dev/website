---
sidebar_position: 5
id: "de/titan/netron/streaming"
slug: "/de/docs/titan/netron/streaming"
title: "Datenstreaming"
description: "AsyncIterable-Methoden, Server-Push und Backpressure."
locale: "de"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Datenstreaming {#streaming}

Netron unterstützt Server-Streaming-Methoden. Auf dem Server schreiben Sie einen `async *`-Generator (oder geben direkt einen `NetronReadableStream` zurück). Wenn eine Methode einen Async-Generator zurückgibt und der Aufrufer entfernt (remote) ist, verpackt der Service-Stub den Generator in einen `NetronWritableStream`, leitet ihn weiter (`stream.pipeFrom(generator)`) und gibt eine `StreamReference` über die Leitung zurück (der `isAsyncGenerator`-Zweig von `ServiceStub.call`). Der empfangende Peer baut die andere Hälfte als `NetronReadableStream` wieder auf (`TYPE_STREAM` in `RemotePeer.handlePacket`).

Die Stream-Primitive basieren auf dem **`readable-stream`-Paket** (der Userland-Implementierung der Node.js-Streams), nicht auf der WHATWG Web Streams API und nicht auf nativen Async-Iterables: `NetronReadableStream extends Readable` und `NetronWritableStream extends Writable`, beide im `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` exportiert außerdem den Guard `isNetronStream(value)`). Da der empfangene Stream ein `Readable` ist, können Sie ihn entweder über Stream-Events (`.on('data')` / `.on('end')`) oder mit `for await` konsumieren — ein `Readable` ist async-iterierbar. Die folgenden Beispiele verwenden der Kürze halber `for await`.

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

Streaming erfordert einen WebSocket-, TCP- oder Unix-Transport. Der HTTP-Transport öffnet keinen Streaming-Kanal — stattdessen **sammelt er einen `async *`-Generator in einem Array**, bevor er die Antwort sendet (`collectAsyncGeneratorValues` in `netron/transport/http/server.ts`). Das Sammeln ist durch `maxAsyncGeneratorItems` begrenzt (eine Server-Option, Standardwert `10000`, die Konstante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Überschreitet der Generator dieses Limit, wirft der Server einen `TitanError` mit dem Code `PAYLOAD_TOO_LARGE` (aus derselben Methode); andere (nicht-`TitanError`-)Iterationsfehler geben die bis dahin gesammelten Teilergebnisse zurück, anstatt die gesamte Anfrage fehlschlagen zu lassen. Über HTTP erhalten Sie also einen begrenzten Batch und keinen Live-Stream — verwenden Sie für echtes Streaming WS/TCP/Unix oder nutzen Sie Paginierung.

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

Die Methode ist ein Async-Generator (`async *`). Jedes `yield` wird zu einem Wert, der an den Client gesendet wird.

## Einen Stream konsumieren {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Die `for await`-Schleife läuft so lange, wie der Server Werte liefert. Wenn der Generator des Servers regulär zurückkehrt, endet die Schleife. Wenn der Server einen Fehler wirft, wirft auch die Schleife.

## Backpressure {#backpressure}

Backpressure ist real. Der Producer wird in einen `NetronWritableStream` verpackt, der die standardmäßige `write()` → `await once('drain')`-Schleife verwendet. Da `sendPacket` auch bei Stream-Paketen auf den Socket-Send-Callback wartet (behoben in T#43), spürt der Producer echte Socket-Überlastung und der `async *`-Generator pausiert effektiv bei `yield`.

Es *gibt* jedoch begrenzte Puffer: Die lesende Seite führt einen Reorder-Puffer (`MAX_BUFFER_SIZE`, 10 000 Chunks) und **zerstört den Stream** mit einem Backpressure-Fehler, wenn dieser überläuft; außerdem gibt es Limits für die Anzahl der Streams pro Peer. Ein Überlauf ist also ein behandelter Fehlerfall und keine Unmöglichkeit.

Das bedeutet, dass ein langsamer Client einen schnellen Producer ausbremsen kann. Wenn Sie ein Producer-seitiges Draining benötigen (zum Beispiel weil der Producer eine Queue ist, die sonst überläuft), implementieren Sie eine explizite Drop- oder Disconnect-Logik:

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

## Abbruch (Cancellation) {#cancellation}

Der Abbruch ist **über die Leitung unidirektional**, und die Richtung ist entscheidend.

Die Richtung **Producer → Consumer** ist verdrahtet. Wenn der `NetronWritableStream` des Servers regulär beendet wird (`end()`), sendet er einen abschließenden End-of-Stream-Chunk; wird er mittels `destroy()` zerstört, sendet er ein explizites `TYPE_STREAM_CLOSE`-Paket (`NetronWritableStream.finalizing`), und der Readable des Consumers reagiert darauf mit einem erzwungenen Schließen (`TYPE_STREAM_CLOSE` in `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Beides schließt sich gegenseitig aus — ein ordnungsgemäßes Ende verwendet den EOS-Chunk, ein Destroy verwendet das Close-Paket (der `finalizing`-Guard in `writable-stream.ts` verhindert, dass beides gesendet wird).

Die Richtung **Consumer → Producer** ist *nicht* verdrahtet. Der empfangene Stream ist ein `NetronReadableStream`, und sein `destroy()` (`NetronReadableStream.destroy`) baut nur lokal ab — es sendet **kein** Paket zurück an den Producer. Es gibt keinen Codepfad, über den ein abgebrochener/zerstörter Readable den vorgelagerten Writable benachrichtigt. Ein sauberes `break` des Clients aus der `for await`-Schleife signalisiert dem Server also **nichts**: Der Generator wird weiter abgefragt, bis der nächste `sendStreamChunk`-Schreibvorgang gegen den toten Socket fehlschlägt (oder die Verbindung abbricht). Erst dann fängt `pipeFrom` den Fehler ab und zerstört den Writable. Verlassen Sie sich bei einem clientseitigen `break` nicht auf einen sofortigen Abbau auf dem Server — betrachten Sie den Abbau als verzögert (eventual), ausgelöst durch den fehlgeschlagenen Schreibvorgang, nicht als unmittelbar.

Da der Generator sich *tatsächlich* abwickelt, wenn die Schreibseite fehlschlägt (oder die Verbindung abbricht), sollten Sie Ressourcen immer in einem `finally`-Block freigeben:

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

Für einen deterministischen Abbruch sollten Sie dem Client eine explizite „Unsubscribe“- bzw. „Stop“-Methode auf dem Service bereitstellen, statt sich auf den Abbau des Iterators zu verlassen.

## Wiederverbindung (Reconnection) {#reconnection}

WebSocket verbindet sich automatisch neu (über den Client konfigurierbar). Bei einer Wiederverbindung **werden Streams nicht fortgesetzt** — der Client muss sich erneut abonnieren. Dies ist beabsichtigt: Der Server kann nicht wissen, was der Client verpasst hat.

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

Der Client übergibt die zuletzt gesehene ID zur Fortsetzung:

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

Es gibt keinen syntaktischen Zucker für eine einzelne *Duplex*-Methode — eine Methode gibt keinen einzelnen bidirektionalen Kanal zurück. Die Primitive für Vollduplex sind jedoch vorhanden: Ein `NetronWritableStream` streamt **Client → Server**, und ein Stream (Readable oder Writable) kann **als Methodenargument übergeben** werden — Netron serialisiert ihn als Stream-Referenz und baut auf der Gegenseite wieder einen Live-Stream auf.

Für Vollduplex-Protokolle (kollaboratives Bearbeiten, Mehrspieler-Spiele) kombinieren Sie daher unidirektionale Streams: Geben Sie einen Server → Client-Stream zurück und/oder übergeben Sie einen Client → Server-Stream als Argument.

## Performance {#performance}

Jeder Stream verfügt über:

- Eine persistente Verbindung (WS / TCP / Unix).
- Eine stream-spezifische Nachrichten-Korrelations-ID.
- Einen Async-Iterator auf beiden Seiten.

Die Kosten pro Yield entsprechen denen eines unären Aufrufs — msgpack-Kodierung + Schreibvorgang. Der Durchsatz wird durch den Transport begrenzt.

## Anti-Patterns {#anti-patterns}

- **Einen Stream trivialer Werte zurückgeben.** Ein Stream von Strings mit jeweils einem Element pro Yield ist verschwenderisch — der Overhead pro Nachricht übersteigt die Nutzlast. Fassen Sie Werte nach Möglichkeit in Arrays zusammen.
- **Kein `finally` zur Ressourcenfreigabe.** Jeder Stream muss beim Abbruch aufräumen. Wird das vergessen, entstehen Lecks, die sich über Wiederverbindungen hinweg summieren.
- **Unbegrenzte Puffer.** Puffern Sie keine Werte ohne Backpressure. Geben Sie Werte direkt über Yield aus dem Quell-Iterator weiter und überlassen Sie dem Transport die Anwendung von Backpressure.
- **Streaming einsetzen, wo Polling ausreicht.** Ein Stream, der nur alle 30 Sekunden einen Wert liefert, ist lediglich Polling mit mehr Zustand. Verwenden Sie stattdessen eine unäre Methode, die über einen Timer aufgerufen wird.
