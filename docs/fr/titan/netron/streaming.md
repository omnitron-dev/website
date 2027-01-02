---
sidebar_position: 5
id: "fr/titan/netron/streaming"
slug: "/fr/docs/titan/netron/streaming"
title: "Diffusion en continu"
description: "Méthodes AsyncIterable, push serveur, contre-pression."
locale: "fr"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Diffusion en continu {#streaming}

Netron prend en charge les méthodes de diffusion en continu côté serveur (server-streaming). Côté serveur, vous écrivez un générateur `async *` (ou vous retournez directement un `NetronReadableStream`). Lorsqu'une méthode retourne un générateur asynchrone et que l'appelant est distant, le stub de service enveloppe le générateur dans un `NetronWritableStream` et le redirige (`stream.pipeFrom(generator)`), retournant ainsi une `StreamReference` sur le réseau (la branche `isAsyncGenerator` de `ServiceStub.call`). Le pair récepteur reconstruit l'autre extrémité sous la forme d'un `NetronReadableStream` (`TYPE_STREAM` dans `RemotePeer.handlePacket`).

Les primitives de flux reposent sur le **paquet `readable-stream`** (l'implémentation en espace utilisateur des flux Node.js), et non sur l'API WHATWG Web Streams ni sur les itérables asynchrones natifs : `NetronReadableStream extends Readable` et `NetronWritableStream extends Writable`, tous deux en `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts` ; `@omnitron-dev/titan/netron` exporte également le garde de type `isNetronStream(value)`). Comme le flux reçu est un `Readable`, vous pouvez le consommer soit avec les événements de flux (`.on('data')` / `.on('end')`), soit avec `for await` — un `Readable` est itérable de manière asynchrone. Les exemples ci-dessous utilisent `for await` par souci de concision.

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

La diffusion en continu nécessite un transport WebSocket, TCP ou Unix. Le transport HTTP n'ouvre pas de canal de diffusion en continu — à la place, il **collecte un générateur `async *` dans un tableau** avant d'envoyer la réponse (`collectAsyncGeneratorValues` dans `netron/transport/http/server.ts`). La collecte est bornée par `maxAsyncGeneratorItems` (une option du serveur, valant `10000` par défaut, soit la constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Lorsque le générateur dépasse cette limite, le serveur lève une `TitanError` avec le code `PAYLOAD_TOO_LARGE` (depuis cette même méthode) ; les autres échecs d'itération (qui ne sont pas des `TitanError`) retournent les résultats partiels collectés jusque-là plutôt que de faire échouer l'ensemble de la requête. Ainsi, sur HTTP, vous obtenez un lot borné et non un flux en direct : utilisez WS/TCP/Unix pour une véritable diffusion en continu, ou paginez.

## Définir une méthode de diffusion en continu {#defining-a-streaming-method}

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

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

La boucle `for await` s'exécute tant que le serveur émet des valeurs avec `yield`. Lorsque le générateur du serveur se termine, la boucle prend fin. Si le serveur lève une erreur, la boucle lève cette erreur.

## Contre-pression {#backpressure}

La contre-pression est réelle. Le producteur est enveloppé dans un `NetronWritableStream`, qui utilise la boucle standard `write()` → `await once('drain')` ; comme `sendPacket` attend également le callback d'envoi du socket pour les paquets de flux (corrigé dans T#43), le producteur ressent une véritable congestion du socket et le générateur `async *` se met effectivement en pause au niveau du `yield`.

Il existe toutefois des tampons bornés : la file de réordonnancement et de lecteur en pause côté lecture est bornée **à la fois** par `10,000` paquets (`MAX_BUFFER_SIZE`) et par `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **détruisant le flux** avec une erreur de contre-pression si l'une ou l'autre limite est dépassée, et reprenant le vidage dans `_read()` lorsque la demande du lecteur revient. Les paquets dupliqués ou retransmis sont ignorés sans réinitialiser les échéances, et les index invalides, les charges utiles nulles non finales ou les terminaisons incohérentes sont rejetés. `streamTimeout` est appliqué aux interruptions dues à des trames manquantes même pour les flux `isLive: true` (les flux en direct contigus peuvent toujours rester inactifs indéfiniment, et les paquets ultérieurs ne peuvent pas prolonger l'échéance d'une trame manquante antérieure). `closeStream()` vide les paquets mis en tampon contigus et détruit le flux avec `streamClosed` si des trames manquent dans un intervalle, tandis que `forceClose()` détruit avec `streamClosed` s'il reste des trames en tampon non délivrées ; et `StreamReference.to` réutilise un récepteur anticipé existant lorsque des fragments arrivent avant le résultat RPC. Il existe également des plafonds du nombre de flux par pair : le dépassement est donc un mode d'échec géré, et non une impossibilité.

Cela signifie qu'un client lent peut ralentir un producteur rapide. Si vous avez besoin d'un vidage côté producteur (par exemple si le producteur est une file d'attente qui risque de déborder), implémentez une logique explicite d'abandon ou de déconnexion :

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

Le sens **producteur → consommateur** est raccordé. `NetronReadableStreamOptions` et `NetronWritableStreamOptions` acceptent tous deux une option facultative `signal?: AbortSignal` (levant une exception s'il est déjà annulé). Lorsque le `NetronWritableStream` du serveur se termine (`end()`), il envoie un fragment final de fin de flux ; lorsqu'il est détruit (`destroy()`) ou annulé, il envoie un paquet explicite `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), et `pipeFrom` annule immédiatement les attentes bloquées sur `iterator.next()` et `'drain'` — en appelant `source.destroy()` ou `iterator.return()` sans bloquer l'arrêt sur une source coincée — tandis que le flux lisible du consommateur se ferme de force (`TYPE_STREAM_CLOSE` dans `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Les deux mécanismes sont mutuellement exclusifs : une fin normale utilise le fragment EOS, une destruction utilise le paquet de fermeture (la garde `finalizing` dans `writable-stream.ts` empêche d'émettre les deux).

