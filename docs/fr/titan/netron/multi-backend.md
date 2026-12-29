---
sidebar_position: 6
id: "fr/titan/netron/multi-backend"
slug: "/fr/docs/titan/netron/multi-backend"
title: "Client multi-backend"
description: "Un seul client, plusieurs serveurs — pools, basculement et routage au niveau des services."
locale: "fr"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Client multi-backend {#multi-backend}

Un `MultiBackendClient` est un client Netron qui distribue les appels vers plusieurs serveurs. Il expose la même interface qu'un client à backend unique ; la sélection du backend reste interne. Il est exporté depuis `@omnitron-dev/titan/netron/multi-backend`, et la forme de ses options correspond à l'interface `MultiBackendClientOptions` dans `packages/titan/src/netron/multi-backend/types.ts`.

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

Utilisez-le lorsque vous disposez de :

- **Réplicas de lecture.** Lectures en tourniquet (*round-robin*) sur les réplicas ; les écritures sont envoyées vers le nœud primaire.
- **Backends partitionnés.** Routage selon une clé de requête (identifiant utilisateur, identifiant de locataire).
- **Cibles de basculement.** Les backends sains traitent le trafic ; ceux qui deviennent défaillants sont écartés, puis réintégrés dès que les sondes réussissent.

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

Les méthodes de cycle de vie et de topologie sur `MultiBackendClient` incluent `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` et `getBackendStatuses()`. Le client émet les événements `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` et `'failover'`.

Si l'appel échoue et que `failover` est activé (comportement par défaut), le client réessaie sur un autre backend (jusqu'à `maxFailoverAttempts`, soit 2 par défaut).

## Stratégies {#strategies}

La stratégie de répartition de charge est de type `LoadBalancingStrategy` (`LoadBalancingStrategy` dans `types.ts`), définie sur une route (`router.routes[].strategy`) ou via `router.defaultStrategy` (`round-robin` par défaut). Le routeur l'utilise pour l'aiguillage dans `ServiceRouter.selectBackend` :

| Stratégie            | Comportement                                           |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Alterne uniformément entre les backends (par défaut)   |
| `random`             | Choisit un backend de manière aléatoire                |
| `least-connections`  | Envoie vers le backend ayant le moins de connexions actives |
| `weighted`           | Sélection aléatoire pondérée utilisant `BackendConfig.weight` (portée par `BackendStatus.weight` ; vaut `1` si non définie, une valeur explicite `<= 0` draine le trafic avec un poids de `0`, avec repli sur une distribution aléatoire uniforme uniquement si le poids total est `<= 0`) |

Ces quatre valeurs sont les seules autorisées par le type et par l'aiguillage. Il n'existe pas de stratégie `sticky`, `least-busy` ni `primary`, et aucun hook `stickyKey`/`sessionAffinity`. La sémantique « primaire/repli » s'exprime via les listes `backends` et `fallback` d'une route (la gestion de `backends`/`fallback` dans `ServiceRouter`), et non par un nom de stratégie.

## Règles de routage au niveau des services {#service-level-routing-rules}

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

Une route cible des **identifiants** de backend (`id`). Les identifiants de `fallback` sont tentés lorsque les `backends` principaux sont indisponibles. Définissez `router.localityAware: true` avec `router.clientRegion` et `BackendConfig.region` sur chaque backend pour privilégier les backends locaux avant de basculer vers d'autres régions ; passez `context.backendId` lors d'un appel pour forcer le routage vers un backend précis. Pour séparer les lectures des écritures selon la méthode, exposez-les en tant que services distincts (par exemple `orders` et `orders-read`) et routez par service.

## Surveillance de santé {#health-monitoring}

