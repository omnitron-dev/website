---
sidebar_position: 4
id: "fr/frontend/netron/transports"
slug: "/fr/docs/frontend/netron/transports"
title: "Les transports"
description: "Choisissez un transport Netron, bornez la durée de vie d'un appel et observez la reprise de connexion."
locale: "fr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Les transports {#transports}

Choisissez le transport que le service expose à l'URL que vous appelez. Une passerelle peut servir du RPC HTTP sur un chemin et des mises à niveau WebSocket sur un autre.

| Client | Usage | Sélection du transport |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC indépendant du framework vers un seul backend | `http` par défaut, ou `websocket` explicite |
| `HttpClient` | RPC HTTP avec authentification ou middleware personnalisé | HTTP |
| `WebSocketClient` | RPC binaire, tâches initiées par le serveur et événements de reconnexion | WebSocket |
| `createMultiBackendClient` | Plusieurs backends avec des points de terminaison et des politiques distincts | Configurez `http` ou `websocket` par backend |
| `NetronReactClient` | Requêtes React, mutations et abonnements aux événements | `http`, `websocket` ou `auto` spécifique à React |

## HTTP {#http}

Fournissez une URL de base absolue. Le client navigateur ajoute `/netron/invoke` et envoie une requête POST JSON. Sur HTTP, `connect()` initialise le client localement. Pour vérifier si un service est joignable, invoquez une lecture autorisée ou sa sonde de disponibilité.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Durée de vie des invocations et rejeu {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` est un état de contrôle local et ne fait jamais partie de la charge utile transmise sur le réseau. L'annulation rejette la promesse avec `signal.reason`. L'échéance de l'invocation démarre **avant le middleware `PRE_REQUEST`** (un middleware peut raccourcir `ctx.request.timeout`, mais ne peut ni réinitialiser ni prolonger le délai) et couvre `PRE_REQUEST`, la découverte WebSocket, les tentatives de transport, le délai d'attente progressif (backoff), le décodage du corps de la réponse et le middleware `POST_RESPONSE`. Une réponse dont les en-têtes arrivent avant l'échéance peut tout de même expirer pendant la lecture de son corps. L'appel à `disconnect()` sur `HttpClient` ou la fermeture/déconnexion de `WebSocketClient` abandonne toutes les invocations actives et en file d'attente afin qu'elles ne reprennent jamais sur une connexion de remplacement. L'annulation et l'expiration du délai ne déclenchent ni nouvelle tentative réseau ni rafraîchissement d'authentification. L'abandon côté appelant n'annule pas une opération déjà acceptée par le serveur.

Les nouvelles tentatives réseau nécessitent **à la fois** `http.retry: true` au niveau du client et `idempotent: true` au niveau de l'invocation. La seconde option correspond à l'assertion de l'appelant concernant l'opération, et non à une clé d'idempotence ou à une garantie de déduplication côté serveur. Ne la définissez pas pour une écriture simplement parce qu'une connexion défaillante n'a renvoyé aucune réponse. Utilisez un identifiant d'opération métier avec une sémantique de rejeu côté serveur lorsqu'une écriture doit être relancée. Le client HTTP direct ne déduit pas cette propriété à partir d'un nom de méthode.

Pour un point de terminaison RPC fixe, utilisez `http.redirect` sur `createClient` ou passez directement `redirect: 'error'` à `HttpClient`. Fetch rejette alors toute redirection avant de rejouer la requête vers une autre adresse. Cela protège les corps de publication et les en-têtes d'identification personnalisés. Avec plusieurs backends, définissez `http.redirect` sur le backend qui nécessite cette politique. Omettre l'option conserve le comportement de redirection par défaut de Fetch.

Les hooks de requête de service transmettent le signal d'annulation de la requête. Le démontage d'un composant n'annule pas automatiquement une mutation : son résultat côté serveur peut déjà être validé.

### Format réseau HTTP {#http-wire-format}

Le transport navigateur direct envoie du JSON par POST vers `/netron/invoke` :

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Une réponse réussie contient le même `id`, `success: true` et `data`. Une invocation échouée contient `success: false` et un objet `error` structuré. Titan ou une passerelle en amont peut également rejeter une requête avant l'admission RPC par un refus HTTP `429`/`503` non corrélé (`{ success: false, error: { code, message, details? } }` sans `id`/`data`/`result`, ou le format plat `error: true` de Titan sans `id`/`success`/`data`/`result`), en conservant `Retry-After` dans `HttpRefusalError.retryAfterMs`. Un identifiant discordant, une enveloppe mixte ou malformée, ou encore un échec HTTP transportant un succès RPC est rejeté avec `InvalidResponseError`. Les charges utiles applicatives nécessitent toujours leurs propres schémas d'exécution ; un type de retour TypeScript ne peut pas valider des octets reçus sur le réseau.

## WebSocket {#websocket}

Utilisez l'URL d'un écouteur WebSocket Netron binaire. Attendez `connect()` avant d'émettre des appels : cette méthode attend la poignée de main Netron. Utilisez le client direct pour les événements de connexion, la découverte de services ou les gestionnaires de tâches initiées par le serveur.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

La découverte de services résout l'identifiant de définition réseau d'un service sur le serveur connecté. Elle est optionnelle (opt-in) : ne l'activez que pour un point de terminaison de confiance. Vous pouvez également fournir une table `serviceDefinitions` connue. Enregistrez une tâche nommée initiée par le serveur avec `socket.onTask(name, handler)` lorsque le contrat du service l'exige. `discoverServices()` fusionne les recherches concurrentes avec la découverte automatique de `invoke()`, tandis que `clearDiscoveredDefinitions()` et les reconnexions annulent les recherches en attente (les réponses tardives sont rejetées avec `ConnectionError`). Si une invocation rencontre une erreur de définition obsolète, `WebSocketClient` efface le `defId` mis en cache et relance automatiquement la découverte puis l'appel **uniquement lorsque `options.idempotent === true`** ; les appels non idempotents invalident la définition en cache et relancent l'erreur.

`isConnected()` devient `true` et `'connect'` n'est émis qu'une fois la poignée de main Netron terminée. Les écouteurs de socket sont strictement liés à l'instance de socket courante, de sorte que les rappels ou réponses de tâches provenant d'un socket retiré ou fermé sont ignorés.

Pour les connexions WebSocket pair-à-pair, `WebSocketPeer.connect()` active `netronHandshake: true` par défaut (couvrant le message d'accueil `{ type: 'id' }` / `{ type: 'client-id' }` au format texte ou petit binaire UTF-8 dans le délai `connectTimeout` ; `WebSocketConnection` brut définit `netronHandshake` à `false` par défaut, ferme tout socket à l'état `CLOSING` avant de se reconnecter et associe strictement les pongs de maintien en vie par `keepAlivePingId`). `WebSocketPeer` envoie `set`, `get`, `call`, `query_interface` et `invalidate_cache` dans le format réseau à tableau positionnel de Titan, délègue `subscribe`/`unsubscribe`/les tâches `emit` entrantes à l'instance partagée `RemoteSubscriptions`, et évince à la fois les caches de définitions et les entrées/alias de découverte de services lors d'un `invalidateDefinitionCache(pattern)` ou d'une déconnexion.

### Comportement de reconnexion {#reconnect-behaviour}

La reconnexion automatique est activée par défaut. L'intervalle de base entre deux tentatives est de 1 000 ms et le nombre maximal de tentatives par défaut est `Infinity`. Les nouvelles tentatives ordinaires utilisent un délai d'attente exponentiel avec gigue (jitter), plafonné à 30 secondes avec la valeur de base par défaut. Un redémarrage du serveur annoncé par le code de fermeture 1012 reçoit un délai initial avec gigue de 1 à 3 secondes. L'événement `reconnecting` expose le délai effectif. L'épuisement d'une limite finie fait passer l'état à `failed` et émet `reconnect-failed`. Un appel explicite à `disconnect()` met fin à la boucle de reconnexion.

Un socket fermé rejette ses invocations en attente. Pour une écriture interrompue, vérifiez son résultat enregistré avant de la soumettre à nouveau. Pour les événements, le gestionnaire d'abonnements React réenregistre les noms abonnés après la reconnexion. Récupérez les événements manqués pendant la coupure à l'aide du curseur du service ou d'un nouvel instantané.

Les classes clientes directes peuvent également être importées individuellement depuis `@omnitron-dev/netron-browser/client/http` et `@omnitron-dev/netron-browser/client/websocket`.

### Élection du leader WebSocket multi-onglets {#multi-tab-leader-election}

Pour conserver un seul WebSocket partagé par profil de navigateur entre plusieurs onglets ouverts, utilisez `createLeaderElection` de `@omnitron-dev/netron-browser` (appuyé sur `createWebLocksAdapter` et `createBroadcastChannelAdapter`, ou sur des adaptateurs injectables `ILeaderLock` / `ILeaderChannel` dans les tests ; lève `LeaderElectionUnavailableError` lorsque ni Web Locks ni BroadcastChannel ne sont disponibles, sauf si vous activez `fallback: 'single-tab'`, qui s'exécute en `mode: 'single-tab'` avec auto-livraison locale par microtâche) :

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Le handle expose `mode` (`'coordinated' | 'single-tab'`) et `leaderStatus` (`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), en utilisant un canal de contrôle de battement de cœur distinct afin que la détection de vivacité n'usurpe jamais la propriété du Web Lock. Sur `pagehide` ou `freeze` du document, un onglet libère son Web Lock (annulant tout `ILeaderLock.acquire(..., signal)` en file d'attente), suspend `broadcast`/la livraison tant qu'il est masqué ou gelé, et rejoint l'élection sur `pageshow`/`resume`. Lorsque l'onglet leader se ferme ou appelle `dispose()`, le navigateur libère le Web Lock et promeut automatiquement l'onglet en attente suivant.

