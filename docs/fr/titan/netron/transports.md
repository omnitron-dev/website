---
sidebar_position: 2
id: "fr/titan/netron/transports"
slug: "/fr/docs/titan/netron/transports"
title: "Les transports"
description: "HTTP, WebSocket, TCP, Unix — comment les choisir et les configurer."
locale: "fr"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# Les transports {#transports}

Un transport correspond au protocole réseau utilisé par Netron. Quatre transports sont intégrés ; chacun doit être activé explicitement. Une même classe `@Service` est accessible sur n'importe quel transport que vous liez, avec la même convention d'appel et la même pile de middlewares.

## Les quatre transports {#the-four-transports}

| Transport  | Idéal pour                                                        | Latence  | Débit        | Streaming |
| ---------- | ----------------------------------------------------------------- | -------- | ------------ | --------- |
| HTTP       | Navigateurs, intégrations REST, environnements avec proxy inverse | Moyenne  | Faible–moyen | Non       |
| WebSocket  | Abonnements navigateur, sessions client persistantes              | Faible   | Élevé        | Oui       |
| TCP        | Communication inter-services au sein d'un cluster                 | Minimale | Maximal      | Oui       |
| Unix       | Sidecars, CLI ↔ démon, IPC local à faible surcoût                 | Minimale | Maximal      | Oui       |

## Configurer les transports {#configuring-transports}

Enregistrez les transports sur l'instance `Netron` de l'application **avant le démarrage**. `registerTransportServer` mémorise une configuration de serveur ; `app.start()` démarre les écouteurs enregistrés :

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

`registerTransportServer(name, { name, options })` accepte une clé de transport, un libellé de serveur et un objet `options` (`{ host?, port?, path?, … }`). Seuls les transports que vous démarrez sont liés. Un service publié sans restriction est accessible via chaque transport lié. Restreignez sa surface distante lors de la déclaration du service ou du membre :

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

La surface effective correspond à l'intersection des restrictions du service et du membre. Omettre `transports` n'ajoute aucune restriction ; `[]` refuse tous les transports distants. `ws` est normalisé en `websocket`. Les transports personnalisés utilisent le `name` de leur implémentation, et non un libellé d'écouteur. Les déclarations invalides échouent lors de la publication. Les restrictions ne démarrent pas d'écouteurs et ne remplacent ni l'authentification ni les permissions.

Le serveur détermine le transport d'entrée. Un en-tête de requête ou un argument RPC ne peut pas sélectionner une autre identité de transport. Les appels et lots HTTP, les appels de méthodes persistants et les opérations sur les propriétés appliquent tous la même frontière. La découverte, OpenAPI et les interfaces de services imbriqués renvoyées affichent la surface correspondante ; appeler un nom de service ou un identifiant de définition connu ne permet pas de la contourner. Les appels de confiance intra-processus restent des opérations locales.

Si la découverte d'interface est refusée par une restriction de transport, le client reçoit la même réponse de service introuvable que pour un service inconnu. Le serveur journalise un avertissement contenant le service demandé, l'identifiant du pair et le transport d'entrée réel, afin que les opérateurs puissent distinguer une route refusée d'une publication manquante sans révéler de service privé à l'appelant.

Les définitions transférées comportent des restrictions de transport optionnelles. Une passerelle ne peut pas les élargir ; les définitions issues d'éditeurs plus anciens dépourvus de ces champs restent sans restriction de transport. Le transfert distant requiert également une [ACL de passerelle](./authentication.md#forwarding-through-a-gateway) explicite.

## Quand choisir quel transport {#when-to-choose-what}

### HTTP {#http}

Choisissez HTTP lorsque :

