---
sidebar_position: 4
id: "es/frontend/netron/transports"
slug: "/es/docs/frontend/netron/transports"
title: "Transportes"
description: "Elija un transporte de Netron, acote el tiempo de vida de una llamada y observe la recuperación de la conexión."
locale: "es"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Transportes {#transports}

Elija el transporte que el servicio expone en la URL a la que llama. Una pasarela
puede servir RPC HTTP en una ruta y actualizaciones de WebSocket en otra.

| Cliente | Uso recomendado | Selección de transporte |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independiente del framework hacia un backend | `http` de forma predeterminada, o `websocket` explícito |
| `HttpClient` | RPC HTTP con autenticación o middleware personalizado | HTTP |
| `WebSocketClient` | RPC binario, tareas iniciadas por el servidor y eventos de reconexión | WebSocket |
| `createMultiBackendClient` | Varios backends con endpoints y políticas independientes | Configure `http` o `websocket` por backend |
| `NetronReactClient` | Consultas, mutaciones y suscripciones a eventos en React | `http`, `websocket` o `auto` específico de React |

## HTTP {#http}

Proporcione una URL base absoluta. El cliente de navegador añade `/netron/invoke` y
envía un POST JSON. El método `connect()` de HTTP inicializa el cliente localmente. Para comprobar
si un servicio está accesible, invoque una llamada de lectura autorizada o la prueba de preparación del servicio.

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

### Tiempo de vida y repetición de invocaciones {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` es estado de control local, nunca forma parte de la carga útil de red. La cancelación
rechaza la promesa con `signal.reason`. El plazo límite de la invocación comienza **antes del
middleware `PRE_REQUEST`** (el middleware puede acortar `ctx.request.timeout`, pero
no puede reiniciar ni ampliar el reloj) y abarca `PRE_REQUEST`, el descubrimiento
de WebSocket, los intentos de transporte, el retroceso exponencial, la decodificación del cuerpo de la respuesta y
el middleware `POST_RESPONSE`. Una respuesta cuyas cabeceras llegan antes del plazo límite
puede agotar el tiempo de espera mientras se lee su cuerpo. Llamar a `disconnect()` en
`HttpClient` o cerrar/desconectar `WebSocketClient` aborta todas las invocaciones activas y
en cola para que nunca se reanuden en una conexión de reemplazo.
La cancelación y el vencimiento del plazo no activan reintentos de red ni la renovación de autenticación.
Abortar en el lado del llamador no revierte una operación ya aceptada por el servidor.

Los reintentos de red requieren **tanto** `http.retry: true` en el cliente como
`idempotent: true` en la invocación. La segunda opción es una afirmación del llamador sobre la operación,
no una clave de idempotencia ni una garantía de deduplicación del servidor. No la establezca para una
escritura simplemente porque una conexión fallida no devolvió respuesta. Use un ID de
operación de dominio con semántica de repetición en el servidor cuando deba reintentarse una escritura.
El cliente HTTP directo no infiere esta propiedad a partir del nombre del método.

Para un endpoint RPC fijo, use `http.redirect` en `createClient` o pase
`redirect: 'error'` directamente a `HttpClient`.
De este modo, Fetch rechaza una redirección antes de repetir la solicitud en otra dirección.
Esto protege los cuerpos de publicación y las cabeceras de credenciales personalizadas. Con múltiples
backends, configure `http.redirect` en el backend que necesite esta política. Omitir
la opción conserva el comportamiento predeterminado de redirección de Fetch.

Los hooks de consulta de servicio reenvían la señal de cancelación de la consulta. El desmontaje de un componente no
cancela automáticamente una mutación: su resultado en el servidor puede haber quedado ya confirmado.

### Formato de red HTTP {#http-wire-format}

El transporte directo del navegador envía JSON mediante POST a `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Una respuesta exitosa contiene el mismo `id`, `success: true` y `data`.
Una invocación fallida contiene `success: false` y un `error` estructurado. Titan
o una pasarela intermedia también pueden rechazar una solicitud antes de la admisión RPC con un
rechazo HTTP `429`/`503` sin correlación (`{ success: false, error: { code, message, details? } }`
sin `id`/`data`/`result`, o el `error: true` plano de Titan sin
`id`/`success`/`data`/`result`), conservando `Retry-After` como
`HttpRefusalError.retryAfterMs`. Un ID no coincidente, un sobre mixto o malformado, o
un fallo HTTP que transporte un éxito RPC se rechazan con `InvalidResponseError`.
Las cargas útiles de la aplicación siguen requiriendo sus propios esquemas en tiempo de ejecución; un tipo de retorno
de TypeScript no puede validar los bytes recibidos por la red.

## WebSocket {#websocket}

Use la URL de un listener WebSocket binario de Netron. Espere a `connect()` con `await` antes de
emitir llamadas. Este método aguarda el handshake de Netron. Use el cliente directo para
eventos de conexión, descubrimiento de servicios o manejadores de tareas iniciadas por el servidor.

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

El descubrimiento de servicios resuelve el ID de definición de red de un servicio en el servidor
conectado. Es opcional (opt-in). Habilítelo únicamente para un endpoint de confianza. Como alternativa,
proporcione un mapa `serviceDefinitions` conocido. Registre una tarea con nombre iniciada por el servidor
mediante `socket.onTask(name, handler)` cuando el contrato del servicio lo requiera.
`discoverServices()` agrupa las búsquedas concurrentes con el descubrimiento automático de `invoke()`,
mientras que `clearDiscoveryCache()` y las reconexiones retiran las búsquedas
pendientes (las respuestas tardías se rechazan con `ConnectionError`). Si una invocación encuentra un
error de definición obsoleta, `WebSocketClient` limpia el `defId` almacenado en caché y
vuelve a descubrir y reintentar automáticamente en la misma llamada **solo cuando `options.idempotent === true`**;
las llamadas no idempotentes invalidan la definición en caché y relanzan el error.

`isConnected()` pasa a ser `true` y `'connect'` se emite únicamente después de que se complete el
handshake de Netron. Los listeners del socket están vinculados estrictamente a la instancia de socket
actual, de modo que se ignoran las devoluciones de llamada o respuestas de tareas de un socket retirado o cerrado.

Para conexiones WebSocket entre pares (peer-to-peer), `WebSocketPeer.connect()` habilita
`netronHandshake: true` de forma predeterminada (cubriendo el saludo en texto o binario pequeño UTF-8
`{ type: 'id' }` / `{ type: 'client-id' }` dentro de `connectTimeout`;
`WebSocketConnection` sin envoltorio establece `netronHandshake` en `false` por defecto, cierra cualquier
socket en estado `CLOSING` antes de reconectar y empareja los pongs de keep-alive estrictamente por
`keepAlivePingId`). `WebSocketPeer` envía `set`, `get`, `call`,
`query_interface` e `invalidate_cache` en el formato de red de arreglo posicional de Titan,
delega las tareas `subscribe`/`unsubscribe`/`emit` entrantes a una instancia compartida de
`RemoteSubscriptions` y desaloja tanto las cachés de definiciones como las entradas y alias de servicios de descubrimiento
al ejecutar `invalidateDefinitionCache(pattern)` o al desconectarse.

### Comportamiento de reconexión {#reconnect-behaviour}

La reconexión automática está habilitada de forma predeterminada. El intervalo base de reintento es de 1000 ms
y el límite de intentos predeterminado es `Infinity`. Los reintentos ordinarios usan un retroceso
exponencial con jitter, limitado a 30 segundos con la base predeterminada. Un reinicio del servidor
anunciado mediante el código de cierre 1012 recibe un retardo inicial con jitter de 1 a 3 segundos.
El evento `reconnecting` expone el retardo real. Agotar un límite finito
establece el estado en `failed` y emite `reconnect-failed`. Una llamada explícita a `disconnect()`
finaliza el bucle de reconexión.

Un socket cerrado rechaza sus invocaciones pendientes. Para una escritura interrumpida,
compruebe su resultado registrado antes de enviarla de nuevo. Para los eventos, el gestor de
suscripciones de React vuelve a registrar los nombres suscritos tras la reconexión. Recupere
los eventos perdidos durante la interrupción usando el cursor del servicio o una instantánea reciente.

Las clases de cliente directo también se pueden importar individualmente desde
`@omnitron-dev/netron-browser/client/http` y
`@omnitron-dev/netron-browser/client/websocket`.

### Elección de líder WebSocket entre múltiples pestañas {#multi-tab-leader-election}

Para mantener un único WebSocket compartido por perfil de navegador entre varias pestañas abiertas, use
`createLeaderElection` de `@omnitron-dev/netron-browser` (respaldado por
`createWebLocksAdapter` y `createBroadcastChannelAdapter`, o por adaptadores inyectables
`ILeaderLock` / `ILeaderChannel` en pruebas; lanza
`LeaderElectionUnavailableError` cuando ni Web Locks ni BroadcastChannel están
presentes, salvo que opte por `fallback: 'single-tab'`, que se ejecuta en
`mode: 'single-tab'` con autoentrega local mediante microtareas):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

El manejador expone `mode` (`'coordinated' | 'single-tab'`) y `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), utilizando un canal de control de latidos (heartbeat)
independiente para que la comprobación de actividad nunca usurpe la propiedad del Web Lock. En `pagehide` o
`freeze` del documento, una pestaña libera su Web Lock (abortando cualquier
`ILeaderLock.acquire(..., signal)` en cola), pausa `broadcast`/la entrega mientras está oculta
o congelada, y se reincorpora en `pageshow`/`resume`. Cuando la pestaña líder se cierra o
llama a `dispose()`, el navegador libera el Web Lock y promueve automáticamente a la siguiente
pestaña en espera.

