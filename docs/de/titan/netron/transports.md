---
sidebar_position: 2
id: "de/titan/netron/transports"
slug: "/de/docs/titan/netron/transports"
title: "Transporte"
description: "HTTP, WebSocket, TCP, Unix — wie Sie den passenden Transport auswählen und konfigurieren."
locale: "de"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# Transporte {#transports}

Ein Transport ist das Übertragungsprotokoll (Wire-Protokoll), das Netron spricht. Vier Transporte sind integriert;
jeder davon ist Opt-in. Dieselbe `@Service`-Klasse ist über jeden
Transport erreichbar, den Sie binden – mit derselben Aufrufkonvention und demselben
Middleware-Stack.

## Die vier Transporte {#the-four-transports}

| Transport  | Am besten geeignet für                              | Latenz         | Durchsatz      | Streaming |
| ---------- | --------------------------------------------------- | -------------- | -------------- | --------- |
| HTTP       | Browser, REST-Integrationen, Reverse-Proxy-Umgebungen | Mittel       | Niedrig–mittel | Nein      |
| WebSocket  | Browser-Subscriptions, persistente Client-Sessions  | Niedrig        | Hoch           | Ja        |
| TCP        | Service-to-Service innerhalb eines Clusters         | Am niedrigsten | Am höchsten    | Ja        |
| Unix       | Sidecars, CLI ↔ Daemon, lokale IPC mit geringem Overhead | Am niedrigsten | Am höchsten | Ja        |

## Transporte konfigurieren {#configuring-transports}

Registrieren Sie Transporte **vor dem Start** auf der `Netron`-Instanz der
Anwendung. `registerTransportServer` speichert eine Server-Konfiguration;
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

`registerTransportServer(name, { name, options })` nimmt einen Transport-Schlüssel,
ein Server-Label und ein `options`-Objekt (`{ host?, port?, path?, … }`) entgegen.
Nur die Transporte, die Sie starten, werden gebunden. Ein uneingeschränkt veröffentlichter Service
ist über jeden gebundenen Transport erreichbar. Schränken Sie seine Remote-Oberfläche bei der
Service- oder Member-Deklaration ein:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Die effektive Oberfläche ist die Schnittmenge aus Service- und Member-Einschränkungen.
Das Weglassen von `transports` fügt keine Einschränkung hinzu; `[]` lehnt alle Remote-Transporte ab.
`ws` wird zu `websocket` normalisiert. Benutzerdefinierte Transporte verwenden das
`name`-Feld ihrer Implementierung, nicht ein Listener-Label. Ungültige Deklarationen schlagen während der Veröffentlichung fehl.
Einschränkungen starten keine Listener und ersetzen weder Authentifizierung noch Berechtigungen.

Der Server bestimmt den Ingress-Transport. Ein Request-Header oder RPC-Argument
kann keine andere Transport-Identität auswählen. HTTP-Aufrufe und -Batches, persistente
Methodenaufrufe und Property-Operationen erzwingen alle dieselbe Grenze. Discovery,
OpenAPI und zurückgegebene verschachtelte Service-Interfaces zeigen die entsprechende Oberfläche;
der Aufruf eines bekannten Service-Namens oder einer Definitions-ID umgeht diese nicht. Vertrauenswürdige
In-Process-Aufrufe bleiben lokale Operationen.

Wird die Interface-Discovery durch eine Transport-Einschränkung verweigert, erhält der Client
dieselbe „Service nicht gefunden“-Antwort wie bei einem unbekannten Service. Der Server protokolliert
eine Warnung mit dem angeforderten Service, der Peer-ID und dem tatsächlichen Ingress-Transport, sodass
Betreiber eine abgelehnte Route von einer fehlenden Veröffentlichung unterscheiden können, ohne
dem Aufrufer einen privaten Service preiszugeben.