Le sens **consommateur → producteur** n'est *pas* raccordé. Le flux reçu est un `NetronReadableStream`, et son appel à `destroy()` (`NetronReadableStream.destroy`) n'effectue l'arrêt que localement — il n'envoie **aucun** paquet en retour au producteur. Il n'existe aucun chemin d'exécution où un flux lisible cassé ou détruit notifie le flux inscriptible en amont. Ainsi, un `break` propre côté client hors de la boucle `for await` ne signale **pas** le serveur : le générateur continue d'être sollicité jusqu'à ce que la prochaine écriture `sendStreamChunk` échoue sur le socket mort (ou que la connexion tombe), moment auquel `pipeFrom` intercepte l'erreur et détruit le flux inscriptible. Ne comptez pas sur un arrêt immédiat côté serveur suite à un `break` client : considérez l'arrêt comme différé, déclenché par l'échec d'écriture, et non immédiat.

Parce que le générateur *finit* par se dérouler lorsque le côté écriture échoue (ou que la connexion est perdue), libérez toujours vos ressources dans un bloc `finally` :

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

Pour une annulation déterministe, fournissez au client une méthode explicite « unsubscribe » / « stop » sur le service plutôt que de vous reposer sur l'arrêt de l'itérateur.

## Reconnexion {#reconnection}

WebSocket se reconnecte automatiquement (configurable via le client). Lors de la reconnexion, **les flux ne reprennent pas** — le client doit se réabonner. C'est intentionnel : le serveur ne peut pas savoir ce que le client a manqué.

Pour des flux reprenables, votre contrat doit accepter un point de contrôle :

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

Le client transmet le dernier ID vu pour reprendre :

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    const stream = await orders.watchAll(lastSeen);
    for await (const order of stream) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## Diffusion bidirectionnelle {#bidirectional-streaming}

Il n'existe pas de sucre syntaxique *duplex* à méthode unique — une méthode ne retourne pas un canal bidirectionnel unique. Mais les primitives pour le full-duplex existent : un `NetronWritableStream` diffuse en continu **client → serveur**, et un flux (lisible ou inscriptible) peut être **passé en argument d'une méthode** — Netron le sérialise sous forme de référence de flux et reconstruit un flux actif à l'autre extrémité.

Ainsi, pour des protocoles full-duplex (édition collaborative, jeux multijoueurs), vous composez des flux unidirectionnels : retournez un flux serveur → client et/ou passez un flux client → serveur en argument.

## Performances {#performance}

Chaque flux dispose de :

- Une connexion persistante (WS / TCP / Unix).
- Un identifiant de corrélation de message par flux.
- Un itérateur asynchrone de chaque côté.

Le coût par `yield` est le même que pour un appel unaire : encodage msgpack + écriture. Le débit est limité par le transport.

## Anti-patrons {#anti-patterns}

- **Retourner un flux de valeurs triviales.** Un flux de chaînes de caractères, une par `yield`, est coûteux — le surcoût par message dépasse la charge utile. Regroupez-les dans des tableaux lorsque c'est possible.
- **Absence de `finally` pour libérer les ressources.** Chaque flux doit nettoyer ses ressources lors de l'annulation. L'oublier provoque des fuites qui s'accumulent au fil des reconnexions.
- **Tampons non bornés.** Ne mettez pas de valeurs en tampon sans contre-pression. Émettez directement depuis l'itérateur source avec `yield` et laissez le transport appliquer la contre-pression.
- **Diffuser en continu là où du polling suffirait.** Un flux qui émet une valeur toutes les 30 secondes n'est que du polling avec davantage d'état. Utilisez une méthode unaire appelée via un minuteur.
