---
sidebar_position: 2
id: "fr/titan/netron/transports"
slug: "/fr/docs/titan/netron/transports"
title: "Les transports"
description: "HTTP, WebSocket, TCP, Unix — comment choisir et comment configurer."
locale: "fr"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# Les transports {#transports}

Un transport est le protocole réseau utilisé par Netron. Quatre transports sont intégrés ; chacun doit être activé explicitement. Une même classe `@Service` est accessible via n'importe quel transport auquel vous la liez, avec la même convention d'appel, la même autorisation d'invocation et le même mappage d'erreurs (HTTP exécute en plus `MiddlewarePipeline`).

## Les quatre transports {#the-four-transports}

| Transport | Idéal pour | Latence | Débit | Streaming |
| --------- | ---------- | ------- | ----- | --------- |
| HTTP | Navigateurs, intégrations REST, environnements avec proxy inverse | Moyenne | Faible à moyen | Non |
| WebSocket | Abonnements depuis un navigateur, sessions client persistantes | Faible | Élevé | Oui |
| TCP | Communication interservices au sein d'un cluster | Minimale | Maximal | Oui |
| Unix | Sidecars, CLI ↔ démon, IPC local à faible surcharge | Minimale | Maximal | Oui |

## Configurer les transports {#configuring-transports}

