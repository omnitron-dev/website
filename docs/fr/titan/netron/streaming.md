---
sidebar_position: 5
id: "fr/titan/netron/streaming"
slug: "/fr/docs/titan/netron/streaming"
title: "Flux en continu"
description: "Méthodes AsyncIterable, envoi serveur et contre-pression."
locale: "fr"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Flux en continu {#streaming}

Netron prend en charge les méthodes de streaming côté serveur. Côté serveur, vous écrivez un générateur `async *` (ou vous retournez directement un `NetronReadableStream`). Lorsqu'une méthode retourne un générateur asynchrone et que l'appelant est distant, le stub de service enveloppe le générateur dans un `NetronWritableStream` et le raccorde (`stream.pipeFrom(generator)`), en retournant une `StreamReference` sur le réseau (la branche `isAsyncGenerator` de `ServiceStub.call`). Le pair récepteur reconstruit l'autre moitié sous forme de `NetronReadableStream` (`TYPE_STREAM` dans `RemotePeer.handlePacket`).

Les primitives de flux reposent sur le **paquet `readable-stream`** (l'implémentation userland des flux Node.js), et non sur l'API WHATWG Web Streams ni sur les itérables asynchrones natifs : `NetronReadableStream extends Readable` et `NetronWritableStream extends Writable`, tous deux en `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts` ; `@omnitron-dev/titan/netron` exporte également le garde `isNetronStream(value)`). Comme le flux reçu est un `Readable`, vous pouvez le consommer soit avec des événements de flux (`.on('data')` / `.on('end')`), soit avec `for await` — un `Readable` étant itérable de manière asynchrone. Les exemples ci-dessous utilisent `for await` par souci de concision.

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

Le streaming nécessite un transport WebSocket, TCP ou Unix. Le transport HTTP n'ouvre pas de canal de streaming — à la place, il **collecte un générateur `async *` dans un tableau** avant d'envoyer la réponse (`collectAsyncGeneratorValues` dans `netron/transport/http/server.ts`). La collecte est bornée par `maxAsyncGeneratorItems` (une option serveur, par défaut `10000`, la constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Lorsque le générateur dépasse cette limite, le serveur lève une `TitanError` avec le code `PAYLOAD_TOO_LARGE` (depuis cette même méthode) ; les autres échecs d'itération (autres que `TitanError`) retournent les résultats partiels collectés jusque-là plutôt que de faire échouer l'ensemble de la requête. Ainsi, sur HTTP, vous obtenez un lot borné, et non un flux en direct — utilisez WS/TCP/Unix pour un véritable streaming, ou paginez.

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

La boucle `for await` s'exécute tant que le serveur produit des valeurs avec `yield`. Lorsque le générateur du serveur se termine (`return`), la boucle prend fin. Si le serveur lève une erreur, la boucle lève une erreur.

## Contre-pression {#backpressure}

La contre-pression est réelle. Le producteur est enveloppé dans un `NetronWritableStream`, qui utilise la boucle standard `write()` → `await once('drain')` ; comme `sendPacket` attend également le callback d'envoi sur socket pour les paquets de flux (corrigé dans T#43), le producteur ressent une véritable congestion de la socket et le générateur `async *` se met effectivement en pause sur `yield`.

Il *existe* toutefois des tampons bornés : la file de réordonnancement et de lecteur en pause côté lecture est bornée **à la fois** à `10,000` paquets (`MAX_BUFFER_SIZE`) et à `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **détruisant le flux** avec une erreur de contre-pression si l'une ou l'autre limite est dépassée, et reprend le drainage dans `_read()` lorsque la demande du lecteur revient. Les paquets dupliqués ou retransmis sont ignorés sans réinitialiser les délais d'expiration, et les index invalides, les charges utiles nulles non finales ou les terminaisons incohérentes sont rejetés. `streamTimeout` est appliqué aux écarts de trames manquantes même pour les flux `isLive: true` (les flux en direct contigus peuvent toujours rester inactifs indéfiniment, et les paquets ultérieurs ne peuvent pas prolonger un délai de trame manquante antérieur). `close()` et `forceClose()` détruisent le flux avec une erreur `streamClosed` si des trames sont encore manquantes ou non remises, et `StreamReference.to` réutilise un récepteur anticipé existant lorsque des fragments arrivent avant le résultat RPC. Il existe également des plafonds du nombre de flux par pair, de sorte que le débordement est un mode de défaillance géré, et non une impossibilité.

Cela signifie qu'un client lent peut ralentir un producteur rapide. Si vous avez besoin d'un drainage côté producteur (par exemple, si le producteur est une file d'attente qui risque de déborder), implémentez une logique explicite de rejet ou de déconnexion :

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

L'annulation est **unidirectionnelle sur le réseau**, et le sens importe.

Le sens **producteur → consommateur** est câblé. `NetronReadableStreamOptions` et `NetronWritableStreamOptions` acceptent tous deux un `signal?: AbortSignal` optionnel (levant une erreur s'il est déjà annulé). Lorsque le `NetronWritableStream` du serveur se termine (`end()`), il envoie un fragment final de fin de flux ; lorsqu'il est détruit (`destroy()`) ou annulé, il envoie un paquet explicite `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), et `pipeFrom` annule immédiatement les attentes bloquées sur `iterator.next()` et `'drain'` — en appelant `source.destroy()` ou `iterator.return()` sans bloquer le démontage sur une source figée — tandis que le flux en lecture du consommateur se ferme de force (`TYPE_STREAM_CLOSE` dans `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Les deux mécanismes sont mutuellement exclusifs — une fin normale utilise le fragment EOS, une destruction utilise le paquet de fermeture (le garde `finalizing` dans `writable-stream.ts` empêche d'émettre les deux).

Le sens **consommateur → producteur** n'est *pas* câblé. Le flux reçu est un `NetronReadableStream`, et son `destroy()` (`NetronReadableStream.destroy`) n'effectue qu'un démontage local — il n'envoie **aucun** paquet en retour au producteur. Il n'existe aucun chemin de code où un flux en lecture rompu ou détruit notifie le flux en écriture en amont. Ainsi, une sortie propre par `break` côté client hors de la boucle `for await` ne signale **pas** le serveur : le générateur continue d'être sollicité jusqu'à ce que l'écriture `sendStreamChunk` suivante échoue sur la socket morte (ou que la connexion soit coupée), moment auquel `pipeFrom` intercepte l'erreur et détruit le flux en écriture. Ne comptez pas sur un arrêt rapide côté serveur à la suite d'un `break` client — considérez l'arrêt comme éventuel, déclenché par l'échec d'écriture, et non immédiat.

Comme le générateur *se déroule* effectivement lorsque le côté écriture échoue (ou que la connexion est coupée), libérez toujours les ressources dans un bloc `finally` :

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

Pour une annulation déterministe, fournissez au client une méthode explicite « unsubscribe » / « stop » sur le service plutôt que de vous reposer sur le démontage de l'itérateur.

## Reconnexion {#reconnection}

WebSocket se reconnecte automatiquement (configurable via le client). À la reconnexion, **les flux ne reprennent pas** — le client doit se réabonner. C'est intentionnel : le serveur ne peut pas savoir ce que le client a manqué.

Pour des flux reprenables, votre contrat doit accepter un point de reprise :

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

Il n'existe pas de sucre syntaxique *duplex* sur une seule méthode — une méthode ne retourne pas un unique canal bidirectionnel. Mais les primitives pour du full-duplex existent : un `NetronWritableStream` diffuse en flux **client→serveur**, et un flux (en lecture ou en écriture) peut être **passé comme argument de méthode** — Netron le sérialise sous forme de référence de flux et reconstruit un flux actif à l'autre extrémité.

Ainsi, pour les protocoles full-duplex (édition collaborative, jeux multijoueurs), vous composez des flux unidirectionnels : retournez un flux serveur→client et/ou passez un flux client→serveur en argument.

## Performance {#performance}

Chaque flux dispose de :

- Une connexion persistante (WS / TCP / Unix).
- Un identifiant de corrélation de message par flux.
- Un itérateur asynchrone de chaque côté.

Le coût par `yield` est identique à celui d'un appel unaire — encodage msgpack + écriture. Le débit est borné par le transport.

## Anti-modèles {#anti-patterns}

- **Retourner un flux de valeurs triviales.** Un flux de chaînes de caractères, une par `yield`, est coûteux — le surcoût par message dépasse la charge utile. Regroupez en tableaux autant que possible.
- **Absence de `finally` pour la libération des ressources.** Chaque flux doit nettoyer ses ressources en cas d'annulation. L'oublier provoque des fuites qui s'accumulent au fil des reconnexions.
- **Tampons non bornés.** Ne mettez pas de valeurs en tampon sans contre-pression. Produisez directement depuis l'itérateur source avec `yield` et laissez le transport appliquer la contre-pression.
- **Utiliser le streaming là où l'interrogation périodique suffit.** Un flux qui produit une valeur toutes les 30 secondes n'est que du polling, avec plus d'état. Utilisez plutôt une méthode unaire appelée sur un minuteur.
