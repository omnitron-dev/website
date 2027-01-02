---
sidebar_position: 4
id: "fr/frontend/netron/transports"
slug: "/fr/docs/frontend/netron/transports"
title: "Les transports"
description: "Choisissez un transport Netron, bornez la durée de vie d'un appel et observez la reprise de connexion."
locale: "fr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Les transports {#transports}

Choisissez le transport exposé par le service à l'URL que vous appelez. Une
passerelle peut servir du RPC HTTP sur un chemin et des mises à niveau
WebSocket sur un autre.

| Client | Cas d'utilisation | Sélection du transport |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC indépendant de tout framework vers un seul backend | `http` par défaut, ou `websocket` explicitement |
| `HttpClient` | RPC HTTP avec authentification ou middleware personnalisé | HTTP |
| `WebSocketClient` | RPC binaire, tâches initiées par le serveur et événements de reconnexion | WebSocket |
| `createMultiBackendClient` | Plusieurs backends avec des points de terminaison et des politiques distincts | Configurez `http` ou `websocket` par backend |
| `NetronReactClient` | Requêtes, mutations et abonnements aux événements React | `http`, `websocket` ou `auto` (spécifique à React) |

## HTTP {#http}

Fournissez une URL de base absolue. Le client navigateur ajoute `/netron/invoke`
et envoie une requête POST en JSON. En HTTP, `connect()` initialise le client
localement. Pour vérifier qu'un service est joignable, invoquez une lecture
autorisée ou sa sonde de disponibilité.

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

`signal` correspond à un état de contrôle local et ne fait jamais partie de la
charge utile transmise sur le réseau. L'annulation rejette l'appel avec
`signal.reason`. L'échéance de l'invocation démarre **avant le middleware
`PRE_REQUEST`** (un middleware peut resserrer `ctx.request.timeout`, mais ne peut
ni réinitialiser ni prolonger le délai) et couvre `PRE_REQUEST`, la découverte
WebSocket, les tentatives de transport, le délai d'attente exponentiel (backoff),
le décodage du corps de la réponse et le middleware `POST_RESPONSE`. Une réponse
dont les en-têtes arrivent avant l'échéance peut tout de même expirer pendant
la lecture de son corps. Appeler `disconnect()` sur `HttpClient` ou
fermer/déconnecter `WebSocketClient` interrompt toutes les invocations actives et
en file d'attente afin qu'elles ne reprennent jamais sur une connexion de
remplacement. L'annulation et l'expiration du délai ne déclenchent ni nouvelle
tentative réseau ni rafraîchissement d'authentification. L'interruption côté
appelant n'annule pas une opération déjà acceptée par le serveur.

Les nouvelles tentatives réseau nécessitent **à la fois** `http.retry: true`
côté client et `idempotent: true` sur l'invocation. Cette seconde option
constitue une assertion de l'appelant concernant l'opération, et non une clé
d'idempotence ou une garantie de déduplication côté serveur. Ne la définissez
pas pour une écriture simplement parce qu'une connexion défaillante n'a renvoyé
aucune réponse. Utilisez un identifiant d'opération métier doté d'une sémantique
de rejeu côté serveur lorsqu'une écriture doit pouvoir être réessayée. Le client
HTTP direct ne déduit pas cette propriété à partir du nom de la méthode.

Pour un point de terminaison RPC fixe, utilisez `http.redirect` sur
`createClient` ou passez directement `redirect: 'error'` à `HttpClient`.
Fetch rejette alors toute redirection avant de rejouer la requête vers une autre
adresse. Cela protège les corps de publication ainsi que les en-têtes
d'authentification personnalisés. Avec plusieurs backends, définissez
`http.redirect` sur le backend qui nécessite cette politique. Omettre cette
option conserve le comportement de redirection par défaut de Fetch.

Les hooks de requête de service transmettent le signal d'annulation de la
requête. Le démontage d'un composant n'annule pas automatiquement une
mutation : son résultat côté serveur peut déjà être validé.

### Format de transmission HTTP {#http-wire-format}

