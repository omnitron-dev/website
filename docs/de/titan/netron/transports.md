---
sidebar_position: 2
id: "de/titan/netron/transports"
slug: "/de/docs/titan/netron/transports"
title: "Transporte"
description: "HTTP, WebSocket, TCP, Unix — wie Sie den passenden Transport wählen und konfigurieren."
locale: "de"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# Transporte {#transports}

Ein Transport ist das Wire-Protokoll, das Netron spricht. Vier Transporte sind integriert; jeder davon ist Opt-in. Dieselbe `@Service`-Klasse ist über jeden von Ihnen gebundenen Transport erreichbar — mit derselben Aufrufkonvention, Aufrufautorisierung und Fehlerabbildung (HTTP führt zusätzlich `MiddlewarePipeline` aus).

## Die vier Transporte {#the-four-transports}

| Transport  | Am besten geeignet für                                       | Latenz         | Durchsatz      | Streaming |
| ---------- | ------------------------------------------------------------ | -------------- | -------------- | --------- |
| HTTP       | Browser, REST-Integrationen, Reverse-Proxy-Umgebungen        | Mittel         | Niedrig–mittel | Nein      |
| WebSocket  | Browser-Subscriptions, persistente Client-Sessions           | Niedrig        | Hoch           | Ja        |
| TCP        | Service-zu-Service innerhalb eines Clusters                  | Am niedrigsten | Am höchsten    | Ja        |
| Unix       | Sidecars, CLI ↔ Daemon, lokale IPC mit geringem Overhead     | Am niedrigsten | Am höchsten    | Ja        |

## Transporte konfigurieren {#configuring-transports}

