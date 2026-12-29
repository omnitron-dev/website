---
sidebar_position: 2
id: "de/titan/netron/transports"
slug: "/de/docs/titan/netron/transports"
title: "Transporte"
description: "HTTP, WebSocket, TCP, Unix — wie Sie wählen und konfigurieren."
locale: "de"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# Transporte {#transports}

Ein Transport ist das Wire-Protokoll, das Netron spricht. Vier sind integriert;
jeder davon ist Opt-in. Dieselbe `@Service`-Klasse ist über jeden Transport
erreichbar, den Sie binden – mit derselben Aufrufkonvention und demselben
Middleware-Stack.

## Die vier Transporte {#the-four-transports}

| Transport  | Am besten geeignet für                                              | Latenz     | Durchsatz      | Streaming |
| ---------- | ------------------------------------------------------------------- | ---------- | -------------- | --------- |
| HTTP       | Browser, REST-Integrationen, Reverse-Proxy-Umgebungen               | Mittel     | Niedrig–mittel | Nein      |
| WebSocket  | Browser-Subscriptions, persistente Client-Sitzungen                 | Niedrig    | Hoch           | Ja        |
| TCP        | Service-zu-Service-Kommunikation innerhalb eines Clusters           | Niedrigste | Höchster       | Ja        |
| Unix       | Sidecars, CLI ↔ Daemon, lokale IPC mit geringem Overhead            | Niedrigste | Höchster       | Ja        |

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
Nur die von Ihnen gestarteten Transporte werden gebunden. Ein nicht eingeschränkter
veröffentlichter Service ist über jeden gebundenen Transport erreichbar. Schränken Sie
dessen Remote-Oberfläche bei der Service- oder Member-Deklaration ein:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Die effektive Oberfläche ist die Schnittmenge aus Service- und Member-Einschränkungen.
Das Weglassen von `transports` fügt keine Einschränkung hinzu; `[]` lehnt alle
Remote-Transporte ab. `ws` wird zu `websocket` normalisiert. Benutzerdefinierte Transporte
verwenden den `name` ihrer Implementierung, nicht ein Listener-Label. Ungültige
Deklarationen schlagen während der Veröffentlichung fehl. Einschränkungen starten keine
Listener und ersetzen weder Authentifizierung noch Berechtigungen.

Der Server bestimmt den Ingress-Transport. Ein Request-Header oder RPC-Argument
kann keine andere Transport-Identität auswählen. HTTP-Aufrufe und Batches, persistente
Methodenaufrufe sowie Property-Operationen setzen alle dieselbe Grenze durch. Discovery,
OpenAPI und zurückgegebene verschachtelte Service-Interfaces zeigen die entsprechende
Oberfläche; der Aufruf eines bekannten Servicenamens oder einer bekannten Definitions-ID
umgeht diese nicht. Vertrauenswürdige In-Process-Aufrufe bleiben lokale Operationen.

Wenn die Interface-Discovery durch eine Transport-Einschränkung abgelehnt wird, erhält
der Client dieselbe Service-not-found-Antwort wie bei einem unbekannten Service. Der
Server protokolliert eine Warnung mit dem angeforderten Service, der Peer-ID und dem
tatsächlichen Ingress-Transport, sodass Betreiber eine abgelehnte Route von einer
fehlenden Veröffentlichung unterscheiden können, ohne dem Aufrufer einen privaten Service
offenzulegen.

