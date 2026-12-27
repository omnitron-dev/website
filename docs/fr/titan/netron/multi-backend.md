---
sidebar_position: 6
id: "fr/titan/netron/multi-backend"
slug: "/fr/docs/titan/netron/multi-backend"
title: "Client multi-backend"
description: "Un seul client, plusieurs serveurs — pools, basculement et routage au niveau des méthodes."
locale: "fr"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Client multi-backend {#multi-backend}

Un `MultiBackendClient` est un client Netron qui distribue les requêtes vers
plusieurs serveurs. Il expose la même interface qu'un client à backend unique ;
la sélection du backend reste interne. Il est exporté depuis
`@omnitron-dev/titan/netron/multi-backend`, et la structure de ses options
correspond à l'interface `MultiBackendClientOptions` dans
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

À utiliser lorsque vous disposez de :

- **Réplicas en lecture.** Répartition en round-robin des lectures entre les
  réplicas ; les écritures sont dirigées vers le serveur principal.
- **Backends partitionnés (sharding).** Routage selon une clé de requête
  (identifiant utilisateur, identifiant de locataire).
- **Cibles de basculement (failover).** Les backends sains traitent le trafic ;
  les backends défaillants sont retirés, puis réintégrés dès que les sondes
  réussissent.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Si l'appel échoue et que `failover` est activé (comportement par défaut), le
client réessaie sur un autre backend (jusqu'à `maxFailoverAttempts`, 2 par défaut).

## Stratégies {#strategies}

La stratégie d'équilibrage de charge est de type `LoadBalancingStrategy`
(`LoadBalancingStrategy` dans `types.ts`), définie sur une route
(`router.routes[].strategy`) ou via `router.defaultStrategy` (`round-robin` par
défaut). Le routeur l'utilise pour répartir les appels dans
`ServiceRouter.selectBackend` :

| Stratégie            | Comportement                                           |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Parcourir les backends de manière uniforme (par défaut) |
| `random`             | Choisir un backend au hasard                           |
| `least-connections`  | Envoyer vers le backend ayant le moins de connexions actives |
| `weighted`           | Prévue pour pondérer selon `BackendConfig.weight`, mais **bascule actuellement sur une sélection aléatoire** — `selectWeighted` délègue à `selectRandom` (`selectWeighted`) car `weight` n'est pas présent sur l'état par backend à partir duquel la sélection est effectuée |

Ces quatre valeurs sont les seules autorisées par le type et par la
répartition. Il n'existe pas de stratégie `sticky`, `least-busy` ou `primary`, ni
de hook `stickyKey`/`sessionAffinity`. La sémantique « principal/secours »
s'exprime via les listes `backends` et `fallback` d'une route (gestion de
`backends`/`fallback` dans `ServiceRouter`), et non par un nom de stratégie.

## Règles de routage au niveau des services {#service-level-routing-rules}

Le routage s'effectue par correspondance sur le **nom du service** (avec des
jokers `*`) — et non sur la méthode. Configurez-le sous `router.routes` :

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

Une route cible des **identifiants** de backends. Les identifiants `fallback`
sont tentés lorsque les `backends` principaux sont indisponibles. Pour séparer
les lectures des écritures par méthode, exposez-les en tant que services
distincts (par exemple `orders` et `orders-read`) et routez par service.

## Surveillance de l'état de santé {#health-monitoring}

Les options de contrôle de santé sont des champs **à plat** de premier niveau
(`MultiBackendClientOptions` dans `types.ts`), et non un objet `health`
imbriqué :

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Il n'existe pas de champ `timeoutMs` par vérification. Le routeur écarte tout
backend dont le statut `health` vaut `'unhealthy'` avant la sélection (dans
`ServiceRouter`, avant le choix), de sorte que les backends défaillants sortent
de la rotation ; le pool continue de les interroger et ils réintègrent la
rotation dès que le seuil `healthyThreshold` de succès consécutifs est atteint.

## Basculement (Failover) {#failover}

`failover` est un **booléen** (`true` par défaut), et non un objet d'options,
et `maxFailoverAttempts` (2 par défaut) plafonne le nombre de nouvelles
tentatives :

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

La boucle de basculement (le bloc catch dans la boucle de basculement de
`MultiBackendClient`) réessaie sur **n'importe quelle** erreur levée — il
n'existe aucun hook de classification `retriableErrors`, le bloc catch
n'inspecte donc pas l'erreur avant de réessayer. En revanche, elle ignore tout
candidat dont le disjoncteur est ouvert (`isCircuitClosed`). Un appel individuel
peut désactiver entièrement le basculement via `hints.noFailover` par requête
(`hints.noFailover`).

Pour *isoler* les pannes, configurez le **disjoncteur** (`circuitBreaker` dans
`types.ts`) — c'est le véritable mécanisme permettant d'écarter un backend
défaillant. Il suit les échecs par backend et effectue les transitions
fermé → ouvert → semi-ouvert (`recordFailure` / `isCircuitClosed`) :

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Seuls les échecs survenant dans l'intervalle `window` sont comptabilisés dans
`threshold` ; les plus anciens expirent. Un succès en état semi-ouvert referme
le circuit et efface l'historique. Le disjoncteur mesure donc un *taux* d'échec —
trois échecs espacés d'une minute avec une fenêtre de 60 s ne se chevauchent
jamais, et le circuit reste fermé.

## Modèle de connexion {#connection-model}

Il n'y a pas de pool de connexions dimensionné. Le `BackendPool` conserve un
`BackendClient` par identifiant de backend (`BackendPool`), et chaque
`BackendClient` détient au maximum un transport — soit un unique
`HttpTransportClient`, *soit* une unique `WebSocketConnection` (`BackendClient`),
selon le champ `transport` du backend. Une option
`pool: { min, max, idleTimeoutMs }` par backend n'existe pas.

## Observabilité {#observability}

Suivez la latence par appel et le backend sélectionné (la structure exacte de la
métrique dépend de votre couche de métriques — exemple illustratif) :

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Utile pour détecter un trafic déséquilibré, des backends lents ou des
basculements passés inaperçus.

## Quand ne pas utiliser MultiBackend {#when-not-to-use-multibackend}

- **Un seul backend.** Connectez directement un pair unique
  (`netron.connect(url)` → `queryInterface`) — c'est plus simple.
- **Routage inter-régions.** Un client situé dans une région qui route vers
  d'autres régions ajoute une latence aller-retour qu'un répartiteur de charge
  régional masque mieux. Placez plutôt la logique multi-backend au niveau du
  répartiteur de charge.
- **Sessions avec état (stateful).** Les connexions WebSocket transportent un
  état de session. Un client multi-backend peut rerouter en cours de session,
  ce qui rompt cet état. Pour les sessions avec état, épinglez le client sur
  un backend.

## Anti-patrons {#anti-patterns}

- **Router tout un service très sollicité vers un seul backend.** Une route qui
  fige un service à fort trafic sur un unique identifiant de backend renonce à la
  répartition de charge. Dotez les services chargés de plusieurs backends avec
  `round-robin` ou `least-connections`.
- **Un `unhealthyThreshold` trop agressif.** Marquer un backend comme défaillant
  après un seul échec le rend vulnérable au bruit réseau. Trois (la valeur par
  défaut) constitue une bonne base ; augmentez ce seuil pour les réseaux très
  instables.
- **Compter sur le basculement pour masquer des erreurs applicatives.** Le
  basculement réessaie actuellement sur n'importe quelle erreur ; une erreur
  applicative déterministe sera donc retentée sur chaque backend et échouera
  tout de même. Privilégiez le disjoncteur pour les pannes d'infrastructure et
  ne vous appuyez pas sur le basculement pour dissimuler des erreurs de type
  4xx.