Registrieren Sie Transporte auf der `Netron`-Instanz der Anwendung **vor dem Start**. `registerTransportServer` speichert eine Server-Konfiguration; `app.start()` startet die registrierten Listener:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` erwartet einen Transport-Schlüssel, ein Server-Label und ein `options`-Objekt (`{ host?, port?, path?, … }`). Nur die von Ihnen gestarteten Transporte werden gebunden. Ein uneingeschränkt veröffentlichter Service ist über jeden gebundenen Transport erreichbar. Schränken Sie seine Remote-Oberfläche bei der Service- oder Member-Deklaration ein:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Die effektive Oberfläche ist die Schnittmenge aus Service- und Member-Einschränkungen. Das Weglassen von `transports` fügt keine Einschränkung hinzu; `[]` verweigert alle Remote-Transporte. `ws` wird zu `websocket` normalisiert. Benutzerdefinierte Transporte verwenden den `name` ihrer Implementierung, nicht ein Listener-Label. Ungültige Deklarationen schlagen während der Veröffentlichung fehl. Einschränkungen starten keine Listener und ersetzen weder Authentifizierung noch Berechtigungen.

Der Server bestimmt den Ingress-Transport. Ein Request-Header oder RPC-Argument kann keine andere Transport-Identität auswählen. HTTP-Aufrufe und -Batches, persistente Methodenaufrufe und Property-Operationen erzwingen alle dieselbe Grenze. Discovery, OpenAPI und zurückgegebene verschachtelte Service-Interfaces zeigen die entsprechende Oberfläche; der Aufruf eines bekannten Service-Namens oder einer Definition-ID umgeht sie nicht. Vertrauenswürdige In-Process-Aufrufe bleiben lokale Operationen.

Wenn die Interface-Discovery durch eine Transport-Einschränkung verweigert wird, erhält der Client dieselbe Service-nicht-gefunden-Antwort wie bei einem unbekannten Service. Der Server protokolliert eine Warnung mit dem angeforderten Service, der Peer-ID und dem tatsächlichen Ingress-Transport, sodass Betreiber eine verweigerte Route von einer fehlenden Veröffentlichung unterscheiden können, ohne dem Aufrufer einen privaten Service offenzulegen.

Weitergeleitete Definitionen enthalten optionale Transport-Einschränkungen. Ein Gateway kann sie nicht erweitern; Definitionen älterer Publisher ohne diese Felder bleiben hinsichtlich des Transports uneingeschränkt. Remote-Weiterleitung erfordert außerdem eine explizite [Gateway-ACL](./authentication.md#forwarding-through-a-gateway).

## Wann Sie welchen Transport wählen sollten {#when-to-choose-what}

### HTTP {#http}

Wählen Sie HTTP, wenn:

- Browser Ihren Service direkt aufrufen. (Verwenden Sie WebSocket nur, wenn Sie Streaming oder langlebige Sessions benötigen.)
- Ein Reverse Proxy zwischen Client und Server steht (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 passiert diese ohne besondere Konfiguration.
- Sie Endpunkte wünschen, die sich mit curl debuggen lassen.

Kosten: HTTP-Framing-Overhead pro Aufruf (~50–200 µs). Vernachlässigbar bei menschlich ausgelöstem Datenverkehr; erheblich bei Service-zu-Service-Hot-Paths. Unter Node.js bindet `HttpNativeServer` einen `AbortController` an `res.once('close', ...)` (und rechnet den Rate-Limiter mit Status `499` ab, falls der Client die Verbindung während des Lesens des Bodys trennt), verwendet `Request`-Instanzen ohne Body ohne Klonen wieder und schreibt kleine HTTP-`200`-`application/json`-`/netron/invoke`-Antworten (`<= 4096` Zeichen, ohne `content-encoding`) direkt mit Backpressure-Draining in `ServerResponse`, anstatt sie in einen Web-`ReadableStream` zu verpacken.

### WebSocket {#websocket}

Wählen Sie WebSocket, wenn:

- Sie Server-Push benötigen (Subscriptions, langlebige Events).
- Sie persistente Sessions benötigen (einmaliges Auth-Setup pro Verbindung, wiederverwendet über viele Aufrufe hinweg).
- Sie einen geringen Overhead pro Aufruf aus dem Browser heraus wünschen.

Kosten: Verbindungszustand auf dem Server. WebSocket ist zustandsbehaftet; es gilt ein Verbindungslimit pro Pod.

### TCP {#tcp}

Wählen Sie TCP, wenn:

- Server-zu-Server innerhalb eines Clusters, hinter einem privaten Netzwerk, kommunizieren.
- Sie die geringstmögliche Latenz benötigen.
- Sie keinen Reverse Proxy benötigen (TCP passiert die meisten reinen HTTP-Proxys nicht).

Kosten: eine persistente TCP-Verbindung pro Peer-Paar. RPC-Aufrufe werden auf dieser Verbindung gemultiplext; ein zusätzlicher Connection-Pool ist nicht erforderlich.

### Unix-Sockets {#unix-sockets}

Wählen Sie Unix, wenn:

- Zwei Prozesse auf demselben Host kommunizieren müssen (Sidecar-Pattern, CLI ↔ Daemon).
- Sie eine Zugriffskontrolle auf Betriebssystemebene über Dateisystemberechtigungen wünschen.
- Sie keinerlei TCP/TLS-Overhead wünschen.

Einschränkung: nur auf demselben Host. Die Omnitron-CLI nutzt Unix-Sockets, um mit lokalen Supervisoren zu kommunizieren.

## Transport-Optionen — allgemein {#transport-options--common}

Alle Transporte erweitern eine gemeinsame `TransportOptions`-Basis (`netron/transport/types.ts`). Die am häufigsten verwendeten Felder:

| Option              | Standard               | Wirkung                                         |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Wo gelauscht wird (über die Server-`options` festgelegt) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Zu bindendes Interface        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Harte Obergrenze für ein eingehendes Paket, vor dem Dekodieren geprüft |
| `connectTimeout`    | `10_000`               | Frist für den Transport-Aufbau und den Peer-Greeting-Austausch, auf Client und Server |
| `requestTimeout`    | `5_000` (Basis); `30_000` bei `HttpNativeServer` (`0` deaktiviert) | Timeout pro Request |
| `streamTimeout`     | `60_000` (in `NetronOptions`) | Timeout für inaktive Streams (`NetronReadableStream` liest `NetronOptions.streamTimeout`, nicht die transportspezifischen `TransportOptions`) |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive-Konfigurationsobjekt     |
| `compression`       | `false`                | Nachrichtenkomprimierung aktivieren             |

Transportspezifische Optionen bauen darauf auf:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle deaktivieren), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (z. B. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Es gibt **keine** einheitliche Option `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — diese Namen existieren nicht; verwenden Sie die oben genannten echten Optionen.