Enregistrez les transports sur l'instance `Netron` de l'application **avant le démarrage**. `registerTransportServer` stocke une configuration serveur ; `app.start()` démarre les écouteurs enregistrés :

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` accepte une clé de transport, un libellé de serveur et un objet `options` (`{ host?, port?, path?, … }`). Seuls les transports que vous démarrez sont liés. Un service publié sans restriction est accessible via chaque transport lié. Restreignez sa surface distante au niveau de la déclaration du service ou d'un membre :

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

La surface effective correspond à l'intersection des restrictions du service et de ses membres. Omettre `transports` n'ajoute aucune restriction ; `[]` refuse tous les transports distants. `ws` est normalisé en `websocket`. Les transports personnalisés utilisent le `name` de leur implémentation, et non un libellé d'écouteur. Les déclarations invalides échouent lors de la publication. Les restrictions ne démarrent pas d'écouteurs et ne remplacent ni l'authentification ni les permissions.

Le serveur détermine le transport entrant. Un en-tête de requête ou un argument RPC ne peut pas sélectionner une autre identité de transport. Les appels et lots HTTP, les appels de méthodes persistants et les opérations sur les propriétés appliquent tous la même frontière. La découverte, OpenAPI et les interfaces de services imbriqués retournées reflètent la surface correspondante ; appeler un nom de service ou un identifiant de définition connu ne permet pas de la contourner. Les appels intra-processus de confiance restent des opérations locales.

Si la découverte d'interface est refusée par une restriction de transport, le client reçoit la même réponse de service introuvable que pour un service inconnu. Le serveur journalise un avertissement avec le service demandé, l'identifiant du pair et le transport entrant réel, afin que les opérateurs puissent distinguer une route refusée d'une publication manquante sans révéler l'existence d'un service privé à l'appelant.

Les définitions transférées comportent des restrictions de transport optionnelles. Une passerelle ne peut pas les élargir ; les définitions provenant d'éditeurs plus anciens dépourvus de ces champs restent sans restriction de transport. Le transfert distant nécessite également une [ACL de passerelle](./authentication.md#forwarding-through-a-gateway) explicite.

## Quand choisir quel transport {#when-to-choose-what}

### HTTP {#http}

Choisissez HTTP lorsque :

- Des navigateurs appellent directement votre service. (N'utilisez WebSocket que si vous avez besoin de streaming ou de sessions longue durée.)
- Un proxy inverse se trouve entre le client et le serveur (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 les traverse sans configuration particulière.
- Vous souhaitez des points de terminaison faciles à déboguer avec curl.

Coût : surcharge de cadrage HTTP par appel (~50–200 µs). Négligeable pour un trafic initié par des humains ; significative pour les chemins critiques interservices. Sous Node.js, `HttpNativeServer` lie un `AbortController` à `res.once('close', ...)` (clôturant le limiteur de débit avec le statut `499` si le client se déconnecte pendant la lecture du corps), réutilise les instances `Request` sans corps sans les cloner, et écrit les petites réponses HTTP `200` `application/json` de `/netron/invoke` (`<= 4096` caractères, sans `content-encoding`) directement dans `ServerResponse` avec gestion du drainage de contre-pression plutôt que de les envelopper dans un `ReadableStream` Web.

### WebSocket {#websocket}

Choisissez WebSocket lorsque :

- Vous avez besoin de notifications poussées par le serveur (abonnements, événements longue durée).
- Vous avez besoin de sessions persistantes (authentification établie une fois par connexion, réutilisée sur de nombreux appels).
- Vous souhaitez une faible surcharge par appel depuis un navigateur.

Coût : maintien de l'état des connexions sur le serveur. WebSocket est avec état ; une limite de connexions par pod s'applique.

### TCP {#tcp}

Choisissez TCP lorsque :

- Communication serveur à serveur au sein d'un cluster, derrière un réseau privé.
- Vous avez besoin de la latence la plus faible possible.
- Vous n'avez pas besoin de proxy inverse (TCP ne traverse pas la plupart des proxies uniquement HTTP).

Coût : une connexion TCP persistante par paire de pairs. Les appels RPC sont multiplexés sur cette connexion ; aucun pool de connexions supplémentaire n'est nécessaire.

### Sockets Unix {#unix-sockets}

Choisissez les sockets Unix lorsque :

- Deux processus sur le même hôte doivent communiquer (modèle sidecar, CLI ↔ démon).
- Vous souhaitez un contrôle d'accès au niveau du système d'exploitation via les permissions du système de fichiers.
- Vous ne voulez aucune surcharge TCP/TLS.

Limitation : uniquement sur le même hôte. La CLI Omnitron utilise des sockets Unix pour communiquer avec les superviseurs locaux.

## Options de transport — communes {#transport-options--common}

Tous les transports étendent une base commune `TransportOptions` (`netron/transport/types.ts`). Les champs les plus utilisés :

| Option | Par défaut | Effet |
| ------ | ---------- | ----- |
| `port` / `path` | — | Où écouter (défini via `options` du serveur) |
| `host` | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interface à lier |
| `maxPacketSize` | `16 * 1024 * 1024` (16 Mio) | Plafond strict pour un paquet entrant, vérifié avant le décodage |
| `connectTimeout` | `10_000` | Délai maximal pour l'établissement du transport et l'échange initial entre pairs, côté client et serveur |
| `requestTimeout` | `5_000` (base) ; `30_000` sur `HttpNativeServer` (`0` désactive) | Délai d'expiration par requête |
| `streamTimeout` | `60_000` (sur `NetronOptions`) | Délai d'expiration de flux inactif (`NetronReadableStream` lit `NetronOptions.streamTimeout`, et non `TransportOptions` par transport) |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | Objet de configuration keepalive |
| `compression` | `false` | Activer la compression des messages |

Des options propres à chaque transport s'ajoutent par-dessus :

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (désactive l'algorithme de Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (par ex. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Il n'existe **aucune** option unifiée `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — ces noms n'existent pas ; utilisez les véritables options ci-dessus.

## Partager un budget de requêtes entre HTTP et WebSocket {#share-a-request-budget-across-http-and-websocket}

Créez un limiteur par processus et transmettez le même objet aux écouteurs qui desservent les mêmes clients. Une clé client dispose d'une fenêtre fixe unique partagée entre les deux transports. Le limiteur dispose également d'une fenêtre fixe globale pour tous les clients. Chaque fenêtre démarre lors de sa première requête acceptée et se réinitialise après `windowMs`.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP réserve une unité avant de lire le corps de la requête. Un lot de N appels nécessite N−1 unités supplémentaires avant l'exécution du premier gestionnaire. Si le lot dépasse le quota restant, la requête entrante est tout de même comptabilisée et aucun gestionnaire n'est exécuté. L'ouverture d'un WebSocket et l'initialisation d'un appel ou d'une tâche consomment chacune une unité. Les réponses aux requêtes déjà en cours peuvent se terminer lorsque la fenêtre est pleine.

