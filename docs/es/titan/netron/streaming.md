---
sidebar_position: 5
id: "es/titan/netron/streaming"
slug: "/es/docs/titan/netron/streaming"
title: "Flujos de datos (Streaming)"
description: "Métodos AsyncIterable, envío desde el servidor (server-push) y contrapresión."
locale: "es"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Flujos de datos (Streaming) {#streaming}

Netron admite métodos de transmisión desde el servidor. En el servidor se escribe un
generador `async *` (o se devuelve un `NetronReadableStream` directamente). Cuando
un método devuelve un generador asíncrono y el llamador es remoto, el
stub del servicio envuelve el generador en un `NetronWritableStream` y lo canaliza
(`stream.pipeFrom(generator)`), devolviendo un `StreamReference` por
la red (la rama `isAsyncGenerator` de `ServiceStub.call`). El par receptor reconstruye
la otra mitad como un `NetronReadableStream` (`TYPE_STREAM` en `RemotePeer.handlePacket`).

Las primitivas de flujo están construidas sobre el **paquete `readable-stream`**
(la implementación de flujos de Node.js en espacio de usuario), no sobre la WHATWG Web
Streams API ni sobre iterables asíncronos nativos: `NetronReadableStream
extends Readable` y `NetronWritableStream extends Writable`, ambos en
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` también exporta
el guardia de tipo `isNetronStream(value)`). Como el flujo recibido es
un `Readable`, puede consumirlo tanto mediante eventos de flujo
(`.on('data')` / `.on('end')`) como con `for await` — un `Readable` es
iterable de forma asíncrona. Los ejemplos siguientes usan `for await` por brevedad.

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

La transmisión en flujo requiere transporte WebSocket, TCP o Unix. El transporte
HTTP no abre un canal de flujo — en su lugar **recopila un
generador `async *` en un arreglo** antes de enviar la respuesta
(`collectAsyncGeneratorValues` en `netron/transport/http/server.ts`).
La recopilación está acotada por `maxAsyncGeneratorItems` (una opción del servidor,
por defecto `10000`, la constante `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Cuando el generador supera ese
límite, el servidor lanza un `TitanError` con código `PAYLOAD_TOO_LARGE`
(desde ese mismo método); otros fallos de iteración (que no sean `TitanError`) devuelven
los resultados parciales recopilados hasta ese momento en lugar de hacer fallar toda la
solicitud. Así que sobre HTTP se obtiene un lote acotado, no un flujo en vivo — utilice
WS/TCP/Unix para una transmisión real, o utilice paginación.

## Definición de un método de flujo {#defining-a-streaming-method}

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

El método es un generador asíncrono (`async *`). Cada `yield` se convierte en un
valor enviado al cliente.

## Consumo de un flujo {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

El bucle `for await` se ejecuta mientras el servidor emita valores con `yield`. Cuando el
generador del servidor retorna, el bucle finaliza. Si el servidor lanza una excepción,
el bucle lanza la excepción.

## Contrapresión {#backpressure}

La contrapresión es real. El productor está envuelto en un `NetronWritableStream`,
que utiliza el bucle estándar `write()` → `await once('drain')`; dado que
`sendPacket` también espera al callback de envío por socket para los paquetes de flujo
(corregido en T#43), el productor percibe la congestión real del socket y el
generador `async *` se pausa efectivamente en `yield`.

Sin embargo, *existen* búferes acotados: la cola de reordenamiento y de lector en pausa
del lado legible está limitada **tanto** a `10,000` paquetes (`MAX_BUFFER_SIZE`)
como a `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **destruyendo el flujo** con un
error de contrapresión si se supera cualquiera de los dos límites, y reanuda el drenado en `_read()`
cuando vuelve la demanda del lector. Los paquetes duplicados o retransmitidos se ignoran
sin reiniciar los plazos límite, y se rechazan los índices inválidos, las cargas útiles nulas no finales o
las terminaciones inconsistentes. `streamTimeout` se aplica sobre los
huecos de tramas faltantes incluso en flujos con `isLive: true` (los flujos en vivo contiguos aún pueden
permanecer inactivos indefinidamente, y los paquetes posteriores no pueden extender un plazo límite anterior
de una trama faltante). `close()` y `forceClose()` destruyen el flujo con un error `streamClosed`
si aún faltan tramas o quedan tramas sin entregar, y `StreamReference.to` reutiliza
un receptor anticipado existente cuando los fragmentos llegan antes que el resultado de la RPC. También existen
límites de cantidad de flujos por par, por lo que el desbordamiento es un modo de fallo controlado, no una
imposibilidad.

Esto significa que un cliente lento puede ralentizar a un productor rápido. Si necesita
drenado en el lado del productor (por ejemplo, si el productor es una cola que
se desbordará), implemente una lógica explícita de descarte o desconexión:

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

La cancelación es **unidireccional en la red**, y la dirección
importa.

La dirección **productor → consumidor** está conectada. Tanto `NetronReadableStreamOptions`
como `NetronWritableStreamOptions` aceptan un `signal?: AbortSignal` opcional
(lanzando una excepción si ya está abortado). Cuando el `NetronWritableStream` del servidor finaliza
(`end()`), envía un fragmento final de fin de flujo; cuando se llama a `destroy()` o
se aborta, envía un paquete explícito `TYPE_STREAM_CLOSE`
(`NetronWritableStream.finalizing`), y `pipeFrom` cancela de inmediato las esperas bloqueadas de
`iterator.next()` y `'drain'` — llamando a `source.destroy()`
o `iterator.return()` sin bloquear el desmontaje en una fuente atascada — mientras que el
flujo legible del consumidor se cierra de forma forzada (`TYPE_STREAM_CLOSE` en
`RemotePeer.handlePacket` → `stream.forceClose(reason)`). Ambos mecanismos son mutuamente
excluyentes — un cierre ordenado usa el fragmento EOS y una destrucción usa el paquete de cierre
(el guardia `finalizing` en `writable-stream.ts` impide emitir ambos).

La dirección **consumidor → productor** *no* está conectada. El flujo
recibido es un `NetronReadableStream`, y su método `destroy()`
(`NetronReadableStream.destroy`) solo realiza el desmontaje de forma local — **no**
envía ningún paquete de vuelta al productor. No existe ninguna ruta de código donde un
flujo legible roto o destruido notifique al flujo escribible aguas arriba. Por lo tanto, un
`break` limpio del cliente para salir del bucle `for await` **no** avisa al
servidor: se sigue extrayendo del generador hasta que la siguiente
escritura de `sendStreamChunk` falla contra el socket cerrado (o la
conexión se cae), momento en el que `pipeFrom` captura el error y
destruye el flujo escribible. No dependa de un desmontaje inmediato en el servidor tras un
`break` del cliente — trate el desmontaje como eventual, impulsado por la escritura
fallida, no como inmediato.

Dado que el generador *sí* se desenrolla cuando falla el lado de escritura (o cuando
se cae la conexión), libere siempre los recursos en un bloque `finally`:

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

Para una cancelación determinista, proporcione al cliente un método explícito
de cancelación de suscripción o detención ("unsubscribe"/"stop") en el servicio en lugar de depender del
desmontaje del iterador.

## Reconexión {#reconnection}

WebSocket se reconecta automáticamente (configurable desde el cliente). Tras
reconectar, **los flujos no se reanudan** — el cliente debe volver a suscribirse.
Esto es intencional: el servidor no puede saber qué se perdió el cliente.

Para flujos reanudables, su contrato debe aceptar un punto de control:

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

No existe azúcar sintáctico de *dúplex* en un único método — un método no devuelve un
canal bidireccional único. Sin embargo, las primitivas para comunicación dúplex completa sí existen: un
`NetronWritableStream` transmite en sentido **cliente→servidor**, y un flujo
(legible o escribible) puede **pasarse como argumento de un método** —
Netron lo serializa como una referencia de flujo y reconstruye un flujo en vivo
en el extremo remoto.

Así, para protocolos dúplex completos (edición colaborativa, juegos
multijugador) se componen flujos unidireccionales: devuelva un flujo servidor→cliente
y/o pase un flujo cliente→servidor como argumento.

## Rendimiento {#performance}

Cada flujo tiene:

- Una conexión persistente (WS / TCP / Unix).
- Un ID de correlación de mensajes por cada flujo.
- Un iterador asíncrono en cada lado.

El costo por cada valor emitido (yield) es el mismo que el de una llamada unaria — codificación msgpack +
escritura. El rendimiento máximo está limitado por el transporte.

## Antipatrones {#anti-patterns}

- **Devolver un flujo de valores triviales.** Un flujo de cadenas de texto,
  una por cada entrega, es un desperdicio — la sobrecarga por mensaje supera
  la carga útil. Agrupe los elementos en arreglos siempre que sea posible.
- **Omitir `finally` para liberar recursos.** Todo flujo debe realizar la limpieza
  al cancelarse. Olvidarlo provoca fugas que se acumulan a lo largo de
  las reconexiones.
- **Búferes sin límite.** No almacene valores en búfer sin contrapresión.
  Emita directamente desde el iterador de origen y deje que el transporte
  aplique la contrapresión.
- **Usar streaming donde bastaría con sondeo (polling).** Un flujo que emite un valor
  cada 30 segundos es simplemente sondeo, pero con más estado. Utilice un método
  unario invocado mediante un temporizador.
