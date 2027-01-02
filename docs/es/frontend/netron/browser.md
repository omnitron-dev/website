---
sidebar_position: 3
id: "es/frontend/netron/browser"
slug: "/es/docs/frontend/netron/browser"
title: "Cliente para navegador netron-browser"
description: "Cliente RPC de Netron optimizado para navegador — HTTP / WebSocket / multibackend."
locale: "es"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` es el **cliente RPC de navegador
agnóstico de framework** para los servicios de Titan. Ofrece transporte dual
(HTTP + WebSocket), proxies de servicio con seguridad de tipos, un
pipeline de middleware (autenticación / registro / temporización / transformación de errores / CSRF), una
interfaz HTTP fluida opcional para almacenamiento en caché / reintentos / circuit
breaking, un `AuthenticationClient` con sincronización entre pestañas y un
pool multibackend cuando te comunicas con más de un servidor Netron.

> **Funciona con cualquier frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderizadores de Electron —
> en cualquier lugar donde puedas hacer `import` de un módulo ES. No está ligado a React.
> Para hooks / proveedores / integración de caché específicos de React, consulta
> [netron-react](./react.md) — una capa **opcional** sobre
> este paquete.
>
> El **lado del servidor** vive dentro de Titan en
> `@omnitron-dev/titan/netron` (con los cuatro transportes). Empareja
> este cliente con ese servidor.

Verificado frente a `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Arquitectura {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> El almacenamiento en caché, los reintentos más completos y el circuit breaking **no** están en el
> pipeline de invocación — viven en la [interfaz HTTP
> fluida](#fluent-http-interface--caching-retry-circuit-breaking) opcional
> accesible mediante `peer.queryFluentInterface(...)`.

## Inicio rápido {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## Opciones del cliente {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## Transportes {#transports}

`createClient` selecciona HTTP por defecto. Elige `'websocket'` para un
listener binario de Netron. Proporciona una URL base absoluta en ambos casos.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

El cliente HTTP directo reintenta un fallo de red únicamente cuando el cliente habilita
los reintentos y esa llamada declara `idempotent: true`. La cancelación y el vencimiento del plazo
finalizan la invocación. Cuando el servidor responde con HTTP `429` o `503`, `HttpClient` acepta
rechazos de puerta de enlace no correlacionados (`{ success: false, error: { code, message, details? } }`
sin `id`/`data`/`result`), analiza encabezados `Retry-After` numéricos o en formato de fecha RFC-UTC
y adjunta `retryAfterMs?: number` al `HttpRefusalError` lanzado
(sin definir cuando `Retry-After` está ausente o malformado); las envolventes RPC mixtas (por
ejemplo, el formato plano `error: true` de Titan combinado con `id`, `success`, `data` o
`result`) se rechazan con `InvalidResponseError`. Tanto `HttpClient` como
`WebSocketClient` capturan la revisión de sesión actual de `AuthenticationClient`
antes de `PRE_REQUEST` y abortan con `DOMException('Session changed', 'AbortError')`
si la sesión cambia antes de la transmisión. Una reconexión WebSocket abre una nueva
conexión; las llamadas que sigan pendientes en el socket cerrado se rechazan.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulta [Transportes](./transports.md) para ver el formato de transmisión, el handshake, los eventos de reconexión
y las políticas de reintentos. Para el almacenamiento en caché y la deduplicación por lectura, consulta la
[interfaz HTTP fluida](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxies de servicio — RPC tipado {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

El proxy es un `Proxy` que resuelve cualquier acceso a una propiedad en una
llamada RPC `invoke(...)` que devuelve una `Promise` contra el servicio nombrado
(no devuelve un `AsyncIterable` — para suscripciones enviadas por el servidor sobre
WebSocket, usa `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer` o `useSubscription` de `@omnitron-dev/netron-react`). No se requiere
generación de código — tu `.d.ts` compartido es suficiente.

Para evitar repetir nombres de servicio en cadenas y genéricos entre el servidor y el cliente,
pasa un `ServiceDescriptor.of<T>(name, version?)` compartido de
`@omnitron-dev/netron-protocol` directamente a `client.service(desc)` o
`client.invoke(desc, method, args)`:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### Descriptor de servicio {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Útil para construir interfaces de usuario genéricas que inspeccionan un servicio en
tiempo de ejecución.

## Pipeline de middleware {#middleware-pipeline}

El middleware se ejecuta alrededor de cada invocación. Tres etapas:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Cada middleware tiene una `priority` — el valor menor se ejecuta primero dentro de su
etapa.

### Middleware integrado {#built-in-middleware}

Todo el middleware integrado consiste en **funciones de fábrica** (`create*`):

| Middleware | Etapa | Propósito |
| ---------- | ----- | --------- |
| `createAuthMiddleware` | pre | Adjunta `Authorization: Bearer ...` desde un proveedor de tokens |
| `createLoggingMiddleware` | pre + post + error | Registro estructurado de solicitudes/respuestas |
| `createTimingMiddleware` | pre + post | Métricas de duración por llamada |
| `createErrorTransformMiddleware` | error | Normaliza los errores de transporte en una forma coherente |
| `createCsrfMiddleware` | pre | Adjunta el encabezado CSRF de doble envío (modo cookie) |

> **No** existe middleware de reintentos, caché ni circuit breaker.
> El reintento es una opción de `HttpClient`; el almacenamiento en caché y el circuit breaking
> viven en la [interfaz HTTP
> fluida](#fluent-http-interface--caching-retry-circuit-breaking).
> Consulta [Middleware → Lo que no es middleware](./middleware.md#not-middleware).

> `createClient(...)` devuelve `NetronClient`, que **no** expone `.use()`.
> Registra el middleware directamente en `HttpClient` o `WebSocketClient`.

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middleware personalizado {#custom-middleware}

Un middleware es una función simple `(ctx, next) => Promise<void>`;
regístrala con `http.use(fn, config?, stage?)` (o `ws.use(...)`):

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Consulta [Middleware](./middleware.md) para ver la estructura completa del contexto,
las etapas y las reglas de registro.

## Interfaz HTTP fluida — caché, reintentos y circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Para las llamadas con transporte HTTP puedes optar por una **interfaz fluida**
que añade almacenamiento en caché, reintentos, deduplicación, tiempo de espera y
más por llamada — sin tocar el pipeline de middleware. Se accede a ella
a través de `queryFluentInterface<T>(...)` del peer HTTP (solo transporte HTTP;
no disponible sobre WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Cada método encadenable (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
devuelve un `ConfigurableProxy`; llama al método del servicio directamente en
el proxy devuelto para ejecutarlo (**no** añadas `.api` después de
encadenar — `.api` solo existe en `FluentInterface` para
llamadas sin configurar; en TypeScript estricto, restringe el tipo del proxy configurado
o usa `QueryBuilder`). La configuración se aplica a esa única
llamada.

> Las primitivas fluidas (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) se reexportan desde la raíz del paquete
> y se comparten con `@omnitron-dev/netron-http-core`.

### Almacenamiento en caché {#caching}

El almacenamiento en caché lo proporciona el `HttpCacheManager` de la interfaz fluida,
no un middleware. Configúralo por llamada con `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Se puede adjuntar un `HttpCacheManager` compartido al peer para que cada
interfaz fluida que cree use la misma caché y estadísticas — y para que
puedas invalidar por **etiqueta** (la forma de arreglo de `invalidate()`
coincide con etiquetas, no con claves):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Nota:** `NetronClientOptions.http` (`createClient`) no tiene opciones integradas
> de caché (solo `{ redirect?, retry?, maxRetries? }`); únicamente `HttpBackendOptions` multibackend
> conserva campos heredados inertes `caching`/`cacheTTL`/`batching`.
> Usa la interfaz fluida (`HttpCacheManager`) o la caché de consultas de `netron-react`
> (consulta [Almacenamiento en caché](./caching.md)) para almacenar respuestas en caché.

`LRUCache` (de `@omnitron-dev/netron-browser/utils`) es una
utilidad de caché acotada de propósito general — no un middleware
de caché de solicitudes.

### Reintentos y circuit breaking {#retry--circuit-breaking}

El método fluido `.retry(...)` recibe un `RetryOptions` (`shouldRetry` por defecto
requiere `idempotent: true` para HTTP `429` así como `408`, `5xx`, reinicios y
tiempos de espera agotados; solo los fallos previos a la conexión como `ECONNREFUSED`/`ENOTFOUND` se reintentan
sin `idempotent: true`, y `TitanError.responseStatus` tiene prioridad
sobre los códigos decodificados). `RetryManager` respeta las ventanas de servidor `retryAfterMs` /
`details.retryAfter` (fallando de inmediato si la espera requerida supera
`maxDelay` o `2_147_483_647` ms), usa una ventana deslizante de marcas de tiempo con una
única sonda half-open para el circuit breaking y aísla las excepciones de observadores
de modo que los errores de listeners nunca vuelvan a ejecutar una llamada confirmada:

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .findById('u_42');
```

El circuit breaking se configura en un `RetryManager` mediante
`CircuitBreakerOptions` y se adjunta al peer:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

Cuando el circuit breaker está abierto, las llamadas fallan rápido con un `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, mensaje
`"Circuit breaker is open"`) hasta que transcurra el tiempo de enfriamiento; después del
enfriamiento el circuit breaker pasa a `half-open` y se cierra tras
`successThreshold` éxitos consecutivos de la sonda (por defecto `3`). No existe
una clase `CircuitOpenError` — comprueba `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autenticación {#authentication}

La clase real es **`AuthenticationClient`** (de
`@omnitron-dev/netron-browser`) — no existe `AuthManager`.
Construye una, adjúntala al cliente de transporte y luego contrólala
con `setAuth()` / `clearAuth()` / `logout()`:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

Características de `AuthenticationClient`:

- **Almacenamiento de tokens** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (por defecto) / `NoopTokenStorage` (modo
  cookie).
- **Actualización automática y aislamiento de sesión** — programa una actualización antes del vencimiento mediante
  `refreshConfig`; `refreshToken()` agrupa llamadas por token de actualización y aborta
  las actualizaciones reemplazadas cuando cambia la sesión (`getSessionRevision()`).
- **Observación de alcance** — `watchAuthScope(auth, onChange)` notifica a los propietarios de caché
  cuando cambian la identidad efectiva o los permisos, ignorando las actualizaciones rutinarias
  del mismo alcance.
- **Sincronización entre pestañas** — el inicio / cierre de sesión en una pestaña se propaga
  a todas las pestañas abiertas (mediante el evento `storage`).
- **Tiempo de espera por inactividad** — ejecuta `clearAuth()` automáticamente tras N ms sin
  actividad (`inactivityConfig`).
- **Eventos** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lee el token actual con `auth.getToken()` (síncrono,
`string | undefined`) y comprueba el estado con
`auth.isAuthenticated()`. Para ver la referencia completa — backends de almacenamiento,
transportes de tokens, modo cookie — consulta
[Autenticación](./auth.md).

## Cliente multibackend {#multi-backend-client}

Cuando la aplicación se comunica con múltiples servidores Netron — por ejemplo, uno para
identidad, otro para medios y otro para analítica — envuelve cada uno en un
`BackendClient` y agrúpalos en un pool:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

Un patrón de cadena coincide por prefijo, no como un glob; una `RegExp`
cubre cualquier otro caso. Una llamada que no coincide con ninguna regla va a
`defaultBackend` en lugar de lanzar un error. `MultiBackendClient` y `BackendPool`
también exponen `getQueryScopeRevision()` y `onQueryScopeChange(listener)` — observan
automáticamente las instancias de `AuthenticationClient` configuradas mediante
`watchAuthScope` e incrementan la revisión cuando los backends se actualizan o
eliminan. Para pausar las nuevas llamadas a un backend nombrado mientras se permite que terminen las llamadas en curso
(sin redirigir nunca a otro backend), establece `draining: true` en su configuración
o llama a `client.setBackendDraining(name, true)` e inspecciona
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
las nuevas llamadas (incluidos los proxies de servicio retenidos) se rechazan de inmediato con `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) y detienen los reintentos de autenticación/red HTTP.

### Comprobaciones de estado {#health-checks}

`enableHealthChecks` (desactivado por defecto) y `healthCheckInterval`
(30s) hacen que el pool sondee sus backends. Nada redirige el tráfico fuera
de un backend no saludable — no hay mapa de conmutación por error ni política
`onUnhealthy`; una llamada a un backend caído falla como
cualquier otra llamada.

→ [Multibackend](./multi-backend.md) para ver el enrutamiento, la autenticación por backend
y el proveedor de React.

## Errores {#errors}

La estructura de los errores depende de la capa de transporte que utilices:

- **`HttpClient` predeterminado** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` y `MultiBackendClient` por HTTP) lanza un `Error` plano tipado como la interfaz `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, exportada únicamente como tipo — no como clase en tiempo de ejecución) para rechazos del servidor, y un `Error` plano con `code: 'TIMEOUT'` o `code: 'NETWORK_ERROR'` para tiempos de espera agotados del cliente y fallos de red. Sobre HTTP RPC, `code` es una cadena con el estado HTTP (`'404'`, `'401'`) o un `details.errorCode` de negocio.
- **`WebSocketClient` binario** y los componentes fluidos de más bajo nivel **`HttpRemotePeer` / `HttpConnection`** reconstruyen instancias de `TitanError` (con `ErrorCode` numérico) y lanzan `NetworkError` / `TimeoutError`.

Usa `errorStatus(e)` de `@omnitron-dev/netron-browser/middleware` (o comprueba `(e as HttpRefusalError).status` junto con `e instanceof TitanError`) para que el código funcione en ambos transportes, HTTP y WebSocket:

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Consulta [Manejo de errores](./errors.md) y [Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx)
para ver la referencia completa de códigos.

## Subrutas {#subpaths}

| Subruta | Contenido |
| ------- | --------- |
| `@omnitron-dev/netron-browser` | Todo, incluido `AuthenticationClient`, almacenamiento de tokens + asistentes de transporte, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` para la gestión agrupada del ciclo de vida y reconexión de WebSocket), `LeaderStatus` y `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Solo `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Solo `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Solo `BackendClient` (carga dinámicamente solo el transporte configurado en la primera llamada a `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (carga solo los transportes necesarios bajo demanda) |
| `@omnitron-dev/netron-browser/middleware` | Todo el middleware integrado |
| `@omnitron-dev/netron-browser/packet` | Asistentes de formato de transmisión (rara vez se usan directamente) |
| `@omnitron-dev/netron-browser/errors` | Réplica de la jerarquía de `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Análisis de URL, normalización de cabeceras, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Todos los tipos públicos (incluido `BackendAdmission`) |

No existe ninguna subruta `/core`, `/core-tasks`, `/transport` ni `/routing` — esas
filas describían una estructura que el paquete no tiene, y una importación que siga cualquiera
de ellas fallará al resolverse. Lo que nombraban se encuentra en la raíz o bajo `/client`.
De igual modo, `AuthenticationClient` está en la raíz, no bajo una subruta `/auth`.

## Características de rendimiento {#performance-characteristics}

| Operación | Costo |
| --------- | ----- |
| HTTP RPC en LAN | 0.5–2 ms |
| WebSocket RPC tras conectar | 0.1–0.5 ms |
| Reconexión de WS en frío | 100 ms – 1 s (depende del backoff) |
| Llamada en caché (acierto de LRU) | ~0.01 ms (sin red) |
| Sobrecarga de middleware por llamada | ~0.05 ms por middleware registrado |
| Acceso a través de proxy | ~0.01 ms por lectura de propiedad |

Paquete: ~20–30 kB comprimido con gzip para la importación raíz. Las importaciones de subrutas
pueden incluir únicamente el transporte que uses (solo HTTP: ~12 kB).

## Ejemplos {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` demuestra
el consumo de `ReadableStream` binario por WebSocket; consulta [Transportes](./transports.md),
[Autenticación](./auth.md), [Multi-backend](./multi-backend.md) y
[Middleware](./middleware.md) para recetas de HTTP, autenticación y enrutamiento.

## Buenas prácticas {#best-practices}

- **Usa proxies de servicio, no `invoke` sin procesar.** Los tipos fluyen automáticamente;
  las refactorizaciones se mantienen seguras.
- **Un cliente por backend.** No lo recrees en cada renderizado —
  trata el cliente como un singleton de larga duración.
- **Configura `AuthenticationClient` una sola vez.** La sincronización entre pestañas requiere una
  única instancia para compartir el estado mediante el evento `storage`.
- **Almacena en caché lecturas idempotentes, no escrituras.** Las mutaciones deben
  invalidar por etiqueta, no almacenarse en caché.
- **Disyuntor (circuit breaker) antes de reintentar.** Un `RetryManager` configurado
  con `circuitBreaker` comprueba el disyuntor antes de cada intento,
  de modo que un disyuntor abierto evita que el bucle de reintentos sature un
  backend caído.
- **Establece `timeout` explícitamente.** `HttpClient` usa un `timeout` predeterminado
  de `30_000` ms y rechaza con un `Error` plano
  (`code: 'TIMEOUT'`) o `HttpRefusalError` ante rechazos de transporte
  (`WebSocketClient` y `HttpRemotePeer` reconstruyen
  `TitanError` / `TimeoutError`); ajusta los tiempos de espera por endpoint para
  una experiencia de usuario predecible en el cliente.
- **Reconexión acotada.** `maxReconnectAttempts` evita que las pestañas
  intenten conectarse indefinidamente tras una interrupción permanente.

## Antipatrones {#anti-patterns}

- **Almacenar tokens en cookies + localStorage.** Elige uno. Los contextos
  entre sitios funcionan mejor con cookies HttpOnly; las aplicaciones en el mismo sitio
  funcionan mejor con localStorage + `AuthenticationClient`.
- **Un cliente nuevo por cada llamada.** Anula el almacenamiento en caché, rompe la reconexión de WS y
  desperdicia conexiones.
- **Capturar `Error` de forma genérica.** Perder los códigos tipados o los estados HTTP
  oculta fallos accionables; comprueba `instanceof TitanError`
  (y `errorStatus(e)` / `HttpRefusalError` al llamar a
  `HttpClient` directamente).
- **Apilar la opción `retry` de `HttpClient` con el método fluido
  `.retry(...)`.** Los reintentos dobles amplifican la carga de fallos; elige una sola
  capa.
- **`maxReconnectAttempts: Infinity`.** Un servidor realmente caído
  mantiene conexiones abiertas desde cada pestaña para siempre.

## Véase también {#see-also}

- [netron-react](./react.md) — Hooks de React construidos sobre este cliente
- [Titan / Netron](../../titan/netron.md) — lado del servidor
- [Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx) — errores tipados
- [Prism](../prism/index.md) — componentes de UI que se integran con este cliente
