---
sidebar_position: 4
id: "es/frontend/netron/transports"
slug: "/es/docs/frontend/netron/transports"
title: "Transportes"
description: "Elija un transporte de Netron, limite el tiempo de vida de una llamada y observe la recuperación de la conexión."
locale: "es"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Transportes {#transports}

Elija el transporte que el servicio expone en la URL a la que llama. Una puerta
de enlace puede ofrecer RPC HTTP en una ruta y actualizaciones WebSocket en otra.

| Cliente | Uso previsto | Selección de transporte |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independiente del framework hacia un único backend | `http` de forma predeterminada o `websocket` explícito |
| `HttpClient` | RPC HTTP con autenticación o middleware personalizado | HTTP |
| `WebSocketClient` | RPC binario, tareas iniciadas por el servidor y eventos de reconexión | WebSocket |
| `createMultiBackendClient` | Varios backends con endpoints y políticas independientes | Configure `http` o `websocket` por backend |
| `NetronReactClient` | Consultas, mutaciones y suscripciones a eventos en React | `http`, `websocket` o `auto` específico de React |

## HTTP {#http}

Proporcione una URL base absoluta. El cliente del navegador añade `/netron/invoke`
y envía una solicitud POST en JSON. El método `connect()` de HTTP inicializa el
cliente de forma local. Para verificar si un servicio está accesible, invoque su
prueba de preparación o una lectura permitida.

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

### Tiempo de vida de la invocación y repetición {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` es estado de control local y nunca forma parte de la carga útil de
transmisión. La cancelación rechaza la promesa con `signal.reason`. El plazo límite
de la invocación comienza **antes del middleware `PRE_REQUEST`** (el middleware
puede reducir `ctx.request.timeout`, pero no reiniciar ni ampliar el temporizador)
y abarca `PRE_REQUEST`, el descubrimiento por WebSocket, los intentos de
transporte, la espera progresiva, la decodificación del cuerpo de la respuesta y el
middleware `POST_RESPONSE`. Una respuesta cuyas cabeceras llegan antes del plazo
límite puede seguir agotando el tiempo mientras se lee su cuerpo. Llamar a
`disconnect()` en `HttpClient` o cerrar/desconectar `WebSocketClient` cancela todas
las invocaciones activas y en cola para que nunca se reanuden en una conexión de
reemplazo. La cancelación y el vencimiento del plazo no activan reintentos de red
ni la renovación de autenticación. Abortar la llamada del lado del cliente no
revierte una operación ya aceptada por el servidor.

Los reintentos de red requieren **tanto** `http.retry: true` en el cliente como
`idempotent: true` en la invocación. La segunda opción es una afirmación del
emisor sobre la operación, no una clave de idempotencia ni una garantía de
deduplicación en el servidor. No la establezca en una escritura simplemente porque
una conexión fallida no devolvió respuesta. Utilice un identificador de operación de
dominio con semántica de repetición en el servidor cuando deba reintentarse una
escritura. El cliente HTTP directo no deduce esta propiedad a partir del nombre del
método.

Para un endpoint RPC fijo, use `http.redirect` en `createClient` o pase
`redirect: 'error'` directamente a `HttpClient`.
De ese modo, Fetch rechaza cualquier redirección antes de repetir la solicitud en
otra dirección. Esto protege los cuerpos de publicación y las cabeceras de
credenciales personalizadas. Con varios backends, configure `http.redirect` en el
backend que necesite esta política. Omitir la opción conserva el comportamiento de
redirección predeterminado de Fetch.

Los hooks de consulta de servicio reenvían la señal de cancelación de la consulta.
Desmontar un componente no cancela automáticamente una mutación: su resultado en el
servidor ya podría haberse confirmado.

### Formato de transmisión HTTP {#http-wire-format}

El transporte directo del navegador envía JSON mediante POST a `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Una respuesta correcta contiene el mismo `id`, `success: true` y `data`. Una
invocación fallida contiene `success: false` y un objeto `error` estructurado.
Titan o una puerta de enlace ascendente también pueden rechazar una solicitud antes
de la admisión RPC con un rechazo HTTP `429`/`503` no correlacionado
(`{ success: false, error: { code, message, details? } }` sin
`id`/`data`/`result`, o el formato plano `error: true` de Titan sin
`id`/`success`/`data`/`result`), conservando `Retry-After` en
`HttpRefusalError.retryAfterMs`. Un ID que no coincide, una envoltura mixta o mal
formada, o un fallo HTTP que transporte un éxito RPC se rechaza con
`InvalidResponseError`. Las cargas útiles de la aplicación siguen requiriendo sus
propios esquemas en tiempo de ejecución; un tipo de retorno de TypeScript no puede
validar los bytes recibidos por la red.

## WebSocket {#websocket}

Use la URL de un listener WebSocket binario de Netron. Espere a que concluya
`connect()` antes de realizar llamadas; este método aguarda el protocolo de enlace
(handshake) de Netron. Use el cliente directo para eventos de conexión,
descubrimiento de servicios o controladores de tareas iniciadas por el servidor.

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

El descubrimiento de servicios resuelve el ID de definición de transmisión de un
servicio en el servidor conectado. Es opcional y requiere activación explícita.
Actívelo únicamente para un endpoint de confianza. Como alternativa, proporcione
un mapa `serviceDefinitions` conocido. Registre una tarea iniciada por el servidor
con nombre mediante `socket.onTask(name, handler)` cuando el contrato del servicio
lo exija. `discoverServices()` agrupa las búsquedas concurrentes con el
descubrimiento automático de `invoke()`, mientras que
`clearDiscoveredDefinitions()` y las reconexiones descartan las búsquedas
pendientes (las respuestas tardías se rechazan con `ConnectionError`). Si una
invocación encuentra un error de definición obsoleta, `WebSocketClient` borra el
`defId` en caché, vuelve a descubrir la definición y reintenta en la misma llamada
**únicamente cuando `options.idempotent === true`**; las llamadas no idempotentes
invalidan la definición en caché y vuelven a lanzar el error.

`isConnected()` pasa a `true` y `'connect'` se emite únicamente después de
completarse el handshake de Netron. Los listeners del socket se vinculan de forma
estricta a la instancia actual del socket, de modo que se ignoran las devoluciones
de llamada o respuestas de tareas procedentes de un socket retirado o cerrado.

En las conexiones WebSocket entre pares, `WebSocketPeer.connect()` habilita
`netronHandshake: true` de forma predeterminada (cubriendo el saludo inicial
`{ type: 'id' }` o `{ type: 'client-id' }` en texto o binario UTF-8 pequeño dentro
de `connectTimeout`; `WebSocketConnection` sin procesar establece `netronHandshake`
en `false` de forma predeterminada, cierra cualquier socket en estado `CLOSING`
antes de reconectar y empareja los pongs de keep-alive estrictamente por
`keepAlivePingId`). `WebSocketPeer` envía `set`, `get`, `call`, `query_interface`
e `invalidate_cache` en el formato de transmisión de arreglos posicionales de
Titan, delega las tareas `subscribe`, `unsubscribe` y las tareas `emit` entrantes
en `RemoteSubscriptions` compartido y expulsa tanto las cachés de definiciones como
las entradas y alias de servicios de descubrimiento al ejecutar
`invalidateDefinitionCache(pattern)` o al desconectarse.

### Comportamiento de reconexión {#reconnect-behaviour}

La reconexión automática está habilitada de forma predeterminada. El intervalo
base de reintento es de 1000 ms y el límite de intentos predeterminado es
`Infinity`. Los reintentos habituales utilizan espera exponencial con variación
aleatoria (jitter), con un máximo de 30 segundos usando la base predeterminada. Un
reinicio del servidor anunciado con el código de cierre 1012 recibe un retardo
inicial aleatorio de entre 1 y 3 segundos. El evento `reconnecting` expone el
retardo real. Agotar un límite finito cambia el estado a `failed` y emite
`reconnect-failed`. Una llamada explícita a `disconnect()` finaliza el bucle de
reconexión.

Un socket cerrado rechaza sus invocaciones pendientes. En caso de escritura
interrumpida, verifique su resultado registrado antes de volver a enviarla. En
cuanto a los eventos, el gestor de suscripciones de React vuelve a registrar los
nombres suscritos tras la reconexión. Recupere los eventos perdidos durante la
interrupción utilizando el cursor del servicio o una instantánea actualizada.

Las clases de cliente directo también se pueden importar de forma individual desde
`@omnitron-dev/netron-browser/client/http` y
`@omnitron-dev/netron-browser/client/websocket`.

### Elección de líder WebSocket entre varias pestañas {#multi-tab-leader-election}

Para mantener un único WebSocket compartido por perfil de navegador entre varias
pestañas abiertas, use `createLeaderElection` de `@omnitron-dev/netron-browser`
(respaldado por `createWebLocksAdapter` y `createBroadcastChannelAdapter`, o por
adaptadores inyectables `ILeaderLock` / `ILeaderChannel` en pruebas; lanza
`LeaderElectionUnavailableError` cuando no están disponibles ni Web Locks ni
BroadcastChannel, a menos que elija `fallback: 'single-tab'`, que se ejecuta en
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

El controlador expone `mode` (`'coordinated' | 'single-tab'`) y `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), utilizando un canal de control
de latidos independiente para que la verificación de actividad nunca usurpe la
propiedad de Web Lock. Ante `pagehide` o `freeze` del documento, una pestaña
libera su Web Lock (cancelando cualquier llamada en cola a
`ILeaderLock.acquire(..., signal)`), pausa `broadcast` y la entrega mientras está
oculta o congelada, y se vuelve a unir en `pageshow`/`resume`. Cuando la pestaña
líder se cierra o llama a `dispose()`, el navegador libera el Web Lock y promueve
automáticamente a la siguiente pestaña en espera.

