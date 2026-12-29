---
sidebar_position: 5
id: "es/titan/netron/streaming"
slug: "/es/docs/titan/netron/streaming"
title: "Transmisión continua"
description: "Métodos AsyncIterable, envío desde el servidor y contrapresión."
locale: "es"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Transmisión continua {#streaming}

Netron admite métodos de transmisión desde el servidor (*server-streaming*). En el servidor se escribe un generador `async *` (o se devuelve directamente un `NetronReadableStream`). Cuando un método devuelve un generador asíncrono y el llamador es remoto, el *stub* del servicio envuelve el generador en un `NetronWritableStream` y lo canaliza (`stream.pipeFrom(generator)`), devolviendo un `StreamReference` a través de la red (la rama `isAsyncGenerator` de `ServiceStub.call`). El par receptor reconstruye la otra mitad como un `NetronReadableStream` (`TYPE_STREAM` en `RemotePeer.handlePacket`).

Las primitivas de flujo se basan en el **paquete `readable-stream`** (la implementación de flujos de Node.js en espacio de usuario), no en la API WHATWG Web Streams ni en iterables asíncronos nativos: `NetronReadableStream extends Readable` y `NetronWritableStream extends Writable`, ambos en `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` también exporta el guardia `isNetronStream(value)`). Como el flujo recibido es un `Readable`, puedes consumirlo mediante eventos de flujo (`.on('data')` / `.on('end')`) o con `for await` — un `Readable` es iterable de forma asíncrona. Los ejemplos siguientes usan `for await` por brevedad.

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

La transmisión continua requiere transporte WebSocket, TCP o Unix. El transporte HTTP no abre un canal de transmisión continua; en su lugar, **recopila un generador `async *` en un arreglo** antes de enviar la respuesta (`collectAsyncGeneratorValues` en `netron/transport/http/server.ts`). La recopilación está acotada por `maxAsyncGeneratorItems` (una opción del servidor, por defecto `10000`, la constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Cuando el generador supera ese límite, el servidor lanza un `TitanError` con código `PAYLOAD_TOO_LARGE` (desde ese mismo método); otros fallos de iteración (que no sean `TitanError`) devuelven los resultados parciales recopilados hasta ese momento en lugar de hacer fallar toda la petición. Por tanto, sobre HTTP obtienes un lote acotado, no un flujo en vivo: usa WS/TCP/Unix para una transmisión real o utiliza paginación.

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

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

El bucle `for await` se ejecuta mientras el servidor produzca valores con `yield`. Cuando el generador del servidor retorna, el bucle termina. Si el servidor lanza una excepción, el bucle lanza una excepción.

## Contrapresión {#backpressure}

La contrapresión es real. El productor está envuelto en un `NetronWritableStream`, que usa el bucle estándar `write()` → `await once('drain')`; dado que `sendPacket` también espera la devolución de llamada de envío del socket para los paquetes de flujo (corregido en T#43), el productor percibe la congestión genuina del socket y el generador `async *` se pausa efectivamente en `yield`.

Sin embargo, *existen* búferes acotados: el lado de lectura mantiene un búfer de reordenamiento (`MAX_BUFFER_SIZE`, 10 000 fragmentos) y **destruye el flujo** con un error de contrapresión si se desborda, además de haber límites de cantidad de flujos por par. Por lo tanto, el desbordamiento es un modo de fallo controlado, no una imposibilidad.

Esto significa que un cliente lento puede ralentizar a un productor rápido. Si necesitas drenado en el lado del productor (por ejemplo, si el productor es una cola que puede desbordarse), implementa lógica explícita de descarte o desconexión:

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

La dirección **productor → consumidor** está conectada. Cuando el `NetronWritableStream` del servidor finaliza (`end()`), envía un fragmento final de fin de flujo; cuando se llama a `destroy()`, envía un paquete explícito `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), y el flujo de lectura del consumidor reacciona cerrándose de forma forzada (`TYPE_STREAM_CLOSE` en `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Ambos son mutuamente excluyentes: una finalización ordenada usa el fragmento EOS y una destrucción usa el paquete de cierre (la guarda `finalizing` en `writable-stream.ts` evita emitir ambos).

La dirección **consumidor → productor** *no* está conectada. El flujo recibido es un `NetronReadableStream`, y su `destroy()` (`NetronReadableStream.destroy`) solo realiza el desmontaje de forma local — **no** envía ningún paquete de vuelta al productor. No existe ninguna ruta de código por la que un flujo de lectura roto o destruido notifique al flujo de escritura aguas arriba. Así, un `break` limpio en el cliente para salir del bucle `for await` **no** avisa al servidor: se sigue extrayendo del generador hasta que la siguiente escritura de `sendStreamChunk` falla contra el socket cerrado (o cae la conexión), momento en el que `pipeFrom` captura el error y destruye el flujo de escritura. No dependas de un desmontaje inmediato en el servidor tras un `break` del cliente: trátalo como un desmontaje eventual, provocado por la escritura fallida, no inmediato.

Dado que el generador *sí* se desenrolla cuando el lado de escritura falla (o cae la conexión), libera siempre los recursos en un bloque `finally`:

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

Para una cancelación determinista, proporciona al cliente un método explícito de «cancelar suscripción» / «detener» en el servicio en lugar de depender del desmontaje del iterador.

## Reconexión {#reconnection}

WebSocket se reconecta automáticamente (configurable desde el cliente). Al reconectarse, **los flujos no se reanudan** — el cliente debe volver a suscribirse. Esto es intencional: el servidor no puede saber qué se perdió el cliente.

Para flujos reanudables, tu contrato debe aceptar un punto de control (*checkpoint*):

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

## Transmisión bidireccional {#bidirectional-streaming}

No existe una sintaxis simplificada *dúplex* de un solo método — un método no devuelve un único canal bidireccional. Pero las primitivas para dúplex completo existen: un `NetronWritableStream` transmite de **cliente→servidor**, y un flujo (de lectura o de escritura) puede **pasarse como argumento de un método** — Netron lo serializa como una referencia de flujo y reconstruye un flujo en vivo en el extremo remoto.

Así que, para protocolos dúplex completos (edición colaborativa, juegos multijugador), compones flujos unidireccionales: devuelves un flujo servidor→cliente y/o pasas un flujo cliente→servidor como argumento.

## Rendimiento {#performance}

Cada flujo tiene:

- Una conexión persistente (WS / TCP / Unix).
- Un ID de correlación de mensajes por flujo.
- Un iterador asíncrono en cada lado.

El costo por `yield` es el mismo que el de una llamada unaria: codificación msgpack + escritura. El rendimiento máximo está limitado por el transporte.

## Antipatrones {#anti-patterns}

- **Devolver un flujo de valores triviales.** Un flujo de cadenas de texto, una por `yield`, es un desperdicio — la sobrecarga por mensaje supera la carga útil. Agrupa en arreglos cuando sea posible.
- **No usar `finally` para liberar recursos.** Todo flujo debe limpiar sus recursos al cancelarse. Olvidarlo provoca fugas que se acumulan con las reconexiones.
- **Búferes sin límite.** No almacenes valores en búfer sin contrapresión. Haz `yield` directamente desde el iterador de origen y deja que el transporte aplique la contrapresión.
- **Usar transmisión continua donde bastaría con sondeo (*polling*).** Un flujo que produce un valor cada 30 segundos es simplemente sondeo, pero con más estado. Usa un método unario invocado mediante un temporizador.
