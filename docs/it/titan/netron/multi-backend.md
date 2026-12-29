---
sidebar_position: 6
id: "it/titan/netron/multi-backend"
slug: "/it/docs/titan/netron/multi-backend"
title: "Client multi-backend"
description: "Un solo client, molti server — pool, failover e routing a livello di metodo."
locale: "it"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Client multi-backend {#multi-backend}

Un `MultiBackendClient` è un client Netron che distribuisce le richieste su più
server. Espone la stessa interfaccia di un client a singolo backend; la
selezione del backend è interna. È esportato da
`@omnitron-dev/titan/netron/multi-backend`, e la forma delle sue opzioni corrisponde
all'interfaccia `MultiBackendClientOptions` in
`packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Usalo quando hai:

- **Repliche di lettura.** Letture in round-robin sulle repliche; le scritture vanno
  al primario.
- **Backend sharded.** Routing basato su chiave di richiesta (ID utente, ID tenant).
- **Destinazioni di failover.** I backend sani servono il traffico; quelli non sani
  vengono esclusi e rientrano quando i probe hanno successo.

## L'esempio minimo {#the-minimal-example}

Ogni backend richiede un `id` univoco e un `url`:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

I metodi di ciclo di vita e topologia su `MultiBackendClient` includono `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` e
`getBackendStatuses()`. Il client emette gli eventi `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` e
`'failover'`.

Se la chiamata fallisce e `failover` è attivo (impostazione predefinita), il client
ritenta su un altro backend (fino a `maxFailoverAttempts`, predefinito 2).

## Strategie {#strategies}

La strategia di bilanciamento del carico è un `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`),
impostato su una rotta (`router.routes[].strategy`) oppure come
`router.defaultStrategy` (predefinito `round-robin`). Il router esegue il dispatch
in `ServiceRouter.selectBackend`:

| Strategia            | Comportamento                                          |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Scorre i backend in modo uniforme (predefinito)        |
| `random`             | Sceglie un backend casualmente                         |
| `least-connections`  | Invia al backend con il minor numero di connessioni attive |
| `weighted`           | Selezione casuale pesata tramite `BackendConfig.weight` (riportato in `BackendStatus.weight`; se non impostato assume il valore predefinito `1`, un valore esplicito `<= 0` drena il traffico con peso `0`, ripiegando su una scelta casuale uniforme solo se il peso totale è `<= 0`) |

Questi quattro sono gli unici valori consentiti dal tipo e dal dispatch. Non
esistono strategie `sticky`, `least-busy` o `primary`, né alcun
hook `stickyKey`/`sessionAffinity`. La semantica "primario/fallback" è
espressa tramite le liste `backends` e `fallback` di una rotta
(la gestione di `backends`/`fallback` della rotta in `ServiceRouter`), non tramite il nome di una strategia.

## Regole di routing a livello di servizio {#service-level-routing-rules}

Il routing effettua il matching sul **nome del servizio** (con wildcard `*`) — non sul
metodo. Configuralo in `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Una rotta punta a **id** di backend. Gli id in `fallback` vengono provati quando i
`backends` primari non sono disponibili. Imposta `router.localityAware: true` con
`router.clientRegion` e `BackendConfig.region` per ogni backend per preferire i backend
locali prima di effettuare il fallback tra regioni; passa
`context.backendId` nella singola chiamata per forzare il routing verso un backend specifico. Per separare letture e
scritture per metodo, esponile come servizi distinti (ad es. `orders` e
`orders-read`) e instradale per servizio.

## Monitoraggio dello stato di salute {#health-monitoring}

Le opzioni di health-check sono campi **piatti** di primo livello (`MultiBackendClientOptions` in `types.ts`),
non un oggetto `health` annidato:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Non esiste un campo `timeoutMs` per singolo controllo. Il router filtra qualsiasi
backend il cui `health` sia `'unhealthy'` prima della selezione
(in `ServiceRouter`, prima della selezione), quindi i backend non sani escono dalla
rotazione; il pool continua a interrogarli e rientrano non appena viene
raggiunta la soglia `healthyThreshold` di successi consecutivi.

## Failover {#failover}

`failover` è un **booleano** (predefinito `true`), non un oggetto di opzioni,
e `maxFailoverAttempts` (predefinito 2) limita il numero di tentativi:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Il ciclo di failover (il catch nel ciclo di failover di `MultiBackendClient`) ritenta su **qualsiasi**
errore lanciato — non esiste alcun hook classificatore `retriableErrors`, quindi il
blocco catch non ispeziona l'errore prima di riprovare. Tuttavia,
salterà un candidato il cui circuit breaker è aperto
(`isCircuitClosed`). Una singola chiamata può escludersi completamente dal failover
tramite `hints.noFailover` per singola richiesta (`hints.noFailover`).

Per l'*isolamento* dei guasti, configura il **circuit breaker** (`circuitBreaker` in `types.ts`)
— questo è il vero meccanismo per escludere un backend difettoso. Traccia
i fallimenti per singolo backend ed esegue la transizione chiuso → aperto → semi-aperto
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Solo i fallimenti all'interno di `window` concorrono al raggiungimento di `threshold`; quelli più vecchi
scadono. Un successo nello stato semi-aperto chiude il circuito e azzera la
cronologia. Pertanto, il circuit breaker misura un *tasso* di fallimenti — tre errori distanziati
di un minuto con una finestra di 60s non coincidono mai e il circuito rimane
chiuso.

## Modello di connessione {#connection-model}

Non esiste un connection pool dimensionabile. `BackendPool` mantiene un
`BackendClient` per ciascun id di backend (`BackendPool`), e ogni
`BackendClient` mantiene al più un trasporto — un singolo
`HttpTransportClient` *oppure* una singola `WebSocketConnection`
(`BackendClient`), scelto tramite il campo `transport` del backend.
L'opzione `pool: { min, max, idleTimeoutMs }` per backend non è un'opzione reale.

## Osservabilità {#observability}

Traccia la latenza per chiamata e il backend scelto (la struttura esatta delle metriche
dipende dal tuo layer di metriche — esempio illustrativo):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Utile per individuare traffico sbilanciato, backend lenti o
eventi di failover passati inosservati.

## Quando non usare MultiBackend {#when-not-to-use-multibackend}

- **Un solo backend.** Connetti un singolo peer
  (`netron.connect(url)` → `queryInterface`) — è più semplice.
- **Routing cross-region.** Un client in una regione che instrada tra
  regioni aggiunge una latenza di round-trip che un load balancer regionale
  nasconde meglio. Sposta la logica multi-backend sul LB.
- **Sessioni stateful.** Le connessioni WebSocket mantengono stato di sessione.
  Un client multi-backend può reinstradare a metà sessione, compromettendo
  lo stato. Per sessioni stateful, fissa la connessione a un backend.

## Anti-pattern {#anti-patterns}

- **Instradare un intero servizio ad alto traffico su un solo backend.** Una rotta che fissa
  un servizio molto trafficato a un singolo id di backend rinuncia alla distribuzione del carico. Assegna
  ai servizi più intensi più backend con `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` troppo aggressivo.** Contrassegnare un backend come non sano
  dopo un solo fallimento è vulnerabile al rumore transitorio. Tre (il valore predefinito) è una buona
  base; aumentalo per reti molto instabili.
- **Affidarsi al failover per mascherare errori applicativi.** Attualmente il failover
  ritenta su qualsiasi errore, quindi un errore applicativo deterministico verrà
  ritentato su ogni backend e fallirà comunque. Preferisci il circuit
  breaker per i guasti infrastrutturali e non fare affidamento sul failover per
  coprire errori di classe 4xx.