La clé par défaut est l'adresse de socket distante. N'activez `trustProxy` que sur un écouteur accessible exclusivement via un proxy de confiance qui écrase les en-têtes de transfert sur les requêtes ordinaires et les mises à niveau. Une requête HTTP ou une mise à niveau épuisant le quota reçoit un code `429` et un en-tête `Retry-After` en secondes (que `HttpClient` analyse en `retryAfterMs` sans émettre de second envoi ; la politique par défaut partagée de `RetryManager` exige `idempotent: true` avant de réessayer automatiquement un code HTTP `429`, car un gestionnaire peut renvoyer `429` après avoir validé une écriture). Lorsque la fenêtre par client et la fenêtre globale sont épuisées simultanément, le limiteur comptabilise le rejet une seule fois dans `clientRefusals` sans consommer aucun des deux budgets, signale `limit: maxRequests` et calcule `resetAt = Math.max(client.resetAt, global.resetAt)` afin que `retryAfter` couvre les deux fenêtres.

Appelez `requestLimiter.getStats()` pour consulter les totaux d'admission en direct sous `totals` : `{ admitted, refunded, clientRefusals, globalRefusals }` (comptabilisant les unités de coût admises ou remboursées et les refus depuis la création ou le dernier appel à `destroy()`, qui réinitialise les quatre compteurs à `0`). Sur un WebSocket établi, l'appelant reçoit une erreur de limitation de débit Netron. Un flux qui ne peut pas livrer sa trame suivante, ou un pair qui continue d'envoyer alors que son refus est toujours en attente, se ferme avec le code WebSocket 1013. Gérez cette fermeture avec un délai de reconnexion progressif borné. Une clé figurant dans l'option `whitelist` contourne les deux plafonds. Des processus démons distincts maintiennent des fenêtres indépendantes. L'autorisation au niveau des méthodes continue de s'appliquer après l'admission au niveau du transport.

## Limites de connexion et cycle de vie {#connection-limits-and-lifecycle}

`Netron` applique `maxTotalConnections` (par défaut **100**) et
`maxConnectionsPerPeer` (par défaut **10**) via un gestionnaire de connexions unique. Les
salutations entrantes en attente consomment de la capacité. Les handles de pairs HTTP sortants comptent également ;
les requêtes HTTP entrantes utilisent les limites de leur middleware de transport. Configurez les limites
à partir de la concurrence de pointe mesurée avant de mettre à niveau une ancienne version dans laquelle ces
paramètres n'émettaient qu'un avertissement.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` signale les connexions réelles, les décomptes par pair
et les totaux d'octets par transport. Les emplacements sont libérés lors de la déconnexion, d'un rejet de négociation
et de l'arrêt, y compris pour les clients qui ne démarrent jamais de serveur d'écoute.

Un identifiant de pair est une identité de routage, **pas une authentification**. Les salutations entrantes ne peuvent pas
remplacer une identité déjà connectée. Utilisez une instance `Netron` distincte pour chaque
principal authentifié simultané ; déconnectez l'ancienne connexion avant de réutiliser
son identité sur le même serveur. Les identifiants sont limités à 256 caractères sans
espaces ni caractères de contrôle. Une salutation doit tenir dans 4096 octets et se terminer dans le délai
`connectTimeout`.

Netron gère la reconnexion conjointement avec la négociation du pair. La reconnexion brute du transport
est désactivée pour les sockets qu'il possède, ce qui évite les boucles de récupération concurrentes. L'arrêt de
Netron annule les négociations et reconnexions en attente ; les résultats tardifs sont fermés.

Le démarrage ne réussit que lorsque chaque transport serveur configuré est disponible et a
démarré. Si un écouteur échoue, Netron attend que les autres fabriques se terminent,
puis ferme tous les écouteurs et connexions créés via le même chemin de nettoyage
que `stop()`. Une fabrique tardive ne peut pas laisser de socket derrière un démarrage échoué.
La disponibilité WebSocket attend l'écouteur natif, y compris la résolution d'hôte et
un serveur HTTP externe. Les erreurs de liaison rejettent le démarrage au lieu de renvoyer un adaptateur
prêt. Le port `0`, dans les options ou dans une adresse `ws://host:0`, demande au système d'exploitation un port
libre ; il ne sélectionne jamais le port par défaut du protocole.
Un appel concurrent à `stop()` rejoint ce cycle de vie ; tout nouvel appel à `start()` ou `connect()` est refusé
pendant que le nettoyage est en cours. La configuration reste disponible pour une nouvelle tentative.