## Ein Request-Budget zwischen HTTP und WebSocket teilen {#share-a-request-budget-across-http-and-websocket}

Erstellen Sie einen Limiter pro Prozess und übergeben Sie dasselbe Objekt an die Listener, die dieselben Clients bedienen. Ein Client-Schlüssel verfügt über ein gemeinsames festes Zeitfenster über beide Transporte hinweg. Der Limiter besitzt außerdem ein festes Zeitfenster für alle Clients zusammen. Jedes Zeitfenster beginnt mit dem ersten akzeptierten Request und wird nach `windowMs` zurückgesetzt.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP reserviert eine Einheit, bevor der Body gelesen wird. Ein Batch aus N Aufrufen benötigt weitere N−1 Einheiten, bevor der erste Handler ausgeführt wird. Überschreitet der Batch das verbleibende Kontingent, zählt der eingehende Request trotzdem und es wird kein Handler ausgeführt. Das Öffnen eines WebSockets und das Starten eines Aufrufs oder Tasks verbrauchen jeweils eine Einheit. Antworten auf bereits laufende Requests können noch abgeschlossen werden, wenn das Zeitfenster voll ist.

Der Standardschlüssel ist die Remote-Socket-Adresse. Aktivieren Sie `trustProxy` nur bei einem Listener, der ausschließlich über einen vertrauenswürdigen Proxy erreichbar ist, welcher die Forwarding-Header bei regulären Requests und Upgrades überschreibt. Ein erschöpfter HTTP-Request oder ein erschöpftes Upgrade erhält `429` und `Retry-After` in Sekunden (was `HttpClient` in `retryAfterMs` parst, ohne einen zweiten Versand auszulösen; die gemeinsame Standard-Policy von `RetryManager` erfordert `idempotent: true`, bevor HTTP `429` automatisch wiederholt wird, da ein Handler `429` auch nach dem Festschreiben eines Schreibvorgangs zurückgeben kann). Wenn sowohl das Pro-Client-Zeitfenster als auch das globale Zeitfenster gleichzeitig erschöpft sind, zählt der Limiter die Ablehnung einmal unter `clientRefusals`, ohne eines der beiden Budgets zu belasten, meldet `limit: maxRequests` und berechnet `resetAt = Math.max(client.resetAt, global.resetAt)`, sodass `retryAfter` beide Zeitfenster abdeckt.

Rufen Sie `requestLimiter.getStats()` auf, um die Live-Zulassungssummen unter `totals` einzusehen: `{ admitted, refunded, clientRefusals, globalRefusals }` (gezählt werden zugelassene/erstattete Kosteneinheiten sowie Ablehnungen seit der Erstellung oder dem letzten `destroy()`, das alle vier Zähler auf `0` zurücksetzt). Auf einem bestehenden WebSocket erhält der Aufrufer einen Netron-Rate-Limit-Fehler. Ein Stream, der seinen nächsten Frame nicht zustellen kann, oder ein Peer, der weiter sendet, während seine Ablehnung noch aussteht, schließt mit dem WebSocket-Code 1013. Behandeln Sie dieses Schließen mit einem begrenzten Reconnect-Backoff. Ein Schlüssel in der optionalen `whitelist` umgeht beide Obergrenzen. Getrennte Daemon-Prozesse führen unabhängige Zeitfenster. Die Methodenautorisierung gilt auch nach der Transport-Zulassung weiterhin.

