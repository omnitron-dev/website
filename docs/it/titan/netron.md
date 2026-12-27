---
sidebar_position: 1
id: "it/titan/netron"
slug: "/it/docs/titan/netron"
title: "RPC di Netron"
description: "Un piano RPC indipendente dal trasporto: la stessa superficie di servizio su HTTP, WebSocket, TCP e Unix."
locale: "it"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# RPC di Netron {#netron-rpc}

Netron è il piano RPC fornito da Titan. Fa una cosa sola: prende una
classe TypeScript, ne espone i metodi sulla rete e instrada le chiamate
in ingresso verso i rispettivi metodi. Il formato di trasporto è msgpack
binario; il contratto è l'interfaccia TypeScript.

Questa pagina è il punto di ingresso per Netron. I dettagli operativi si trovano in:

| Pagina                                            | Argomento                                                 |
| ------------------------------------------------- | --------------------------------------------------------- |
| [Servizi](./netron/services.md)                   | Definizione di classi `@Service`, descrittori, peer       |
| [Trasporti](./netron/transports.md)               | HTTP / WebSocket / TCP / Unix — quando scegliere cosa     |
| [Middleware](./netron/middleware.md)              | Wrapping per singola chiamata (auth, rate limit, tracing) |
| [Autenticazione](./netron/authentication.md)      | Identità, claim, policy                                   |
| [Streaming](./netron/streaming.md)                | Metodi AsyncIterable, backpressure                        |
| [Multi-backend](./netron/multi-backend.md)        | Client → molti server, failover, load balancing           |
| [Serializzazione](./netron/serialization.md)      | Formato wire, msgpack, codec personalizzati               |

## Panoramica rapida {#the-short-tour}

Server — definisci il servizio, quindi associa un server di trasporto
all'istanza `Netron` in esecuzione:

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

Client — connettiti per ottenere un `RemotePeer`, quindi risolvi un proxy tipizzato:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Questa è la superficie API principale. Versionamento, routing, serializzazione,
mappatura degli errori e propagazione delle trace avvengono tutti dietro le quinte.

> Il client in-browser è un pacchetto separato
> (`@omnitron-dev/netron-browser`) con una propria API di connessione; questa
> pagina copre il runtime lato server `@omnitron-dev/titan/netron`.

## Che cos'è Netron {#what-netron-is}

Alcuni elementi specifici, ciascuno con un ambito ben definito:

- **Un sistema di descrittori di servizio.** `@Service` registra un
  contratto tipizzato; i client lo risolvono per nome e versione.
- **Un'astrazione di trasporto.** Quattro trasporti integrati, tutti con
  la stessa superficie di servizio; estensibile per quelli personalizzati.
- **Una pipeline di middleware (trasporto HTTP).** Wrapping per singola chiamata
  per esigenze trasversali — auth, rate limiting, tracing, logging. I
  trasporti persistenti (WS/TCP/Unix) applicano l'autenticazione inline al dispatch
  anziché attraverso la pipeline.
- **Un framework di policy di autenticazione.** Autenticazione e autorizzazione sono
  aspetti separati con policy componibili tramite `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Un client multi-backend.** Un singolo client può instradare verso molti server
  con failover basato sullo stato di salute, circuit breaking e regole di routing
  per singolo servizio.
- **Una primitiva di streaming.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) trasportano dati a lunga durata su
  WebSocket / TCP / Unix. Un metodo generatore `async *` viene
  incapsulato automaticamente in uno stream per i chiamanti remoti.

## Cosa non è Netron {#what-netron-is-not}

- **Non è una service mesh.** Discovery, mTLS e traffic shaping a livello di
  cluster sono fuori ambito. Usa una vera mesh (Linkerd, Istio,
  Consul Connect) per questo.
- **Non è una coda.** Le chiamate Netron sono di tipo request/response; la risposta
  può essere uno stream. Per il lavoro disaccoppiato, usa
  [`titan-events`](./modules/events) o
  [`titan-notifications`](./modules/notifications).
- **Non è un linguaggio di schema.** L'interfaccia TypeScript è lo schema.
  Nessun file `.proto`, nessun YAML OpenAPI.

## Caratteristiche prestazionali {#performance-characteristics}

Costo per chiamata su una connessione già avviata (HTTP/1.1, localhost,
senza middleware):

| Operazione                         | Costo approssimativo |
| ---------------------------------- | -------------------- |
| Codifica msgpack (payload piccolo) | 5–10 µs              |
| Lookup del descrittore di servizio | <1 µs                |
| Validazione (schema tipico)        | 1–5 µs               |
| Invocazione metodo (tuo codice)    | variabile            |
| Decodifica msgpack                 | 5–10 µs              |
| Framing HTTP                       | 50–200 µs            |

Per un throughput sostenuto, usa WebSocket (nessun costo di framing HTTP per
chiamata) oppure TCP. Per client brevi e a raffica, HTTP va benissimo e funziona
attraverso qualsiasi reverse proxy.
