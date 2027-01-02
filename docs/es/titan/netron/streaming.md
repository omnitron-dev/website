---
sidebar_position: 5
id: "es/titan/netron/streaming"
slug: "/es/docs/titan/netron/streaming"
title: "Transmisión en tiempo real"
description: "Métodos AsyncIterable, envío desde el servidor y contrapresión."
locale: "es"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Transmisión en tiempo real {#streaming}

Netron admite métodos de transmisión desde el servidor (*server-streaming*). En el servidor escribes un generador `async *` (o devuelves directamente un `NetronReadableStream`). Cuando un método devuelve un generador asíncrono y el llamador es remoto, el stub del servicio envuelve el generador en un `NetronWritableStream` y lo canaliza (`stream.pipeFrom(generator)`), devolviendo un `StreamReference` a través de la red (la rama `isAsyncGenerator` de `ServiceStub.call`). El par receptor reconstruye la otra mitad como un `NetronReadableStream` (`TYPE_STREAM` en `RemotePeer.handlePacket`).

Las primitivas de flujo están construidas sobre el **paquete `readable-stream`** (la implementación en espacio de usuario de los flujos de Node.js), no sobre la API WHATWG Web Streams ni sobre iterables asíncronos nativos: `NetronReadableStream extends Readable` y `NetronWritableStream extends Writable`, ambos en `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` también exporta el guardián de tipo `isNetronStream(value)`). Debido a que el flujo recibido es un `Readable`, puedes consumirlo tanto con eventos de flujo (`.on('data')` / `.on('end')`) como con `for await` — un `Readable` es iterable de forma asíncrona. Los ejemplos siguientes usan `for await` por brevedad.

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