## Selección de transporte en React {#react-transport-selection}

Use `transport: 'http'` para una API solo HTTP, incluida una aplicación React
detrás de una pasarela HTTP. Use `'websocket'` para un servicio solo WebSocket.

`NetronReactClient` usa `'auto'` de forma predeterminada. Sin un objeto `window` del navegador, selecciona
HTTP. En el navegador abre primero WebSocket, espera el handshake y luego
inicializa HTTP con la misma URL configurada. Las llamadas prefieren el WebSocket
conectado y pueden usar el cliente HTTP inicializado mientras el socket está caído.
Si la conexión WebSocket inicial falla, `connect()` rechaza antes de la inicialización
de HTTP. Para este modo, proporcione una base HTTP(S) absoluta que sirva
tanto la actualización de WebSocket como la ruta RPC HTTP. Para endpoints separados,
configure cada backend explícitamente.

## Estado y métricas de la conexión {#connection-state-and-metrics}

Los clientes directos del navegador exponen `getState()` y `getMetrics()`.
Los estados de conexión son `disconnected`, `connecting`, `connected`,
`reconnecting` y `failed`. Un componente de React dentro de `NetronProvider`
puede leer `state`, `error` y `reconnect` desde `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Estos contadores pertenecen a este cliente. `avgLatency` es opcional y se mide
en milisegundos. Use una caché de consultas o la [interfaz HTTP fluida](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
cuando las lecturas individuales requieran almacenamiento en caché o deduplicación.

## Véase también {#see-also}

- [Clientes HTTP y WebSocket](./browser.md)
- [Autenticación y transporte de cookies](./auth.md)
- [Suscripciones en React](./react.md)
- [Enrutamiento multibackend](./multi-backend.md)
