---
sidebar_position: 6
id: "fr/titan/netron/multi-backend"
slug: "/fr/docs/titan/netron/multi-backend"
title: "Client multi-backend"
description: "Un client, plusieurs serveurs — pools, basculement et routage par méthode."
locale: "fr"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Client multi-backend {#multi-backend}

Un `MultiBackendClient` est un client Netron qui répartit les requêtes vers plusieurs serveurs. Il expose la même interface qu'un client mono-backend ; la sélection du backend est gérée en interne. Il est exporté depuis `@omnitron-dev/titan/netron/multi-backend`, et la structure de ses options correspond à l'interface `MultiBackendClientOptions` dans `packages/titan/src/netron/multi-backend/types.ts`.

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

À utiliser lorsque vous disposez de :

- **Réplicas en lecture.** Répartissez les lectures en round-robin sur les réplicas ; les écritures sont dirigées vers le primaire.
- **Backends partitionnés (sharding).** Routez selon la clé de requête (identifiant utilisateur, identifiant de locataire).
- **Cibles de basculement.** Les backends sains assurent le trafic ; ceux qui ne sont plus sains sont retirés, puis réintégrés lorsque les sondes réussissent.

## L'exemple minimal {#the-minimal-example}

Chaque backend nécessite un `id` unique et une `url` :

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

Les méthodes de cycle de vie et de topologie de `MultiBackendClient` incluent `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` et `getBackendStatuses()` (chaque `BackendStatus` expose `draining` et `inFlight`). Le client émet les événements `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` et `'failover'`.

Par défaut, chaque appel (y compris les appels via `client.service<T>()`) effectue **une seule tentative**, même lorsque `failover` vaut `true`. Le basculement ne s'exécute que lorsque `failover: true` **et** que l'appel individuel l'active explicitement avec `hints: { idempotent: true }` (sans `hints.noFailover: true`), dans la limite de `maxFailoverAttempts` (2 par défaut).

## Stratégies {#strategies}

La stratégie d'équilibrage de charge est de type `LoadBalancingStrategy` (`LoadBalancingStrategy` dans `types.ts`), définie sur une route (`router.routes[].strategy`) ou en tant que `router.defaultStrategy` (`round-robin` par défaut). Le routeur l'applique dans `ServiceRouter.selectBackend` :

| Stratégie            | Comportement                                           |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Parcourir les backends de manière uniforme (par défaut) |
| `random`             | Choisir un backend au hasard                           |
| `least-connections`  | Envoyer vers le backend ayant le moins de connexions actives |
| `weighted`           | Sélection aléatoire pondérée utilisant `BackendConfig.weight` (porté par `BackendStatus.weight` ; non défini vaut `1` par défaut, une valeur explicite `<= 0` draine le trafic avec un poids de `0`, ne revenant à une sélection aléatoire uniforme que si le poids total est `<= 0`) |

Ces quatre valeurs sont les seules autorisées par le type et le mécanisme de répartition. Il n'existe pas de stratégie `sticky`, `least-busy` ou `primary`, ni de hook `stickyKey`/`sessionAffinity`. La sémantique « primaire/secours » est exprimée via les listes `backends` et `fallback` d'une route (la gestion de `backends`/`fallback` de la route dans `ServiceRouter`), et non par un nom de stratégie.

## Règles de routage au niveau du service {#service-level-routing-rules}

Le routage s'effectue sur le **nom du service** (avec des jokers `*`) — et non sur la méthode. Configurez-le sous `router.routes` :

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

Une route cible des **identifiants** de backend. Les identifiants `fallback` sont essayés lorsque les `backends` principaux sont indisponibles ; l'épuisement des listes principale et de secours d'une route explicite retourne `null` au lieu de se rabattre sur `defaultBackends`. Définissez `router.localityAware: true` avec `router.clientRegion` et `BackendConfig.region` par backend pour privilégier les backends locaux avant de basculer vers d'autres régions. Passer `context.backendId` seul exprime une **préférence** dans la liste autorisée de la route ; combinez `context.backendId` avec `hints: { noFailover: true }` pour exiger strictement ce backend (en échouant avant la répartition s'il est indisponible). Pour séparer les lectures et les écritures par méthode, exposez-les en tant que services distincts (par exemple `orders` et `orders-read`) et routez par service.

## Surveillance de l'état de santé {#health-monitoring}

Les options de vérification de santé sont des champs de premier niveau **à plat** (`MultiBackendClientOptions` dans `types.ts`), et non un objet `health` imbriqué :

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Il n'y a pas de champ `timeoutMs` par vérification. Le routeur filtre tout backend dont l'état `health` est `'unhealthy'` avant la sélection (dans `ServiceRouter`, avant la sélection), de sorte que les backends défaillants sortent de la rotation ; le pool continue de les sonder et ils réintègrent le pool une fois le seuil `healthyThreshold` de succès consécutifs atteint.

## Basculement {#failover}

