---
sidebar_position: 2
id: "de/titan/netron/transports"
slug: "/de/docs/titan/netron/transports"
title: "Transporte"
description: "HTTP, WebSocket, TCP, Unix – wie Sie wählen und wie Sie konfigurieren."
locale: "de"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# Transporte {#transports}

Ein Transport ist das Wire-Protokoll, das Netron spricht. Vier sind integriert;
jeder ist Opt-in. Dieselbe `@Service`-Klasse ist über jeden Transport
erreichbar, den Sie binden – mit derselben Aufrufkonvention und demselben
Middleware-Stack.

## Die vier Transporte {#the-four-transports}

| Transport  | Am besten geeignet für                              | Latenz     | Durchsatz      | Streaming |
| ---------- | --------------------------------------------------- | ---------- | -------------- | --------- |
| HTTP       | Browser, REST-Integrationen, Reverse-Proxy-Umgebungen | Mittel   | Niedrig–mittel | Nein      |
| WebSocket  | Browser-Subscriptions, persistente Client-Sessions  | Niedrig    | Hoch           | Ja        |
| TCP        | Service-zu-Service innerhalb eines Clusters         | Niedrigste | Höchster       | Ja        |
| Unix       | Sidecars, CLI ↔ Daemon, lokale IPC mit geringem Overhead | Niedrigste | Höchster  | Ja        |

## Transporte konfigurieren {#configuring-transports}

Registrieren Sie Transporte auf der `Netron`-Instanz der Anwendung **vor dem
Start**. `registerTransportServer` speichert eine Server-Konfiguration;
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

`registerTransportServer(name, { name, options })` nimmt einen Transport-Key,
ein Server-Label und ein `options`-Objekt (`{ host?, port?, path?, … }`) entgegen.
Nur die Transporte, die Sie starten, werden gebunden. Ein uneingeschränkt
veröffentlichter Service ist über jeden gebundenen Transport erreichbar.
Schränken Sie seine Remote-Oberfläche bei der Service- oder Member-Deklaration ein:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Die effektive Oberfläche ist die Schnittmenge der Service- und Member-Einschränkungen.
Das Weglassen von `transports` fügt keine Einschränkung hinzu; `[]` verweigert alle
Remote-Transporte. `ws` wird zu `websocket` normalisiert. Benutzerdefinierte Transporte
verwenden das `name`-Feld ihrer Implementierung, nicht ein Listener-Label. Ungültige
Deklarationen schlagen während der Veröffentlichung fehl. Einschränkungen starten keine
Listener und ersetzen weder Authentifizierung noch Berechtigungen.

Der Server bestimmt den Ingress-Transport. Ein Request-Header oder RPC-Argument
kann keine andere Transport-Identität auswählen. HTTP-Aufrufe und -Batches,
persistente Methodenaufrufe sowie Property-Operationen erzwingen alle dieselbe
Grenze. Discovery, OpenAPI und zurückgegebene verschachtelte Service-Interfaces
zeigen die entsprechende Oberfläche; der Aufruf eines bekannten Service-Namens
oder einer Definition-ID umgeht diese nicht. Vertrauenswürdige In-Process-Aufrufe
bleiben lokale Operationen.

Wird Interface-Discovery durch eine Transport-Einschränkung verweigert, erhält
der Client dieselbe Service-nicht-gefunden-Antwort wie bei einem unbekannten
Service. Der Server protokolliert eine Warnung mit dem angeforderten Service,
der Peer-ID und dem tatsächlichen Ingress-Transport, sodass Betreiber eine
verweigerte Route von einer fehlenden Veröffentlichung unterscheiden können,
ohne dem Aufrufer einen privaten Service offenzulegen.

