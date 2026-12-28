---
sidebar_position: 2
id: "de/titan/netron/transports"
slug: "/de/docs/titan/netron/transports"
title: "Transporte"
description: "HTTP, WebSocket, TCP, Unix – so wählen Sie den passenden Transport und konfigurieren ihn."
locale: "de"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# Transporte {#transports}

Ein Transport ist das Wire-Protokoll, das Netron spricht. Vier sind integriert; jeder ist Opt-in. Dieselbe `@Service`-Klasse ist über jeden gebundenen Transport mit derselben Aufrufkonvention und demselben Middleware-Stack erreichbar.

## Die vier Transporte {#the-four-transports}

| Transport  | Am besten geeignet für                              | Latenz    | Durchsatz | Streaming |
| ---------- | --------------------------------------------------- | --------- | --------- | --------- |
| HTTP       | Browser, REST-Integrationen, Reverse-Proxy-Umgebungen | Mittel    | Niedrig–mittel | Nein |
| WebSocket  | Browser-Subscriptions, persistente Client-Sessions  | Niedrig   | Hoch      | Ja        |
| TCP        | Service-to-Service innerhalb eines Clusters         | Am niedrigsten | Am höchsten | Ja    |
| Unix       | Sidecars, CLI ↔ Daemon, lokale IPC mit geringem Overhead | Am niedrigsten | Am höchsten | Ja    |

## Transporte konfigurieren {#configuring-transports}

Registrieren Sie Transporte auf der `Netron`-Instanz der Anwendung **vor dem Start**. `registerTransportServer` speichert eine Serverkonfiguration; `app.start()` startet die registrierten Listener:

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

`registerTransportServer(name, { name, options })` erwartet einen Transport-Key, ein Server-Label und ein `options`-Objekt (`{ host?, port?, path?, … }`). Nur die gestarteten Transporte werden gebunden. Ein uneingeschränkt veröffentlichter Service ist über jeden gebundenen Transport erreichbar. Schränken Sie seine Remote-Oberfläche bei der Service- oder Member-Deklaration ein:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Die effektive Oberfläche ist die Schnittmenge aus Service- und Member-Einschränkungen. Das Weglassen von `transports` fügt keine Einschränkung hinzu; `[]` verweigert alle Remote-Transporte. `ws` wird zu `websocket` normalisiert. Benutzerdefinierte Transporte verwenden den `name` ihrer Implementierung, nicht ein Listener-Label. Ungültige Deklarationen schlagen bei der Veröffentlichung fehl. Einschränkungen starten keine Listener und ersetzen weder Authentifizierung noch Berechtigungen.

Der Server bestimmt den Ingress-Transport. Ein Request-Header oder RPC-Argument kann keine andere Transport-Identität auswählen. HTTP-Aufrufe und Batches, persistente Methodenaufrufe und Property-Operationen erzwingen alle dieselbe Grenze. Discovery, OpenAPI und zurückgegebene verschachtelte Service-Interfaces zeigen die entsprechende Oberfläche; der Aufruf eines bekannten Servicenamens oder einer Definitions-ID umgeht diese nicht. Vertrauenswürdige In-Process-Aufrufe bleiben lokale Operationen.

Wird die Interface-Discovery durch eine Transporteinschränkung verweigert, erhält der Client dieselbe Service-not-found-Antwort wie bei einem unbekannten Service. Der Server protokolliert eine Warnung mit dem angefragten Service, der Peer-ID und dem tatsächlichen Ingress-Transport, sodass Betreiber eine verweigerte Route von einer fehlenden Veröffentlichung unterscheiden können, ohne dem Aufrufer einen privaten Service offenzulegen.