Un échec de fermeture est signalé plutôt que traité comme un arrêt propre. Les autres ressources
sont tout de même libérées ; les écouteurs en échec restent enregistrés afin que `stop()` puisse réessayer.
`start()` ne peut pas déclarer la disponibilité sur un écouteur laissé par un nettoyage incomplet.
Inspectez l'erreur de démarrage initiale ainsi que toute erreur de nettoyage avant de réessayer.

Les connexions RPC persistantes restent allouées jusqu'à la déconnexion. La taille du pool, le nettoyage d'inactivité
et les options de battement de cœur du pool s'appliquent aux connexions de réserve non allouées gérées directement
via `connectionManager` ; elles ne créent pas de sockets RPC supplémentaires et n'évincent pas
un pair persistant par ailleurs inactif. `ConnectionManager` annule les sondes de santé obsolètes
lors de l'extraction/acquisition/erreur/fermeture, sérialise les fermetures de transport (en attendant les
connexions déjà en cours de fermeture dans `stop()`), revérifie les candidats inactifs après
`connection:idle` et isole les exceptions des écouteurs. `BaseConnection` transmet directement un
paquet binaire décodé à un unique écouteur `BinaryTransportAdapter` → `RemotePeer`
sans réencodage, tout en continuant à délivrer les événements ordonnés `'packet'` /
`'message'` dès que des écouteurs supplémentaires sont enregistrés. Le keepalive du transport gère sa propre vivacité.

## TLS {#tls}

Les transports Netron n'exposent pas actuellement d'option TLS/`tls`
intégrée. Terminez TLS au niveau du répartiteur de charge, de l'ingress ou du proxy inverse
devant le processus — HTTP et WebSocket les traversent sans difficulté.
Pour TCP entre hôtes, exécutez-le sur un réseau privé ou via un tunnel.

Les sockets Unix ne nécessitent aucun chiffrement de transport ; leur contrôle d'accès repose sur
les permissions du système de fichiers.

## Même service, plusieurs transports — qu'est-ce qui change ? {#same-service-multiple-transports--what-changes}

Rien dans le code du service. Même logique de distribution, même autorisation
d'invocation et même mappage d'erreurs (HTTP exécute en plus
`MiddlewarePipeline`). Le transport est invisible pour le corps de la méthode.

Quelques différences côté client :

- **Le navigateur** ne peut utiliser que HTTP et WebSocket.
- **Les méthodes en streaming** (retournant `AsyncIterable<T>`) nécessitent WS, TCP
  ou Unix — HTTP ne prend pas en charge le streaming.
- **L'état de la connexion WS** persiste entre les appels. L'identifiant initial est
  revalidé avant chaque invocation ; la révocation et les changements de rôle ne sont pas figés
  au moment de la connexion. HTTP authentifie chaque requête.

## Le registre des transports {#the-transport-registry}