Weitergeleitete Definitionen tragen optionale Transport-Einschränkungen. Ein Gateway kann sie nicht
erweitern; Definitionen älterer Publisher ohne diese Felder bleiben
transportseitig uneingeschränkt. Remote-Forwarding erfordert außerdem eine explizite
[Gateway-ACL](./authentication.md#forwarding-through-a-gateway).

## Wann Sie welchen Transport wählen sollten {#when-to-choose-what}

### HTTP {#http}

Wählen Sie HTTP, wenn:

- Browser Ihren Service direkt aufrufen. (Verwenden Sie WebSocket nur, wenn Sie
  Streaming oder langlebige Sessions benötigen.)
- Ein Reverse-Proxy zwischen Client und Server steht (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 passiert diese ohne besondere
  Konfiguration.
- Sie Endpunkte möchten, die sich mit curl debuggen lassen.

Kosten: HTTP-Framing-Overhead pro Aufruf (~50–200 µs). Vernachlässigbar für
benutzergesteuerten Traffic; erheblich für Service-to-Service-Hot-Paths. Unter Node.js
schreibt `HttpNativeServer` kleine HTTP-`200`-`application/json`-`/netron/invoke`-Antworten
(`<= 4096` Zeichen, ohne `content-encoding`) direkt in
`ServerResponse` mit Backpressure-Draining, statt sie in einen Web-`ReadableStream` zu verpacken.

### WebSocket {#websocket}

Wählen Sie WebSocket, wenn:

- Sie Server-Push benötigen (Subscriptions, langlebige Events).
- Sie persistente Sessions benötigen (einmaliges Auth-Setup pro Verbindung,
  wiederverwendet über viele Aufrufe hinweg).
- Sie geringen Overhead pro Aufruf aus einem Browser heraus wünschen.

Kosten: Verbindungszustand auf dem Server. WebSocket ist zustandsbehaftet (stateful); ein
Verbindungslimit pro Pod gilt.

### TCP {#tcp}

Wählen Sie TCP, wenn:

- Server-to-Server-Kommunikation innerhalb eines Clusters stattfindet, hinter einem privaten Netzwerk.
- Sie die niedrigstmögliche Latenz benötigen.
- Sie keinen Reverse-Proxy benötigen (TCP passiert die meisten reinen HTTP-Proxys
  nicht).

Kosten: eine persistente TCP-Verbindung pro Peer-Paar. RPC-Aufrufe werden auf
dieser Verbindung gemultiplext; ein zusätzlicher Connection-Pool ist nicht erforderlich.

### Unix-Sockets {#unix-sockets}

Wählen Sie Unix-Sockets, wenn:

- Zwei Prozesse auf demselben Host kommunizieren müssen (Sidecar-Pattern,
  CLI ↔ Daemon).
- Sie Zugriffskontrolle auf Betriebssystemebene über Dateisystemberechtigungen wünschen.
- Sie keinerlei TCP/TLS-Overhead möchten.

Einschränkung: nur auf demselben Host. Die Omnitron-CLI verwendet Unix-Sockets, um
mit lokalen Supervisoren zu kommunizieren.

## Transport-Optionen — allgemein {#transport-options--common}

Alle Transporte erweitern eine gemeinsame `TransportOptions`-Basis
(`netron/transport/types.ts`). Die am häufigsten verwendeten Felder:

| Option              | Standard               | Auswirkung                                      |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Wo gelauscht wird (über die Server-`options` gesetzt) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Zu bindendes Interface        |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Harte Obergrenze für ein eingehendes Paket, vor der Dekodierung geprüft |
| `connectTimeout`    | `10_000`               | Frist für Transport-Aufbau und Peer-Greeting, auf Client und Server |
| `requestTimeout`    | `5_000` (Basis); `30_000` auf `HttpNativeServer` (`0` deaktiviert) | Timeout pro Request |
| `streamTimeout`     | `30_000`               | Timeout für inaktive Streams                    |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive-Konfigurationsobjekt       |
| `compression`       | `false`                | Nachrichtenkomprimierung aktivieren             |

Transportspezifische Optionen bauen darauf auf:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (Nagle deaktivieren), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (z. B. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

Es gibt **keine** einheitliche Option `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — diese Namen existieren nicht; verwenden Sie die oben genannten
echten Optionen.

## Ein Request-Budget über HTTP und WebSocket teilen {#share-a-request-budget-across-http-and-websocket}

Erstellen Sie einen Limiter pro Prozess und übergeben Sie dasselbe Objekt an die Listener, die dieselben Clients bedienen. Ein Client-Schlüssel hat ein einzelnes festes Zeitfenster (Fixed Window) über beide Transporte hinweg. Der Limiter verfügt außerdem über ein festes Zeitfenster für alle Clients. Jedes Zeitfenster beginnt bei seinem ersten akzeptierten Request und wird nach `windowMs` zurückgesetzt.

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

HTTP reserviert eine Einheit vor dem Lesen des Bodys. Ein Batch von N Aufrufen erfordert weitere N−1 Einheiten, bevor der erste Handler ausgeführt wird. Überschreitet der Batch das verbleibende Kontingent, zählt der Ingress-Request dennoch und es wird kein Handler ausgeführt. Das Öffnen eines WebSockets und das Initiieren eines Aufrufs oder Tasks verbrauchen jeweils eine Einheit. Antworten auf bereits laufende Requests können noch abgeschlossen werden, wenn das Zeitfenster voll ist.

Der Standardschlüssel ist die Remote-Socket-Adresse. Aktivieren Sie `trustProxy` nur auf einem Listener, der ausschließlich über einen vertrauenswürdigen Proxy erreichbar ist, der die Weiterleitungs-Header bei gewöhnlichen Requests und Upgrades überschreibt. Ein erschöpfter HTTP-Request oder ein erschöpftes Upgrade erhält `429` und `Retry-After` in Sekunden (was `HttpClient` in `retryAfterMs` parst, ohne einen zweiten Dispatch auszulösen; die gemeinsame Standardrichtlinie des `RetryManager` erfordert `idempotent: true`, bevor HTTP `429` automatisch wiederholt wird, da ein Handler `429` auch nach dem Festschreiben eines Schreibvorgangs zurückgeben kann). Wenn sowohl das Pro-Client-Zeitfenster als auch das globale Zeitfenster gleichzeitig erschöpft sind, zählt der Limiter die Ablehnung einmal unter `clientRefusals`, ohne eines der beiden Budgets zu belasten, meldet `limit: maxRequests` und berechnet `resetAt = Math.max(client.resetAt, global.resetAt)`, sodass `retryAfter` beide Zeitfenster abdeckt.

Rufen Sie `requestLimiter.getStats()` auf, um die aktuellen Zulassungs-Gesamtzahlen unter `totals` zu prüfen: `{ admitted, refunded, clientRefusals, globalRefusals }` (zählt zugelassene/erstattete Kosteneinheiten und Ablehnungen seit der Erstellung oder dem letzten `destroy()`, was alle vier Zähler auf `0` zurücksetzt). Auf einem bestehenden WebSocket erhält der Aufrufer einen Netron-Rate-Limit-Fehler. Ein Stream, der seinen nächsten Frame nicht zustellen kann, oder ein Peer, der weiter sendet, während seine Ablehnung noch aussteht, schließt mit dem WebSocket-Code 1013. Behandeln Sie diese Schließung mit begrenztem Reconnect-Backoff. Ein Schlüssel auf der optionalen `whitelist` umgeht beide Obergrenzen. Getrennte Daemon-Prozesse führen unabhängige Zeitfenster. Die Methodenautorisierung greift weiterhin nach der Transport-Zulassung.

## Verbindungslimits und Lebenszyklus {#connection-limits-and-lifecycle}

`Netron` erzwingt `maxTotalConnections` (Standard **100**) und
`maxConnectionsPerPeer` (Standard **10**) über einen einzigen Connection-Manager. Ausstehende
eingehende Greetings belegen Kapazität. Ausgehende HTTP-Peer-Handles zählen ebenfalls mit;
eingehende HTTP-Requests verwenden ihre Transport-Middleware-Limits. Konfigurieren Sie die Limits
anhand der gemessenen Spitzenparallelität, bevor Sie ein älteres Build aktualisieren, bei dem diese
Einstellungen nur eine Warnung ausgegeben haben.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` meldet die tatsächlichen Verbindungen, die Anzahl pro Peer
und die Transport-Byte-Gesamtwerte. Slots werden bei Verbindungsabbruch, abgelehntem Handshake
und Shutdown freigegeben – einschließlich Clients, die niemals einen lauschenden Server starten.

Eine Peer-ID ist eine Routing-Identität, **keine Authentifizierung**. Eingehende Greetings können
eine bereits verbundene Identität nicht ersetzen. Verwenden Sie eine separate `Netron`-Instanz für jeden
gleichzeitig authentifizierten Principal; trennen Sie die alte Verbindung, bevor Sie
ihre Identität auf demselben Server wiederverwenden. IDs sind auf 256 Zeichen ohne
Leerzeichen/Steuerzeichen begrenzt. Ein Greeting muss in 4096 Bytes passen und innerhalb von
`connectTimeout` abgeschlossen sein.

Netron verwaltet den Reconnect gemeinsam mit dem Peer-Handshake. Roher Transport-Reconnect
ist für Sockets, die ihm gehören, deaktiviert, was konkurrierende Wiederherstellungsschleifen verhindert. Das Stoppen von
Netron bricht ausstehende Handshakes und Reconnects ab; verspätete Ergebnisse werden geschlossen.

Der Start ist nur erfolgreich, wenn jeder konfigurierte Server-Transport verfügbar ist und
gestartet wurde. Schlägt ein Listener fehl, wartet Netron auf den Abschluss der anderen Factories
und schließt dann alle erstellten Listener und Verbindungen über denselben Bereinigungspfad
wie `stop()`. Eine verspätete Factory kann keinen Socket nach einem fehlgeschlagenen Start zurücklassen.
Die WebSocket-Bereitschaft wartet auf den nativen Listener, einschließlich Host-Auflösung und
eines externen HTTP-Servers. Bind-Fehler lehnen den Start ab, statt einen bereiten
Adapter zurückzugeben. Port `0`, in den Optionen oder einer `ws://host:0`-Adresse, weist das Betriebssystem an, einen freien
Port zuzuweisen; er wählt niemals den Protokoll-Standard.
Ein gleichzeitiges `stop()` schließt sich diesem Lebenszyklus an; ein neues `start()` oder `connect()` wird abgelehnt,
während die Bereinigung läuft. Die Konfiguration bleibt für einen erneuten Versuch verfügbar.

Ein Fehler beim Schließen wird gemeldet, statt als sauberer Stopp behandelt zu werden. Andere Ressourcen
werden weiterhin freigegeben; fehlgeschlagene Listener bleiben registriert, sodass `stop()` es erneut versuchen kann.
`start()` kann keine Bereitschaft über einen Listener melden, der durch eine unvollständige Bereinigung zurückgeblieben ist.
Prüfen Sie den ursprünglichen Startfehler und etwaige Bereinigungsfehler, bevor Sie es erneut versuchen.

Persistente RPC-Verbindungen bleiben bis zum Verbindungsabbruch geleast. Poolgröße, Idle-Bereinigung
und Pool-Heartbeat-Optionen gelten für ungeleaste Reserveverbindungen, die direkt
über `connectionManager` verwaltet werden; sie erstellen weder zusätzliche RPC-Sockets noch verdrängen sie
einen ansonsten inaktiven persistenten Peer. Das Transport-Keepalive übernimmt deren Liveness.

## TLS {#tls}

Die Netron-Transporte stellen derzeit keine integrierte TLS-/`tls`-Option bereit.
Terminieren Sie TLS am Load Balancer, Ingress oder Reverse-Proxy
vor dem Prozess — HTTP und WebSocket passieren diese problemlos.
Für TCP zwischen Hosts betreiben Sie es über ein privates Netzwerk oder einen Tunnel.

Unix-Sockets benötigen keine Transportverschlüsselung; ihre Zugriffskontrolle erfolgt über
Dateisystemberechtigungen.

## Derselbe Service, mehrere Transports – was ändert sich? {#same-service-multiple-transports--what-changes}

Im Service-Code ändert sich nichts. Dieselbe Dispatch-Logik, derselbe Middleware-Stack, dasselbe Error-Mapping. Der Transport ist für den Methodenrumpf unsichtbar.

Einige clientseitige Unterschiede:

- **Browser** können nur HTTP und WebSocket verwenden.
- **Streaming-Methoden** (die `AsyncIterable<T>` zurückgeben) erfordern WS, TCP oder Unix – HTTP unterstützt kein Streaming.
- Der **WS-Verbindungsstatus** bleibt über Aufrufe hinweg erhalten. Das ursprüngliche Credential wird vor jedem Aufruf erneut validiert; ein Widerruf oder Rollenänderungen werden nicht zum Verbindungszeitpunkt eingefroren. HTTP authentifiziert pro Request.

## Die Transport-Registry {#the-transport-registry}

Transports sind modular erweiterbar. **Jede `Netron`-Instanz besitzt ihre eigene Registry** (`new TransportRegistry()` im Konstruktor), die `tcp`, `ws`/`websocket` und `unix` automatisch registriert. Sie können eigene hinzufügen, indem Sie das Transport-Interface implementieren und es **an der Instanz** registrieren:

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

`registerTransportServer` wirft `NotFound`, sofern der Name nicht zuvor registriert wurde; die Reihenfolge der beiden Aufrufe ist daher entscheidend.

Registrieren Sie benutzerdefinierte Transports auf jeder Netron-Instanz, die sie bereitstellt. Die Instanz ist Eigentümerin ihrer Transport-Registry.

## Transport-Verfügbarkeit über verschiedene Runtimes hinweg {#cross-runtime-transport-availability}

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

Titan und der Browser-Client dekodieren HTTP-Fehler über denselben `netron-protocol`-Vertrag. Numerische Codes, Dezimalstring-Codes und gemeinsame symbolische Codes behalten ihre Kategorie auf Peer-, Direct-Connection- und Per-Request-Hint-Pfaden bei. Unbekannte Anwendungssymbole verbleiben in `details.errorCode`, wobei der HTTP-Fehlerstatus als Kategorie dient. Request-, Correlation- und Trace-Header bleiben bei der Dekodierung erhalten. Eine 401/403-Abweisung darf nicht in einen internen Fehler oder einen wiederholbaren Ausfall umgewandelt werden.

Eine Request-Deadline deckt sowohl Response-Header als auch das Lesen des Bodys ab. Jeder gleichzeitige Request besitzt einen eigenen Cancellation-Controller; das Schließen der Verbindung bricht alle ausstehenden Requests ab. Ein gültiger Request, der über `connection.send()` gesendet wird, propagiert Transportfehler und entfernte Abweisungen an seinen Aufrufer. Ein Timeout bedeutet, dass keine Bestätigung empfangen wurde – nicht, dass eine entfernte Mutation rückgängig gemacht wurde.

## Anti-Patterns {#anti-patterns}

- **Standardmäßiges Binden aller vier Transports.** Jeder offene Transport bedeutet einen Port und eine Angriffsfläche. Binden Sie nur das, was benötigt wird.
- **HTTP für Hot Paths zwischen Services.** Der Framing-Overhead pro Aufruf überwiegt. Verwenden Sie innerhalb des Clusters TCP oder WS.
- **WebSocket für kurzlebige Clients.** Ein kurzlebiger Client, der sich verbindet, einen Aufruf ausführt und die Verbindung wieder trennt, zahlt den Verbindungsaufbau immer wieder neu. HTTP ist hier einfacher.
- **Belassen der Paketobergrenze beim Standardwert von 16 MiB.** Dimensionieren Sie `maxPacketSize` (und `maxRequestSize` bei HTTP) auf das herunter, was Ihr Vertrag tatsächlich benötigt – dies schützt vor versehentlicher Memory-Amplification bei Transports mit nicht vertrauenswürdigen Peers.
