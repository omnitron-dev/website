---
sidebar_position: 4
id: "fr/frontend/netron/transports"
slug: "/fr/docs/frontend/netron/transports"
title: "Les transports"
description: "Choisissez un transport Netron, bornez la durée de vie d'un appel et observez la reprise de connexion."
locale: "fr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Les transports {#transports}

Choisissez le transport que le service expose à l'URL que vous appelez. Une
passerelle peut servir du RPC HTTP sur un chemin et des mises à niveau WebSocket
sur un autre.

| Client | Cas d'usage | Sélection du transport |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC indépendant du framework vers un seul backend | `http` par défaut, ou `websocket` explicite |
| `HttpClient` | RPC HTTP avec authentification ou middleware personnalisé | HTTP |
| `WebSocketClient` | RPC binaire, tâches initiées par le serveur et événements de reconnexion | WebSocket |
| `createMultiBackendClient` | Plusieurs backends avec des points de terminaison et des politiques distincts | Configurer `http` ou `websocket` par backend |
| `NetronReactClient` | Requêtes, mutations et abonnements aux événements React | `http`, `websocket` ou `auto` spécifique à React |

## HTTP {#http}

Fournissez une URL de base absolue. Le client navigateur ajoute `/netron/invoke`
et envoie un POST JSON. `connect()` HTTP initialise le client localement. Pour
vérifier si un service est joignable, appelez une lecture autorisée ou sa sonde
de disponibilité (*readiness probe*).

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

`signal` correspond à un état de contrôle local, jamais à une partie de la
charge utile sur le réseau. L'annulation rejette avec `signal.reason`.
L'échéance (*deadline*) couvre les tentatives de transport, le délai
d'attente (*backoff*), le décodage du corps de réponse et le middleware de
réponse. Une réponse dont les en-têtes arrivent avant l'échéance peut tout de
même expirer pendant la lecture de son corps. L'annulation et l'expiration de
l'échéance ne déclenchent ni nouvelle tentative réseau ni rafraîchissement
d'authentification. L'abandon côté appelant n'annule pas une opération déjà
acceptée par le serveur.

Les nouvelles tentatives réseau nécessitent **à la fois** `http.retry: true`
côté client et `idempotent: true` sur l'invocation. La seconde option est
l'assertion de l'appelant concernant l'opération, et non une clé d'idempotence
ni une garantie de déduplication côté serveur. Ne la définissez pas pour une
écriture simplement parce qu'une connexion échouée n'a renvoyé aucune réponse.
Utilisez un identifiant d'opération métier avec une sémantique de rejeu côté
serveur lorsqu'une écriture doit être relancée. Le client HTTP direct ne déduit
pas cette propriété à partir d'un nom de méthode.

Pour un point de terminaison RPC fixe, utilisez `http.redirect` sur
`createClient` ou passez directement `redirect: 'error'` à `HttpClient`. Fetch
rejette alors toute redirection avant de rejouer la requête à une autre adresse.
Cela protège les corps de publication et les en-têtes d'identifiants
personnalisés. Avec plusieurs backends, définissez `http.redirect` sur le
backend qui nécessite cette politique. L'omission de l'option conserve le
comportement de redirection par défaut de Fetch.

Les hooks de requête de service transmettent le signal d'annulation de la
requête. Le démontage d'un composant n'annule pas automatiquement une
mutation : son résultat côté serveur peut déjà être validé.

### Format filaire HTTP {#http-wire-format}

Le transport navigateur direct envoie du JSON en POST vers `/netron/invoke` :

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Une réponse réussie contient le même `id`, `success: true` et `data`. Une
invocation en échec contient `success: false` et un `error` structuré. Titan
peut également rejeter une requête avant son admission RPC avec une erreur de
transport HTTP. Le client distingue ce refus d'une enveloppe RPC réussie. Un
identifiant incohérent, une enveloppe mal formée ou un échec HTTP transportant
un succès RPC sont rejetés. Les charges utiles applicatives nécessitent toujours
leurs propres schémas d'exécution ; un type de retour TypeScript ne peut pas
valider les octets reçus sur le réseau.

## WebSocket {#websocket}

Utilisez l'URL d'un écouteur WebSocket Netron binaire. Attendez `connect()`
avant d'émettre des appels. Cette méthode attend le handshake Netron. Utilisez
le client direct pour les événements de connexion, la découverte de services ou
les gestionnaires de tâches initiées par le serveur.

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

La découverte de services résout l'identifiant de définition filaire d'un
service sur le serveur connecté. Elle est activée sur demande (*opt-in*). Ne
l'activez que pour un point de terminaison de confiance. Sinon, fournissez une
carte `serviceDefinitions` connue. Enregistrez une tâche nommée initiée par le
serveur avec `socket.onTask(name, handler)` lorsque le contrat de service
l'exige.

### Comportement de reconnexion {#reconnect-behaviour}

La reconnexion automatique est activée par défaut. L'intervalle de base entre
tentatives est de 1 000 ms et la limite de tentatives par défaut est
`Infinity`. Les tentatives ordinaires utilisent un backoff exponentiel avec
gigue (*jitter*), plafonné à 30 secondes avec la valeur de base par défaut. Un
redémarrage serveur annoncé par le code de fermeture 1012 reçoit un délai
initial avec gigue de 1 à 3 secondes. L'événement `reconnecting` expose le délai
réel. L'épuisement d'une limite finie fait passer l'état à `failed` et émet
`reconnect-failed`. Un appel explicite à `disconnect()` met fin à la boucle de
reconnexion.

Un socket fermé rejette ses invocations en attente. Pour une écriture
interrompue, vérifiez son résultat enregistré avant de la soumettre à nouveau.
Pour les événements, le gestionnaire d'abonnements React réenregistre les noms
abonnés après une reconnexion. Récupérez les événements manqués pendant la
coupure à l'aide du curseur du service ou d'un instantané (*snapshot*) récent.

## Sélection du transport React {#react-transport-selection}

Utilisez `transport: 'http'` pour une API uniquement HTTP, y compris une
application React derrière une passerelle HTTP. Utilisez `'websocket'` pour un
service uniquement WebSocket.

`NetronReactClient` utilise `'auto'` par défaut. Sans `window` de navigateur,
il sélectionne HTTP. Dans le navigateur, il ouvre d'abord WebSocket, attend le
handshake, puis initialise HTTP avec la même URL configurée. Les appels
privilégient le WebSocket connecté et peuvent utiliser le client HTTP initialisé
tant que le socket est indisponible. Si la connexion WebSocket initiale échoue,
`connect()` rejette avant l'initialisation HTTP. Pour ce mode, fournissez une
base HTTP(S) absolue qui sert à la fois la mise à niveau WebSocket et le chemin
RPC HTTP. Pour des points de terminaison distincts, configurez chaque backend
explicitement.

## État de connexion et métriques {#connection-state-and-metrics}

Les clients navigateurs directs exposent `getState()` et `getMetrics()`. Les
états de connexion sont `disconnected`, `connecting`, `connected`,
`reconnecting` et `failed`. Un composant React à l'intérieur de `NetronProvider`
peut lire `state`, `error` et `reconnect` depuis `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ces compteurs appartiennent à ce client. `avgLatency` est facultatif et mesuré
en millisecondes. Utilisez un cache de requêtes ou [l'interface HTTP fluide](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
lorsque des lectures individuelles nécessitent une mise en cache ou une
déduplication.

## Voir aussi {#see-also}

- [Clients HTTP et WebSocket](./browser.md)
- [Authentification et transport par cookies](./auth.md)
- [Abonnements React](./react.md)
- [Routage multi-backend](./multi-backend.md)
