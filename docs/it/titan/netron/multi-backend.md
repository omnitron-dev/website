---
sidebar_position: 6
id: "it/titan/netron/multi-backend"
slug: "/it/docs/titan/netron/multi-backend"
title: "Client multi-backend"
description: "Un solo client, molti server: pool, failover e routing a livello di metodo."
locale: "it"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Client multi-backend {#multi-backend}

Un `MultiBackendClient` è un client Netron che distribuisce le richieste su più server. Espone la stessa interfaccia di un client a singolo backend; la selezione del backend avviene internamente. È esportato da `@omnitron-dev/titan/netron/multi-backend` e la struttura delle sue opzioni è definita dall'interfaccia `MultiBackendClientOptions` in `packages/titan/src/netron/multi-backend/types.ts`.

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
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Usalo quando hai:

- **Repliche di lettura.** Letture in round-robin tra le repliche; le scritture vanno al primario.
- **Backend partizionati (sharded).** Instrada le richieste in base alla chiave della richiesta (ID utente, ID tenant).
- **Target di failover.** I backend sani servono il traffico; quelli non sani vengono esclusi e rientrano quando i controlli (probe) hanno successo.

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

I metodi di ciclo di vita e topologia su `MultiBackendClient` includono `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` e `getBackendStatuses()` (ciascun `BackendStatus` espone `draining` e `inFlight`). Il client emette gli eventi `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` e `'failover'`.

Per impostazione predefinita, ogni chiamata (incluse le chiamate tramite `client.service<T>()`) effettua **un solo tentativo**, anche quando `failover` è `true`. Il failover viene eseguito solo quando `failover: true` **e** la singola chiamata vi aderisce esplicitamente con `hints: { idempotent: true }` (senza `hints.noFailover: true`), fino a un massimo di `maxFailoverAttempts` (predefinito: 2).

## Strategie {#strategies}

La strategia di bilanciamento del carico è un `LoadBalancingStrategy` (`LoadBalancingStrategy` in `types.ts`), impostato su una rotta (`router.routes[].strategy`) oppure come `router.defaultStrategy` (predefinito `round-robin`). Il router la gestisce in `ServiceRouter.selectBackend`:

| Strategia            | Comportamento                                          |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Cicla uniformemente tra i backend (predefinita)        |
| `random`             | Sceglie un backend in modo casuale                     |
| `least-connections`  | Invia al backend con il minor numero di connessioni attive |
| `weighted`           | Selezione casuale pesata tramite `BackendConfig.weight` (riportato su `BackendStatus.weight`; se non impostato vale `1`, un valore esplicito `<= 0` drena il traffico con peso `0`, ripiegando sulla selezione casuale uniforme solo se il peso totale è `<= 0`) |

Questi quattro sono gli unici valori consentiti dal tipo e dal dispatch. Non esistono strategie `sticky`, `least-busy` o `primary`, né alcun hook `stickyKey`/`sessionAffinity`. La semantica "primario/fallback" viene espressa tramite gli elenchi `backends` rispetto a `fallback` di una rotta (la gestione `backends`/`fallback` della rotta in `ServiceRouter`), non tramite il nome di una strategia.

## Regole di routing a livello di servizio {#service-level-routing-rules}

Il routing effettua la corrispondenza sul **nome del servizio** (con wildcard `*`), non sul metodo. Configuralo sotto `router.routes`:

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

Una rotta indirizza gli **id** dei backend. Gli id in `fallback` vengono provati quando i `backends` primari non sono disponibili; l'esaurimento degli elenchi primario e di fallback di una rotta esplicita restituisce `null` invece di ripiegare su `defaultBackends`. Imposta `router.localityAware: true` con `router.clientRegion` e `BackendConfig.region` per singolo backend per preferire i backend locali prima di effettuare il fallback tra regioni diverse. Passare solo `context.backendId` esprime una **preferenza** all'interno dell'allowlist della rotta; combina `context.backendId` con `hints: { noFailover: true }` per richiedere rigorosamente quel backend (fallendo prima del dispatch se non è disponibile). Per separare letture e scritture per metodo, esponile come servizi distinti (ad es. `orders` e `orders-read`) e instrada per servizio.

## Monitoraggio dello stato di salute {#health-monitoring}

Le opzioni di health-check sono campi **piatti** di primo livello (`MultiBackendClientOptions` in `types.ts`), non un oggetto `health` annidato:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Non esiste un campo `timeoutMs` per singolo controllo. Il router filtra qualsiasi backend il cui stato `health` è `'unhealthy'` prima della selezione (in `ServiceRouter`, prima della selezione), in modo che i backend non sani escano dalla rotazione; il pool continua a interrogarli e li reinserisce non appena viene raggiunto il numero di successi consecutivi indicato da `healthyThreshold`.

## Failover {#failover}

`failover` è un **booleano** (predefinito `true`), non un oggetto di opzioni, e `maxFailoverAttempts` (predefinito 2) limita i tentativi aggiuntivi:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Il failover è opt-in per singola chiamata e classificato in base all'errore.** Ogni invocazione (inclusi i proxy provenienti da `client.service<T>()`) effettua **un tentativo per impostazione predefinita**. Il failover avviene solo quando:

1. `failover: true` e `maxFailoverAttempts > 0` sul client.
2. La chiamata passa `hints: { idempotent: true }` e **non** imposta `hints.noFailover: true`.
3. Il fallimento è un `TitanError` ritentabile (`error.isRetryable()`) con `retryDelayFloorMs(error) === 0`: i rifiuti di autenticazione HTTP `401`/`403` e le risposte che contengono un ritardo `Retry-After` diverso da zero non attivano mai il failover, e gli errori `401`/`403` o la cancellazione da parte del chiamante (`hints.signal`) non fanno scattare i circuit breaker né i contatori di errore dei backend.

Tutte le operazioni di routing, i listener di failover e i tentativi condividono un'unica scadenza end-to-end limitata da qualsiasi scadenza di invocazione padre e da `min(client.timeout, hints.timeout)` (passa `hints.signal` per la cancellazione da parte del chiamante). Le richieste HTTP POST dirette a `/netron/invoke` applicano `redirect: 'error'`.

### Draining e ispezione dei fallimenti {#draining-and-failure-inspection}

Imposta `draining: true` su un `BackendConfig` oppure chiama `client.setBackendDraining(backendId, true)` per escludere un backend dal nuovo routing (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` e `BackendClient.invoke` diretto), mantenendo attive le sonde di salute e lasciando completare le chiamate in corso (`BackendStatus.draining` e `BackendStatus.inFlight`). `removeBackend(id)` drena prima il backend e azzera in modo sincrono lo stato del router e del circuit breaker su `backendRemoved`.

Per ispezionare le evidenze locali del dispatch su qualsiasi chiamata fallita, passa l'errore a `getBackendCallFailure(error)` da `@omnitron-dev/titan/netron/multi-backend`:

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

Per l'*isolamento* dei guasti, configura il **circuit breaker** (`circuitBreaker` in `types.ts`): questo è il vero meccanismo per escludere un backend difettoso. Traccia i fallimenti per singolo backend ed effettua le transizioni closed → open → half-open (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Solo i fallimenti all'interno di `window` concorrono al raggiungimento di `threshold`; quelli più vecchi scadono. Un successo mentre il circuito è in stato half-open lo chiude e azzera la cronologia. Pertanto il breaker misura un *tasso* di fallimento: tre fallimenti a distanza di un minuto l'uno dall'altro con una finestra di 60s non coincidono mai e il circuito rimane chiuso.

## Modello di connessione {#connection-model}

Non esiste un pool di connessioni dimensionabile. Il `BackendPool` mantiene un `BackendClient` per ogni id di backend (`BackendPool`), e ogni `BackendClient` mantiene al massimo un trasporto: un singolo `HttpTransportClient` *oppure* una singola `WebSocketConnection` (`BackendClient`), scelti tramite il campo `transport` del backend. L'opzione per singolo backend `pool: { min, max, idleTimeoutMs }` non è un'opzione reale.

## Osservabilità {#observability}

Traccia la latenza per chiamata e il backend selezionato (la struttura esatta della metrica dipende dal tuo livello di metriche — esempio illustrativo):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Utile per individuare traffico sbilanciato, backend lenti o eventi di failover trascurati.

## Quando non usare MultiBackend {#when-not-to-use-multibackend}

- **Un solo backend.** Connetti un singolo peer (`netron.connect(url)` → `queryInterface`): è più semplice.
- **Routing cross-region.** Un client in una regione che instrada tra regioni diverse aggiunge latenza di round-trip che un load balancer regionale gestisce meglio. Metti la logica multi-backend sul load balancer.
- **Sessioni stateful.** Le connessioni WebSocket mantengono uno stato di sessione. Un client multi-backend può reinstradare a metà sessione, interrompendo lo stato. Per sessioni stateful, fissa la connessione su un singolo backend.

## Anti-pattern {#anti-patterns}

- **Instradare un intero servizio ad alto traffico verso un solo backend.** Una rotta che vincola un servizio molto trafficato a un singolo id di backend rinuncia alla distribuzione del carico. Assegna più backend ai servizi occupati con `round-robin` / `least-connections`.
- **`unhealthyThreshold` troppo aggressivo.** Contrassegnare un backend come non sano dopo un singolo errore è fragile rispetto al rumore transitorio. Tre (il valore predefinito) è una buona base di partenza; aumentalo per reti molto instabili.
- **Impostare `hints.idempotent: true` su scritture con effetti collaterali.** Il failover ritenta solo le chiamate contrassegnate come `idempotent: true` e salta le risposte `401`/`403` e `Retry-After`; riserva `idempotent: true` esclusivamente alle letture o alle scritture protette da chiave di idempotenza, e ispeziona `getBackendCallFailure(error)` quando `outcome === 'unknown'` prima di ritentare una mutazione.