- Des navigateurs appellent votre service directement (n'utilisez WebSocket que si vous avez besoin de streaming ou de sessions longue durée).
- Un proxy inverse se trouve entre le client et le serveur (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 les traverse sans configuration particulière.
- Vous souhaitez des points de terminaison faciles à déboguer avec curl.

Coût : surcoût d'encapsulation HTTP par appel (~50–200 µs). Négligeable pour le trafic déclenché par des utilisateurs ; significatif pour les chemins critiques inter-services. Sous Node.js, `HttpNativeServer` écrit les petites réponses HTTP `200` `application/json` sur `/netron/invoke` (`<= 4096` caractères, sans `content-encoding`) directement dans `ServerResponse` avec drainage de la contre-pression au lieu de les encapsuler dans un Web `ReadableStream`.

### WebSocket {#websocket}

Choisissez WebSocket lorsque :

- Vous avez besoin d'envois poussés par le serveur (abonnements, événements longue durée).
- Vous avez besoin de sessions persistantes (authentification établie une fois par connexion, réutilisée sur de nombreux appels).
- Vous souhaitez un faible surcoût par appel depuis un navigateur.

Coût : état de connexion côté serveur. WebSocket est avec état ; une limite de connexions par pod s'applique.

### TCP {#tcp}

Choisissez TCP lorsque :

- La communication s'effectue de serveur à serveur dans un cluster, derrière un réseau privé.
- Vous avez besoin de la latence la plus faible possible.
- Vous n'avez pas besoin de proxy inverse (TCP ne traverse pas la plupart des proxies HTTP uniquement).

Coût : une connexion TCP persistante par paire de pairs. Les appels RPC sont multiplexés sur cette connexion ; aucun pool de connexions supplémentaire n'est requis.

### Unix sockets {#unix-sockets}

Choisissez Unix lorsque :

- Deux processus sur le même hôte doivent communiquer (modèle sidecar, CLI ↔ démon).
- Vous souhaitez un contrôle d'accès au niveau du système d'exploitation via les permissions du système de fichiers.
- Vous voulez zéro surcoût TCP/TLS.

Limitation : même hôte uniquement. La CLI Omnitron utilise des sockets Unix pour communiquer avec les superviseurs locaux.

## Options de transport — communes {#transport-options--common}

Tous les transports étendent une base commune `TransportOptions` (`netron/transport/types.ts`). Les champs les plus utilisés :

| Option              | Valeur par défaut                          | Effet                                                                                     |
| ------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `port` / `path`     | —                                          | Où écouter (défini via `options` du serveur)                                              |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Interface à lier                                                                          |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 Mio)                | Plafond strict d'un paquet entrant, vérifié avant décodage                                |
| `connectTimeout`    | `10_000`                                   | Délai maximal d'établissement du transport et de salutation entre pairs, côté client et serveur |
| `requestTimeout`    | `5_000`                                    | Délai d'expiration par requête                                                            |
| `streamTimeout`     | `30_000`                                   | Délai d'expiration de flux inactif                                                        |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Objet de configuration du maintien de connexion                                           |
| `compression`       | `false`                                    | Active la compression des messages                                                        |

Des options spécifiques à chaque transport viennent s'ajouter par-dessus :

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (désactive l'algorithme de Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (p. ex. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

Il n'existe **aucune** option unifiée `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — ces noms n'existent pas ; utilisez les véritables options ci-dessus.

## Partager un budget de requêtes entre HTTP et WebSocket {#share-a-request-budget-across-http-and-websocket}

Créez un limiteur par processus et passez le même objet aux écouteurs qui desservent les mêmes clients. Une clé client dispose d'une seule fenêtre fixe partagée entre les deux transports. Le limiteur dispose également d'une fenêtre fixe pour l'ensemble des clients. Chaque fenêtre démarre lors de sa première requête acceptée et se réinitialise après `windowMs`.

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

HTTP réserve une unité avant de lire le corps de la requête. Un lot de N appels nécessite N−1 unités supplémentaires avant que le premier gestionnaire ne s'exécute. Si le lot dépasse le quota restant, la requête entrante est tout de même comptabilisée et aucun gestionnaire n'est exécuté. L'ouverture d'un WebSocket ainsi que le lancement d'un appel ou d'une tâche consomment chacun une unité. Les réponses aux requêtes déjà en cours peuvent aboutir lorsque la fenêtre est pleine.

La clé par défaut est l'adresse du socket distant. N'activez `trustProxy` que sur un écouteur accessible exclusivement via un proxy de confiance qui réécrit les en-têtes de transfert sur les requêtes ordinaires et les mises à niveau. Une requête ou mise à niveau HTTP ayant épuisé son quota reçoit le code `429` et un en-tête `Retry-After` en secondes (que `HttpClient` analyse en `retryAfterMs` sans émettre un second envoi ; la politique par défaut du `RetryManager` partagé exige `idempotent: true` avant de réessayer automatiquement un HTTP `429`, car un gestionnaire peut renvoyer `429` après avoir validé une écriture). Lorsque la fenêtre par client et la fenêtre globale sont épuisées simultanément, le limiteur comptabilise le rejet une seule fois sous `clientRefusals` sans consommer aucun des deux budgets, signale `limit: maxRequests` et calcule `resetAt = Math.max(client.resetAt, global.resetAt)` afin que `retryAfter` couvre les deux fenêtres.

Appelez `requestLimiter.getStats()` pour consulter les totaux d'admission en temps réel sous `totals` : `{ admitted, refunded, clientRefusals, globalRefusals }` (comptabilisant les unités de coût admises ou remboursées ainsi que les refus depuis la création ou le dernier `destroy()`, qui remet les quatre compteurs à `0`). Sur un WebSocket déjà établi, l'appelant reçoit une erreur de limitation de débit Netron. Un flux qui ne parvient pas à délivrer sa trame suivante, ou un pair qui continue d'émettre alors que son refus est toujours en attente, est fermé avec le code WebSocket 1013. Gérez cette fermeture avec un délai de reconnexion progressif borné. Une clé figurant dans l'option `whitelist` contourne les deux plafonds. Des processus démons distincts conservent des fenêtres indépendantes. L'autorisation des méthodes continue de s'appliquer après l'admission au niveau du transport.

## Limites de connexion et cycle de vie {#connection-limits-and-lifecycle}

`Netron` applique `maxTotalConnections` (**100** par défaut) et `maxConnectionsPerPeer` (**10** par défaut) via un seul gestionnaire de connexions. Les salutations entrantes en attente consomment de la capacité. Les descripteurs de pairs HTTP sortants comptent également ; les requêtes HTTP entrantes utilisent les limites du middleware de leur transport. Configurez ces limites à partir de la concurrence de pointe mesurée avant de mettre à niveau une ancienne version dans laquelle ces paramètres n'émettaient qu'un avertissement.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` indique les connexions effectives, les compteurs par pair et les totaux d'octets par transport. Les emplacements sont libérés lors de la déconnexion, du rejet de la poignée de main et de l'arrêt, y compris pour les clients qui ne démarrent jamais de serveur d'écoute.

Un identifiant de pair est une identité de routage, **et non une authentification**. Les salutations entrantes ne peuvent pas remplacer une identité déjà connectée. Utilisez une instance `Netron` distincte pour chaque principal authentifié simultané ; déconnectez l'ancienne connexion avant de réutiliser son identité sur le même serveur. Les identifiants sont limités à 256 caractères, sans espaces ni caractères de contrôle. Une salutation doit tenir dans 4096 octets et se terminer dans le délai `connectTimeout`.

Netron gère la reconnexion conjointement avec la poignée de main entre pairs. La reconnexion brute du transport est désactivée pour les sockets qu'il possède, afin d'éviter des boucles de reprise concurrentes. L'arrêt de Netron annule les poignées de main et reconnexions en attente ; les résultats tardifs sont fermés.

Le démarrage ne réussit que lorsque chaque transport serveur configuré est disponible et a démarré. Si un écouteur échoue, Netron attend que les autres fabriques se stabilisent, puis ferme tous les écouteurs et connexions créés via le même chemin de nettoyage que `stop()`. Une fabrique tardive ne peut pas laisser de socket ouvert après un échec de démarrage. La disponibilité de WebSocket attend l'écouteur natif, y compris la résolution d'hôte et un éventuel serveur HTTP externe. Les erreurs de liaison font échouer le démarrage au lieu de renvoyer un adaptateur prêt. Le port `0`, dans les options ou dans une adresse `ws://host:0`, demande un port libre au système d'exploitation ; il ne sélectionne jamais le port par défaut du protocole. Un `stop()` concurrent rejoint ce cycle de vie ; un nouvel appel à `start()` ou `connect()` est refusé pendant le nettoyage. La configuration reste disponible pour une nouvelle tentative.

Un échec de fermeture est signalé plutôt que traité comme un arrêt propre. Les autres ressources restent libérées ; les écouteurs en échec demeurent enregistrés afin que `stop()` puisse réessayer. `start()` ne peut pas se déclarer prêt sur un écouteur laissé par un nettoyage incomplet. Examinez l'erreur de démarrage initiale ainsi que les éventuelles erreurs de nettoyage avant de réessayer.

Les connexions RPC persistantes restent allouées jusqu'à la déconnexion. Les options de taille de pool, de nettoyage d'inactivité et de battement de cœur du pool s'appliquent aux connexions de réserve non allouées gérées directement via `connectionManager` ; elles ne créent pas de sockets RPC supplémentaires et n'évincent pas un pair persistant par ailleurs inactif. Le maintien de connexion du transport gère sa propre vivacité.

## TLS {#tls}

Les transports Netron n'exposent actuellement pas d'option TLS/`tls` intégrée. Effectuez la terminaison TLS au niveau de l'équilibreur de charge, de l'Ingress ou du proxy inverse placé devant le processus — HTTP et WebSocket les traversent sans difficulté. Pour TCP entre hôtes, exécutez-le sur un réseau privé ou via un tunnel.

Unix sockets ne nécessitent aucun chiffrement de transport ; leur contrôle d'accès repose sur les permissions du système de fichiers.

## Même service, plusieurs transports — qu'est-ce qui change ? {#same-service-multiple-transports--what-changes}

Rien dans le code du service. Même logique de répartition, même pile de middlewares, même mappage d'erreurs. Le transport est invisible pour le corps de la méthode.

Quelques différences côté client :

- Le **navigateur** ne peut utiliser que HTTP et WebSocket.
- Les **méthodes de streaming** (retournant `AsyncIterable<T>`) nécessitent WS, TCP ou Unix — HTTP ne prend pas en charge le streaming.
- **L'état de connexion WS** persiste d'un appel à l'autre. L'identifiant initial est revalidé avant chaque invocation ; la révocation et les changements de rôle ne sont pas figés au moment de la connexion. HTTP authentifie chaque requête.

## Le registre des transports {#the-transport-registry}

Les transports sont enfichables. **Chaque instance `Netron` possède son propre registre** (`new TransportRegistry()` dans le constructeur), qui enregistre automatiquement `tcp`, `ws`/`websocket` et `unix`. Ajoutez les vôtres en implémentant l'interface de transport et en l'enregistrant **sur l'instance** :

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

`registerTransportServer` lève `NotFound` si le nom n'a pas été enregistré au préalable ; l'ordre des deux appels est donc important.

Enregistrez les transports personnalisés sur chaque instance Netron qui les dessert. L'instance possède son propre registre des transports.

## Disponibilité des transports selon l'environnement d'exécution {#cross-runtime-transport-availability}

| Environnement | HTTP | WebSocket | TCP | Unix |
| ------------- | ---- | --------- | --- | ---- |
| Node          | ✓    | ✓         | ✓   | ✓    |
| Bun           | ✓    | ✓         | ✓   | ✓    |
| Deno          | ✓    | ✓         | ✓   | ✓    |
| Navigateur    | ✓    | ✓         | —   | —    |

Une nouvelle instance `Netron` dispose déjà de `tcp`, `ws`/`websocket` et `unix`. **HTTP n'est jamais enregistré automatiquement** — enregistrez-le sur l'instance avant de démarrer un serveur HTTP :

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Pour les navigateurs, utilisez [le client navigateur Netron](../../frontend/netron/browser.md).

## Échecs HTTP et délais d'expiration {#http-failures-and-deadlines}

Titan et le client navigateur décodent les erreurs HTTP via le même contrat `netron-protocol`. Les codes numériques, les chaînes décimales et les codes symboliques partagés conservent leur catégorie sur les chemins de pair, de connexion directe et d'indication par requête. Les symboles applicatifs inconnus restent dans `details.errorCode`, avec le statut d'échec HTTP comme catégorie. Les en-têtes de requête, de corrélation et de trace sont conservés après le décodage. Un refus 401/403 ne doit pas se transformer en erreur interne ni en panne réessayable.

Le délai d'expiration d'une requête couvre à la fois les en-têtes de réponse et la consommation du corps. Chaque requête concurrente possède son propre contrôleur d'annulation ; la fermeture de la connexion annule toutes les requêtes en attente. Une requête valide envoyée via `connection.send()` propage les défaillances de transport et les refus distants à son appelant. Un dépassement de délai signifie que la confirmation n'a pas été reçue, et non qu'une mutation distante a été annulée.

## Anti-patterns {#anti-patterns}

- **Lier les quatre transports par défaut.** Chaque transport ouvert représente un port et une surface d'attaque. Ne liez que ce qui est nécessaire.
- **HTTP pour les chemins à fort trafic de service à service.** Le coût d'encadrement des trames par appel prédomine. Utilisez TCP ou WS au sein du cluster.
- **WebSocket pour des clients éphémères.** Un client de courte durée qui se connecte, effectue un appel et se déconnecte paie à chaque fois le coût d'établissement de la connexion. HTTP est plus simple.
- **Laisser le plafond des paquets à sa valeur par défaut de 16 Mio.** Réduisez `maxPacketSize` (et `maxRequestSize` pour HTTP) à ce dont votre contrat a réellement besoin — cela protège contre une amplification mémoire accidentelle sur les transports avec des pairs non approuvés.