Weitergeleitete Definitionen tragen optionale Transport-Einschränkungen. Ein Gateway
kann sie nicht ausweiten; Definitionen von älteren Publishern ohne diese Felder bleiben
hinsichtlich des Transports uneingeschränkt. Remote-Weiterleitung erfordert außerdem eine
explizite [Gateway-ACL](./authentication.md#forwarding-through-a-gateway).

## Wann welchen Transport wählen {#when-to-choose-what}

### HTTP {#http}

Wählen Sie HTTP, wenn:

- Browser Ihren Service direkt aufrufen. (Verwenden Sie WebSocket nur, wenn
  Sie Streaming oder langlebige Sitzungen benötigen.)
- Ein Reverse Proxy zwischen Client und Server sitzt (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 durchläuft diese ohne spezielle
  Konfiguration.
- Sie mit curl debuggbare Endpunkte wünschen.

Kosten: HTTP-Framing-Overhead pro Aufruf (~50–200 µs). Für menschlich
ausgelösten Traffic vernachlässigbar; für Service-zu-Service-Hot-Paths signifikant.
Unter Node.js schreibt `HttpNativeServer` kleine HTTP-`200`-`application/json`-Antworten
für `/netron/invoke` (`<= 4096` Zeichen, ohne `content-encoding`) direkt mit
Backpressure-Draining in `ServerResponse`, anstatt sie in einen Web-`ReadableStream`
zu verpacken.

### WebSocket {#websocket}

Wählen Sie WebSocket, wenn:

- Sie Server-Push benötigen (Subscriptions, langlebige Events).
- Sie persistente Sitzungen benötigen (Auth-Setup einmal pro Verbindung,
  über viele Aufrufe hinweg wiederverwendet).
- Sie niedrigen Overhead pro Aufruf aus dem Browser wünschen.

Kosten: Verbindungszustand auf dem Server. WebSocket ist zustandsbehaftet;
es gilt ein Verbindungslimit pro Pod.

### TCP {#tcp}

Wählen Sie TCP, wenn:

- Server-zu-Server-Kommunikation innerhalb eines Clusters hinter einem privaten Netzwerk stattfindet.
- Sie die niedrigstmögliche Latenz benötigen.
- Sie keinen Reverse Proxy benötigen (TCP durchläuft die meisten reinen HTTP-Proxys
  nicht).

Kosten: eine persistente TCP-Verbindung pro Peer-Paar. RPC-Aufrufe werden auf
dieser Verbindung gemultiplext; ein zusätzlicher Connection-Pool ist nicht erforderlich.

### Unix-Sockets {#unix-sockets}

Wählen Sie Unix, wenn:

- Zwei Prozesse auf demselben Host kommunizieren müssen (Sidecar-Muster,
  CLI ↔ Daemon).
- Sie Zugriffskontrolle auf Betriebssystemebene über Dateisystemberechtigungen wünschen.
- Sie keinen TCP/TLS-Overhead möchten.

Einschränkung: nur auf demselben Host. Die Omnitron-CLI verwendet Unix-Sockets,
um mit lokalen Supervisoren zu kommunizieren.

## Transportoptionen — allgemein {#transport-options--common}

Alle Transporte erweitern eine gemeinsame `TransportOptions`-Basis
(`netron/transport/types.ts`). Die am häufigsten genutzten Felder:

| Option              | Standard                                   | Wirkung                                                                  |
| ------------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `port` / `path`     | —                                          | Wo gelauscht wird (über die Server-`options` gesetzt)                    |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Zu bindendes Interface                                                   |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Harte Obergrenze für ein eingehendes Paket, vor dem Dekodieren geprüft   |
| `connectTimeout`    | `10_000`                                   | Frist für Transportaufbau und Peer-Greeting, auf Client und Server       |
| `requestTimeout`    | `5_000`                                    | Timeout pro Request                                                      |
| `streamTimeout`     | `30_000`                                   | Idle-Stream-Timeout                                                      |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Keepalive-Konfigurationsobjekt                                           |
| `compression`       | `false`                                    | Nachrichtenkomprimierung aktivieren                                      |

Transportspezifische Optionen bauen darauf auf:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle deaktivieren), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (z. B. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

Es gibt **keine** einheitliche Option `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — diese Namen existieren nicht; verwenden Sie die
oben genannten echten Namen.

## Request-Budget über HTTP und WebSocket teilen {#share-a-request-budget-across-http-and-websocket}

Erstellen Sie einen Limiter pro Prozess und übergeben Sie dasselbe Objekt an die Listener, die dieselben Clients bedienen. Ein Client-Schlüssel hat ein festes Zeitfenster über beide Transporte hinweg. Der Limiter verfügt außerdem über ein festes Zeitfenster für alle Clients. Jedes Fenster beginnt mit seinem ersten akzeptierten Request und wird nach `windowMs` zurückgesetzt.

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

HTTP reserviert eine Einheit, bevor der Body gelesen wird. Ein Batch aus N Aufrufen erfordert weitere N−1 Einheiten, bevor der erste Handler ausgeführt wird. Überschreitet der Batch das verbleibende Kontingent, zählt der Ingress-Request dennoch und es wird kein Handler ausgeführt. Das Öffnen eines WebSockets sowie das Initiieren eines Aufrufs oder Tasks verbrauchen jeweils eine Einheit. Antworten auf bereits laufende Requests können abgeschlossen werden, wenn das Fenster voll ist.

Der Standardschlüssel ist die Remote-Socket-Adresse. Aktivieren Sie `trustProxy` nur bei einem Listener, der ausschließlich über einen vertrauenswürdigen Proxy erreichbar ist, der die Weiterleitungs-Header bei regulären Requests und Upgrades überschreibt. Ein erschöpfter HTTP-Request oder ein erschöpftes Upgrade erhält `429` und `Retry-After` in Sekunden (was `HttpClient` in `retryAfterMs` parst, ohne einen zweiten Versand auszulösen; die Standardrichtlinie des gemeinsamen `RetryManager` erfordert `idempotent: true`, bevor HTTP `429` automatisch wiederholt wird, da ein Handler `429` zurückgeben kann, nachdem ein Schreibvorgang festgeschrieben wurde). Wenn sowohl das Pro-Client-Fenster als auch das globale Fenster gleichzeitig erschöpft sind, zählt der Limiter die Ablehnung einmal unter `clientRefusals`, ohne eines der beiden Budgets zu verbrauchen, meldet `limit: maxRequests` und berechnet `resetAt = Math.max(client.resetAt, global.resetAt)`, sodass `retryAfter` beide Fenster abdeckt.

Rufen Sie `requestLimiter.getStats()` auf, um Live-Zulassungssummen unter `totals` zu prüfen: `{ admitted, refunded, clientRefusals, globalRefusals }` (zählt zugelassene/erstattete Kosteneinheiten und Ablehnungen seit Erstellung oder dem letzten `destroy()`, was alle vier Zähler auf `0` zurücksetzt). Auf einem aufgebauten WebSocket erhält der Aufrufer einen Netron-Rate-Limit-Fehler. Ein Stream, der seinen nächsten Frame nicht zustellen kann, oder ein Peer, der weiter sendet, während seine Ablehnung noch aussteht, wird mit dem WebSocket-Code 1013 geschlossen. Behandeln Sie dieses Schließen mit begrenztem Reconnect-Backoff. Ein Schlüssel auf der optionalen `whitelist` umgeht beide Obergrenzen. Separate Daemon-Prozesse verwalten unabhängige Zeitfenster. Die Methoden-Autorisierung greift weiterhin nach der Transportzulassung.

## Verbindungslimits und Lebenszyklus {#connection-limits-and-lifecycle}

`Netron` erzwingt `maxTotalConnections` (Standard **100**) und
`maxConnectionsPerPeer` (Standard **10**) über einen einzigen Connection-Manager. Ausstehende
eingehende Greetings belegen Kapazität. Ausgehende HTTP-Peer-Handles zählen ebenfalls mit;
eingehende HTTP-Requests nutzen die Limits ihrer Transport-Middleware. Konfigurieren Sie die Limits
anhand der gemessenen Spitzenparallelität, bevor Sie von einem älteren Build aktualisieren, in dem diese
Einstellungen lediglich eine Warnung ausgegeben haben.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` meldet tatsächliche Verbindungen, Zähler pro Peer
und Transport-Byte-Summen. Slots werden beim Trennen der Verbindung, bei einem abgelehnten Handshake
und beim Herunterfahren freigegeben – einschließlich Clients, die niemals einen lauschenden Server starten.

Eine Peer-ID ist eine Routing-Identität, **keine Authentifizierung**. Eingehende Greetings können
eine bereits verbundene Identität nicht ersetzen. Verwenden Sie eine separate `Netron`-Instanz für jeden
gleichzeitigen authentifizierten Principal; trennen Sie die alte Verbindung, bevor Sie deren Identität
auf demselben Server wiederverwenden. IDs sind auf 256 Zeichen ohne Whitespace-/Steuerzeichen begrenzt.
Ein Greeting muss in 4096 Bytes passen und innerhalb von `connectTimeout` abgeschlossen werden.

Netron übernimmt den Reconnect zusammen mit dem Peer-Handshake. Rohes Transport-Reconnect
ist für Sockets, die ihm gehören, deaktiviert, wodurch konkurrierende Wiederherstellungsschleifen verhindert werden.
Das Stoppen von Netron bricht ausstehende Handshakes und Reconnects ab; verspätete Ergebnisse werden geschlossen.

Der Start ist nur erfolgreich, wenn jeder konfigurierte Server-Transport verfügbar ist und
gestartet wurde. Schlägt ein Listener fehl, wartet Netron auf den Abschluss der anderen Factories
und schließt dann alle erstellten Listener und Verbindungen über denselben Cleanup-Pfad
wie `stop()`. Eine verspätete Factory kann keinen Socket nach einem fehlgeschlagenen Start zurücklassen.
Die WebSocket-Bereitschaft wartet auf den nativen Listener, einschließlich Host-Auflösung und
eines externen HTTP-Servers. Bind-Fehler lehnen den Start ab, anstatt einen bereiten Adapter
zurückzugeben. Port `0`, in den Optionen oder in einer `ws://host:0`-Adresse, fordert vom Betriebssystem einen freien
Port an; es wird niemals der Protokoll-Standard ausgewählt.
Ein gleichzeitiges `stop()` schließt sich diesem Lebenszyklus an; ein neues `start()` oder `connect()` wird abgelehnt,
während das Cleanup läuft. Die Konfiguration bleibt für einen erneuten Versuch verfügbar.

Ein Fehler beim Schließen wird gemeldet, statt als sauberer Stopp behandelt zu werden. Andere Ressourcen
werden weiterhin freigegeben; fehlgeschlagene Listener bleiben registriert, sodass `stop()` es erneut versuchen kann.
`start()` kann keine Bereitschaft über einen Listener beanspruchen, der nach einem unvollständigen Cleanup übrig geblieben ist.
Prüfen Sie den ursprünglichen Startfehler und etwaige Cleanup-Fehler, bevor Sie es erneut versuchen.

Persistente RPC-Verbindungen bleiben bis zum Trennen geleast. Pool-Größe, Idle-Cleanup
und Pool-Heartbeat-Optionen gelten für nicht geleaste Reserveverbindungen, die direkt
über `connectionManager` verwaltet werden; sie erstellen weder zusätzliche RPC-Sockets noch verdrängen sie
einen ansonsten inaktiven persistenten Peer. Das Transport-Keepalive ist für dessen Liveness zuständig.

## TLS {#tls}

Die Netron-Transporte stellen derzeit keine integrierte TLS-/`tls`-Option
bereit. Terminieren Sie TLS am Load Balancer, Ingress oder Reverse Proxy
vor dem Prozess — HTTP und WebSocket durchlaufen diese problemlos.
Für TCP zwischen Hosts betreiben Sie es über ein privates Netzwerk oder einen Tunnel.

Unix-Sockets benötigen keine Transportverschlüsselung; ihre Zugriffskontrolle erfolgt
über Dateisystemberechtigungen.

## Derselbe Service, mehrere Transports – was ändert sich? {#same-service-multiple-transports--what-changes}

Im Service-Code ändert sich nichts. Dieselbe Dispatch-Logik, derselbe
Middleware-Stack, dasselbe Error-Mapping. Der Transport ist für den
Methodenrumpf unsichtbar.

Ein paar clientseitige Unterschiede gibt es dennoch:

- **Browser** können nur HTTP und WebSocket verwenden.
- **Streaming-Methoden** (die `AsyncIterable<T>` zurückgeben) erfordern WS, TCP
  oder Unix – HTTP unterstützt kein Streaming.
- **Der WS-Verbindungsstatus** bleibt über Aufrufe hinweg erhalten. Das ursprüngliche
  Credential wird vor jedem Aufruf erneut validiert; Widerruf und Rollenänderungen
  werden nicht zum Zeitpunkt des Verbindungsaufbaus eingefroren. HTTP authentifiziert
  pro Request.

## Die Transport-Registry {#the-transport-registry}

Transports sind austauschbar (pluggable). **Jede `Netron`-Instanz besitzt ihre eigene
Registry** (`new TransportRegistry()` im Konstruktor), die `tcp`,
`ws`/`websocket` und `unix` automatisch registriert. Fügen Sie eigene Transports
hinzu, indem Sie das Transport-Interface implementieren und sie **auf der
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

`registerTransportServer` wirft `NotFound`, sofern der Name nicht zuvor
registriert wurde; die Reihenfolge der beiden Aufrufe ist also entscheidend.

Registrieren Sie benutzerdefinierte Transports auf jeder Netron-Instanz, die sie bereitstellt. Die Instanz ist Eigentümerin ihrer Transport-Registry.

## Runtime-übergreifende Transport-Verfügbarkeit {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Eine frische `Netron`-Instanz verfügt bereits über `tcp`, `ws`/`websocket` und `unix`.
**HTTP wird niemals automatisch registriert** – registrieren Sie es auf der Instanz,
bevor Sie einen HTTP-Server starten:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Verwenden Sie für Browser [den Netron-Browser-Client](../../frontend/netron/browser.md).

## HTTP-Fehler und Deadlines {#http-failures-and-deadlines}

Titan und der Browser-Client dekodieren HTTP-Fehler über denselben
`netron-protocol`-Vertrag. Numerische, Dezimalstring- und gemeinsam genutzte
symbolische Codes behalten ihre Kategorie auf Peer-, Direktverbindungs- und
Per-Request-Hint-Pfaden bei. Unbekannte Anwendungssymbole verbleiben in
`details.errorCode`, mit dem HTTP-Fehlerstatus als Kategorie. Request-,
Korrelations- und Trace-Header bleiben bei der Dekodierung erhalten. Eine
401/403-Ablehnung darf nicht zu einem internen Fehler oder einem wiederholbaren
Ausfall (retryable Outage) werden.

Eine Request-Deadline deckt sowohl die Response-Header als auch das Auslesen
des Body ab. Jeder gleichzeitige Request verfügt über einen eigenen
Cancellation-Controller; das Schließen der Verbindung bricht jeden ausstehenden
Request ab. Ein gültiger Request, der über `connection.send()` gesendet wird,
propagiert Transportfehler und Remote-Ablehnungen an den Aufrufer. Ein Timeout
bedeutet, dass keine Bestätigung empfangen wurde – nicht, dass eine
Remote-Mutation rückgängig gemacht wurde.

## Anti-Patterns {#anti-patterns}

- **Standardmäßiges Binden aller vier Transports.** Jeder offene Transport
  bedeutet einen Port und eine Angriffsfläche. Binden Sie nur das, was
  tatsächlich benötigt wird.
- **HTTP für Service-zu-Service-Hot-Paths.** Der Framing-Aufwand pro Aufruf
  dominiert. Verwenden Sie innerhalb des Clusters TCP oder WS.
- **WebSocket für kurzlebige Clients.** Ein kurzlebiger Client, der eine
  Verbindung aufbaut, einen einzigen Aufruf tätigt und die Verbindung wieder
  trennt, zahlt immer wieder für den Verbindungsaufbau. HTTP ist hier einfacher.
- **Das Paketlimit auf dem Standardwert von 16 MiB belassen.** Dimensionieren
  Sie `maxPacketSize` (und `maxRequestSize` bei HTTP) auf das Maß herunter,
  das Ihr Vertrag tatsächlich benötigt – dies schützt vor unbeabsichtigter
  Speichervergrößerung (Memory Amplification) bei Transports mit nicht
  vertrauenswürdigen Peers.