`failover` est un **booléen** (`true` par défaut), et non un objet d'options, et `maxFailoverAttempts` (2 par défaut) plafonne les tentatives supplémentaires :

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Le basculement est activé par appel et classifié selon l'erreur.** Chaque invocation (y compris les proxys issus de `client.service<T>()`) effectue **une seule tentative par défaut**. Le basculement ne se produit que lorsque :

1. `failover: true` et `maxFailoverAttempts > 0` sur le client.
2. L'appel transmet `hints: { idempotent: true }` et ne définit **pas** `hints.noFailover: true`.
3. L'échec est une `TitanError` réessayable (`error.isRetryable()`) avec `retryDelayFloorMs(error) === 0` — les refus d'authentification HTTP `401`/`403` et les réponses comportant un délai `Retry-After` non nul ne basculent jamais, et les erreurs `401`/`403` ou l'annulation par l'appelant (`hints.signal`) ne déclenchent pas les coupe-circuits ni les compteurs d'échecs de backend.

Tous les routages, écouteurs de basculement et tentatives partagent une même échéance de bout en bout bornée par toute échéance d'invocation parente et `min(client.timeout, hints.timeout)` (passez `hints.signal` pour l'annulation par l'appelant). Les requêtes HTTP POST directes sur `/netron/invoke` appliquent `redirect: 'error'`.

### Drainage et inspection des défaillances {#draining-and-failure-inspection}

Définissez `draining: true` sur un `BackendConfig` ou appelez `client.setBackendDraining(backendId, true)` pour exclure un backend de tout nouveau routage (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` et l'appel direct `BackendClient.invoke`) tout en maintenant les sondes de santé actives et en laissant les appels en cours se terminer (`BackendStatus.draining` et `BackendStatus.inFlight`). `removeBackend(id)` draine d'abord le backend et efface de manière synchrone l'état du routeur et du coupe-circuit lors de `backendRemoved`.

Pour inspecter les preuves locales de répartition sur tout appel échoué, passez l'erreur à `getBackendCallFailure(error)` depuis `@omnitron-dev/titan/netron/multi-backend` :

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

Pour l'*isolation* des pannes, configurez le **coupe-circuit** (`circuitBreaker` dans `types.ts`) — c'est le véritable mécanisme permettant d'écarter un backend défaillant. Il suit les échecs par backend et effectue les transitions fermé → ouvert → semi-ouvert (`recordFailure` / `isCircuitClosed`) :

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Seuls les échecs survenus dans la fenêtre `window` comptent pour `threshold` ; les plus anciens expirent. Un succès à l'état semi-ouvert referme le circuit et efface l'historique. Le coupe-circuit mesure donc un *taux* d'échec : trois échecs espacés d'une minute avec une fenêtre de 60s ne coïncident jamais, et le circuit reste fermé.

## Modèle de connexion {#connection-model}

Il n'existe pas de pool de connexions dimensionné. Le `BackendPool` maintient un `BackendClient` par identifiant de backend (`BackendPool`), et chaque `BackendClient` détient au maximum un transport — soit un seul `HttpTransportClient`, *soit* une seule `WebSocketConnection` (`BackendClient`), choisi selon le champ `transport` du backend. Une option `pool: { min, max, idleTimeoutMs }` par backend n'existe pas.

## Observabilité {#observability}

Suivez la latence par appel et le backend choisi (la forme exacte des métriques dépend de votre couche de métriques — exemple illustratif) :

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Utile pour repérer un trafic déséquilibré, des backends lents ou des événements de basculement passés inaperçus.

## Quand ne pas utiliser MultiBackend {#when-not-to-use-multibackend}

- **Un seul backend.** Connectez un seul pair (`netron.connect(url)` → `queryInterface`) — c'est plus simple.
- **Routage inter-régions.** Un client situé dans une région qui route à travers plusieurs régions ajoute une latence aller-retour qu'un équilibreur de charge régional masque mieux. Placez la logique multi-backend au niveau de l'équilibreur de charge.
- **Sessions avec état.** Les connexions WebSocket transportent un état de session. Un client multi-backend peut rerouter en cours de session, ce qui casse cet état. Pour les sessions avec état, épinglez le trafic sur un backend.

## Anti-patrons {#anti-patterns}

- **Router tout un service très sollicité vers un seul backend.** Une route qui épingle un service à fort trafic sur un seul identifiant de backend perd tout intérêt de répartition. Attribuez plusieurs backends aux services chargés avec `round-robin` / `least-connections`.
- **`unhealthyThreshold` trop agressif.** Marquer un backend comme défaillant après un seul échec le rend vulnérable au bruit réseau. Trois (la valeur par défaut) constitue une bonne base ; augmentez ce seuil sur des réseaux très instables.
- **Définir `hints.idempotent: true` sur des écritures à effets de bord.** Le basculement ne réessaye que les appels marqués `idempotent: true` et ignore les réponses `401`/`403` et `Retry-After` ; réservez strictement `idempotent: true` aux lectures ou aux écritures munies d'une clé d'idempotence, et inspectez `getBackendCallFailure(error)` lorsque `outcome === 'unknown'` avant de réessayer une mutation.