La transmisión requiere transporte WebSocket, TCP o Unix. El transporte HTTP no abre un canal de transmisión; en su lugar, **recopila un generador `async *` en un arreglo** antes de enviar la respuesta (`collectAsyncGeneratorValues` en `netron/transport/http/server.ts`). La recopilación está acotada por `maxAsyncGeneratorItems` (una opción del servidor, por defecto `10000`, la constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Cuando el generador supera ese límite, el servidor lanza un `TitanError` con código `PAYLOAD_TOO_LARGE` (desde ese mismo método); otros fallos de iteración (que no son `TitanError`) devuelven los resultados parciales recopilados hasta ese momento en lugar de hacer fallar toda la petición. Por lo tanto, sobre HTTP obtienes un lote acotado, no un flujo en vivo: usa WS/TCP/Unix para una transmisión real, o pagina.

## Definir un método de transmisión {#defining-a-streaming-method}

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

El método es un generador asíncrono (`async *`). Cada `yield` se convierte en un valor enviado al cliente.

## Consumir un flujo {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

El bucle `for await` se ejecuta mientras el servidor produce valores con `yield`. Cuando el generador del servidor retorna, el bucle termina. Si el servidor lanza una excepción, el bucle la lanza.

## Contrapresión {#backpressure}

La contrapresión es real. El productor se envuelve en un `NetronWritableStream`, que utiliza el bucle estándar `write()` → `await once('drain')`; como `sendPacket` espera el callback de envío del socket también para los paquetes de flujo (corregido en T#43), el productor percibe la congestión real del socket y el generador `async *` se pausa efectivamente en `yield`.

Sin embargo, *existen* búferes acotados: la cola de reordenamiento y de lector en pausa del lado legible está acotada **tanto** por `10,000` paquetes (`MAX_BUFFER_SIZE`) como por `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **destruyendo el flujo** con un error de contrapresión si se supera cualquiera de los dos límites, y reanuda el vaciado en `_read()` cuando vuelve la demanda del lector. Los paquetes duplicados o retransmitidos se ignoran sin reiniciar los plazos, y se rechazan los índices inválidos, las cargas nulas no finales o las terminaciones inconsistentes. `streamTimeout` se aplica sobre los huecos de tramas faltantes incluso para flujos con `isLive: true` (los flujos en vivo contiguos aún pueden permanecer inactivos indefinidamente, y los paquetes posteriores no pueden extender un plazo previo por trama faltante). `closeStream()` vacía los paquetes contiguos almacenados en el búfer y destruye el flujo con `streamClosed` si faltan tramas en un hueco, mientras que `forceClose()` destruye con `streamClosed` si queda alguna trama en el búfer sin entregar; y `StreamReference.to` reutiliza un receptor ansioso existente cuando llegan fragmentos antes del resultado RPC. También existen límites de cantidad de flujos por par, por lo que el desbordamiento es un modo de fallo controlado, no una imposibilidad.

Esto significa que un cliente lento puede ralentizar a un productor rápido. Si necesitas vaciado en el lado del productor (por ejemplo, si el productor es una cola que se desbordará), implementa lógica explícita de descarte o desconexión:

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

## Cancelación {#cancellation}

La cancelación es **unidireccional en la red**, y la dirección importa.

La dirección **productor → consumidor** está conectada. Tanto `NetronReadableStreamOptions` como `NetronWritableStreamOptions` aceptan un parámetro opcional `signal?: AbortSignal` (lanzando una excepción si ya está abortado). Cuando el `NetronWritableStream` del servidor finaliza (`end()`), envía un fragmento final de fin de flujo; cuando se llama a `destroy()` o se aborta, envía un paquete explícito `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), y `pipeFrom` cancela de inmediato las esperas bloqueadas de `iterator.next()` y `'drain'` — llamando a `source.destroy()` o `iterator.return()` sin bloquear el desmontaje en una fuente atascada — mientras que el flujo legible del consumidor se cierra por la fuerza (`TYPE_STREAM_CLOSE` en `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Ambos son mutuamente excluyentes: un final ordenado usa el fragmento EOS, mientras que una destrucción usa el paquete de cierre (el guardián `finalizing` en `writable-stream.ts` evita emitir ambos).

La dirección **consumidor → productor** *no* está conectada. El flujo recibido es un `NetronReadableStream`, y su `destroy()` (`NetronReadableStream.destroy`) solo realiza el desmontaje de forma local: **no** envía ningún paquete de vuelta al productor. No existe ninguna ruta de código por la que un flujo legible roto o destruido notifique al flujo escribible aguas arriba. Por lo tanto, un `break` limpio del cliente fuera del bucle `for await` **no** avisa al servidor: se sigue extrayendo del generador hasta que la siguiente escritura de `sendStreamChunk` falla contra el socket muerto (o cae la conexión), momento en el cual `pipeFrom` captura el error y destruye el flujo escribible. No dependas de un desmontaje inmediato en el servidor tras un `break` del cliente: trátalo como un desmontaje eventual, impulsado por la escritura fallida, no inmediato.

Como el generador *sí* se desenrolla cuando falla el lado de escritura (o cae la conexión), libera siempre los recursos en un bloque `finally`:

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

Para una cancelación determinista, proporciona al cliente un método explícito de «cancelar suscripción» o «detener» en el servicio en lugar de depender del desmontaje del iterador.

## Reconexión {#reconnection}

WebSocket se reconecta automáticamente (configurable a través del cliente). Al reconectarse, **los flujos no se reanudan**: el cliente debe volver a suscribirse. Esto es intencional: el servidor no puede saber qué se perdió el cliente.

Para flujos reanudables, tu contrato debe aceptar un punto de control:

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

El cliente pasa el último ID visto para reanudar:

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

## Transmisión bidireccional {#bidirectional-streaming}

No existe una sintaxis abreviada *dúplex* de un solo método: un método no devuelve un único canal bidireccional. Pero las primitivas para dúplex completo existen: un `NetronWritableStream` transmite de **cliente→servidor**, y un flujo (legible o escribible) puede **pasarse como argumento de un método** — Netron lo serializa como una referencia de flujo y reconstruye un flujo activo en el otro extremo.

Así, para protocolos dúplex completos (edición colaborativa, juegos multijugador) compones flujos unidireccionales: devuelves un flujo servidor→cliente y/o pasas un flujo cliente→servidor como argumento.

## Rendimiento {#performance}

Cada flujo tiene:

- Una conexión persistente (WS / TCP / Unix).
- Un ID de correlación de mensajes por flujo.
- Un iterador asíncrono en cada lado.

El coste por cada `yield` es el mismo que el de una llamada unaria: codificación msgpack + escritura. El rendimiento está limitado por el transporte.

## Antipatrones {#anti-patterns}

- **Devolver un flujo de valores triviales.** Un flujo de cadenas, una por cada `yield`, resulta ineficiente: la sobrecarga por mensaje supera a la carga útil. Agrupa en arreglos siempre que sea posible.
- **Sin `finally` para liberar recursos.** Todo flujo debe limpiarse al cancelarse. Olvidarlo provoca fugas que se acumulan con las reconexiones.
- **Búferes sin límite.** No almacenes valores en búfer sin contrapresión. Emite directamente desde el iterador de origen y deja que el transporte aplique la contrapresión.
- **Transmitir en flujo cuando bastaría con consultar periódicamente (*polling*).** Un flujo que emite cada 30 segundos es simplemente *polling* con más estado. Usa un método unario invocado con un temporizador.