Le transport navigateur direct envoie une requête POST JSON vers `/netron/invoke` :

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Une réponse réussie contient le même `id`, `success: true` et `data`. Une
invocation en échec contient `success: false` et une propriété structurée
`error`. Titan ou une passerelle en amont peuvent également rejeter une requête
avant son admission RPC par un refus HTTP `429`/`503` non corrélé
(`{ success: false, error: { code, message, details? } }` sans `id`/`data`/`result`,
ou le format plat `error: true` de Titan sans `id`/`success`/`data`/`result`),
tout en conservant `Retry-After` dans `HttpRefusalError.retryAfterMs`. Un
identifiant discordant, une enveloppe mixte ou malformée, ou une erreur HTTP
transportant un succès RPC est rejeté avec `InvalidResponseError`. Les charges
utiles applicatives nécessitent toujours leurs propres schémas d'exécution : un
type de retour TypeScript ne peut pas valider les octets reçus sur le réseau.

## WebSocket {#websocket}

Utilisez l'URL d'un écouteur WebSocket binaire Netron. Attendez `connect()` avec
`await` avant d'émettre des appels : cette méthode attend la fin du handshake
Netron. Utilisez le client direct pour les événements de connexion, la
découverte de services ou les gestionnaires de tâches initiées par le serveur.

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

La découverte de services résout l'identifiant de définition réseau d'un
service sur le serveur connecté. Elle est facultative : ne l'activez que pour
un point de terminaison de confiance. Vous pouvez également fournir une table
`serviceDefinitions` connue à l'avance. Enregistrez une tâche nommée initiée
par le serveur avec `socket.onTask(name, handler)` lorsque le contrat de service
l'exige. `discoverServices()` fusionne les recherches simultanées avec la
découverte automatique de `invoke()`, tandis que `clearDiscoveryCache()` et les
reconnexions annulent les recherches en attente (les réponses tardives sont
rejetées avec `ConnectionError`). Si une invocation rencontre une erreur de
définition obsolète, `WebSocketClient` efface le `defId` mis en cache, relance
automatiquement la découverte et réessaie dans le même appel **uniquement
lorsque `options.idempotent === true`** ; les appels non idempotents
invalident la définition en cache et relancent l'erreur.

`isConnected()` passe à `true` et `'connect'` n'est émis qu'une fois le
handshake Netron terminé. Les écouteurs du socket sont strictement liés à
l'instance courante du socket afin que les rappels ou réponses de tâches
provenant d'un socket fermé ou retiré soient ignorés.

Pour les connexions WebSocket pair-à-pair, `WebSocketPeer.connect()` active
`netronHandshake: true` par défaut (couvrant le message d'accueil texte ou petit
binaire UTF-8 `{ type: 'id' }` / `{ type: 'client-id' }` dans le délai
`connectTimeout` ; la classe bas niveau `WebSocketConnection` définit
`netronHandshake` à `false` par défaut, ferme tout socket à l'état `CLOSING`
avant de se reconnecter et associe strictement les pongs de maintien de
connexion via `keepAlivePingId`). `WebSocketPeer` envoie `set`, `get`, `call`,
`query_interface` et `invalidate_cache` au format tableau positionnel de Titan,
délègue `subscribe`/`unsubscribe` et les tâches `emit` entrantes à l'instance
partagée `RemoteSubscriptions`, et évince à la fois les caches de définitions
et les entrées/alias de découverte de services lors de
`invalidateDefinitionCache(pattern)` ou d'une déconnexion.

### Comportement de reconnexion {#reconnect-behaviour}

La reconnexion automatique est activée par défaut. L'intervalle de base entre
les tentatives est de 1 000 ms et la limite par défaut est `Infinity`. Les
tentatives ordinaires utilisent un délai d'attente exponentiel avec gigue,
plafonné à 30 secondes avec la base par défaut. Un redémarrage du serveur
annoncé par le code de fermeture 1012 reçoit un délai initial avec gigue de
1 à 3 secondes. L'événement `reconnecting` expose le délai effectif.
L'épuisement d'une limite finie fait passer l'état à `failed` et émet
`reconnect-failed`. Un appel explicite à `disconnect()` met fin à la boucle de
reconnexion.