Les options de vérification de santé sont des champs **plats** de premier niveau (`MultiBackendClientOptions` dans `types.ts`), et non un objet imbriqué `health` :

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Il n'existe pas de champ `timeoutMs` par vérification. Le routeur exclut tout backend dont l'état `health` vaut `'unhealthy'` avant la sélection (dans `ServiceRouter`, en amont du choix) : les backends défaillants sortent ainsi de la rotation ; le pool continue de les sonder et ils réintègrent le trafic dès que le seuil `healthyThreshold` de succès consécutifs est atteint.

## Basculement (Failover) {#failover}

`failover` est un **booléen** (`true` par défaut), et non un objet d'options, et `maxFailoverAttempts` (2 par défaut) plafonne le nombre de nouvelles tentatives :

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

La boucle de basculement (le bloc `catch` de la boucle de basculement dans `MultiBackendClient`) réessaie sur **n'importe quelle** erreur levée — il n'existe pas de hook classificateur `retriableErrors`, le bloc `catch` n'inspecte donc pas l'erreur avant de réessayer. En revanche, elle ignore tout candidat dont le disjoncteur est ouvert (`isCircuitClosed`). Un appel individuel peut désactiver complètement le basculement via `hints.noFailover` par requête (`hints.noFailover`).

Pour *isoler* les pannes, configurez le **disjoncteur** (`circuitBreaker` dans `types.ts`) — c'est le véritable mécanisme permettant de délester un backend défaillant. Il suit les échecs par backend et effectue les transitions fermé → ouvert → semi-ouvert (`recordFailure` / `isCircuitClosed`) :

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Seuls les échecs survenus dans l'intervalle `window` sont comptabilisés pour `threshold` ; les plus anciens expirent. Un succès à l'état semi-ouvert referme le circuit et efface l'historique. Le disjoncteur mesure donc un *taux* d'échec : trois erreurs espacées d'une minute avec une fenêtre de 60 s ne se cumulent jamais, et le circuit reste fermé.

## Modèle de connexion {#connection-model}

Il n'y a pas de pool de connexions dimensionné. Le `BackendPool` conserve un `BackendClient` par identifiant de backend (`BackendPool`), et chaque `BackendClient` détient au plus un transport — un seul `HttpTransportClient` *ou* une seule `WebSocketConnection` (`BackendClient`), déterminé par le champ `transport` du backend. L'option `pool: { min, max, idleTimeoutMs }` par backend n'existe pas.

## Observabilité {#observability}

Suivez la latence par appel ainsi que le backend sélectionné (le format exact des métriques dépend de votre couche de métrologie — exemple illustratif) :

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

- **Un seul backend.** Connectez un unique pair (`netron.connect(url)` → `queryInterface`) : c'est plus simple.
- **Routage inter-régions.** Un client situé dans une région qui route vers d'autres régions ajoute une latence d'aller-retour qu'un répartiteur de charge régional masque mieux. Placez la logique multi-backend au niveau du répartiteur de charge.
- **Sessions avec état.** Les connexions WebSocket transportent un état de session. Un client multi-backend peut réacheminer en cours de session, ce qui rompt cet état. Pour les sessions avec état, épinglez le client sur un backend.

## Anti-modèles {#anti-patterns}

- **Router tout un service très sollicité vers un seul backend.** Une route qui épingle un service à fort trafic sur un unique identifiant de backend annule tout bénéfice de répartition. Attribuez plusieurs backends aux services chargés avec `round-robin` ou `least-connections`.
- **Un `unhealthyThreshold` trop agressif.** Marquer un backend comme défaillant après un seul échec rend le système vulnérable au bruit réseau. Trois (la valeur par défaut) constitue une bonne base ; augmentez ce seuil sur des réseaux très instables.
- **Compter sur le basculement pour masquer des erreurs applicatives.** Le basculement réessaie actuellement sur n'importe quelle erreur ; une erreur applicative déterministe sera donc retentée sur chaque backend et finira tout de même en échec. Privilégiez le disjoncteur pour les pannes d'infrastructure, et ne vous reposez pas sur le basculement pour dissimuler des erreurs de classe 4xx.
