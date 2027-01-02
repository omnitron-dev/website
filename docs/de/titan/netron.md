---
sidebar_position: 1
id: "de/titan/netron"
slug: "/de/docs/titan/netron"
title: "Netron-RPC"
description: "Eine transportagnostische RPC-Ebene – dieselbe Service-Oberfläche über HTTP, WebSocket, TCP und Unix."
locale: "de"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Netron-RPC {#netron-rpc}

Netron ist die RPC-Ebene, die mit Titan ausgeliefert wird. Sie hat genau eine Aufgabe: eine TypeScript-Klasse nehmen, ihre Methoden über das Netzwerk bereitstellen und eingehende Aufrufe wieder an die Methoden weiterleiten. Persistente Paket-Transports (WebSocket, TCP, Unix) verwenden binäres msgpack, während HTTP auf JSON setzt; der Vertrag ist das TypeScript-Interface.

Diese Seite ist der Einstiegspunkt für Netron. Die Details finden Sie hier:

| Seite                                             | Thema                                                  |
| ------------------------------------------------- | ------------------------------------------------------ |
| [Services](./netron/services.md)                  | `@Service`-Klassen, Deskriptoren und Peers definieren  |
| [Transports](./netron/transports.md)              | HTTP / WebSocket / TCP / Unix – wann Sie was wählen    |
| [Middleware](./netron/middleware.md)              | Aufrufweises Wrapping (Auth, Rate-Limiting, Tracing)   |
| [Authentifizierung](./netron/authentication.md)   | Identität, Claims, Policies                            |
| [Streaming](./netron/streaming.md)                | AsyncIterable-Methoden, Backpressure                   |
| [Multi-Backend](./netron/multi-backend.md)        | Client → viele Server, Failover, Load-Balancing        |
| [Serialisierung](./netron/serialization.md)       | Wire-Format, msgpack, benutzerdefinierte Codecs        |

## Der kurze Rundgang {#the-short-tour}

Server – definieren Sie den Service und binden Sie dann einen Transport-Server an die laufende `Netron`-Instanz:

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

Das ist die zentrale API-Oberfläche. Versionierung, Routing, Serialisierung und Fehlerabbildung geschehen vollständig dahinter (für verteilte Trace-Propagierung binden Sie `@omnitron-dev/titan/tracing` explizit in Middleware und ausgehenden Aufrufern ein).

> Der In-Browser-Client ist ein separates Paket
> (`@omnitron-dev/netron-browser`) mit einer eigenen Verbindungs-API; diese
> Seite behandelt die serverseitige `@omnitron-dev/titan/netron`-Runtime.

## Was Netron ist {#what-netron-is}

Einige konkrete Dinge, jeweils mit einem bewusst gewählten Umfang:

- **Ein Service-Deskriptor-System.** `@Service` registriert einen typisierten
  Vertrag; Clients lösen ihn über Name und Version auf.
- **Eine Transport-Abstraktion.** Vier integrierte Transports, die alle
  dieselbe Service-Oberfläche teilen; erweiterbar für eigene Implementierungen.
- **Eine Middleware-Pipeline (HTTP-Transport).** Aufrufweises Wrapping für
  Querschnittsanliegen – Auth, Rate-Limiting, Tracing, Logging. Die
  persistenten Transports (WS/TCP/Unix) setzen Auth direkt beim Dispatch
  durch und nicht über die Pipeline.
- **Ein Auth-Policy-Framework.** Authentifizierung und Autorisierung sind
  getrennte Belange mit zusammensetzbaren Policies über `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Ein Multi-Backend-Client.** Ein einzelner Client kann Anfragen an viele Server
  routen – mit Health-basiertem Failover, Circuit-Breaking und servicebezogenen
  Routing-Regeln.
- **Ein Streaming-Primitiv.** `NetronReadableStream` /
  `NetronWritableStream` (Node-Streams im Object-Mode über `readable-stream`) übertragen
  langlebige Daten über WebSocket / TCP / Unix. Eine `async *`-Generatormethode wird
  für entfernte Aufrufer automatisch in einen Stream verpackt.

## Was Netron nicht ist {#what-netron-is-not}

- **Kein Service Mesh.** Discovery, mTLS und Traffic-Shaping auf
  Cluster-Ebene liegen außerhalb des Umfangs. Nutzen Sie dafür ein echtes Mesh
  (Linkerd, Istio, Consul Connect).
- **Keine Queue.** Netron-Aufrufe folgen dem Request/Response-Modell; die Antwort
  kann ein Stream sein. Für entkoppelte Aufgaben verwenden Sie
  [`titan-events`](./modules/events) oder
  [`titan-notifications`](./modules/notifications).
- **Keine Schema-Sprache.** Das TypeScript-Interface ist das Schema.
  Keine `.proto`-Dateien, kein OpenAPI-YAML.

## Leistungsmerkmale {#performance-characteristics}

Kosten pro Aufruf über eine aufgewärmte Verbindung (HTTP/1.1 mit JSON, localhost,
ohne Middleware – binäres msgpack-Encode/Decode über WebSocket/TCP/Unix liegt bei ~5–10 µs):

| Vorgang                         | Ungefähre Kosten  |
| ------------------------------- | ----------------- |
| JSON-Encode (kleine Payload)    | 5–15 µs           |
| Service-Deskriptor-Lookup       | <1 µs             |
| Validierung (typisches Schema)  | 1–5 µs            |
| Methodenaufruf (Ihr Code)       | variiert          |
| JSON-Decode                     | 5–15 µs           |
| HTTP-Framing                    | 50–200 µs         |

Für anhaltenden Durchsatz verwenden Sie WebSocket (keine HTTP-Framing-Kosten pro
Aufruf) oder TCP. Für sporadische, kurzlebige Clients eignet sich HTTP problemlos
und funktioniert über jeden Reverse Proxy.
