---
sidebar_position: 4
id: "es/frontend/netron/transports"
slug: "/es/docs/frontend/netron/transports"
title: "Transportes"
description: "Elige un transporte de Netron, acota la duración de una llamada y observa la recuperación de la conexión."
locale: "es"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Transportes {#transports}

Elige el transporte que expone el servicio en la URL a la que llamas. Una
pasarela puede servir RPC por HTTP en una ruta y actualizaciones a WebSocket en
otra.

| Cliente | Úsalo para | Selección de transporte |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independiente del framework hacia un solo backend | `http` por defecto, o `websocket` explícito |
| `HttpClient` | RPC por HTTP con autenticación o middleware personalizado | HTTP |
| `WebSocketClient` | RPC binario, tareas iniciadas por el servidor y eventos de reconexión | WebSocket |
| `createMultiBackendClient` | Varios backends con endpoints y políticas independientes | Configura `http` o `websocket` por backend |
| `NetronReactClient` | Consultas, mutaciones y suscripciones a eventos en React | `http`, `websocket` o `auto` específico de React |

## HTTP {#http}

Proporciona una URL base absoluta. El cliente de navegador añade
`/netron/invoke` y envía una petición POST con JSON. El método `connect()` de
HTTP inicializa el cliente de forma local. Para comprobar si un servicio es
accesible, invoca una consulta permitida, o bien la sonda de preparación del
servicio.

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

`signal` es estado de control local y nunca forma parte del payload
transmitido. La cancelación rechaza la promesa con `signal.reason`. El plazo
límite cubre los intentos de transporte, el retroceso (backoff), la
decodificación del cuerpo de la respuesta y el middleware de respuesta. Una
respuesta cuyas cabeceras llegan antes del plazo límite aún puede agotar el
tiempo de espera mientras se lee su cuerpo. La cancelación y el vencimiento del
plazo no activan reintentos de red ni la renovación de la autenticación.
Cancelar desde quien realiza la llamada no revierte una operación ya aceptada
por el servidor.

Los reintentos de red requieren **ambas** opciones: `http.retry: true` en el
cliente e `idempotent: true` en la invocación. La segunda opción es una
afirmación de quien realiza la llamada sobre la operación, no una clave de
idempotencia ni una garantía de deduplicación en el servidor. No la establezcas
para una escritura simplemente porque una conexión fallida no devolvió
respuesta. Utiliza un identificador de operación de dominio con semántica de
repetición en el servidor cuando una escritura deba reintentarse. El cliente
HTTP directo no infiere esta propiedad a partir del nombre del método.

Para un endpoint RPC fijo, utiliza `http.redirect` en `createClient` o pasa
`redirect: 'error'` directamente a `HttpClient`. De ese modo, Fetch rechaza
cualquier redirección antes de repetir la petición en otra dirección. Esto
protege los cuerpos de publicación y las cabeceras de credenciales
personalizadas. Cuando haya varios backends, establece `http.redirect` en el
backend que necesite esta política. Omitir la opción conserva el comportamiento
de redirección predeterminado de Fetch.

Los hooks de consulta del servicio reenvían la señal de cancelación de la
consulta. Desmontar un componente no cancela automáticamente una mutación: es
posible que su resultado en el servidor ya se haya confirmado.

### Formato de transmisión HTTP {#http-wire-format}

El transporte directo de navegador envía JSON mediante POST a `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Una respuesta correcta contiene el mismo `id`, `success: true` y `data`. Una
invocación fallida contiene `success: false` y un objeto `error` estructurado.
Titan también puede rechazar una petición antes de su admisión RPC con un error
de transporte HTTP. El cliente distingue ese rechazo de un sobre RPC exitoso.
Si el ID no coincide, el sobre está mal formado o un fallo HTTP incluye un
éxito RPC, la respuesta se rechaza. Los payloads de la aplicación siguen
requiriendo sus propios esquemas en tiempo de ejecución; un tipo de retorno de
TypeScript no puede validar los bytes recibidos a través de la red.

## WebSocket {#websocket}

Usa la URL de un listener WebSocket binario de Netron. Espera con `await` a que
termine `connect()` antes de emitir llamadas, ya que aguarda la negociación
inicial (handshake) de Netron. Utiliza el cliente directo para eventos de
conexión, descubrimiento de servicios o controladores de tareas iniciadas por el
servidor.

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

El descubrimiento de servicios resuelve el identificador de definición en la red
de un servicio en el servidor conectado. Es opcional y debe habilitarse
explícitamente. Actívalo únicamente para endpoints de confianza. Como
alternativa, proporciona un mapa `serviceDefinitions` conocido. Registra una
tarea con nombre iniciada por el servidor mediante
`socket.onTask(name, handler)` cuando el contrato del servicio lo requiera.

### Comportamiento de reconexión {#reconnect-behaviour}

La reconexión automática está habilitada por defecto. El intervalo base de
reintento es de 1000 ms y el límite predeterminado de intentos es `Infinity`.
Los reintentos ordinarios aplican retroceso exponencial con variación aleatoria
(jitter), con un tope de 30 segundos usando la base predeterminada. Un reinicio
del servidor anunciado mediante el código de cierre 1012 recibe un retardo
inicial con jitter de entre 1 y 3 segundos. El evento `reconnecting` expone el
retardo real. Agotar un límite finito cambia el estado a `failed` y emite
`reconnect-failed`. Una llamada explícita a `disconnect()` finaliza el bucle de
reconexión.

Un socket cerrado rechaza sus invocaciones pendientes. Ante una escritura
interrumpida, comprueba su resultado registrado antes de volver a enviarla. En
el caso de los eventos, el gestor de suscripciones de React vuelve a registrar
los nombres suscritos tras reconectar. Recupera los eventos perdidos durante la
interrupción mediante el cursor del servicio o una instantánea reciente.

Las clases directas de cliente también pueden importarse de forma individual
desde `@omnitron-dev/netron-browser/client/http` y
`@omnitron-dev/netron-browser/client/websocket`.

### Elección de líder WebSocket entre pestañas {#multi-tab-leader-election}

Para mantener un único WebSocket compartido por perfil de navegador entre varias
pestañas abiertas, utiliza `createLeaderElection` de
`@omnitron-dev/netron-browser` (respaldado por `createWebLocksAdapter` y
`createBroadcastChannelAdapter`, o por adaptadores inyectables `ILeaderLock` /
`ILeaderChannel` en pruebas; lanza `LeaderElectionUnavailableError` cuando no
están disponibles ni Web Locks ni BroadcastChannel):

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

Cuando la pestaña líder se cierra o llama a `dispose()`, el navegador libera el
Web Lock y promueve automáticamente a la siguiente pestaña en espera.

## Selección de transporte en React {#react-transport-selection}

Usa `transport: 'http'` para una API solo HTTP, incluida una aplicación React
detrás de una pasarela HTTP. Usa `'websocket'` para un servicio solo WebSocket.

`NetronReactClient` usa `'auto'` por defecto. Sin un objeto `window` de
navegador, selecciona HTTP. En el navegador abre primero WebSocket, espera a la
negociación inicial (handshake) y después inicializa HTTP con la misma URL
configurada. Las llamadas prefieren el WebSocket conectado y pueden usar el
cliente HTTP inicializado mientras el socket esté caído. Si la conexión
WebSocket inicial falla, `connect()` rechaza la promesa antes de inicializar
HTTP. Para este modo, proporciona una base HTTP(S) absoluta que sirva tanto la
actualización a WebSocket como la ruta RPC por HTTP. Para endpoints
independientes, configura cada backend de forma explícita.

## Estado de la conexión y métricas {#connection-state-and-metrics}

Los clientes directos de navegador exponen `getState()` y `getMetrics()`. Los
estados de conexión son `disconnected`, `connecting`, `connected`,
`reconnecting` y `failed`. Un componente de React dentro de `NetronProvider`
puede leer `state`, `error` y `reconnect` mediante `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Estos contadores pertenecen a este cliente. `avgLatency` es opcional y se mide
en milisegundos. Usa una caché de consultas o la [interfaz HTTP fluida](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
cuando las lecturas individuales requieran almacenamiento en caché o
deduplicación.

## Véase también {#see-also}

- [Clientes HTTP y WebSocket](./browser.md)
- [Autenticación y transporte de cookies](./auth.md)
- [Suscripciones de React](./react.md)
- [Enrutamiento multibackend](./multi-backend.md)