Les transports sont enfichables. **Chaque instance `Netron` possède son propre
registre** (`new TransportRegistry()` dans le constructeur), qui
enregistre automatiquement `tcp`, `ws`/`websocket` et `unix`. Ajoutez le vôtre en
implémentant l'interface de transport et en l'enregistrant **sur l'instance** :

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` lève `NotFound` si le nom n'a pas été
enregistré au préalable, les deux appels doivent donc respecter cet ordre.

Enregistrez les transports personnalisés sur chaque instance Netron qui les dessert. L'instance possède son registre des transports.

## Disponibilité des transports selon les environnements d'exécution {#cross-runtime-transport-availability}

| Environnement | HTTP | WebSocket | TCP | Unix |
| ------------- | ---- | --------- | --- | ---- |
| Node          | ✓    | ✓         | ✓   | ✓    |
| Bun           | ✓    | ✓         | ✓   | ✓    |
| Deno          | ✓    | ✓         | ✓   | ✓    |
| Navigateur    | ✓    | ✓         | —   | —    |

Une instance `Netron` nouvellement créée dispose déjà de `tcp`, `ws`/`websocket` et `unix`.
**HTTP n'est jamais enregistré automatiquement** — enregistrez-le sur l'instance avant
de démarrer un serveur HTTP :

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Pour les navigateurs, utilisez [le client navigateur Netron](../../frontend/netron/browser.md).

## Échecs HTTP et délais d'expiration {#http-failures-and-deadlines}

Titan et le client navigateur décodent les erreurs HTTP via le même
contrat `netron-protocol`. Les codes numériques, les chaînes décimales et les codes symboliques partagés
conservent leur catégorie sur les chemins de pair, de connexion directe et d'indication par requête.
Les symboles applicatifs inconnus restent dans `details.errorCode`, avec le statut d'échec HTTP
comme catégorie. Les en-têtes de requête, de corrélation et de trace sont conservés après décodage.
Un refus 401/403 ne doit pas se transformer en erreur interne ni en panne réessayable.

Un délai d'expiration de requête couvre à la fois les en-têtes de réponse et la consommation du corps. Sur le
serveur HTTP, le délai d'invocation effectif est la plus petite valeur positive entre
`requestTimeout` et le `hints.timeout` de l'appelant (plafonné à `2_147_483_647` ms ;
`requestTimeout: 0` désactive le plafond serveur tandis que les indications positives de l'appelant continuent
de s'appliquer). Les éléments d'un lot séquentiel mesurent chacun leur délai depuis le début du lot et
restent ordonnés pendant qu'un prédécesseur expiré se dénoue. Les invocations en chemin rapide comme
via middleware exposent `signal` (`AbortSignal`) et `deadline` (horloge locale
`performance.now()`) sur `getCurrentInvocationContext()` et
`NetronMiddlewareContext`, en vérifiant l'annulation autour des middlewares, des gestionnaires et
des `yield` des générateurs asynchrones ; les gestionnaires interrompus restent suivis dans `finishing` afin que
`HttpServer.drain()` les attende (jusqu'au délai d'expiration du drainage). Les clients HTTP Node Netron
(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) héritent automatiquement du
`signal`/`deadline` de l'invocation parente, ne transmettent que le
`hints.timeout` relatif restant sur le réseau et appliquent `redirect: 'error'`
sur les requêtes POST vers `/netron/invoke`. Chaque
requête concurrente dispose de son propre contrôleur d'annulation ; la fermeture de la connexion
annule toutes les requêtes en attente. Une requête valide envoyée via `connection.send()`
propage les défaillances de transport et les refus distants à son appelant. Un délai expiré signifie
que la confirmation n'a pas été reçue, et non qu'une mutation distante a été annulée.

## Anti-patrons {#anti-patterns}

- **Lier les quatre transports par défaut.** Chaque transport ouvert
  représente un port et une surface d'attaque. Ne liez que ce qui est nécessaire.
- **Utiliser HTTP pour les chemins critiques de service à service.** Le coût de cadrage par appel
  domine. Utilisez TCP ou WS au sein du cluster.
- **Utiliser WebSocket pour des clients éphémères.** Un client éphémère qui
  se connecte, effectue un appel et se déconnecte paie le coût d'établissement
  de la connexion à chaque fois. HTTP est plus simple.
- **Laisser le plafond de paquets à la valeur par défaut de 16 MiB.** Réduisez
  `maxPacketSize` (et `maxRequestSize` pour HTTP) à ce dont votre
  contrat a réellement besoin — cela protège contre l'amplification mémoire
  accidentelle sur les transports avec des pairs non approuvés.