## Verbindungslimits und Lebenszyklus {#connection-limits-and-lifecycle}

`Netron` erzwingt `maxTotalConnections` (Standardwert **100**) und
`maxConnectionsPerPeer` (Standardwert **10**) über einen einzigen Connection Manager. Ausstehende
eingehende Greetings belegen ebenfalls Kapazität. Ausgehende HTTP-Peer-Handles zählen mit;
eingehende HTTP-Requests nutzen die jeweiligen Limits ihrer Transport-Middleware. Konfigurieren Sie die Limits
anhand der gemessenen Spitzenparallelität, bevor Sie ein älteres Build aktualisieren, in dem diese
Einstellungen lediglich eine Warnung ausgegeben haben.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` meldet die tatsächlichen Verbindungen, die Anzahl pro Peer
sowie die gesamten Transport-Bytes. Slots werden beim Trennen der Verbindung, bei einem abgelehnten Handshake
und beim Herunterfahren freigegeben – einschließlich Clients, die niemals einen lauschenden Server starten.

Eine Peer-ID ist eine Routing-Identität, **keine Authentifizierung**. Eingehende Greetings können
eine bereits verbundene Identität nicht ersetzen. Verwenden Sie für jeden gleichzeitig authentifizierten
Principal eine eigene `Netron`-Instanz; trennen Sie die alte Verbindung, bevor Sie deren Identität
auf demselben Server wiederverwenden. IDs sind auf 256 Zeichen ohne
Leer- oder Steuerzeichen begrenzt. Ein Greeting muss in 4096 Bytes passen und innerhalb von
`connectTimeout` abgeschlossen sein.

Netron übernimmt den Reconnect zusammen mit dem Peer-Handshake. Der Reconnect des Roh-Transports
ist für eigene Sockets deaktiviert, um konkurrierende Wiederherstellungsschleifen zu verhindern. Das Stoppen von
Netron bricht ausstehende Handshakes und Reconnects ab; verspätete Ergebnisse werden geschlossen.

Der Start ist nur dann erfolgreich, wenn jeder konfigurierte Server-Transport verfügbar ist und
gestartet wurde. Schlägt ein Listener fehl, wartet Netron darauf, dass sich die übrigen Factories abschließen,
und schließt anschließend alle erstellten Listener und Verbindungen über denselben Bereinigungspfad
wie `stop()`. Eine verspätete Factory kann nach einem fehlgeschlagenen Start keinen Socket zurücklassen.
Die WebSocket-Bereitschaft wartet auf den nativen Listener, einschließlich Host-Auflösung und
eines externen HTTP-Servers. Bind-Fehler lassen den Start fehlschlagen, anstatt einen bereiten
Adapter zurückzugeben. Port `0` – in den Optionen oder in einer `ws://host:0`-Adresse – fragt beim Betriebssystem
einen freien Port an; er wählt niemals den Protokoll-Standardport.
Ein gleichzeitiges `stop()` schließt sich diesem Lebenszyklus an; ein neues `start()` oder `connect()` wird
abgewiesen, während die Bereinigung läuft. Die Konfiguration bleibt für einen erneuten Versuch erhalten.

Ein Fehler beim Schließen wird gemeldet und nicht als sauberer Stopp behandelt. Andere Ressourcen
werden dennoch freigegeben; fehlgeschlagene Listener bleiben registriert, sodass `stop()` erneut versucht werden kann.
`start()` kann über einem Listener, der von einer unvollständigen Bereinigung zurückgeblieben ist, keine Bereitschaft melden.
Prüfen Sie vor einem erneuten Versuch den ursprünglichen Startfehler sowie etwaige Bereinigungsfehler.

