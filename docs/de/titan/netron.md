---
sidebar_position: 1
id: "de/titan/netron"
slug: "/de/docs/titan/netron"
title: "RPC mit Netron"
description: "Eine transportagnostische RPC-Ebene – dieselbe Service-Oberfläche über HTTP, WebSocket, TCP und Unix."
locale: "de"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# RPC mit Netron {#netron-rpc}

Netron ist die von Titan bereitgestellte RPC-Ebene. Sie erfüllt genau eine Aufgabe: eine
TypeScript-Klasse nehmen, ihre Methoden über das Netzwerk bereitstellen und eingehende
Aufrufe wieder an die Methoden dispatchen. Das Wire-Format ist binäres msgpack; der
Vertrag ist das TypeScript-Interface.

Diese Seite ist der Einstiegspunkt für Netron. Die Details finden Sie hier:

| Seite                                             | Thema                                                             |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| [Services](./netron/services.md)                  | Definition von `@Service`-Klassen, Deskriptoren, Peers            |
| [Transports](./netron/transports.md)              | HTTP / WebSocket / TCP / Unix – wann Sie welchen Transport wählen |
| [Middleware](./netron/middleware.md)              | Aufrufweises Wrapping (Auth, Rate-Limiting, Tracing)              |
| [Authentifizierung](./netron/authentication.md)   | Identität, Claims, Policies                                       |
| [Streaming](./netron/streaming.md)                | AsyncIterable-Methoden, Backpressure                              |
| [Multi-Backend](./netron/multi-backend.md)        | Client → viele Server, Failover, Load-Balancing                   |
| [Serialisierung](./netron/serialization.md)       | Wire-Format, msgpack, benutzerdefinierte Codecs                   |

## Der kurze Überblick {#the-short-tour}

Server – definieren Sie den Service und binden Sie anschließend einen Transport-Server an die
laufende `Netron`-Instanz:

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

Das ist die zentrale API-Oberfläche. Versionierung, Routing, Serialisierung,
Fehler-Mapping und Trace-Propagation laufen vollständig dahinter ab.

> Der In-Browser-Client ist ein separates Paket
> (`@omnitron-dev/netron-browser`) mit eigener Verbindungs-API; diese
> Seite behandelt die serverseitige `@omnitron-dev/titan/netron`-Runtime.

## Was Netron ist {#what-netron-is}

Ein paar konkrete Dinge, jeweils mit bewusst begrenztem Umfang:

- **Ein Service-Deskriptor-System.** `@Service` registriert einen typisierten
  Vertrag; Clients lösen ihn anhand von Name und Version auf.
- **Eine Transport-Abstraktion.** Vier integrierte Transports, die alle
  dieselbe Service-Oberfläche teilen; erweiterbar um eigene Transports.
- **Eine Middleware-Pipeline (HTTP-Transport).** Aufrufweises Wrapping für
  Querschnittsanliegen – Auth, Rate-Limiting, Tracing, Logging. Die
  persistenten Transports (WS/TCP/Unix) erzwingen Auth direkt beim Dispatch
  statt über die Pipeline.
- **Ein Auth-Policy-Framework.** Authentifizierung und Autorisierung sind
  getrennte Belange mit zusammensetzbaren Policies über `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Ein Multi-Backend-Client.** Ein einzelner Client kann an viele Server routen –
  mit Health-basiertem Failover, Circuit Breaking und Service-spezifischen
  Routing-Regeln.
- **Ein Streaming-Primitiv.** `NetronReadableStream` /
  `NetronWritableStream` (Node-Streams im Object-Mode über `readable-stream`) übertragen
  langlebige Daten über WebSocket / TCP / Unix. Eine `async *`-Generatormethode wird
  für Remote-Aufrufer automatisch in einen Stream verpackt.

## Was Netron nicht ist {#what-netron-is-not}

- **Kein Service-Mesh.** Discovery, mTLS und Traffic-Shaping auf
  Cluster-Ebene liegen außerhalb des Umfangs. Nutzen Sie dafür ein echtes Mesh (Linkerd, Istio,
  Consul Connect).
- **Keine Queue.** Netron-Aufrufe sind Request/Response; die Antwort
  kann ein Stream sein. Für entkoppelte Aufgaben verwenden Sie
  [`titan-events`](./modules/events) oder
  [`titan-notifications`](./modules/notifications).
- **Keine Schema-Sprache.** Das TypeScript-Interface ist das Schema.
  Keine `.proto`-Dateien, kein OpenAPI-YAML.

## Performance-Merkmale {#performance-characteristics}

Kosten pro Aufruf über eine aufgewärmte Verbindung (HTTP/1.1, localhost,
ohne Middleware):

| Operation                          | Ungefähre Kosten  |
| ---------------------------------- | ----------------- |
| msgpack-Kodierung (kleine Payload) | 5–10 µs           |
| Service-Deskriptor-Lookup          | <1 µs             |
| Validierung (typisches Schema)     | 1–5 µs            |
| Methodenaufruf (Ihr Code)          | variiert          |
| msgpack-Dekodierung                | 5–10 µs           |
| HTTP-Framing                       | 50–200 µs         |

Für anhaltenden Durchsatz verwenden Sie WebSocket (ohne HTTP-Framing-Kosten
pro Aufruf) oder TCP. Für kurzlebige Clients mit Lastspitzen eignet sich HTTP gut und funktioniert
über jeden Reverse-Proxy.