Weitergeleitete Definitionen tragen optionale Transport-Einschränkungen. Ein
Gateway kann diese nicht ausweiten; Definitionen älterer Publisher ohne diese
Felder bleiben transportseitig uneingeschränkt. Remote-Weiterleitung erfordert
außerdem eine explizite [Gateway-ACL](./authentication.md#forwarding-through-a-gateway).

## Wann Sie welchen Transport wählen sollten {#when-to-choose-what}

### HTTP {#http}

Wählen Sie HTTP, wenn:

- Browser Ihren Service direkt aufrufen. (Verwenden Sie WebSocket nur, wenn
  Sie Streaming oder langlebige Sessions benötigen.)
- Ein Reverse Proxy zwischen Client und Server steht (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 durchläuft diese ohne besondere
  Konfiguration.
- Sie mit curl debuggbare Endpoints wünschen.

Kosten: HTTP-Framing-Overhead pro Aufruf (~50–200 µs). Vernachlässigbar bei
menschengesteuertem Traffic; signifikant bei Service-zu-Service-Hot-Paths.

### WebSocket {#websocket}

Wählen Sie WebSocket, wenn:

- Sie Server-Push benötigen (Subscriptions, langlebige Events).
- Sie persistente Sessions benötigen (Auth-Setup einmal pro Verbindung,
  über viele Aufrufe hinweg wiederverwendet).
- Sie geringen Overhead pro Aufruf aus einem Browser wünschen.

Kosten: Verbindungszustand auf dem Server. WebSocket ist zustandsbehaftet
(stateful); es gilt ein Verbindungslimit pro Pod.

### TCP {#tcp}

Wählen Sie TCP, wenn:

- Server-zu-Server-Kommunikation innerhalb eines Clusters hinter einem privaten Netzwerk stattfindet.
- Sie die niedrigstmögliche Latenz benötigen.
- Sie keinen Reverse Proxy benötigen (TCP durchläuft die meisten reinen HTTP-Proxys nicht).

Kosten: eine persistente TCP-Verbindung pro Peer-Paar. RPC-Aufrufe werden auf
dieser Verbindung gemultiplext; ein zusätzlicher Connection-Pool ist nicht erforderlich.

### Unix-Sockets {#unix-sockets}

Wählen Sie Unix, wenn:

- Zwei Prozesse auf demselben Host kommunizieren müssen (Sidecar-Pattern,
  CLI ↔ Daemon).
- Sie Zugriffskontrolle auf Betriebssystemebene über Dateisystemberechtigungen wünschen.
- Sie null TCP/TLS-Overhead wünschen.

Einschränkung: nur auf demselben Host. Die Omnitron-CLI verwendet Unix-Sockets,
um mit lokalen Supervisors zu kommunizieren.

## Transport-Optionen – gemeinsam {#transport-options--common}

Alle Transporte erweitern eine gemeinsame `TransportOptions`-Basis
(`netron/transport/types.ts`). Die am häufigsten verwendeten Felder:

| Option              | Standard               | Wirkung                                         |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Wo gelauscht wird (über die Server-`options` gesetzt) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Zu bindendes Interface        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Harte Obergrenze für ein eingehendes Paket, vor dem Dekodieren geprüft |
| `connectTimeout`    | `10_000`               | Frist für Transport-Aufbau und Peer-Greeting auf Client und Server |
| `requestTimeout`    | `5_000`                | Timeout pro Request                             |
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

Es gibt **keine** einheitliche Option `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` – diese Namen existieren nicht; verwenden Sie die
oben genannten echten Optionen.

## Request-Budget zwischen HTTP und WebSocket teilen {#share-a-request-budget-across-http-and-websocket}

Erstellen Sie einen Limiter pro Prozess und übergeben Sie dasselbe Objekt an die Listener, die dieselben Clients bedienen. Ein Client-Key hat ein festes Zeitfenster über beide Transporte hinweg. Der Limiter verfügt außerdem über ein festes Zeitfenster für alle Clients. Jedes Zeitfenster beginnt mit dem ersten akzeptierten Request und wird nach `windowMs` zurückgesetzt.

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

HTTP reserviert vor dem Lesen des Bodys eine Einheit. Ein Batch aus N Aufrufen erfordert weitere N−1 Einheiten, bevor der erste Handler ausgeführt wird. Überschreitet der Batch das verbleibende Kontingent, zählt der Ingress-Request dennoch und es wird kein Handler ausgeführt. Das Öffnen eines WebSockets sowie das Initiieren eines Aufrufs oder Tasks verbrauchen jeweils eine Einheit. Antworten auf bereits laufende Requests können abgeschlossen werden, wenn das Zeitfenster voll ist.

Der Standard-Key ist die Remote-Socket-Adresse. Aktivieren Sie `trustProxy` nur bei einem Listener, der ausschließlich über einen vertrauenswürdigen Proxy erreichbar ist, der die Forwarding-Header bei gewöhnlichen Requests und Upgrades überschreibt. Ein erschöpfter HTTP-Request oder ein erschöpftes Upgrade erhält `429` und `Retry-After` in Sekunden (was `HttpClient` in `retryAfterMs` parst, ohne einen zweiten Dispatch auszulösen). Wenn sowohl das Pro-Client-Fenster als auch das globale Fenster gleichzeitig erschöpft sind, zählt der Limiter die Ablehnung einmal unter `clientRefusals`, ohne eines der beiden Budgets zu belasten, meldet `limit: maxRequests` und berechnet `resetAt = Math.max(client.resetAt, global.resetAt)`, sodass `retryAfter` beide Fenster abdeckt.

Rufen Sie `requestLimiter.getStats()` auf, um Live-Zulassungssummen unter `totals` zu prüfen: `{ admitted, refunded, clientRefusals, globalRefusals }` (zählt zugelassene/erstattete Kosteneinheiten und Ablehnungen seit Erstellung oder dem letzten `destroy()`, das alle vier Zähler auf `0` zurücksetzt). Auf einem bestehenden WebSocket erhält der Aufrufer einen Netron-Rate-Limit-Fehler. Ein Stream, der seinen nächsten Frame nicht zustellen kann, oder ein Peer, der weiter sendet, während seine Ablehnung noch aussteht, schließt mit WebSocket-Code 1013. Behandeln Sie diese Schließung mit begrenztem Reconnect-Backoff. Ein Key auf der optionalen `whitelist` umgeht beide Obergrenzen. Separate Daemon-Prozesse pflegen unabhängige Zeitfenster. Methodenautorisierung greift weiterhin nach der Transport-Zulassung.

## Verbindungslimits und Lebenszyklus {#connection-limits-and-lifecycle}

`Netron` erzwingt `maxTotalConnections` (Standard **100**) und
`maxConnectionsPerPeer` (Standard **10**) über einen einzigen Connection-Manager.
Ausstehende eingehende Greetings belegen Kapazität. Ausgehende HTTP-Peer-Handles
zählen ebenfalls mit; eingehende HTTP-Requests nutzen ihre Transport-Middleware-Limits.
Konfigurieren Sie die Limits anhand der gemessenen Spitzenparallelität, bevor Sie ein
älteres Build aktualisieren, in dem diese Einstellungen lediglich eine Warnung ausgaben.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` meldet tatsächliche Verbindungen, Counts pro
Peer und Transport-Byte-Summen. Slots werden beim Trennen, bei abgelehntem
Handshake und beim Herunterfahren freigegeben – einschließlich Clients, die nie
einen lauschenden Server starten.

Eine Peer-ID ist eine Routing-Identität, **keine Authentifizierung**. Eingehende
Greetings können keine bereits verbundene Identität ersetzen. Verwenden Sie eine
separate `Netron`-Instanz für jeden gleichzeitigen authentifizierten Principal;
trennen Sie die alte Verbindung, bevor Sie deren Identität auf demselben Server
wiederverwenden. IDs sind auf 256 Zeichen ohne Whitespace-/Steuerzeichen begrenzt.
Ein Greeting muss in 4096 Bytes passen und innerhalb von `connectTimeout` abgeschlossen
sein.

Netron verwaltet den Reconnect zusammen mit dem Peer-Handshake. Der Reconnect des
rohen Transports ist für Sockets in seinem Besitz deaktiviert, wodurch konkurrierende
Wiederherstellungsschleifen verhindert werden. Das Stoppen von Netron bricht
ausstehende Handshakes und Reconnects ab; verspätete Ergebnisse werden geschlossen.

Der Start ist nur dann erfolgreich, wenn jeder konfigurierte Server-Transport
verfügbar ist und gestartet wurde. Schlägt ein Listener fehl, wartet Netron, bis
die anderen Factories abgeschlossen sind, und schließt dann alle erstellten Listener
und Verbindungen über denselben Bereinigungspfad wie `stop()`. Eine verspätete Factory
kann keinen Socket nach einem fehlgeschlagenen Start zurücklassen. Die
WebSocket-Bereitschaft wartet auf den nativen Listener, einschließlich Host-Auflösung
und eines externen HTTP-Servers. Bind-Fehler lehnen den Start ab, anstatt einen
bereiten Adapter zurückzugeben. Port `0` – in den Optionen oder einer `ws://host:0`-Adresse –
fragt das Betriebssystem nach einem freien Port; er wählt niemals den Protokollstandard.
Ein gleichzeitiges `stop()` schließt sich diesem Lebenszyklus an; ein neues `start()`
oder `connect()` wird abgelehnt, solange die Bereinigung läuft. Die Konfiguration
bleibt für einen erneuten Versuch erhalten.

Ein Fehler beim Schließen wird gemeldet, statt als sauberer Stopp behandelt zu werden.
Andere Ressourcen werden dennoch freigegeben; fehlgeschlagene Listener bleiben
registriert, sodass `stop()` erneut versucht werden kann. `start()` kann keine
Bereitschaft über einen Listener melden, der durch eine unvollständige Bereinigung
übrig geblieben ist. Prüfen Sie vor einem erneuten Versuch den ursprünglichen
Startfehler sowie eventuelle Bereinigungsfehler.

Persistente RPC-Verbindungen bleiben bis zur Trennung geleast. Poolgröße,
Idle-Bereinigung und Pool-Heartbeat-Optionen gelten für nicht geleaste
Reserveverbindungen, die direkt über `connectionManager` verwaltet werden; sie
erzeugen weder zusätzliche RPC-Sockets noch verdrängen sie einen ansonsten
inaktiven persistenten Peer. Transport-Keepalive ist für deren Liveness zuständig.

## TLS {#tls}

Die Netron-Transporte bieten derzeit keine integrierte TLS-/`tls`-Option.
Terminieren Sie TLS am Load Balancer, Ingress oder Reverse Proxy vor dem
Prozess – HTTP und WebSocket durchlaufen diese problemlos. Für TCP zwischen
Hosts betreiben Sie es über ein privates Netzwerk oder einen Tunnel.

Unix-Sockets benötigen keine Transportverschlüsselung; ihre Zugriffskontrolle
erfolgt über Dateisystemberechtigungen.

## Derselbe Service, mehrere Transporte – was ändert sich? {#same-service-multiple-transports--what-changes}

Im Service-Code nichts. Dieselbe Dispatch-Logik, derselbe Middleware-Stack,
dasselbe Error-Mapping. Der Transport ist für den Methodenrumpf unsichtbar.

Ein paar Unterschiede auf Client-Seite:

- **Browser** können nur HTTP und WebSocket verwenden.
- **Streaming-Methoden** (die `AsyncIterable<T>` zurückgeben) erfordern WS, TCP
  oder Unix – HTTP kann nicht streamen.
- **Der WS-Verbindungszustand** bleibt über Aufrufe hinweg bestehen. Das anfängliche
  Credential wird vor jedem Aufruf erneut validiert; Widerruf und Rollenänderungen
  werden nicht zum Verbindungszeitpunkt eingefroren. HTTP authentifiziert pro Request.

## Die Transport-Registry {#the-transport-registry}

Transports sind austauschbar. **Jede `Netron`-Instanz besitzt ihre eigene
Registry** (`new TransportRegistry()` im Konstruktor), die `tcp`, `ws`/`websocket`
und `unix` automatisch registriert. Fügen Sie eigene Transports hinzu, indem Sie
das Transport-Interface implementieren und es **auf der Instanz**
registrieren:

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

`registerTransportServer` wirft `NotFound`, wenn der Name nicht zuvor
registriert wurde; die beiden Aufrufe müssen daher in dieser Reihenfolge erfolgen.

Registrieren Sie benutzerdefinierte Transports auf jeder Netron-Instanz, die sie bereitstellt. Die Instanz ist Eigentümerin ihrer Transport-Registry.

## Runtime-übergreifende Transport-Verfügbarkeit {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Eine neue `Netron`-Instanz verfügt bereits über `tcp`, `ws`/`websocket` und `unix`.
**HTTP wird niemals automatisch registriert** — registrieren Sie es auf der Instanz, bevor
Sie einen HTTP-Server starten:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Für Browser verwenden Sie [den Netron-Browser-Client](../../frontend/netron/browser.md).

## HTTP-Fehler und Deadlines {#http-failures-and-deadlines}

Titan und der Browser-Client dekodieren HTTP-Fehler über denselben
`netron-protocol`-Vertrag. Numerische Codes, Dezimal-Strings und gemeinsame symbolische Codes
behalten ihre Kategorie auf Peer-, Direktverbindungs- und Per-Request-Hint-Pfaden bei.
Unbekannte Anwendungssymbole verbleiben in `details.errorCode`, wobei der HTTP-Fehlerstatus
als Kategorie dient. Request-, Korrelations- und Trace-Header bleiben beim Dekodieren erhalten.
Eine Ablehnung mit 401/403 darf nicht in einen internen Fehler oder einen wiederholbaren Ausfall umgewandelt werden.

Eine Request-Deadline umfasst sowohl die Response-Header als auch das Einlesen des Bodys. Jeder
gleichzeitige Request besitzt einen eigenen Cancellation-Controller; das Schließen der Verbindung
bricht jeden ausstehenden Request ab. Ein gültiger, über `connection.send()` gesendeter Request
gibt Transportfehler und entfernte Ablehnungen an seinen Aufrufer weiter. Ein Timeout bedeutet,
dass keine Bestätigung eingegangen ist — nicht, dass eine entfernte Mutation rückgängig gemacht wurde.

## Anti-Patterns {#anti-patterns}

- **Standardmäßiges Binden aller vier Transports.** Jeder offene Transport
  bedeutet einen Port und eine Angriffsfläche. Binden Sie nur das, was tatsächlich benötigt wird.
- **HTTP für Service-to-Service-Hot-Paths.** Der Framing-Aufwand pro Aufruf
  dominiert hier. Verwenden Sie innerhalb des Clusters TCP oder WS.
- **WebSocket für kurzlebige Clients.** Ein kurzlebiger Client, der sich
  verbindet, einen Aufruf ausführt und wieder trennt, zahlt immer wieder für den
  Verbindungsaufbau. HTTP ist hier einfacher.
- **Belassen der Paketobergrenze beim Standardwert von 16 MiB.** Begrenzen Sie
  `maxPacketSize` (sowie `maxRequestSize` bei HTTP) auf das Maß, das Ihr
  Vertrag tatsächlich benötigt — das schützt vor unbeabsichtigter
  Memory-Amplification bei Transports mit nicht vertrauenswürdigen Peers.