Persistente RPC-Verbindungen bleiben bis zur Trennung geleast. Optionen für Pool-Größe, Idle-Bereinigung
und Pool-Heartbeat gelten für nicht geleaste Reserveverbindungen, die direkt
über `connectionManager` verwaltet werden; sie erstellen weder zusätzliche RPC-Sockets noch verdrängen sie
einen ansonsten inaktiven persistenten Peer. `ConnectionManager` bricht veraltete Health-Probes
bei Checkout, Acquire, Fehler oder Schließen ab, serialisiert Transport-Schließungen (und wartet
in `stop()` auf bereits schließende Verbindungen), prüft Idle-Kandidaten nach
`connection:idle` erneut und isoliert Listener-Ausnahmen. `BaseConnection` übergibt ein
dekodiertes Binärpaket direkt ohne erneutes Encoding an einen alleinigen `BinaryTransportAdapter` → `RemotePeer`-Listener,
liefert aber weiterhin geordnete `'packet'`- /
`'message'`-Events aus, sobald zusätzliche Listener registriert sind. Die Liveness-Überwachung obliegt dem Transport-Keepalive.

## TLS {#tls}

Die Netron-Transporte bieten derzeit keine integrierte TLS-/`tls`-Option.
Terminieren Sie TLS am Load Balancer, Ingress oder Reverse Proxy
vor dem Prozess – HTTP und WebSocket passieren diese problemlos.
Für TCP zwischen Hosts nutzen Sie ein privates Netzwerk oder einen Tunnel.

Unix-Sockets benötigen keine Transportverschlüsselung; ihre Zugriffskontrolle erfolgt über
Dateisystemberechtigungen.

## Derselbe Service, mehrere Transporte – was ändert sich? {#same-service-multiple-transports--what-changes}

Im Service-Code ändert sich nichts. Dieselbe Dispatch-Logik, dieselbe Aufruf-Autorisierung
und dasselbe Error-Mapping (HTTP führt zusätzlich
`MiddlewarePipeline` aus). Für den Methodenrumpf bleibt der Transport unsichtbar.

Einige Unterschiede auf Client-Seite:

- **Browser** können nur HTTP und WebSocket verwenden.
- **Streaming-Methoden** (mit Rückgabetyp `AsyncIterable<T>`) erfordern WS, TCP
  oder Unix – HTTP unterstützt kein Streaming.
- **Der WS-Verbindungszustand** bleibt über Aufrufe hinweg bestehen. Die ursprüngliche Berechtigung wird
  vor jedem Aufruf neu validiert; Widerruf und Rollenänderungen sind nicht
  auf den Zeitpunkt des Verbindungsaufbaus eingefroren. HTTP authentifiziert pro Request.

## Die Transport-Registry {#the-transport-registry}

