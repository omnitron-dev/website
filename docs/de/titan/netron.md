---
sidebar_position: 1
id: "de/titan/netron"
slug: "/de/docs/titan/netron"
title: "Netron-RPC"
description: "Eine transportagnostische RPC-Ebene – dieselbe Service-Oberfläche über HTTP, WebSocket, TCP und Unix."
locale: "de"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# Netron-RPC {#netron-rpc}

Netron ist die RPC-Ebene, die Titan mitbringt. Sie erfüllt genau eine Aufgabe: Sie nimmt eine TypeScript-Klasse, stellt deren Methoden über das Netzwerk bereit und leitet eingehende Aufrufe an diese Methoden weiter. Das Wire-Format ist binäres msgpack; der Vertrag ist das TypeScript-Interface.

Diese Seite dient als Einstiegspunkt für Netron. Die Details finden Sie hier:

| Seite                                             | Thema                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| [Services](./netron/services.md)                  | `@Service`-Klassen, Deskriptoren und Peers definieren              |
| [Transporte](./netron/transports.md)              | HTTP / WebSocket / TCP / Unix – wann sich welcher Transport eignet |
| [Middleware](./netron/middleware.md)              | Aufrufbezogenes Wrapping (Auth, Rate-Limiting, Tracing)            |
| [Authentifizierung](./netron/authentication.md)   | Identität, Claims, Policies                                        |
| [Streaming](./netron/streaming.md)                | AsyncIterable-Methoden, Backpressure                               |
| [Multi-Backend](./netron/multi-backend.md)        | Client → viele Server, Failover, Load-Balancing                    |
| [Serialisierung](./netron/serialization.md)       | Wire-Format, msgpack, benutzerdefinierte Codecs                    |

## Der kurze Überblick {#the-short-tour}

Server – definieren Sie den Service und binden Sie anschließend einen Transport-Server an die laufende `Netron`-Instanz:

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

Client – stellen Sie eine Verbindung her, um einen `RemotePeer` zu erhalten, und lösen Sie dann einen typisierten Proxy auf:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Das ist die zentrale API-Oberfläche. Versionierung, Routing, Serialisierung und Fehler-Mapping geschehen im Hintergrund (für die verteilte Trace-Propagation binden Sie `@omnitron-dev/titan/tracing` explizit in Middleware und ausgehenden Aufrufern ein).

> Der Browser-Client ist ein separates Paket
> (`@omnitron-dev/netron-browser`) mit eigener Verbindungs-API; diese
> Seite behandelt die serverseitige `@omnitron-dev/titan/netron`-Runtime.

## Was Netron ist {#what-netron-is}

Einige gezielte Bausteine, jeweils mit klar abgegrenztem Umfang:

- **Ein Service-Deskriptor-System.** `@Service` registriert einen
  typisierten Vertrag; Clients lösen ihn anhand von Name und Version auf.
- **Eine Transportabstraktion.** Vier integrierte Transporte, die sich alle
  dieselbe Service-Oberfläche teilen; erweiterbar für eigene Transporte.
- **Eine Middleware-Pipeline (HTTP-Transport).** Aufrufbezogenes Wrapping für
  Querschnittsaufgaben – Authentifizierung, Rate-Limiting, Tracing, Logging.
  Die persistenten Transporte (WS/TCP/Unix) erzwingen die Authentifizierung
  direkt beim Dispatch statt über die Pipeline.
- **Ein Auth-Policy-Framework.** Authentifizierung und Autorisierung sind
  getrennt, mit kombinierbaren Policies über `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Ein Multi-Backend-Client.** Ein einzelner Client kann an viele Server
  routen – mit zustandsabhängigem Failover, Circuit-Breaking und
  dienstspezifischen Routing-Regeln.
- **Ein Streaming-Primitiv.** `NetronReadableStream` /
  `NetronWritableStream` (Node-Streams im Object-Mode über `readable-stream`)
  übertragen langlebige Datenströme über WebSocket / TCP / Unix. Eine
  `async *`-Generatormethode wird für entfernte Aufrufer automatisch in einen
  Stream verpackt.

## Was Netron nicht ist {#what-netron-is-not}

- **Kein Service-Mesh.** Service-Discovery, mTLS und Traffic-Shaping auf
  Cluster-Ebene liegen außerhalb des Umfangs. Nutzen Sie dafür ein echtes Mesh
  (Linkerd, Istio, Consul Connect).
- **Keine Warteschlange.** Netron-Aufrufe folgen dem Request/Response-Modell;
  die Antwort kann dabei ein Stream sein. Für entkoppelte Aufgaben nutzen Sie
  [`titan-events`](./modules/events) oder
  [`titan-notifications`](./modules/notifications).
- **Keine Schemasprache.** Das TypeScript-Interface ist das Schema.
  Keine `.proto`-Dateien, kein OpenAPI-YAML.

## Performance-Eigenschaften {#performance-characteristics}

Kosten pro Aufruf über eine aufgewärmte Verbindung (HTTP/1.1, localhost,
ohne Middleware):

| Vorgang                            | Ungefähre Kosten  |
| ---------------------------------- | ----------------- |
| msgpack-Kodierung (kleine Payload) | 5–10 µs           |
| Service-Deskriptor-Lookup          | <1 µs             |
| Validierung (typisches Schema)     | 1–5 µs            |
| Methodenaufruf (Ihr Code)          | variiert          |
| msgpack-Dekodierung                | 5–10 µs           |
| HTTP-Framing                       | 50–200 µs         |

Für dauerhaft hohen Durchsatz verwenden Sie WebSocket (keine
HTTP-Framing-Kosten pro Aufruf) oder TCP. Für kurzlebige Clients mit
sporadischen Lastspitzen ist HTTP gut geeignet und funktioniert über jeden
Reverse-Proxy.
