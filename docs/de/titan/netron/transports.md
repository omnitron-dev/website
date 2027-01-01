---
sidebar_position: 2
id: "de/titan/netron/transports"
slug: "/de/docs/titan/netron/transports"
title: "Transporte"
description: "HTTP, WebSocket, TCP, Unix — wie Sie den passenden Transport wählen und konfigurieren."
locale: "de"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# Transporte {#transports}

Ein Transport ist das Wire-Protokoll, das Netron spricht. Vier sind integriert;
jeder davon ist Opt-in. Dieselbe `@Service`-Klasse ist über jeden
Transport erreichbar, den Sie binden – mit derselben Aufrufkonvention und demselben
Middleware-Stack.

## Die vier Transporte {#the-four-transports}

| Transport  | Am besten geeignet für                                | Latenz     | Durchsatz      | Streaming |
| ---------- | ----------------------------------------------------- | ---------- | -------------- | --------- |
| HTTP       | Browser, REST-Integrationen, Reverse-Proxy-Umgebungen | Mittel     | Niedrig–mittel | Nein      |
| WebSocket  | Browser-Subscriptions, persistente Client-Sessions    | Niedrig    | Hoch           | Ja        |
| TCP        | Service-to-Service innerhalb eines Clusters           | Niedrigste | Höchster       | Ja        |
| Unix       | Sidecars, CLI ↔ Daemon, lokale IPC mit geringem Overhead | Niedrigste | Höchster    | Ja        |

## Transporte konfigurieren {#configuring-transports}

Registrieren Sie Transporte auf der `Netron`-Instanz der Anwendung **vor
dem Start**. `registerTransportServer` speichert eine Serverkonfiguration;
`app.start()` startet die registrierten Listener:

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

`registerTransportServer(name, { name, options })` erwartet einen
Transport-Schlüssel, ein Server-Label und ein `options`-Objekt (`{ host?, port?, path?, … }`).
Nur die Transporte, die Sie starten, werden gebunden. Ein uneingeschränkt veröffentlichter
Service ist über jeden gebundenen Transport erreichbar. Schränken Sie dessen Remote-Oberfläche
bei der Service- oder Member-Deklaration ein:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Die effektive Oberfläche ist die Schnittmenge der Service- und Member-Einschränkungen.
Das Weglassen von `transports` fügt keine Einschränkung hinzu; `[]` verweigert alle Remote-Transporte.
`ws` wird zu `websocket` normalisiert. Benutzerdefinierte Transporte verwenden den
`name` ihrer Implementierung, nicht ein Listener-Label. Ungültige Deklarationen schlagen bei der Veröffentlichung fehl.
Einschränkungen starten keine Listener und ersetzen weder Authentifizierung noch Berechtigungen.

Der Server bestimmt den Ingress-Transport. Ein Request-Header oder RPC-Argument
kann keine andere Transportidentität auswählen. HTTP-Aufrufe und Batches, persistente
Methodenaufrufe und Property-Operationen erzwingen alle dieselbe Grenze. Discovery,
OpenAPI und zurückgegebene verschachtelte Service-Interfaces zeigen die entsprechende Oberfläche;
der Aufruf eines bekannten Servicenamens oder einer Definition-ID umgeht sie nicht. Vertrauenswürdige
In-Process-Aufrufe bleiben lokale Operationen.

Wird Interface-Discovery durch eine Transporteinschränkung verweigert, erhält der Client
dieselbe Service-nicht-gefunden-Antwort wie bei einem unbekannten Service. Der Server protokolliert
eine Warnung mit dem angeforderten Service, der Peer-ID und dem tatsächlichen Ingress-Transport, sodass
Betreiber eine verweigerte Route von einer fehlenden Veröffentlichung unterscheiden können, ohne
dem Aufrufer einen privaten Service offenzulegen.

