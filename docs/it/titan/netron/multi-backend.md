---
sidebar_position: 6
id: "it/titan/netron/multi-backend"
slug: "/it/docs/titan/netron/multi-backend"
title: "Backend multipli"
description: "Un solo client, molti server — pool, failover e routing a livello di metodo."
locale: "it"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Backend multipli {#multi-backend}

Un `MultiBackendClient` è un client Netron che distribuisce le richieste su più
server. Espone la stessa interfaccia di un client a singolo backend; la
selezione del backend è interna. È esportato da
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

Usalo quando hai:

- **Repliche di lettura.** Letture in round-robin tra le repliche; le scritture vanno
  al primario.
- **Backend con sharding.** Instradamento per chiave di richiesta (ID utente, ID tenant).
- **Target di failover.** I backend sani gestiscono il traffico; quelli
  non sani escono dalla rotazione, poi rientrano quando i probe hanno successo.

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
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()` e `getBackendStatuses()` (ciascun `BackendStatus` espone `draining`
e `inFlight`). Il client emette gli eventi `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` e
`'failover'`.

Per impostazione predefinita, ogni chiamata (incluse le chiamate tramite `client.service<T>()`) effettua
**un solo tentativo** anche quando `failover` è `true`. Il failover viene eseguito solo quando
`failover: true` **e** la singola chiamata aderisce esplicitamente con `hints: { idempotent: true }`
(senza `hints.noFailover: true`), fino a `maxFailoverAttempts` (predefinito 2).

## Strategie {#strategies}

La strategia di bilanciamento del carico è una `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`),
impostata su una rotta (`router.routes[].strategy`) o come
`router.defaultStrategy` (predefinito `round-robin`). Il router effettua il dispatch
su di essa in `ServiceRouter.selectBackend`:

| Strategia            | Comportamento                                          |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Cicla uniformemente tra i backend (predefinita)        |
| `random`             | Sceglie un backend casualmente                         |
| `least-connections`  | Invia al backend con il minor numero di connessioni attive |
| `weighted`           | Selezione casuale ponderata usando `BackendConfig.weight` (riportato su `BackendStatus.weight`; se non impostato assume valore predefinito `1`, un valore esplicito `<= 0` drena il traffico con peso `0`, ricorrendo alla selezione casuale uniforme solo se il peso totale è `<= 0`) |

Questi quattro sono gli unici valori consentiti dal tipo e dal dispatch. Non
esistono strategie `sticky`, `least-busy` o `primary`, né alcun
hook `stickyKey`/`sessionAffinity`. La semantica "primario/fallback" è
espressa tramite gli elenchi `backends` e `fallback` di una rotta
(la gestione `backends`/`fallback` della rotta in `ServiceRouter`), non tramite un nome di strategia.

## Regole di routing a livello di servizio {#service-level-routing-rules}

Il routing corrisponde sul **nome del servizio** (con wildcard `*`), non sul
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

Una rotta punta agli **id** dei backend. Gli id di `fallback` vengono provati quando i
`backends` primari non sono disponibili; l'esaurimento degli elenchi primario e
fallback di una rotta esplicita restituisce `null` invece di ricadere su `defaultBackends`.
Imposta `router.localityAware: true` con `router.clientRegion` e `BackendConfig.region`
per singolo backend per preferire i backend locali prima di effettuare il fallback tra
regioni. Passare solo `context.backendId` esprime una **preferenza** all'interno
della allowlist della rotta; combina `context.backendId` con `hints: { noFailover: true }`
per richiedere rigorosamente quel backend (fallendo prima del dispatch se non disponibile). Per separare letture e
scritture per metodo, esponile come servizi distinti (ad es. `orders` e
`orders-read`) e configura il routing per servizio.

## Monitoraggio dello stato di salute {#health-monitoring}

Le opzioni per i controlli di integrità sono campi **piatti** di primo livello (`MultiBackendClientOptions` in `types.ts`),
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
rotazione; il pool continua a interrogarli e rientrano una volta raggiunta la
soglia `healthyThreshold` di successi consecutivi.

## Failover {#failover}

`failover` è un **booleano** (predefinito `true`), non un oggetto di opzioni,
e `maxFailoverAttempts` (predefinito 2) limita i tentativi aggiuntivi:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Il failover è opt-in per singola chiamata e classificato per errore.** Ogni invocazione (inclusi
i proxy da `client.service<T>()`) effettua **un solo tentativo per impostazione predefinita**. Il failover
si verifica solo quando:

1. `failover: true` e `maxFailoverAttempts > 0` sul client.
2. La chiamata passa `hints: { idempotent: true }` e **non** imposta `hints.noFailover: true`.
3. Il fallimento è un `TitanError` ritentabile (`error.isRetryable()`) con `retryDelayFloorMs(error) === 0` — i rifiuti di autenticazione HTTP `401`/`403` e le risposte con un ritardo `Retry-After` diverso da zero non attivano mai il failover, e gli errori `401`/`403` o l'annullamento da parte del chiamante (`hints.signal`) non fanno scattare i circuit breaker né i contatori di fallimento del backend.

Tutto il routing, i listener di failover e i tentativi condividono una stessa scadenza end-to-end
delimitata da qualsiasi scadenza di invocazione padre e da `min(client.timeout, hints.timeout)`
(passa `hints.signal` per l'annullamento da parte del chiamante). Le richieste POST HTTP dirette a `/netron/invoke`
impongono `redirect: 'error'`.

### Drenaggio e ispezione dei fallimenti {#draining-and-failure-inspection}

Imposta `draining: true` su un `BackendConfig` o chiama
`client.setBackendDraining(backendId, true)` per escludere un backend dal nuovo
routing (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` e
`BackendClient.invoke` diretto) mantenendo attivi i probe di integrità e lasciando
completare le chiamate in corso (`BackendStatus.draining` e `BackendStatus.inFlight`).
`removeBackend(id)` drena prima il backend e azzera in modo sincrono lo stato del router e del circuit breaker
su `backendRemoved`.

