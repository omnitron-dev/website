---
sidebar_position: 4
id: "fr/frontend/netron/transports"
slug: "/fr/docs/frontend/netron/transports"
title: "Les transports"
description: "Choisissez un transport Netron, bornez la durée de vie d'un appel et observez la reprise de connexion."
locale: "fr"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Les transports {#transports}

Choisissez le transport que le service expose à l'URL que vous appelez. Une passerelle
peut servir du RPC HTTP sur un chemin et des mises à niveau WebSocket sur un autre.

| Client | Cas d'utilisation | Sélection du transport |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC indépendant du framework vers un seul backend | `http` par défaut, ou `websocket` explicitement |
| `HttpClient` | RPC HTTP avec authentification ou middleware personnalisé | HTTP |
| `WebSocketClient` | RPC binaire, tâches initiées par le serveur et événements de reconnexion | WebSocket |
| `createMultiBackendClient` | Plusieurs backends avec des points de terminaison et des politiques distincts | Configuration de `http` ou `websocket` par backend |
| `NetronReactClient` | Requêtes React, mutations et abonnements aux événements | `http`, `websocket` ou `auto` spécifique à React |

## HTTP {#http}

Fournissez une URL de base absolue. Le client navigateur ajoute `/netron/invoke` et
envoie une requête POST JSON. `connect()` en HTTP initialise le client localement. Pour vérifier
si un service est joignable, appelez une lecture autorisée ou sa sonde de disponibilité.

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

`signal` est un état de contrôle local, jamais inclus dans la charge utile réseau. L'annulation
rejette la promesse avec `signal.reason`. L'échéance de l'invocation commence **avant
le middleware `PRE_REQUEST`** (un middleware peut raccourcir `ctx.request.timeout` mais
ne peut ni réinitialiser ni prolonger le compteur) et couvre `PRE_REQUEST`, la découverte
WebSocket, les tentatives de transport, le délai d'attente progressif, le décodage du corps de réponse et
le middleware `POST_RESPONSE`. Une réponse dont les en-têtes arrivent avant l'échéance
peut tout de même expirer pendant la lecture de son corps. L'appel à `disconnect()` sur
`HttpClient` ou la fermeture/déconnexion de `WebSocketClient` interrompt toutes les invocations actives et
en file d'attente afin qu'elles ne reprennent jamais sur une connexion de remplacement.
L'annulation et l'expiration du délai ne déclenchent ni nouvelle tentative réseau ni rafraîchissement d'authentification.
Interrompre côté appelant n'annule pas une opération déjà acceptée par le serveur.

Les nouvelles tentatives réseau nécessitent **à la fois** `http.retry: true` côté client et
`idempotent: true` sur l'invocation. La seconde option correspond à l'assertion de l'appelant concernant l'opération,
et non à une clé d'idempotence ou à une garantie de déduplication côté serveur. Ne la définissez pas pour une
écriture simplement parce qu'une connexion défaillante n'a renvoyé aucune réponse. Utilisez un identifiant
d'opération métier doté d'une sémantique de rejeu côté serveur lorsqu'une écriture doit être réessayée.
Le client HTTP direct ne déduit pas cette propriété du nom d'une méthode.

Pour un point de terminaison RPC fixe, utilisez `http.redirect` sur `createClient` ou passez
directement `redirect: 'error'` à `HttpClient`.
Fetch rejette alors toute redirection avant de rejouer la requête vers une autre adresse.
Cela protège les corps de publication et les en-têtes d'authentification personnalisés. Avec plusieurs
backends, configurez `http.redirect` sur le backend qui nécessite cette politique. L'omission
de cette option conserve le comportement de redirection par défaut de Fetch.

Les hooks de requête de service transmettent le signal d'annulation de la requête. Le démontage d'un composant
n'annule pas automatiquement une mutation : son résultat côté serveur peut déjà être validé.

### Format réseau HTTP {#http-wire-format}

Le transport navigateur direct envoie du JSON en POST vers `/netron/invoke` :

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Une réponse réussie contient le même `id`, `success: true` et `data`.
Une invocation en échec contient `success: false` et une propriété `error` structurée. Titan peut
également rejeter une requête avant l'admission RPC avec une erreur de transport HTTP. Le
client distingue ce refus d'une enveloppe RPC réussie. Un identifiant
incompatible, une enveloppe mal formée ou un échec HTTP transportant un succès RPC est rejeté.
Les charges utiles applicatives nécessitent toujours leurs propres schémas d'exécution ; un type de retour
TypeScript ne peut pas valider des octets reçus sur le réseau.

## WebSocket {#websocket}

Utilisez l'URL d'un écouteur WebSocket binaire Netron. Attendez `connect()` avec `await` avant
d'émettre des appels : il attend la négociation Netron. Utilisez le client direct pour les
événements de connexion, la découverte de services ou les gestionnaires de tâches initiées par le serveur.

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

La découverte de services résout l'identifiant de définition réseau d'un service sur le serveur
connecté. Elle est facultative : ne l'activez que pour un point de terminaison de confiance. Vous pouvez également
fournir une table `serviceDefinitions` connue. Enregistrez une tâche nommée initiée par le serveur
avec `socket.onTask(name, handler)` lorsque le contrat de service l'exige.
`discoverServices()` fusionne les recherches simultanées avec la découverte automatique de `invoke()`,
tandis que `clearDiscoveredDefinitions()` et les reconnexions annulent les recherches en attente
(les réponses tardives sont rejetées avec `ConnectionError`). Si une invocation rencontre une
erreur de définition obsolète, `WebSocketClient` efface le `defId` mis en cache, puis
redécouvre et réessaie automatiquement au sein du même appel **uniquement lorsque `options.idempotent === true`** ;
les appels non idempotents invalident la définition en cache et relancent l'erreur.

`isConnected()` devient `true` et `'connect'` n'est émis qu'une fois la négociation Netron
terminée. Les écouteurs de socket sont strictement liés à l'instance de socket
courante afin que les rappels ou réponses de tâches provenant d'un socket retiré ou fermé soient ignorés.

### Comportement de reconnexion {#reconnect-behaviour}

La reconnexion automatique est activée par défaut. L'intervalle de nouvelle tentative de base est de 1 000 ms
et la limite de tentatives par défaut est `Infinity`. Les tentatives ordinaires utilisent un délai
exponentiel avec gigue, plafonné à 30 secondes avec la base par défaut. Un redémarrage du serveur
annoncé par le code de fermeture 1012 reçoit un délai initial avec gigue de 1 à 3 secondes.
L'événement `reconnecting` expose le délai effectif. L'épuisement d'une limite finie
fait passer l'état à `failed` et émet `reconnect-failed`. Un appel explicite à `disconnect()`
met fin à la boucle de reconnexion.

Un socket fermé rejette ses invocations en attente. Pour une écriture interrompue,
vérifiez son résultat enregistré avant de la soumettre à nouveau. Pour les événements, le gestionnaire
d'abonnements React réenregistre les noms abonnés après la reconnexion. Récupérez les
événements manqués pendant la coupure à l'aide du curseur du service ou d'un nouvel instantané.

Les classes clientes directes peuvent également être importées individuellement depuis
`@omnitron-dev/netron-browser/client/http` et
`@omnitron-dev/netron-browser/client/websocket`.

### Élection du leader WebSocket multi-onglets {#multi-tab-leader-election}

Pour conserver un seul WebSocket partagé par profil de navigateur entre plusieurs onglets ouverts, utilisez
`createLeaderElection` depuis `@omnitron-dev/netron-browser` (appuyé sur
`createWebLocksAdapter` et `createBroadcastChannelAdapter`, ou sur des adaptateurs
`ILeaderLock` / `ILeaderChannel` injectables dans les tests ; lève
`LeaderElectionUnavailableError` lorsque ni Web Locks ni BroadcastChannel n'est
disponible) :

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Lorsque l'onglet leader se ferme ou appelle `dispose()`, le navigateur libère le Web
Lock et promeut automatiquement l'onglet suivant en attente.

## Sélection du transport React {#react-transport-selection}

Utilisez `transport: 'http'` pour une API uniquement HTTP, y compris pour une application React
derrière une passerelle HTTP. Utilisez `'websocket'` pour un service uniquement WebSocket.

`NetronReactClient` utilise `'auto'` par défaut. Sans objet `window` de navigateur, il sélectionne
HTTP. Dans le navigateur, il ouvre d'abord WebSocket, attend la négociation, puis
initialise HTTP avec la même URL configurée. Les appels privilégient le WebSocket
connecté et peuvent utiliser le client HTTP initialisé lorsque le socket est indisponible.
Si la connexion WebSocket initiale échoue, `connect()` rejette avant l'initialisation
HTTP. Pour ce mode, fournissez une base HTTP(S) absolue qui sert
à la fois la mise à niveau WebSocket et le chemin RPC HTTP. Pour des points de terminaison distincts,
configurez chaque backend explicitement.

## État de connexion et métriques {#connection-state-and-metrics}

Les clients navigateur directs exposent `getState()` et `getMetrics()`.
Les états de connexion sont `disconnected`, `connecting`, `connected`,
`reconnecting` et `failed`. Un composant React à l'intérieur de `NetronProvider`
peut lire `state`, `error` et `reconnect` depuis `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Ces compteurs appartiennent à ce client. `avgLatency` est facultatif et mesuré
en millisecondes. Utilisez un cache de requêtes ou l'[interface HTTP fluide](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
lorsque des lectures individuelles nécessitent une mise en cache ou une déduplication.

## Voir aussi {#see-also}

- [Clients HTTP et WebSocket](./browser.md)
- [Authentification et transport par cookies](./auth.md)
- [Abonnements React](./react.md)
- [Routage multi-backend](./multi-backend.md)
