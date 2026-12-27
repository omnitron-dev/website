---
sidebar_position: 4
id: "es/frontend/netron/transports"
slug: "/es/docs/frontend/netron/transports"
title: "Transportes"
description: "Elige un transporte de Netron, acota el tiempo de vida de una llamada y observa la recuperación de la conexión."
locale: "es"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Transportes {#transports}

Elige el transporte que el servicio expone en la URL a la que llamas. Una
pasarela puede servir RPC por HTTP en una ruta y actualizaciones a WebSocket
en otra.

| Cliente | Úsalo para | Selección de transporte |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independiente del framework hacia un único backend | `http` por defecto, o `websocket` de forma explícita |
| `HttpClient` | RPC por HTTP con autenticación o middleware personalizado | HTTP |
| `WebSocketClient` | RPC binario, tareas iniciadas por el servidor y eventos de reconexión | WebSocket |
| `createMultiBackendClient` | Varios backends con endpoints y políticas independientes | Configura `http` o `websocket` por backend |
| `NetronReactClient` | Consultas, mutaciones y suscripciones a eventos en React | `http`, `websocket` o `auto` (específico de React) |

## HTTP {#http}

Proporciona una URL base absoluta. El cliente de navegador añade `/netron/invoke` y
envía un POST en JSON. En HTTP, `connect()` inicializa el cliente de forma local.
Para verificar si un servicio es alcanzable, invoca una operación permitida de solo
consulta o la sonda de preparación.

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

### Tiempo de vida y repetición de la invocación {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` es un estado de control local y nunca forma parte de la carga útil
transmitida por la red. La cancelación rechaza la promesa con `signal.reason`.
El plazo límite abarca los intentos de transporte, la espera entre reintentos
(backoff), la decodificación del cuerpo de la respuesta y el middleware de
respuesta. Una respuesta cuyos encabezados llegan antes del plazo límite aún
puede agotar el tiempo de espera mientras se lee su cuerpo. Ni la cancelación
ni el vencimiento del plazo activan reintentos de red ni la renovación de
autenticación. Abortar la llamada en el cliente no revierte una operación ya
aceptada por el servidor.

Los reintentos de red requieren **tanto** `http.retry: true` en el cliente
como `idempotent: true` en la invocación. La segunda opción es una afirmación
del llamador sobre la operación, no una clave de idempotencia ni una garantía
de deduplicación en el servidor. No la actives para una escritura solo porque
una conexión fallida no devolvió respuesta. Usa un identificador de operación
de dominio con semántica de repetición en el servidor cuando una escritura deba
reintentarse. El cliente HTTP directo no infiere esta propiedad a partir del
nombre del método.

Para un endpoint RPC fijo, usa `http.redirect` en `createClient` o pasa
`redirect: 'error'` directamente a `HttpClient`. De este modo, Fetch rechaza
una redirección antes de repetir la solicitud en otra dirección. Esto protege
los cuerpos de publicación y los encabezados de credenciales personalizados.
Con múltiples backends, configura `http.redirect` en el backend que necesite
esta política. Si omites la opción, se conserva el comportamiento de
redirección predeterminado de Fetch.

Los hooks de consulta de servicio reenvían la señal de cancelación de la
consulta. El desmontaje de un componente no cancela automáticamente una
mutación: su resultado en el servidor puede haber quedado ya confirmado.

### Formato de transmisión HTTP {#http-wire-format}

El transporte directo de navegador envía JSON mediante POST a `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Una respuesta exitosa contiene el mismo `id`, `success: true` y `data`. Una
invocación fallida contiene `success: false` y un `error` estructurado. Titan
también puede rechazar una solicitud antes de la admisión RPC con un error de
transporte HTTP. El cliente distingue ese rechazo de una envoltura RPC exitosa.
Se rechaza cualquier ID que no coincida, una envoltura mal formada o un fallo
HTTP que incluya un resultado RPC exitoso. Las cargas útiles de la aplicación
siguen requiriendo sus propios esquemas en tiempo de ejecución; un tipo de
retorno de TypeScript no puede validar los bytes recibidos por la red.

## WebSocket {#websocket}

Usa la URL de un listener WebSocket binario de Netron. Espera la finalización de
`connect()` antes de realizar llamadas. Este método aguarda el saludo inicial
(handshake) de Netron. Usa el cliente directo para eventos de conexión,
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

El descubrimiento de servicios resuelve el ID de definición en red de un
servicio en el servidor conectado. Es opcional (opt-in). Habilítalo solo para
un endpoint de confianza. Como alternativa, proporciona un mapa
`serviceDefinitions` conocido. Registra una tarea con nombre iniciada por el
servidor mediante `socket.onTask(name, handler)` cuando el contrato del
servicio lo requiera.

### Comportamiento de reconexión {#reconnect-behaviour}

La reconexión automática está habilitada por defecto. El intervalo base de
reintento es de 1000 ms y el límite predeterminado de intentos es `Infinity`.
Los reintentos normales usan retroceso exponencial con variación aleatoria
(jitter), con un máximo de 30 segundos usando la base predeterminada. Un
reinicio del servidor anunciado con el código de cierre 1012 recibe un retardo
inicial aleatorio de entre 1 y 3 segundos. El evento `reconnecting` expone el
retardo real. Agotar un límite finito cambia el estado a `failed` y emite
`reconnect-failed`. Una llamada explícita a `disconnect()` finaliza el bucle de
reconexión.

Un socket cerrado rechaza sus invocaciones pendientes. Para una escritura
interrumpida, verifica su resultado registrado antes de volver a enviarla. En
el caso de los eventos, el gestor de suscripciones de React vuelve a registrar
los nombres suscritos tras la reconexión. Recupera los eventos perdidos durante
la interrupción mediante el cursor del servicio o una nueva instantánea.

## Selección de transporte en React {#react-transport-selection}

Usa `transport: 'http'` para una API solo HTTP, incluida una aplicación React
detrás de una pasarela HTTP. Usa `'websocket'` para un servicio solo WebSocket.

`NetronReactClient` usa `'auto'` por defecto. Sin un objeto `window` de
navegador, selecciona HTTP. En el navegador abre primero WebSocket, espera el
saludo inicial (handshake) y después inicializa HTTP con la misma URL
configurada. Las llamadas prefieren el WebSocket conectado y pueden usar el
cliente HTTP inicializado mientras el socket está caído. Si la conexión
WebSocket inicial falla, `connect()` rechaza la promesa antes de inicializar
HTTP. Para este modo, proporciona una URL base HTTP(S) absoluta que sirva tanto
la actualización a WebSocket como la ruta HTTP RPC. Para endpoints separados,
configura cada backend de forma explícita.

## Estado de conexión y métricas {#connection-state-and-metrics}

Los clientes directos de navegador exponen `getState()` y `getMetrics()`. Los
estados de conexión son `disconnected`, `connecting`, `connected`,
`reconnecting` y `failed`. Un componente de React dentro de `NetronProvider`
puede obtener `state`, `error` y `reconnect` desde `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Estos contadores pertenecen a este cliente. `avgLatency` es opcional y se mide
en milisegundos. Usa una caché de consultas o la [interfaz fluida de HTTP](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
cuando las consultas individuales requieran almacenamiento en caché o deduplicación.

## Véase también {#see-also}

- [Clientes HTTP y WebSocket](./browser.md)
- [Autenticación y transporte de cookies](./auth.md)
- [Suscripciones en React](./react.md)
- [Enrutamiento multibackend](./multi-backend.md)