## Sélection du transport React {#react-transport-selection}

Utilisez `transport: 'http'` pour une API exclusivement HTTP, y compris pour une application React derrière une passerelle HTTP. Utilisez `'websocket'` pour un service exclusivement WebSocket.

`NetronReactClient` utilise `'auto'` par défaut. Sans objet `window` de navigateur, il sélectionne HTTP. Dans le navigateur, il ouvre d'abord WebSocket, attend la poignée de main, puis initialise HTTP avec la même URL configurée. Les appels privilégient le WebSocket connecté et peuvent utiliser le client HTTP initialisé lorsque le socket est indisponible. Si la connexion WebSocket initiale échoue, `connect()` rejette avant l'initialisation HTTP. Pour ce mode, fournissez une base HTTP(S) absolue qui sert à la fois la mise à niveau WebSocket et le chemin RPC HTTP. Pour des points de terminaison distincts, configurez chaque backend explicitement.

## État de la connexion et métriques {#connection-state-and-metrics}

Les clients navigateur directs exposent `getState()` et `getMetrics()`. Les états de connexion sont `disconnected`, `connecting`, `connected`, `reconnecting` et `failed`. Un composant React à l'intérieur de `NetronProvider` peut lire `state`, `error` et `reconnect` depuis `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ces compteurs appartiennent à ce client. `avgLatency` est optionnel et mesuré en millisecondes. Utilisez un cache de requêtes ou l'[interface HTTP fluide](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) lorsque des lectures individuelles nécessitent une mise en cache ou une déduplication.

## Voir aussi {#see-also}

- [Clients HTTP et WebSocket](./browser.md)
- [Authentification et transport par cookies](./auth.md)
- [Abonnements React](./react.md)
- [Routage multi-backends](./multi-backend.md)
