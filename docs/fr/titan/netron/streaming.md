---
sidebar_position: 5
id: "fr/titan/netron/streaming"
slug: "/fr/docs/titan/netron/streaming"
title: "Flux en continu"
description: "Méthodes AsyncIterable, push serveur et contre-pression."
locale: "fr"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Flux en continu {#streaming}

Netron prend en charge les méthodes de streaming côté serveur. Sur le serveur, vous écrivez un générateur `async *` (ou vous retournez directement un `NetronReadableStream`). Lorsqu'une méthode retourne un générateur asynchrone et que l'appelant est distant, le stub de service enveloppe le générateur dans un `NetronWritableStream` et le redirige (`stream.pipeFrom(generator)`), en renvoyant une `StreamReference` sur le réseau (la branche `isAsyncGenerator` de `ServiceStub.call`). Le pair récepteur reconstruit l'autre moitié sous forme de `NetronReadableStream` (`TYPE_STREAM` dans `RemotePeer.handlePacket`).

Les primitives de flux reposent sur le **paquet `readable-stream`** (l'implémentation en espace utilisateur des flux Node.js), et non sur l'API WHATWG Web Streams ni sur les itérables asynchrones natifs : `NetronReadableStream extends Readable` et `NetronWritableStream extends Writable`, tous deux en `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`). Comme le flux reçu est un `Readable`, vous pouvez le consommer soit avec des événements de flux (`.on('data')` / `.on('end')`), soit avec `for await` — un `Readable` est itérable de manière asynchrone. Les exemples ci-dessous utilisent `for await` par souci de concision.

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Transport (WS/TCP/Unix)
  participant S as Server (async generator)

  C->>T: queryInterface + call watchAll()
  T->>S: open stream
  loop while server yields
    S-->>T: yield event
    T-->>C: chunk
    C->>C: process
  end
  alt client stops reading
    C->>C: destroy received stream (no upstream signal)
    Note over S: server unwinds only when its<br/>next write to the socket fails
    S->>S: finally { release resources }
  else server done
    S-->>T: close
    T-->>C: end of stream
  end
```

Le streaming nécessite un transport WebSocket, TCP ou Unix. Le transport HTTP n'ouvre pas de canal de streaming — à la place, il **collecte un générateur `async *` dans un tableau** avant d'envoyer la réponse (`collectAsyncGeneratorValues` dans `netron/transport/http/server.ts`). La collecte est limitée par `maxAsyncGeneratorItems` (une option serveur, par défaut `10000`, correspondant à la constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Lorsque le générateur dépasse cette limite, le serveur lève une `TitanError` avec le code `PAYLOAD_TOO_LARGE` (depuis cette même méthode) ; les autres erreurs d'itération (autres que `TitanError`) renvoient les résultats partiels collectés jusqu'alors au lieu de faire échouer l'ensemble de la requête. Sur HTTP, vous obtenez donc un lot borné et non un flux en direct — utilisez WS/TCP/Unix pour un véritable streaming, ou paginez.

## Définir une méthode de streaming {#defining-a-streaming-method}

```typescript
@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async *watchAll(): AsyncIterable<Order> {
    for await (const event of this.queue.subscribe('orders.*')) {
      yield event.order;
    }
  }
}
```

La méthode est un générateur asynchrone (`async *`). Chaque `yield` devient une valeur envoyée au client.

## Consommer un flux {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

La boucle `for await` s'exécute tant que le serveur produit des valeurs avec `yield`. Lorsque le générateur du serveur retourne, la boucle se termine. Si le serveur lève une exception, la boucle lève une exception.

## Contre-pression {#backpressure}

La contre-pression est réelle. Le producteur est enveloppé dans un `NetronWritableStream`, qui utilise la boucle standard `write()` → `await once('drain')` ; comme `sendPacket` attend également le callback d'envoi sur le socket pour les paquets de flux (corrigé dans T#43), le producteur ressent véritablement la congestion du socket et le générateur `async *` se met effectivement en pause au niveau du `yield`.

Il existe toutefois des tampons bornés : le côté lecture conserve un tampon de réordonnancement (`MAX_BUFFER_SIZE`, 10 000 morceaux) et **détruit le flux** avec une erreur de contre-pression en cas de débordement, et il existe des limites du nombre de flux par pair. Le débordement est donc un mode de défaillance géré, et non une impossibilité.

Cela signifie qu'un client lent peut ralentir un producteur rapide. Si vous avez besoin d'une vidange côté producteur (par exemple, si le producteur est une file d'attente qui risque de déborder), implémentez une logique explicite d'abandon ou de déconnexion :

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  for await (const event of this.queue.subscribe('orders.*')) {
    if (this.queue.depth() > 10_000) {
      // Disconnect slow client; let them reconnect with a checkpoint.
      throw Errors.unavailable('client too slow; reconnect with cursor');
    }
    yield event.order;
  }
}
```

## Annulation {#cancellation}

