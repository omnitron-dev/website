---
sidebar_position: 4
id: "es/frontend/netron/transports"
slug: "/es/docs/frontend/netron/transports"
title: "Transportes"
description: "Elige un transporte de Netron, acota la duración de una llamada y observa la recuperación de la conexión."
locale: "es"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Transportes {#transports}

Elige el transporte que el servicio expone en la URL a la que llamas. Una pasarela
puede servir RPC HTTP en una ruta y actualizaciones a WebSocket en otra.

| Cliente | Úsalo para | Selección de transporte |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independiente del framework hacia un único backend | `http` por defecto, o `websocket` explícito |
| `HttpClient` | RPC HTTP con autenticación o middleware personalizado | HTTP |
| `WebSocketClient` | RPC binario, tareas iniciadas por el servidor y eventos de reconexión | WebSocket |
| `createMultiBackendClient` | Varios backends con endpoints y políticas independientes | Configura `http` o `websocket` por backend |
| `NetronReactClient` | Consultas, mutaciones y suscripciones a eventos en React | `http`, `websocket` o `auto` específico de React |

## HTTP {#http}

Proporciona una URL base absoluta. El cliente de navegador añade `/netron/invoke` y
envía una solicitud POST en JSON. En HTTP, `connect()` inicializa el cliente de forma local. Para comprobar
si un servicio es accesible, ejecuta una consulta permitida o llama a la sonda de preparación.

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

### Duración de la invocación y repetición {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` es estado de control local y nunca forma parte de la carga útil transmitida por la red. La cancelación
rechaza la promesa con `signal.reason`. El plazo de la invocación comienza **antes
del middleware `PRE_REQUEST`** (el middleware puede reducir `ctx.request.timeout`, pero
no reiniciar ni ampliar el reloj) y cubre `PRE_REQUEST`, el descubrimiento por WebSocket,
los intentos de transporte, la espera entre reintentos, la decodificación del cuerpo de la respuesta y
el middleware `POST_RESPONSE`. Una respuesta cuyas cabeceras llegan antes del plazo
aún puede agotar el tiempo de espera mientras se lee el cuerpo. Llamar a `disconnect()` en
`HttpClient` o cerrar/desconectar `WebSocketClient` aborta todas las invocaciones activas y
en cola para que nunca se reanuden en una conexión de reemplazo.
La cancelación y el vencimiento del plazo no activan reintentos de red ni renovación de autenticación.
Abortar desde el llamador no revierte una operación que el servidor ya aceptó.

Los reintentos de red requieren **ambas** opciones: `http.retry: true` en el cliente e
`idempotent: true` en la invocación. La segunda opción es una afirmación del llamador sobre la operación,
no una clave de idempotencia ni una garantía de deduplicación del servidor. No la actives para una
escritura simplemente porque una conexión fallida no devolvió respuesta. Usa un identificador
de operación de dominio con semántica de repetición en el servidor cuando una escritura deba reintentarse.
El cliente HTTP directo no infiere esta propiedad a partir del nombre del método.

Para un endpoint RPC fijo, usa `http.redirect` en `createClient` o pasa
`redirect: 'error'` directamente a `HttpClient`.
Fetch rechazará entonces una redirección antes de repetir la solicitud en otra dirección.
Esto protege los cuerpos de publicación y las cabeceras de credenciales personalizadas. Con múltiples
backends, configura `http.redirect` en el backend que necesite esta política. Omitir
la opción conserva el comportamiento de redirección predeterminado de Fetch.

Los hooks de consulta de servicio reenvían la señal de cancelación de la consulta. Desmontar un componente no
cancela automáticamente una mutación: su resultado en el servidor puede haberse confirmado ya.

### Formato de transmisión HTTP {#http-wire-format}

El transporte directo de navegador envía JSON mediante POST a `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Una respuesta exitosa contiene el mismo `id`, `success: true` y `data`.
Una invocación fallida contiene `success: false` y un `error` estructurado. Titan también puede
rechazar una solicitud antes de la admisión RPC con un error de transporte HTTP. El
cliente distingue ese rechazo de una envolvente RPC exitosa. Un ID que no coincide,
una envolvente mal formada o un fallo HTTP que incluya un éxito RPC se rechazan.
Las cargas útiles de la aplicación siguen requiriendo sus propios esquemas en tiempo de ejecución; un tipo
de retorno de TypeScript no puede validar los bytes recibidos por la red.

## WebSocket {#websocket}

Usa la URL de un listener WebSocket binario de Netron. Espera a `connect()` antes de
emitir llamadas. Esta llamada aguarda el handshake de Netron. Usa el cliente directo para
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

El descubrimiento de servicios resuelve el ID de definición en la red de un servicio en el servidor
conectado. Es opcional y se activa de forma explícita. Actívalo solo para un endpoint de confianza. Como alternativa,
proporciona un mapa `serviceDefinitions` conocido. Registra una tarea iniciada por el servidor con nombre
mediante `socket.onTask(name, handler)` cuando el contrato del servicio lo requiera.
`discoverServices()` agrupa las búsquedas concurrentes con el descubrimiento automático de
`invoke()`, mientras que `clearDiscoveredDefinitions()` y las reconexiones retiran las búsquedas
pendientes (las respuestas tardías se rechazan con `ConnectionError`). Si una invocación encuentra un
error de definición obsoleta, `WebSocketClient` borra el `defId` en caché y
redescubre y reintenta automáticamente en la misma llamada **solo cuando `options.idempotent === true`**;
las llamadas no idempotentes invalidan la definición en caché y vuelven a lanzar el error.

`isConnected()` pasa a ser `true` y `'connect'` se emite solo después de que finalice el handshake
de Netron. Los listeners del socket están vinculados estrictamente a la instancia actual del socket,
de modo que se ignoran los callbacks o respuestas de tareas de un socket retirado o cerrado.

### Comportamiento de reconexión {#reconnect-behaviour}

La reconexión automática está habilitada por defecto. El intervalo base de reintento es de 1000 ms
y el límite de intentos predeterminado es `Infinity`. Los reintentos ordinarios usan espera
exponencial con variación aleatoria (jitter), con un tope de 30 segundos con la base predeterminada. Un reinicio del servidor
anunciado mediante el código de cierre 1012 recibe un retraso inicial con variación aleatoria de 1 a 3 segundos.
El evento `reconnecting` expone el retraso real. Agotar un límite finito
establece el estado en `failed` y emite `reconnect-failed`. Llamar explícitamente a `disconnect()`
detiene el bucle de reconexión.

Un socket cerrado rechaza sus invocaciones pendientes. Para una escritura interrumpida,
comprueba su resultado registrado antes de volver a enviarla. En cuanto a los eventos, el gestor
de suscripciones de React vuelve a registrar los nombres suscritos tras reconectar. Recupera los
eventos perdidos durante la interrupción usando el cursor del servicio o una instantánea reciente.

Las clases de cliente directo también se pueden importar individualmente desde
`@omnitron-dev/netron-browser/client/http` y
`@omnitron-dev/netron-browser/client/websocket`.

### Elección de líder WebSocket entre pestañas {#multi-tab-leader-election}

Para mantener un único WebSocket compartido por perfil de navegador entre varias pestañas abiertas, usa
`createLeaderElection` de `@omnitron-dev/netron-browser` (respaldado por
`createWebLocksAdapter` y `createBroadcastChannelAdapter`, o adaptadores
`ILeaderLock` / `ILeaderChannel` inyectables en pruebas; lanza
`LeaderElectionUnavailableError` cuando no están disponibles ni Web Locks ni BroadcastChannel):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Cuando la pestaña líder se cierra o llama a `dispose()`, el navegador libera el Web
Lock y promueve automáticamente a la siguiente pestaña en espera.

## Selección de transporte en React {#react-transport-selection}

Usa `transport: 'http'` para una API solo HTTP, incluida una aplicación React
detrás de una pasarela HTTP. Usa `'websocket'` para un servicio solo WebSocket.

`NetronReactClient` usa `'auto'` por defecto. Sin un objeto `window` de navegador, selecciona
HTTP. En el navegador abre primero WebSocket, espera el handshake y luego
inicializa HTTP con la misma URL configurada. Las llamadas prefieren el WebSocket
conectado y pueden usar el cliente HTTP inicializado mientras el socket está caído.
Si la conexión WebSocket inicial falla, `connect()` rechaza la promesa antes de inicializar
HTTP. Para este modo, proporciona una base HTTP(S) absoluta que sirva
tanto la actualización WebSocket como la ruta RPC HTTP. Para endpoints separados,
configura cada backend explícitamente.

## Estado de la conexión y métricas {#connection-state-and-metrics}

Los clientes directos de navegador exponen `getState()` y `getMetrics()`.
Los estados de conexión son `disconnected`, `connecting`, `connected`,
`reconnecting` y `failed`. Un componente React dentro de `NetronProvider`
puede leer `state`, `error` y `reconnect` desde `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Estos contadores pertenecen a este cliente. `avgLatency` es opcional y se mide
en milisegundos. Usa una caché de consultas o la [interfaz HTTP fluida](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
cuando las lecturas individuales requieran caché o deduplicación.

## Véase también {#see-also}

- [Clientes HTTP y WebSocket](./browser.md)
- [Autenticación y transporte de cookies](./auth.md)
- [Suscripciones en React](./react.md)
- [Enrutamiento entre múltiples backends](./multi-backend.md)