## Selección de transporte en React {#react-transport-selection}

Use `transport: 'http'` para una API exclusivamente HTTP, incluida una aplicación
React situada detrás de una puerta de enlace HTTP. Use `'websocket'` para un
servicio exclusivamente WebSocket.

`NetronReactClient` usa `'auto'` de forma predeterminada. Sin un objeto `window`
del navegador, selecciona HTTP. En el navegador abre primero WebSocket, espera el
handshake y luego inicializa HTTP con la misma URL configurada. Las llamadas
prefieren el WebSocket conectado y pueden usar el cliente HTTP inicializado
mientras el socket está caído. Si la conexión WebSocket inicial falla,
`connect()` se rechaza antes de inicializar HTTP. Para este modo, proporcione una
URL base HTTP(S) absoluta que atienda tanto la actualización WebSocket como la
ruta RPC HTTP. Para endpoints separados, configure cada backend de forma explícita.

## Estado de la conexión y métricas {#connection-state-and-metrics}

Los clientes directos del navegador exponen `getState()` y `getMetrics()`. Los
estados de conexión son `disconnected`, `connecting`, `connected`, `reconnecting`
y `failed`. Un componente de React dentro de `NetronProvider` puede leer `state`,
`error` y `reconnect` desde `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Estos contadores pertenecen a este cliente. `avgLatency` es opcional y se mide en
milisegundos. Use una caché de consultas o la [interfaz HTTP fluida](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
cuando las lecturas individuales requieran almacenamiento en caché o deduplicación.

## Véase también {#see-also}

- [Clientes HTTP y WebSocket](./browser.md)
- [Autenticación y transporte de cookies](./auth.md)
- [Suscripciones en React](./react.md)
- [Enrutamiento multibackend](./multi-backend.md)