Weitergeleitete Definitionen tragen optionale Transporteinschränkungen. Ein Gateway kann
sie nicht ausweiten; Definitionen von älteren Publishern ohne diese Felder bleiben
nach Transport uneingeschränkt. Remote-Forwarding erfordert außerdem eine explizite
[Gateway-ACL](./authentication.md#forwarding-through-a-gateway).

## Wann Sie welchen Transport wählen sollten {#when-to-choose-what}

### HTTP {#http}

Wählen Sie HTTP, wenn:

- Browser Ihren Service direkt aufrufen. (Verwenden Sie WebSocket nur, wenn Sie
  Streaming oder langlebige Sessions benötigen.)
- Ein Reverse-Proxy zwischen Client und Server steht (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 durchquert diese ohne spezielle
  Konfiguration.
- Sie Endpunkte möchten, die sich mit curl debuggen lassen.

Kosten: HTTP-Framing-Overhead pro Aufruf (~50–200 µs). Vernachlässigbar für
benutzergesteuerten Traffic; signifikant für Service-to-Service-Hot-Paths. Unter Node.js
bindet `HttpNativeServer` einen `AbortController` an `res.once('close', ...)`
(wodurch der Rate-Limiter mit Status `499` abgeschlossen wird, wenn der Client die Verbindung
während des Lesens des Bodys trennt), verwendet `Request`-Instanzen ohne Body ohne Klonen wieder und
schreibt kleine HTTP-`200`-`application/json`-`/netron/invoke`-Antworten
(`<= 4096` Zeichen, ohne `content-encoding`) direkt in
`ServerResponse` mit Backpressure-Draining, anstatt sie in einen Web-`ReadableStream` zu verpacken.

### WebSocket {#websocket}

Wählen Sie WebSocket, wenn:

- Sie Server-Push benötigen (Subscriptions, langlebige Events).
- Sie persistente Sessions benötigen (Auth-Einrichtung einmal pro Verbindung,
  wiederverwendet über viele Aufrufe hinweg).
- Sie niedrigen Overhead pro Aufruf aus einem Browser heraus wünschen.

Kosten: Verbindungszustand auf dem Server. WebSocket ist zustandsbehaftet; es
gilt ein Verbindungslimit pro Pod.

### TCP {#tcp}

Wählen Sie TCP, wenn:

- Server-to-Server innerhalb eines Clusters, hinter einem privaten Netzwerk.
- Sie die niedrigstmögliche Latenz benötigen.
- Sie keinen Reverse-Proxy benötigen (TCP durchquert die meisten reinen HTTP-Proxys
  nicht).

Kosten: eine persistente TCP-Verbindung pro Peer-Paar. RPC-Aufrufe werden über
diese Verbindung gemultiplext; ein zusätzlicher Verbindungspool ist nicht erforderlich.

### Unix-Sockets {#unix-sockets}

Wählen Sie Unix, wenn:

- Zwei Prozesse auf demselben Host kommunizieren müssen (Sidecar-Pattern,
  CLI ↔ Daemon).
- Sie Zugriffskontrolle auf OS-Ebene über Dateisystemberechtigungen wünschen.
- Sie null TCP/TLS-Overhead wünschen.

Einschränkung: nur auf demselben Host. Die Omnitron-CLI nutzt Unix-Sockets, um
mit lokalen Supervisors zu kommunizieren.

## Transportoptionen — allgemein {#transport-options--common}

Alle Transporte erweitern eine gemeinsame `TransportOptions`-Basis
(`netron/transport/types.ts`). Die am häufigsten verwendeten Felder:

| Option              | Standard               | Wirkung                                         |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Wo gelauscht wird (über die Server-`options` gesetzt) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Zu bindendes Interface        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Harte Obergrenze für ein eingehendes Paket, vor dem Dekodieren geprüft |
| `connectTimeout`    | `10_000`               | Frist für Transportaufbau und Peer-Greeting, auf Client und Server |
| `requestTimeout`    | `5_000` (Basis); `30_000` auf `HttpNativeServer` (`0` deaktiviert) | Timeout pro Request |
| `streamTimeout`     | `30_000`               | Timeout für inaktive Streams                    |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive-Konfigurationsobjekt     |
| `compression`       | `false`                | Nachrichtenkomprimierung aktivieren             |

Transportspezifische Optionen bauen darauf auf:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle deaktivieren), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (z. B. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

Es gibt **keine** vereinheitlichte Option `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — diese Namen existieren nicht; verwenden Sie die
tatsächlichen Namen oben.

## Ein Request-Budget über HTTP und WebSocket teilen {#share-a-request-budget-across-http-and-websocket}

Erstellen Sie einen Limiter pro Prozess und übergeben Sie dasselbe Objekt an die Listener, die dieselben Clients bedienen. Ein Client-Key hat ein festes Zeitfenster über beide Transporte hinweg. Der Limiter hat außerdem ein festes Zeitfenster für alle Clients. Jedes Zeitfenster beginnt mit dem ersten akzeptierten Request und wird nach `windowMs` zurückgesetzt.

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

HTTP reserviert eine Einheit vor dem Lesen des Bodys. Ein Batch aus N Aufrufen benötigt weitere N−1 Einheiten, bevor der erste Handler ausgeführt wird. Überschreitet der Batch das verbleibende Kontingent, zählt der Ingress-Request dennoch mit und kein Handler wird ausgeführt. Das Öffnen eines WebSockets und das Initiieren eines Aufrufs oder Tasks verbrauchen jeweils eine Einheit. Antworten auf bereits laufende Requests können abgeschlossen werden, wenn das Zeitfenster voll ist.

Der Standard-Key ist die Remote-Socket-Adresse. Aktivieren Sie `trustProxy` nur auf einem Listener, der ausschließlich über einen vertrauenswürdigen Proxy erreichbar ist, der die Weiterleitungs-Header bei regulären Requests und Upgrades überschreibt. Ein erschöpfter HTTP-Request oder ein erschöpftes Upgrade erhält `429` und `Retry-After` in Sekunden (was `HttpClient` in `retryAfterMs` parst, ohne einen zweiten Dispatch auszulösen; die gemeinsame Standardrichtlinie von `RetryManager` erfordert `idempotent: true`, bevor HTTP `429` automatisch wiederholt wird, da ein Handler `429` zurückgeben kann, nachdem ein Schreibvorgang bereits festgeschrieben wurde). Wenn sowohl das Pro-Client-Fenster als auch das globale Fenster gleichzeitig erschöpft sind, zählt der Limiter die Ablehnung einmal unter `clientRefusals`, ohne eines der beiden Budgets zu belasten, meldet `limit: maxRequests` und berechnet `resetAt = Math.max(client.resetAt, global.resetAt)`, sodass `retryAfter` beide Zeitfenster abdeckt.

Rufen Sie `requestLimiter.getStats()` auf, um Live-Zulassungssummen unter `totals` zu prüfen: `{ admitted, refunded, clientRefusals, globalRefusals }` (zählt zugelassene/erstattete Kosteneinheiten sowie Ablehnungen seit Erstellung oder dem letzten `destroy()`, wodurch alle vier Zähler auf `0` zurückgesetzt werden). Auf einem etablierten WebSocket erhält der Aufrufer einen Netron-Rate-Limit-Fehler. Ein Stream, der seinen nächsten Frame nicht zustellen kann, oder ein Peer, der weiter sendet, während seine Ablehnung noch aussteht, schließt mit WebSocket-Code 1013. Behandeln Sie dieses Schließen mit begrenztem Reconnect-Backoff. Ein Key in der optionalen `whitelist` umgeht beide Obergrenzen. Separate Daemon-Prozesse pflegen unabhängige Zeitfenster. Die Methodenautorisierung gilt weiterhin nach der Transportzulassung.

## Verbindungslimits und Lebenszyklus {#connection-limits-and-lifecycle}

`Netron` erzwingt `maxTotalConnections` (Standard **100**) und
`maxConnectionsPerPeer` (Standard **10**) über einen einzigen Connection-Manager. Ausstehende
eingehende Greetings belegen Kapazität. Ausgehende HTTP-Peer-Handles zählen ebenfalls mit;
eingehende HTTP-Requests nutzen die Limits ihrer Transport-Middleware. Konfigurieren Sie die Limits
anhand der gemessenen Spitzenparallelität, bevor Sie ein älteres Build aktualisieren, in dem diese
Einstellungen nur eine Warnung ausgegeben haben.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` meldet tatsächliche Verbindungen, Zählungen pro Peer
und Transport-Byte-Summen. Slots werden beim Trennen der Verbindung, bei abgelehntem Handshake
und beim Herunterfahren freigegeben, einschließlich Clients, die nie einen lauschenden Server starten.

Eine Peer-ID ist eine Routing-Identität, **keine Authentifizierung**. Eingehende Greetings können
keine bereits verbundene Identität ersetzen. Verwenden Sie für jeden gleichzeitig authentifizierten
Principal eine separate `Netron`-Instanz; trennen Sie die alte Verbindung, bevor Sie deren
Identität auf demselben Server wiederverwenden. IDs sind auf 256 Zeichen ohne
Leer- oder Steuerzeichen begrenzt. Ein Greeting muss in 4096 Bytes passen und innerhalb von
`connectTimeout` abgeschlossen sein.

Netron übernimmt den Reconnect zusammen mit dem Peer-Handshake. Der Reconnect auf Ebene des Raw-Transports
ist für Sockets in seinem Besitz deaktiviert, um konkurrierende Wiederherstellungsschleifen zu verhindern. Das Stoppen
von Netron bricht ausstehende Handshakes und Reconnects ab; verspätete Ergebnisse werden geschlossen.

Der Start ist nur erfolgreich, wenn jeder konfigurierte Server-Transport verfügbar ist und
gestartet wurde. Schlägt ein Listener fehl, wartet Netron darauf, dass die anderen Factories abschließen,
und schließt dann alle erstellten Listener und Verbindungen über denselben Bereinigungspfad
wie `stop()`. Eine verspätete Factory kann keinen Socket hinter einem fehlgeschlagenen Start zurücklassen.
Die WebSocket-Bereitschaft wartet auf den nativen Listener, einschließlich Host-Auflösung und
eines externen HTTP-Servers. Bind-Fehler lehnen den Start ab, anstatt einen bereiten
Adapter zurückzugeben. Port `0`, in Optionen oder einer `ws://host:0`-Adresse, fragt das Betriebssystem nach einem freien
Port; er wählt niemals den Protokoll-Standard.
Ein gleichzeitiges `stop()` schließt sich diesem Lebenszyklus an; ein neues `start()` oder `connect()` wird abgewiesen,
während die Bereinigung läuft. Die Konfiguration bleibt für einen erneuten Versuch verfügbar.

Ein Fehler beim Schließen wird gemeldet und nicht als sauberer Stopp behandelt. Andere Ressourcen
werden dennoch freigegeben; fehlgeschlagene Listener bleiben registriert, sodass `stop()` es erneut versuchen kann.
`start()` kann keine Bereitschaft über einen Listener melden, der nach einer unvollständigen Bereinigung zurückgeblieben ist.
Prüfen Sie den ursprünglichen Startfehler sowie etwaige Bereinigungsfehler, bevor Sie es erneut versuchen.

Persistente RPC-Verbindungen bleiben bis zur Trennung geleast. Poolgröße, Idle-Bereinigung
und Pool-Heartbeat-Optionen gelten für ungeleaste Reserveverbindungen, die direkt
über `connectionManager` verwaltet werden; sie erstellen weder zusätzliche RPC-Sockets noch verdrängen sie
einen anderweitig inaktiven persistenten Peer. `ConnectionManager` bricht veraltete Health-Probes
bei Checkout/Acquire/Error/Close ab, serialisiert Transport-Schließungen (und wartet in `stop()` auf
bereits schließende Verbindungen), prüft Idle-Kandidaten nach
`connection:idle` erneut und isoliert Listener-Exceptions. `BaseConnection` übergibt ein
dekodiertes Binärpaket direkt an einen alleinigen `BinaryTransportAdapter` → `RemotePeer`-Listener
ohne erneute Kodierung und liefert dennoch geordnete `'packet'`- /
`'message'`-Events aus, wann immer zusätzliche Listener registriert sind. Das Transport-Keepalive besitzt die Verantwortung für seine Liveness.

## TLS {#tls}

Die Netron-Transports bieten derzeit keine integrierte TLS-/`tls`-Option. Terminieren Sie TLS am Load Balancer, Ingress oder Reverse Proxy vor dem Prozess – HTTP und WebSocket passieren diese problemlos. Für TCP zwischen Hosts betreiben Sie es über ein privates Netzwerk oder einen Tunnel.

Unix-Sockets benötigen keine Transportverschlüsselung; ihre Zugriffskontrolle erfolgt über Dateisystemberechtigungen.

## Derselbe Service, mehrere Transports – was ändert sich? {#same-service-multiple-transports--what-changes}

Im Service-Code nichts. Dieselbe Dispatch-Logik, derselbe Middleware-Stack, dasselbe Error-Mapping. Der Transport ist für den Methodenrumpf unsichtbar.

Einige clientseitige Unterschiede:

- **Browser** können nur HTTP und WebSocket verwenden.
- **Streaming-Methoden** (die `AsyncIterable<T>` zurückgeben) erfordern WS, TCP oder Unix – HTTP kann nicht streamen.
- **Der WS-Verbindungsstatus** bleibt über Aufrufe hinweg erhalten. Das ursprüngliche Credential wird vor jedem Aufruf erneut validiert; Widerrufe und Rollenänderungen werden nicht zum Verbindungszeitpunkt eingefroren. HTTP authentifiziert pro Request.

## Die Transport-Registry {#the-transport-registry}

Transports sind erweiterbar. **Jede `Netron`-Instanz besitzt ihre eigene Registry** (`new TransportRegistry()` im Konstruktor), die `tcp`, `ws`/`websocket` und `unix` automatisch registriert. Fügen Sie Ihren eigenen hinzu, indem Sie das Transport-Interface implementieren und es **an der Instanz** registrieren:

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

`registerTransportServer` wirft `NotFound`, sofern der Name nicht zuerst registriert wurde; die Reihenfolge der beiden Aufrufe ist also vorgegeben.

Registrieren Sie benutzerdefinierte Transports auf jeder Netron-Instanz, die sie bereitstellt. Die Instanz besitzt ihre eigene Transport-Registry.

## Transport-Verfügbarkeit über Runtimes hinweg {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Eine neue `Netron`-Instanz verfügt bereits über `tcp`, `ws`/`websocket` und `unix`. **HTTP wird niemals automatisch registriert** – registrieren Sie es an der Instanz, bevor Sie einen HTTP-Server starten:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Verwenden Sie für Browser [den Netron-Browser-Client](../../frontend/netron/browser.md).

## HTTP-Fehler und Deadlines {#http-failures-and-deadlines}

Titan und der Browser-Client dekodieren HTTP-Fehler über denselben `netron-protocol`-Vertrag. Numerische Codes, Dezimal-Strings und gemeinsam genutzte symbolische Codes behalten ihre Kategorie auf Peer-, Direktverbindungs- und Per-Request-Hint-Pfaden. Unbekannte Anwendungssymbole verbleiben in `details.errorCode`, mit dem HTTP-Fehlerstatus als Kategorie. Request-, Korrelations- und Trace-Header bleiben bei der Dekodierung erhalten. Eine 401/403-Ablehnung darf nicht in einen internen Fehler oder einen wiederholbaren Ausfall umgewandelt werden.

Eine Request-Deadline deckt sowohl Response-Header als auch das Lesen des Bodys ab. Auf dem HTTP-Server ist die effektive Aufruf-Deadline der kürzere positive Wert aus `requestTimeout` und `hints.timeout` des Aufrufers (begrenzt auf `2_147_483_647` ms; `requestTimeout: 0` deaktiviert das Server-Limit, während positive Aufrufer-Hints weiterhin gelten). Sequenzielle Batch-Elemente messen ihre Deadline jeweils ab Batch-Start und bleiben geordnet, während ein per Timeout abgebrochener Vorgänger abgewickelt wird. Sowohl Fast-Path- als auch Middleware-Aufrufe stellen `signal` (`AbortSignal`) und `deadline` (lokale `performance.now()`-Uhr) über `getCurrentInvocationContext()` und `NetronMiddlewareContext` bereit und prüfen den Abbruch rund um Middleware, Handler und Async-Generator-Yields; unterbrochene Handler bleiben in `finishing` nachverfolgt, sodass `HttpServer.drain()` auf sie wartet (bis zum Drain-Timeout). Node-Netron-HTTP-Clients (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) erben automatisch `signal`/`deadline` des übergeordneten Aufrufs, übertragen nur das verbleibende relative `hints.timeout` über die Leitung und erzwingen `redirect: 'error'` bei `/netron/invoke`-POSTs. Jeder gleichzeitige Request hat einen eigenen Abbruch-Controller; das Schließen der Verbindung bricht jeden ausstehenden Request ab. Ein gültiger Request, der über `connection.send()` gesendet wird, propagiert Transportfehler und Remote-Ablehnungen an seinen Aufrufer. Ein Timeout bedeutet, dass keine Bestätigung empfangen wurde – nicht, dass eine Remote-Mutation rückgängig gemacht wurde.

## Anti-Patterns {#anti-patterns}

- **Alle vier Transports standardmäßig binden.** Jeder offene Transport ist ein Port und eine Angriffsfläche. Binden Sie nur das, was benötigt wird.
- **HTTP für Service-zu-Service-Hot-Paths.** Die Framing-Kosten pro Aufruf dominieren. Verwenden Sie innerhalb des Clusters TCP oder WS.
- **WebSocket für kurzlebige Clients.** Ein kurzlebiger Client, der sich verbindet, einen Aufruf ausführt und die Verbindung wieder trennt, zahlt immer wieder den Preis für den Verbindungsaufbau. HTTP ist einfacher.
- **Das Paketlimit beim Standardwert von 16 MiB belassen.** Dimensionieren Sie `maxPacketSize` (und `maxRequestSize` bei HTTP) auf das herunter, was Ihr Vertrag tatsächlich benötigt – das schützt vor unbeabsichtigter Speicher-Amplifikation bei Transports mit nicht vertrauenswürdigen Peers.