Weitergeleitete Definitionen enthalten optionale Transporteinschränkungen. Ein Gateway kann diese nicht ausweiten; Definitionen älterer Publisher ohne diese Felder bleiben transportseitig uneingeschränkt. Remote-Forwarding erfordert außerdem eine explizite [Gateway-ACL](./authentication.md#forwarding-through-a-gateway).

## Wann welchen Transport wählen? {#when-to-choose-what}

### HTTP {#http}

Wählen Sie HTTP, wenn:

- Browser Ihren Service direkt aufrufen. (Verwenden Sie WebSocket nur, wenn Sie Streaming oder langlebige Sessions benötigen.)
- Ein Reverse Proxy zwischen Client und Server sitzt (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 passiert diese ohne besondere Konfiguration.
- Sie Endpunkte möchten, die sich mit curl debuggen lassen.

Kosten: HTTP-Framing-Overhead pro Aufruf (~50–200 µs). Bei menschlich ausgelöstem Traffic vernachlässigbar; auf Service-to-Service-Hot-Paths spürbar.

### WebSocket {#websocket}

Wählen Sie WebSocket, wenn:

- Sie Server-Push benötigen (Subscriptions, langlebige Events).
- Sie persistente Sessions benötigen (einmaliges Auth-Setup pro Verbindung, wiederverwendet über viele Aufrufe hinweg).
- Sie geringen Overhead pro Aufruf aus dem Browser heraus möchten.

Kosten: Verbindungszustand auf dem Server. WebSocket ist zustandsbehaftet; es gilt ein Verbindungslimit pro Pod.

### TCP {#tcp}

Wählen Sie TCP, wenn:

- Server-to-Server-Kommunikation innerhalb eines Clusters hinter einem privaten Netzwerk stattfindet.
- Sie die niedrigstmögliche Latenz benötigen.
- Sie keinen Reverse Proxy benötigen (TCP passiert die meisten reinen HTTP-Proxys nicht).

Kosten: eine persistente TCP-Verbindung pro Peer-Paar. RPC-Aufrufe werden über diese Verbindung gemultiplext; ein zusätzlicher Connection-Pool ist nicht erforderlich.

### Unix-Sockets {#unix-sockets}

Wählen Sie Unix, wenn:

- Zwei Prozesse auf demselben Host kommunizieren müssen (Sidecar-Muster, CLI ↔ Daemon).
- Sie Zugriffskontrolle auf Betriebssystemebene über Dateisystemberechtigungen wünschen.
- Sie null TCP/TLS-Overhead möchten.

Einschränkung: nur auf demselben Host. Die Omnitron-CLI nutzt Unix-Sockets, um mit lokalen Supervisoren zu sprechen.

## Transportoptionen – allgemein {#transport-options--common}

Alle Transporte erweitern eine gemeinsame `TransportOptions`-Basis (`netron/transport/types.ts`). Die am häufigsten genutzten Felder:

| Option              | Standard               | Wirkung                                         |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Wo gelauscht wird (über die Server-`options` gesetzt) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Zu bindendes Interface        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Harte Obergrenze für ein eingehendes Paket, vor dem Dekodieren geprüft |
| `connectTimeout`    | `10_000`               | Frist für Transportaufbau und Peer-Greeting auf Client und Server |
| `requestTimeout`    | `5_000`                | Timeout pro Request                             |
| `streamTimeout`     | `30_000`               | Timeout für inaktive Streams                    |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive-Konfigurationsobjekt     |
| `compression`       | `false`                | Nachrichtenkomprimierung aktivieren             |

Transportspezifische Optionen bauen darauf auf:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle deaktivieren), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (z. B. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Es gibt **keine** einheitlichen Optionen namens `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — diese Namen existieren nicht; verwenden Sie die echten Namen oben.

## Ein Request-Budget über HTTP und WebSocket teilen {#share-a-request-budget-across-http-and-websocket}

Erstellen Sie einen Limiter pro Prozess und übergeben Sie dasselbe Objekt an die Listener, die dieselben Clients bedienen. Ein Client-Key hat ein gemeinsames festes Zeitfenster über beide Transporte hinweg. Der Limiter besitzt zudem ein festes Zeitfenster für alle Clients. Jedes Fenster beginnt mit dem ersten akzeptierten Request und wird nach `windowMs` zurückgesetzt.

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

HTTP reserviert eine Einheit, bevor der Body gelesen wird. Ein Batch aus N Aufrufen benötigt weitere N−1 Einheiten, bevor der erste Handler läuft. Überschreitet der Batch das verbleibende Kontingent, zählt der Ingress-Request dennoch und kein Handler wird ausgeführt. Das Öffnen eines WebSockets und das Initiieren eines Aufrufs oder Tasks verbrauchen jeweils eine Einheit. Antworten auf bereits laufende Requests können abgeschlossen werden, wenn das Fenster voll ist.

Der Standard-Key ist die Remote-Socket-Adresse. Aktivieren Sie `trustProxy` nur bei einem Listener, der ausschließlich über einen vertrauenswürdigen Proxy erreichbar ist, der die Forwarding-Header bei regulären Requests und Upgrades überschreibt. Ein erschöpfter HTTP-Request oder ein Upgrade erhält `429` und `Retry-After` in Sekunden. Bei einem bestehenden WebSocket erhält der Aufrufer einen Netron-Rate-Limit-Fehler. Ein Stream, der seinen nächsten Frame nicht zustellen kann, oder ein Peer, der weiter sendet, während seine Ablehnung noch aussteht, schließt mit dem WebSocket-Code 1013. Behandeln Sie dieses Schließen mit begrenztem Reconnect-Backoff. Ein Key auf der optionalen `whitelist` umgeht beide Obergrenzen. Separate Daemon-Prozesse führen unabhängige Fenster. Die Methodenautorisierung gilt nach der Transportzulassung weiterhin.

## Verbindungslimits und Lebenszyklus {#connection-limits-and-lifecycle}

`Netron` erzwingt `maxTotalConnections` (Standard **100**) und `maxConnectionsPerPeer` (Standard **10**) über einen einzigen Connection-Manager. Ausstehende eingehende Greetings belegen Kapazität. Ausgehende HTTP-Peer-Handles zählen ebenfalls mit; eingehende HTTP-Requests nutzen ihre Transport-Middleware-Limits. Konfigurieren Sie Limits anhand der gemessenen Spitzenparallelität, bevor Sie ein älteres Build aktualisieren, in dem diese Einstellungen nur eine Warnung ausgegeben haben.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` meldet tatsächliche Verbindungen, Zählwerte pro Peer und Transport-Byte-Summen. Slots werden beim Trennen, bei abgelehntem Handshake und beim Herunterfahren freigegeben — einschließlich Clients, die nie einen lauschenden Server starten.

Eine Peer-ID ist eine Routing-Identität, **keine Authentifizierung**. Eingehende Greetings können eine bereits verbundene Identität nicht ersetzen. Verwenden Sie eine separate `Netron`-Instanz für jeden gleichzeitigen authentifizierten Principal; trennen Sie die alte Verbindung, bevor Sie deren Identität auf demselben Server wiederverwenden. IDs sind auf 256 Zeichen ohne Leer- oder Steuerzeichen begrenzt. Ein Greeting muss in 4096 Bytes passen und innerhalb von `connectTimeout` abgeschlossen sein.

Netron steuert Reconnects zusammen mit dem Peer-Handshake. Der rohe Transport-Reconnect ist für von Netron verwaltete Sockets deaktiviert, um konkurrierende Recovery-Schleifen zu verhindern. Das Stoppen von Netron bricht ausstehende Handshakes und Reconnects ab; verspätete Ergebnisse werden geschlossen.

Der Start gelingt nur, wenn jeder konfigurierte Server-Transport verfügbar ist und gestartet wurde. Schlägt ein Listener fehl, wartet Netron darauf, dass die übrigen Factories abschließen, und schließt dann alle erstellten Listener und Verbindungen über denselben Cleanup-Pfad wie `stop()`. Eine späte Factory kann keinen Socket nach einem fehlgeschlagenen Start zurücklassen. Die WebSocket-Bereitschaft wartet auf den nativen Listener, einschließlich Host-Auflösung und eines externen HTTP-Servers. Bind-Fehler weisen den Start ab, anstatt einen bereiten Adapter zurückzugeben. Port `0` in den Optionen oder einer `ws://host:0`-Adresse bittet das Betriebssystem um einen freien Port; es wählt niemals den Protokoll-Standard. Ein gleichzeitiges `stop()` schließt sich diesem Lebenszyklus an; ein neues `start()` oder `connect()` wird abgewiesen, während das Cleanup läuft. Die Konfiguration bleibt für einen erneuten Versuch verfügbar.

Ein Fehler beim Schließen wird gemeldet und nicht als sauberer Stopp behandelt. Andere Ressourcen werden dennoch freigegeben; fehlgeschlagene Listener bleiben registriert, sodass `stop()` es erneut versuchen kann. `start()` kann keine Bereitschaft über einen Listener melden, der durch ein unvollständiges Cleanup zurückgeblieben ist. Prüfen Sie den ursprünglichen Startfehler und etwaige Cleanup-Fehler, bevor Sie es erneut versuchen.

Persistente RPC-Verbindungen bleiben bis zum Trennen geleast. Pool-Größe, Idle-Cleanup und Pool-Heartbeat-Optionen gelten für nicht geleaste Reserveverbindungen, die direkt über `connectionManager` verwaltet werden; sie erstellen weder zusätzliche RPC-Sockets noch verdrängen sie einen ansonsten inaktiven persistenten Peer. Das Transport-Keepalive ist für seine Liveness zuständig.

## TLS {#tls}

Die Netron-Transporte stellen derzeit keine integrierte TLS-/`tls`-Option bereit. Terminieren Sie TLS am Load Balancer, Ingress oder Reverse Proxy vor dem Prozess — HTTP und WebSocket passieren diese problemlos. Betreiben Sie TCP zwischen Hosts über ein privates Netzwerk oder einen Tunnel.

Unix-Sockets benötigen keine Transportverschlüsselung; ihre Zugriffskontrolle erfolgt über Dateisystemberechtigungen.

## Derselbe Service, mehrere Transporte – was ändert sich? {#same-service-multiple-transports--what-changes}

Nichts im Service-Code. Dieselbe Dispatch-Logik, derselbe Middleware-Stack, dasselbe Error-Mapping. Der Transport ist für den Methodenrumpf unsichtbar.

Einige Unterschiede auf Client-Seite:

- **Browser** können nur HTTP und WebSocket verwenden.
- **Streaming-Methoden** (Rückgabe von `AsyncIterable<T>`) erfordern WS, TCP oder Unix — HTTP kann nicht streamen.
- **Der WS-Verbindungszustand** bleibt über Aufrufe hinweg bestehen. Das initiale Credential wird vor jedem Aufruf erneut validiert; Widerrufe und Rollenänderungen sind nicht zum Verbindungszeitpunkt eingefroren. HTTP authentifiziert pro Request.

## Die Transport-Registry {#the-transport-registry}

Transporte sind austauschbar. **Jede `Netron`-Instanz besitzt ihre eigene Registry** (`new TransportRegistry()` im Konstruktor), die automatisch `tcp`, `ws`/`websocket` und `unix` registriert. Fügen Sie Ihren eigenen hinzu, indem Sie das Transport-Interface implementieren und es **auf der Instanz** registrieren:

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

`registerTransportServer` wirft `NotFound`, sofern der Name nicht zuerst registriert wurde; die beiden Aufrufe sind daher geordnet.

Registrieren Sie benutzerdefinierte Transporte auf jeder Netron-Instanz, die sie bedient. Die Instanz besitzt ihre Transport-Registry.

## Runtime-übergreifende Transportverfügbarkeit {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Eine neue `Netron`-Instanz enthält bereits `tcp`, `ws`/`websocket` und `unix`.
**HTTP wird niemals automatisch registriert** — registrieren Sie es auf der Instanz, bevor
Sie einen HTTP-Server starten:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Verwenden Sie für Browser [den Netron-Browser-Client](../../frontend/netron/browser.md).

## HTTP-Fehler und Deadlines {#http-failures-and-deadlines}

Titan und der Browser-Client dekodieren HTTP-Fehler über denselben
`netron-protocol`-Contract. Numerische Codes, Dezimal-Strings und gemeinsame symbolische Codes
behalten ihre Kategorie auf Peer-, Direktverbindungs- und Per-Request-Hint-Pfaden bei.
Unbekannte Anwendungssymbole verbleiben in `details.errorCode`, wobei der HTTP-Fehlerstatus
als Kategorie dient. Request-, Korrelations- und Trace-Header bleiben bei der Dekodierung erhalten.
Eine 401/403-Ablehnung darf nicht zu einem internen Fehler oder einem wiederholbaren Ausfall werden.

Eine Request-Deadline umfasst sowohl die Response-Header als auch das Auslesen des Bodys. Jeder
gleichzeitige Request verfügt über einen eigenen Cancellation-Controller; das Schließen der Verbindung
bricht alle ausstehenden Requests ab. Ein gültiger Request, der über `connection.send()` gesendet wird,
gibt Transportfehler und Remote-Ablehnungen an den Aufrufer weiter. Ein Timeout bedeutet,
dass keine Bestätigung empfangen wurde, nicht, dass eine Remote-Mutation rückgängig gemacht wurde.

## Anti-Patterns {#anti-patterns}

- **Standardmäßiges Binden aller vier Transports.** Jeder offene Transport
  ist ein Port und eine Angriffsfläche. Binden Sie nur das, was benötigt wird.
- **HTTP für Service-to-Service-Hot-Paths.** Der Framing-Aufwand pro Aufruf
  dominiert. Verwenden Sie innerhalb des Clusters TCP oder WS.
- **WebSocket für kurzlebige Clients.** Ein kurzlebiger Client, der
  sich verbindet, einen Aufruf ausführt und die Verbindung trennt, zahlt immer wieder
  für den Verbindungsaufbau. HTTP ist hier einfacher.
- **Belassen der Paketobergrenze beim Standardwert von 16 MiB.** Dimensionieren Sie
  `maxPacketSize` (und `maxRequestSize` bei HTTP) auf das Maß herunter, das Ihr
  Contract tatsächlich benötigt — dies schützt vor versehentlicher Memory-Amplification
  bei Transports mit nicht vertrauenswürdigen Peers.