Per ispezionare le evidenze locali del dispatch su qualsiasi chiamata fallita, passa l'errore a
`getBackendCallFailure(error)` da `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Per l'*isolamento* dei guasti, configura il **circuit breaker** (`circuitBreaker` in `types.ts`):
è questo il vero meccanismo per escludere un backend difettoso. Traccia
i fallimenti per backend ed effettua le transizioni closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Solo i fallimenti all'interno di `window` contribuiscono a `threshold`; quelli più vecchi
scadono. Un successo nello stato half-open chiude il circuito e azzera la
cronologia. Il breaker misura quindi un *tasso* di fallimento: tre fallimenti a
distanza di un minuto con una finestra di 60s non coincidono mai e il circuito resta
chiuso.

## Modello di connessione {#connection-model}

Non esiste un pool di connessioni dimensionato. Il `BackendPool` mantiene un
`BackendClient` per ciascun id di backend (`BackendPool`), e ogni
`BackendClient` mantiene al più un transport — un singolo
`HttpTransportClient` *oppure* una singola `WebSocketConnection`
(`BackendClient`), scelto in base al campo `transport` del backend.
`pool: { min, max, idleTimeoutMs }` per singolo backend non è un'opzione reale.

## Osservabilità {#observability}

Traccia la latenza per singola chiamata e il backend scelto (la forma esatta della metrica
dipende dal tuo layer di metriche — puramente illustrativo):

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
  (`netron.connect(url)` → `queryInterface`): è più semplice.
- **Routing cross-region.** Un client in una regione che instrada tra più
  regioni aggiunge latenza di round-trip che un load balancer regionale
  maschera meglio. Metti la logica multi-backend sul LB.
- **Sessioni stateful.** Le connessioni WebSocket mantengono stato di sessione.
  Un client multi-backend può reinstradare a metà sessione, compromettendo lo
  stato. Per le sessioni stateful, fissa la connessione a un backend.

## Anti-pattern {#anti-patterns}

- **Instradare un intero servizio ad alto traffico su un solo backend.** Una rotta che fissa un
  servizio ad alto traffico su un singolo id di backend rinuncia alla distribuzione del carico. Assegna
  ai servizi più impegnati più backend con `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` aggressivo.** Contrassegnare un backend come non sano
  dopo un solo fallimento è fragile rispetto al rumore di rete. Tre (il valore predefinito) è una buona
  base di partenza; aumentalo per reti molto instabili.
- **Impostare `hints.idempotent: true` su scritture con effetti collaterali.** Il failover
  ritenta solo le chiamate marcate `idempotent: true` e salta gli errori `401`/`403` e le risposte
  `Retry-After`; riserva `idempotent: true` rigorosamente alle letture o alle
  scritture con chiave di idempotenza e ispeziona `getBackendCallFailure(error)` quando
  `outcome === 'unknown'` prima di ritentare una mutazione.
