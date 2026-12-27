---
sidebar_position: 6
id: "it/titan/netron/multi-backend"
slug: "/it/docs/titan/netron/multi-backend"
title: "Client multi-backend"
description: "Un client, più server — pool, failover e routing a livello di metodo."
locale: "it"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Client multi-backend {#multi-backend}

Un `MultiBackendClient` è un client Netron che distribuisce le richieste verso più
server. Espone la stessa interfaccia di un client a backend singolo; la
selezione del backend avviene internamente. Viene esportato da
`@omnitron-dev/titan/netron/multi-backend` e la struttura delle sue opzioni è
l'interfaccia `MultiBackendClientOptions` in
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

Usalo quando disponi di:

- **Repliche di lettura.** Letture in round-robin tra le repliche; le scritture vanno
  al nodo primario.
- **Backend con sharding.** Routing basato sulla chiave della richiesta (ID utente, ID tenant).
- **Target di failover.** I backend integri servono il traffico; quelli non
  integri vengono esclusi, per poi rientrare quando le sonde hanno esito positivo.

## Esempio minimo {#the-minimal-example}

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Se la chiamata fallisce e `failover` è attivo (impostazione predefinita), il client
ritenta su un altro backend (fino a `maxFailoverAttempts`, valore predefinito 2).

## Strategie {#strategies}

La strategia di bilanciamento del carico è un `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`),
impostato su una rotta (`router.routes[].strategy`) oppure come
`router.defaultStrategy` (valore predefinito `round-robin`). Il router esegue il dispatch
su di essa in `ServiceRouter.selectBackend`:

| Strategia            | Comportamento                                          |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Cicla uniformemente tra i backend (predefinita)        |
| `random`             | Sceglie un backend in modo casuale                     |
| `least-connections`  | Invia al backend con il minor numero di connessioni attive |
| `weighted`           | Progettata per applicare pesi tramite `BackendConfig.weight`, ma **attualmente ripiega su random** — `selectWeighted` delega a `selectRandom` (`selectWeighted`) perché `weight` non è riportato sullo stato per-backend da cui seleziona |

Questi quattro sono gli unici valori consentiti dal tipo e dal dispatch. Non
esistono strategie `sticky`, `least-busy` o `primary`, né alcun hook
`stickyKey`/`sessionAffinity`. La semantica "primario/fallback" viene
espressa tramite gli elenchi `backends` e `fallback` di una rotta
(la gestione `backends`/`fallback` della rotta in `ServiceRouter`), non tramite il nome di una strategia.

## Regole di routing a livello di servizio {#service-level-routing-rules}

Il routing confronta il **nome del servizio** (con wildcard `*`) — non il
metodo. Configuralo sotto `router.routes`:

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

Una rotta punta agli **id** dei backend. Gli id in `fallback` vengono provati quando i
`backends` primari non sono disponibili. Per separare letture e scritture per
metodo, esponili come servizi distinti (ad es. `orders` e
`orders-read`) e instrada per servizio.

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

Non esiste un campo `timeoutMs` per singolo controllo. Prima della selezione, il router
filtra qualsiasi backend il cui `health` sia `'unhealthy'`
(in `ServiceRouter`, prima della selezione), così i backend non integri escono dalla
rotazione; il pool continua a interrogarli e questi rientrano una volta raggiunto il numero
di successi consecutivi indicato da `healthyThreshold`.

## Failover {#failover}

`failover` è un **booleano** (valore predefinito `true`), non un oggetto di opzioni,
e `maxFailoverAttempts` (valore predefinito 2) limita il numero di tentativi:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Il ciclo di failover (il blocco catch nel ciclo di failover di `MultiBackendClient`) ritenta su **qualsiasi**
errore sollevato — non esiste un hook classificatore `retriableErrors`, quindi il
blocco catch non ispeziona l'errore prima di ritentare. Tuttavia,
salterà un candidato il cui circuit breaker è aperto
(`isCircuitClosed`). Una singola chiamata può disattivare completamente il failover
tramite il parametro per richiesta `hints.noFailover` (`hints.noFailover`).

Per l'*isolamento* dei guasti, configura il **circuit breaker** (`circuitBreaker` in `types.ts`)
— questo è il meccanismo effettivo per escludere un backend difettoso. Traccia
gli errori per singolo backend ed esegue le transizioni closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Solo gli errori all'interno di `window` contribuiscono a `threshold`; quelli più vecchi
scadono. Un successo in stato half-open chiude il circuito e azzera la
cronologia. Il circuit breaker misura quindi una *frequenza* di errori — tre errori a
un minuto di distanza con una finestra di 60s non coincidono mai e il circuito rimane
chiuso.

## Modello di connessione {#connection-model}

Non esiste un pool di connessioni dimensionato. `BackendPool` mantiene un
`BackendClient` per ogni id di backend (`BackendPool`), e ciascun
`BackendClient` mantiene al massimo un trasporto — un singolo
`HttpTransportClient` *oppure* una singola `WebSocketConnection`
(`BackendClient`), scelti tramite il campo `transport` del backend.
L'opzione per-backend `pool: { min, max, idleTimeoutMs }` non esiste realmente.

## Osservabilità {#observability}

Traccia la latenza per chiamata e il backend scelto (la struttura esatta delle metriche
dipende dal tuo livello di metriche — esempio illustrativo):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Utile per individuare traffico sbilanciato, backend lenti o
eventi di failover trascurati.

## Quando non usare MultiBackend {#when-not-to-use-multibackend}

- **Un solo backend.** Connettiti a un singolo peer
  (`netron.connect(url)` → `queryInterface`) — è più semplice.
- **Routing cross-region.** Un client in una region che instrada attraverso
  più region aggiunge latenza di round-trip che un load balancer regionale
  nasconde meglio. Posiziona la logica multi-backend sul load balancer.
- **Sessioni stateful.** Le connessioni WebSocket mantengono uno stato di sessione.
  Un client multi-backend può reinstradare a metà sessione, compromettendo
  lo stato. Per sessioni stateful, fissa la connessione su un backend specifico.

## Anti-pattern {#anti-patterns}

- **Instradare un intero servizio ad alto carico su un solo backend.** Una rotta che vincola
  un servizio ad alto traffico a un singolo id di backend rinuncia alla distribuzione. Assegna
  ai servizi più impegnati più backend con `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` troppo aggressivo.** Contrassegnare un backend come non integro
  dopo un solo errore rende il sistema fragile al rumore. Tre (il valore predefinito) è una buona
  base di partenza; aumentalo per reti molto instabili.
- **Affidarsi al failover per mascherare errori applicativi.** Attualmente il failover
  ritenta su qualsiasi errore, quindi un errore applicativo deterministico verrà
  ritentato su ogni backend fallendo comunque. Preferisci il circuit
  breaker per i guasti infrastrutturali e non fare affidamento sul failover per
  coprire errori di classe 4xx.
