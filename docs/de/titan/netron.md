---
sidebar_position: 1
id: "de/titan/netron"
slug: "/de/docs/titan/netron"
title: "Netron-RPC"
description: "Eine transportagnostische RPC-Ebene — identische Service-Oberfläche über HTTP, WebSocket, TCP und Unix."
locale: "de"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Netron-RPC {#netron-rpc}

Netron ist die von Titan bereitgestellte RPC-Ebene. Sie hat genau eine Aufgabe: eine TypeScript-Klasse entgegennehmen, ihre Methoden über das Netzwerk bereitstellen und eingehende Aufrufe wieder an die entsprechenden Methoden weiterleiten. Das Wire-Format ist binäres msgpack; der Vertrag ist das TypeScript-Interface.

Diese Seite dient als Einstiegspunkt für Netron. Die Details finden Sie hier:

| Seite                                             | Thema                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| [Services](./netron/services.md)                  | `@Service`-Klassen, Deskriptoren und Peers definieren                  |
| [Transporte](./netron/transports.md)              | HTTP / WebSocket / TCP / Unix — wann sich welcher Transport eignet     |
| [Middleware](./netron/middleware.md)              | Wrapper pro Aufruf (Authentifizierung, Rate-Limiting, Tracing)         |
| [Authentifizierung](./netron/authentication.md) | Identität, Claims, Policies                                            |
| [Streaming](./netron/streaming.md)                | AsyncIterable-Methoden, Backpressure                                   |
| [Multi-Backend](./netron/multi-backend.md)        | Client → viele Server, Failover, Load-Balancing                        |
| [Serialisierung](./netron/serialization.md)       | Wire-Format, msgpack, benutzerdefinierte Codecs                        |

## Der schnelle Rundgang {#the-short-tour}

Server — definieren Sie den Service und binden Sie anschließend einen Transport-Server an die laufende `Netron`-Instanz:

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

Client — stellen Sie eine Verbindung her, um einen `RemotePeer` zu erhalten, und lösen Sie anschließend einen typisierten Proxy auf:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Das ist die zentrale API-Oberfläche. Versionierung, Routing, Serialisierung, Fehlerabbildung und Trace-Propagation laufen vollständig im Hintergrund ab.

> Der Client für den Browser ist ein separates Paket
> (`@omnitron-dev/netron-browser`) mit einer eigenen Verbindungs-API; diese
> Seite behandelt die serverseitige `@omnitron-dev/titan/netron`-Runtime.

## Was Netron ist {#what-netron-is}

Einige klar umrissene Bestandteile mit jeweils bewusst gesetztem Fokus:

- **Ein Service-Deskriptor-System.** `@Service` registriert einen typisierten
  Vertrag; Clients lösen ihn über Name und Version auf.
- **Eine Transport-Abstraktion.** Vier Transporte sind integriert und teilen
  sich dieselbe Service-Oberfläche; für eigene Transporte erweiterbar.
- **Eine Middleware-Pipeline (HTTP-Transport).** Kapselung pro Aufruf für
  Querschnittsaufgaben — Authentifizierung, Rate-Limiting, Tracing und Logging.
  Die persistenten Transporte (WS/TCP/Unix) setzen die Authentifizierung direkt
  beim Dispatch statt über die Pipeline durch.
- **Ein Auth-Policy-Framework.** Authentifizierung und Autorisierung sind
  getrennt und lassen sich über `BuiltInPolicies` (`requireRole`,
  `requireAnyRole`, `requirePermission`, …) zu Policies kombinieren.
- **Ein Multi-Backend-Client.** Ein einzelner Client kann Anfragen an viele
  Server routen — inklusive Health-basiertem Failover, Circuit Breaking und
  Routing-Regeln pro Service.
- **Ein Streaming-Primitiv.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) übertragen langlebige Datenströme
  über WebSocket / TCP / Unix. Eine `async *`-Generatormethode wird für
  entfernte Aufrufer automatisch in einen Stream verpackt.

## Was Netron nicht ist {#what-netron-is-not}

- **Kein Service Mesh.** Discovery, mTLS und clusterweites Traffic-Shaping
  liegen außerhalb des Umfangs. Nutzen Sie dafür ein echtes Service Mesh
  (Linkerd, Istio, Consul Connect).
- **Keine Queue.** Netron-Aufrufe folgen dem Request/Response-Muster, wobei
  die Antwort auch ein Stream sein kann. Für entkoppelte Verarbeitung
  verwenden Sie [`titan-events`](./modules/events) oder
  [`titan-notifications`](./modules/notifications).
- **Keine Schema-Sprache.** Das TypeScript-Interface ist das Schema. Keine
  `.proto`-Dateien, kein OpenAPI-YAML.

## Performance-Eigenschaften {#performance-characteristics}

Kosten pro Aufruf auf einer aufgewärmten Verbindung (HTTP/1.1, localhost,
ohne Middleware):

| Operation                          | Ungefähre Kosten |
| ---------------------------------- | ---------------- |
| msgpack-Codierung (kleine Payload) | 5–10 µs          |
| Service-Deskriptor-Lookup          | <1 µs            |
| Validierung (typisches Schema)     | 1–5 µs           |
| Methodenaufruf (Ihr Code)          | variiert         |
| msgpack-Decodierung                | 5–10 µs          |
| HTTP-Framing                       | 50–200 µs        |

Für dauerhaft hohen Durchsatz empfiehlt sich WebSocket (ohne
HTTP-Framing-Kosten pro Aufruf) oder TCP. Für kurzlebige Clients mit
Lastspitzen eignet sich HTTP problemlos und funktioniert über jeden Reverse
Proxy.