Un socket fermé rejette ses invocations en attente. Pour une écriture
interrompue, vérifiez son résultat enregistré avant de la soumettre à nouveau.
Pour les événements, le gestionnaire d'abonnements React réenregistre les noms
souscrits après la reconnexion. Récupérez les événements manqués pendant
l'interruption à l'aide du curseur du service ou d'un nouvel instantané.

Les classes de clients directs peuvent également être importées individuellement
depuis `@omnitron-dev/netron-browser/client/http` et
`@omnitron-dev/netron-browser/client/websocket`.

### Élection d'un leader WebSocket multi-onglets {#multi-tab-leader-election}

Pour conserver une seule connexion WebSocket partagée par profil de navigateur
entre plusieurs onglets ouverts, utilisez `createLeaderElection` depuis
`@omnitron-dev/netron-browser` (reposant sur `createWebLocksAdapter` et
`createBroadcastChannelAdapter`, ou sur des adaptateurs injectables
`ILeaderLock` / `ILeaderChannel` dans les tests ; lève
`LeaderElectionUnavailableError` lorsque ni Web Locks ni BroadcastChannel ne
sont disponibles, sauf si vous activez `fallback: 'single-tab'`, qui s'exécute
en `mode: 'single-tab'` avec auto-livraison locale par microtâche) :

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

Le handle expose `mode` (`'coordinated' | 'single-tab'`) et `leaderStatus`
(`LeaderStatus` : `'unknown' | 'alive' | 'stale'`), en s'appuyant sur un canal
de contrôle heartbeat distinct afin que la détection d'activité n'usurpe jamais
la propriété du Web Lock. Lors de `pagehide` ou de l'événement `freeze` du
document, un onglet libère son Web Lock (interrompant tout appel en attente à
`ILeaderLock.acquire(..., signal)`), met en pause `broadcast` et la livraison tant
qu'il est masqué ou figé, puis rejoint le groupe lors de `pageshow`/`resume`.
Lorsque l'onglet leader se ferme ou appelle `dispose()`, le navigateur libère le
Web Lock et promeut automatiquement l'onglet suivant en attente.

## Sélection du transport avec React {#react-transport-selection}

Utilisez `transport: 'http'` pour une API uniquement HTTP, y compris pour une
application React placée derrière une passerelle HTTP. Utilisez `'websocket'`
pour un service uniquement WebSocket.

`NetronReactClient` utilise `'auto'` par défaut. En l'absence d'un objet
navigateur `window`, il sélectionne HTTP. Dans le navigateur, il ouvre d'abord
une connexion WebSocket, attend le handshake, puis initialise HTTP avec la même
URL configurée. Les appels privilégient le WebSocket connecté et peuvent utiliser
le client HTTP initialisé lorsque le socket est indisponible. Si la connexion
WebSocket initiale échoue, `connect()` rejette avant l'initialisation HTTP. Pour
ce mode, fournissez une base HTTP(S) absolue qui sert à la fois la mise à niveau
WebSocket et le chemin RPC HTTP. Pour des points de terminaison distincts,
configurez chaque backend explicitement.

## État de la connexion et métriques {#connection-state-and-metrics}

Les clients navigateur directs exposent `getState()` et `getMetrics()`. Les
états de connexion sont `disconnected`, `connecting`, `connected`,
`reconnecting` et `failed`. Un composant React à l'intérieur de `NetronProvider`
peut lire `state`, `error` et `reconnect` depuis `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ces compteurs sont propres à ce client. `avgLatency` est optionnelle et mesurée
en millisecondes. Utilisez un cache de requêtes ou
[l'interface HTTP fluide](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
lorsque des lectures individuelles nécessitent une mise en cache ou une
déduplication.

## Voir aussi {#see-also}

- [Clients HTTP et WebSocket](./browser.md)
- [Authentification et transport par cookies](./auth.md)
- [Abonnements React](./react.md)
- [Routage multi-backends](./multi-backend.md)
