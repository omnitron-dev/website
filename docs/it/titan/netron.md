---
sidebar_position: 1
id: "it/titan/netron"
slug: "/it/docs/titan/netron"
title: "RPC Netron"
description: "Un piano RPC indipendente dal trasporto — la stessa superficie di servizio su HTTP, WebSocket, TCP e Unix."
locale: "it"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# RPC Netron {#netron-rpc}

Netron è il piano RPC incluso in Titan. Fa una sola cosa: prende una classe TypeScript, ne espone i metodi sulla rete e instrada le chiamate in ingresso verso tali metodi. I trasporti persistenti a pacchetti (WebSocket, TCP, Unix) utilizzano il formato binario msgpack, mentre HTTP utilizza JSON; il contratto è l'interfaccia TypeScript.

Questa pagina è il punto di ingresso per Netron. I meccanismi interni sono descritti in:

| Pagina                                            | Argomento                                                   |
| ------------------------------------------------- | ----------------------------------------------------------- |
| [Servizi](./netron/services.md)                   | Definizione di classi `@Service`, descrittori e peer        |
| [Trasporti](./netron/transports.md)               | HTTP / WebSocket / TCP / Unix — quando scegliere quale      |
| [Middleware](./netron/middleware.md)              | Wrapping per singola chiamata (auth, rate limit, tracing)   |
| [Autenticazione](./netron/authentication.md)      | Identità, claim e policy                                    |
| [Streaming](./netron/streaming.md)                | Metodi AsyncIterable, backpressure                          |
| [Multi-backend](./netron/multi-backend.md)        | Client → più server, failover, bilanciamento del carico     |
| [Serializzazione](./netron/serialization.md)      | Formato wire, msgpack, codec personalizzati                 |

## Breve panoramica {#the-short-tour}

Lato server — definisci il servizio, quindi associa un server di trasporto all'istanza `Netron` in esecuzione:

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

Lato client — connettiti per ottenere un `RemotePeer`, quindi risolvi un proxy tipizzato:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Questa è la superficie API principale. Versioning, routing, serializzazione e mappatura degli errori avvengono tutti dietro le quinte (per la propagazione delle tracce distribuite, collega `@omnitron-dev/titan/tracing` in modo esplicito nei middleware e nei chiamanti in uscita).

> Il client in-browser è un pacchetto separato
> (`@omnitron-dev/netron-browser`) con una propria API di connessione; questa
> pagina riguarda il runtime lato server `@omnitron-dev/titan/netron`.

## Cos'è Netron {#what-netron-is}

Alcuni aspetti specifici, ciascuno con un ambito ben definito:

- **Un sistema di descrittori di servizio.** `@Service` registra un contratto
  tipizzato; i client lo risolvono per nome e versione.
- **Un'astrazione del trasporto.** Quattro trasporti integrati, tutti basati
  sulla stessa superficie di servizio; estensibile con trasporti personalizzati.
- **Una pipeline di middleware (trasporto HTTP).** Wrapping per singola chiamata
  per funzionalità trasversali — autenticazione, rate limiting, tracing e logging.
  I trasporti persistenti (WS/TCP/Unix) applicano l'autenticazione inline al
  momento del dispatch anziché tramite la pipeline.
- **Un framework di policy di autenticazione.** Autenticazione e autorizzazione
  sono responsabilità separate con policy componibili tramite `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Un client multi-backend.** Un singolo client può instradare verso più server
  con failover basato sullo stato di salute, circuit breaking e regole di routing
  per singolo servizio.
- **Una primitiva di streaming.** `NetronReadableStream` /
  `NetronWritableStream` (stream Node in modalità object tramite `readable-stream`)
  trasportano dati a lungo termine su WebSocket / TCP / Unix. Un metodo generatore
  `async *` viene incapsulato automaticamente in uno stream per i chiamanti remoti.

## Cosa non è Netron {#what-netron-is-not}

- **Non è una service mesh.** Service discovery, mTLS e traffic shaping a
  livello di cluster sono fuori ambito. Usa una vera service mesh (Linkerd,
  Istio, Consul Connect) per questo.
- **Non è una coda.** Le chiamate Netron sono di tipo richiesta/risposta; la
  risposta può essere uno stream. Per attività disaccoppiate, usa
  [`titan-events`](./modules/events) o
  [`titan-notifications`](./modules/notifications).
- **Non è un linguaggio di schema.** L'interfaccia TypeScript è lo schema.
  Nessun file `.proto`, nessun YAML OpenAPI.

## Caratteristiche prestazionali {#performance-characteristics}

Costo per singola chiamata su una connessione già avviata (HTTP/1.1 con JSON,
localhost, senza middleware — la codifica/decodifica binaria msgpack su
WebSocket/TCP/Unix è di ~5–10 µs):

| Operazione                          | Costo approssimativo |
| ----------------------------------- | -------------------- |
| Codifica JSON (payload piccolo)     | 5–15 µs              |
| Lookup del descrittore di servizio  | <1 µs                |
| Validazione (schema tipico)         | 1–5 µs               |
| Invocazione del metodo (tuo codice) | variabile            |
| Decodifica JSON                     | 5–15 µs              |
| Framing HTTP                        | 50–200 µs            |

Per un throughput sostenuto, utilizza WebSocket (nessun costo di framing HTTP
per singola chiamata) oppure TCP. Per client intermittenti di breve durata,
HTTP è adeguato e funziona attraverso qualsiasi reverse proxy.