L'annulation est **unidirectionnelle sur le réseau**, et le sens a son importance.

Le sens **producteur → consommateur** est câblé. Lorsque le `NetronWritableStream` du serveur se termine (`end()`), il envoie un morceau final de fin de flux ; lorsqu'il est détruit (`destroy()`), il envoie un paquet explicite `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), et le flux en lecture du consommateur réagit en forçant la fermeture (`TYPE_STREAM_CLOSE` dans `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Les deux mécanismes sont mutuellement exclusifs — une fin normale utilise le morceau de fin de flux (EOS), tandis qu'une destruction utilise le paquet de fermeture (la garde `finalizing` dans `writable-stream.ts` empêche d'émettre les deux).

Le sens **consommateur → producteur** n'est *pas* câblé. Le flux reçu est un `NetronReadableStream`, et sa méthode `destroy()` (`NetronReadableStream.destroy`) n'effectue qu'un arrêt local — elle n'envoie **aucun** paquet en retour au producteur. Il n'existe aucun chemin d'exécution où un flux en lecture rompu ou détruit notifie le flux en écriture en amont. Ainsi, une sortie propre par `break` côté client hors de la boucle `for await` ne signale **pas** l'arrêt au serveur : le générateur continue d'être sollicité jusqu'à ce que la prochaine écriture `sendStreamChunk` échoue sur le socket fermé (ou que la connexion soit coupée), moment auquel `pipeFrom` intercepte l'erreur et détruit le flux en écriture. Ne comptez pas sur une libération immédiate côté serveur suite à un `break` côté client — considérez cet arrêt comme éventuel, déclenché par l'échec d'écriture, et non immédiat.

Comme le générateur *finit* bien par se dérouler lorsque le côté écriture échoue (ou que la connexion est coupée), libérez toujours vos ressources dans un bloc `finally` :

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  const sub = this.queue.subscribe('orders.*');
  try {
    for await (const event of sub) {
      yield event.order;
    }
  } finally {
    await sub.unsubscribe();          // runs when the generator unwinds
  }
}
```

Pour une annulation déterministe, fournissez au client une méthode explicite « unsubscribe » / « stop » sur le service plutôt que de vous reposer sur la fermeture de l'itérateur.

## Reconnexion {#reconnection}

WebSocket se reconnecte automatiquement (configurable via le client). Lors d'une reconnexion, **les flux ne reprennent pas** — le client doit se réabonner. C'est intentionnel : le serveur ne peut pas savoir ce que le client a manqué.

Pour des flux avec reprise, votre contrat doit accepter un point de contrôle :

```typescript
@Public()
async *watchAll(since?: string): AsyncIterable<Order> {
  // Replay from `since`, then live-tail.
  if (since) {
    for await (const o of this.repo.findAfter(since)) yield o;
  }
  for await (const event of this.queue.subscribe('orders.*')) {
    yield event.order;
  }
}
```

Le client transmet le dernier identifiant vu pour reprendre :

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    for await (const order of orders.watchAll(lastSeen)) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## Streaming bidirectionnel {#bidirectional-streaming}

Il n'existe pas de sucre syntaxique *duplex* sur une seule méthode — une méthode ne retourne pas un canal bidirectionnel unique. Cependant, les primitives pour le full-duplex existent : un `NetronWritableStream` diffuse dans le sens **client→serveur**, et un flux (en lecture ou en écriture) peut être **passé en argument d'une méthode** — Netron le sérialise sous forme de référence de flux et reconstruit un flux actif de l'autre côté.

Ainsi, pour des protocoles full-duplex (édition collaborative, jeux multijoueurs), vous composez des flux unidirectionnels : retournez un flux serveur→client et/ou passez un flux client→serveur en argument.

## Performances {#performance}

Chaque flux dispose de :

- Une connexion persistante (WS / TCP / Unix).
- Un identifiant de corrélation de message par flux.
- Un itérateur asynchrone de chaque côté.

Le coût par `yield` est identique à celui d'un appel unaire — encodage msgpack + écriture. Le débit est limité par le transport.

## Anti-patrons {#anti-patterns}

- **Retourner un flux de valeurs triviales.** Un flux de chaînes de caractères, une par `yield`, est inefficace — le surcoût par message dépasse la charge utile. Regroupez les données en tableaux lorsque c'est possible.
- **Oublier le `finally` pour libérer les ressources.** Chaque flux doit effectuer son nettoyage lors d'une annulation. L'oublier provoque des fuites qui s'accumulent au fil des reconnexions.
- **Tampons non bornés.** Ne mettez pas de valeurs en tampon sans contre-pression. Émettez directement depuis l'itérateur source avec `yield` et laissez le transport appliquer la contre-pression.
- **Utiliser le streaming là où du polling suffit.** Un flux qui produit une valeur toutes les 30 secondes n'est rien d'autre que du polling avec davantage d'état. Utilisez plutôt une méthode unaire appelée sur un minuteur.