Transporte sind erweiterbar (pluggable). **Jede `Netron`-Instanz besitzt ihre eigene
Registry** (`new TransportRegistry()` im Konstruktor), die
`tcp`, `ws`/`websocket` und `unix` automatisch registriert. Sie können eigene Transporte hinzufügen, indem
Sie das Transport-Interface implementieren und sie **an der
Instanz** registrieren:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` wirft `NotFound`, sofern der Name nicht
zuvor registriert wurde; die Reihenfolge der beiden Aufrufe ist daher vorgegeben.

Registrieren Sie benutzerdefinierte Transporte auf jeder Netron-Instanz, die sie bereitstellt. Die Instanz besitzt ihre Transport-Registry.

## Transportverfügbarkeit über Runtimes hinweg {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Eine neue `Netron`-Instanz bringt `tcp`, `ws`/`websocket` und `unix` bereits mit.
**HTTP wird niemals automatisch registriert** – registrieren Sie es an der Instanz, bevor Sie
einen HTTP-Server starten:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Für Browser verwenden Sie [den Netron-Browser-Client](../../frontend/netron/browser.md).

## HTTP-Fehler und Deadlines {#http-failures-and-deadlines}

Titan und der Browser-Client dekodieren HTTP-Fehler über denselben
`netron-protocol`-Vertrag. Numerische, als Dezimalstring kodierte und gemeinsame symbolische Codes
behalten ihre Kategorie auf Peer-, Direktverbindungs- und Per-Request-Hint-Pfaden bei.
Unbekannte Anwendungssymbole verbleiben in `details.errorCode`, wobei der HTTP-Fehlerstatus
als Kategorie dient. Request-, Correlation- und Trace-Header bleiben bei der Dekodierung erhalten.
Eine 401/403-Ablehnung darf nicht in einen internen Fehler oder einen wiederholbaren Ausfall umgewandelt werden.

Eine Request-Deadline deckt sowohl die Response-Header als auch das Lesen des Bodys ab. Auf dem
HTTP-Server ist die effektive Aufruf-Deadline der kleinere positive Wert aus
`requestTimeout` und dem `hints.timeout` des Aufrufers (begrenzt auf `2_147_483_647` ms;
`requestTimeout: 0` deaktiviert die Server-Obergrenze, während positive Caller-Hints weiterhin
gelten). Sequenzielle Batch-Elemente messen ihre Deadline jeweils ab dem Batch-Start und
behalten ihre Reihenfolge bei, während ein abgelaufener Vorgänger abgewickelt wird. Sowohl Fast-Path- als auch
Middleware-Aufrufe stellen `signal` (`AbortSignal`) und `deadline` (lokale
`performance.now()`-Uhr) über `getCurrentInvocationContext()` und
`NetronMiddlewareContext` bereit und prüfen auf Abbrüche rund um Middleware, Handler und
Async-Generator-Yields; unterbrochene Handler bleiben in `finishing` nachverfolgt, sodass
`HttpServer.drain()` auf sie wartet (bis zum Drain-Timeout). Node-Netron-HTTP-Clients
(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) erben automatisch
`signal`/`deadline` des übergeordneten Aufrufs, übertragen über das Netzwerk nur die
verbleibende relative `hints.timeout`-Zeit und erzwingen `redirect: 'error'`
bei `/netron/invoke`-POSTs. Jeder
gleichzeitige Request besitzt seinen eigenen Cancellation-Controller; das Schließen der Verbindung
bricht alle ausstehenden Requests ab. Ein gültiger Request, der über `connection.send()` gesendet wird,
gibt Transportfehler und Remote-Ablehnungen an seinen Aufrufer weiter. Ein Timeout bedeutet,
dass keine Bestätigung empfangen wurde – nicht, dass eine Remote-Mutation rückgängig gemacht wurde.

## Anti-Patterns {#anti-patterns}

- **Standardmäßig alle vier Transporte binden.** Jeder offene Transport
  ist ein Port und eine Angriffsfläche. Binden Sie nur das, was tatsächlich benötigt wird.
- **HTTP für Service-to-Service-Hot-Paths.** Der Framing-Aufwand pro Aufruf
  dominiert. Verwenden Sie innerhalb des Clusters TCP oder WS.
- **WebSocket für kurzlebige Clients.** Ein kurzlebiger Client, der
  sich verbindet, einen einzigen Aufruf tätigt und die Verbindung wieder trennt, zahlt immer wieder
  den Preis für den Verbindungsaufbau. HTTP ist hier einfacher.
- **Die Paket-Obergrenze beim Standardwert von 16 MiB belassen.** Reduzieren Sie
  `maxPacketSize` (und `maxRequestSize` bei HTTP) auf das Maß, das Ihr
  Vertrag tatsächlich benötigt – das schützt vor unbeabsichtigter Memory-Amplification
  bei Transporten mit nicht vertrauenswürdigen Peers.
