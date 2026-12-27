---
sidebar_position: 3
id: "es/frontend/netron/browser"
slug: "/es/docs/frontend/netron/browser"
title: "Cliente netron-browser"
description: "Cliente RPC de Netron optimizado para el navegador: HTTP, WebSocket y multi-backend."
locale: "es"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` es el **cliente RPC para navegador independiente del framework** para servicios de Titan. Ofrece transporte dual (HTTP + WebSocket), proxies de servicio con seguridad de tipos, un pipeline de middleware (autenticación / registro / medición de tiempos / transformación de errores / CSRF), una interfaz fluida HTTP opcional para caché / reintentos / circuit breaking, un `AuthenticationClient` con sincronización entre pestañas y un pool multi-backend cuando se comunica con más de un servidor Netron.

> **Funciona con cualquier frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderers de Electron:
> en cualquier lugar donde puedas hacer `import` de un módulo ES. No está ligado a React.
> Para hooks, proveedores o integración de caché específicos de React, consulta
> [netron-react](./react.md), una capa **opcional** sobre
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

> La caché, los reintentos avanzados y el circuit breaking **no** están en el
> pipeline de invocación: viven en la [interfaz fluida HTTP](#fluent-http-interface--caching-retry-circuit-breaking)
> opcional a la que se accede mediante `peer.queryFluentInterface(...)`.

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

`createClient` selecciona HTTP de forma predeterminada. Elige `'websocket'` para un
listener binario de Netron. Proporciona una URL base absoluta en cualquier caso.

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
los reintentos y la llamada declara `idempotent: true`. La cancelación y el vencimiento
del plazo finalizan la invocación. Una reconexión de WebSocket abre una nueva conexión;
las llamadas que aún estén pendientes en el socket cerrado se rechazan.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulta [Transportes](./transports.md) para ver el formato de cable, el handshake, los eventos
de reconexión y las políticas de reintento. Para caché por lectura y deduplicación, consulta la
[interfaz fluida HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxies de servicio — RPC tipado {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

El proxy es un `Proxy` que resuelve cualquier acceso a propiedad en una
llamada RPC contra el servicio indicado. No se requiere generación de código:
tu archivo `.d.ts` compartido es suficiente.

### Descriptor de servicio {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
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

Cada middleware tiene una `priority`: los valores más bajos se ejecutan primero dentro de su
etapa.

### Middleware integrado {#built-in-middleware}

Todo el middleware integrado son **funciones fábrica** (`create*`):

| Middleware | Etapa | Propósito |
| ---------- | ----- | --------- |
| `createAuthMiddleware` | pre | Adjuntar `Authorization: Bearer ...` desde un proveedor de tokens |
| `createLoggingMiddleware` | pre + post + error | Registro estructurado de peticiones y respuestas |
| `createTimingMiddleware` | pre + post | Métricas de duración por llamada |
| `createErrorTransformMiddleware` | error | Normalizar los errores de transporte en una estructura consistente |
| `createCsrfMiddleware` | pre | Adjuntar la cabecera CSRF de doble envío (modo cookie) |

> **No** existe middleware de reintentos, caché ni circuit breaker.
> El reintento es una opción de `HttpClient`; la caché y el circuit breaker
> viven en la [interfaz fluida
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Consulta [Middleware → Qué no es middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middleware personalizado {#custom-middleware}

Un middleware es una función simple `(ctx, next) => Promise<void>`;
regístrala con `client.use(fn, config?, stage?)`:

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

Consulta [Middleware](./middleware.md) para ver la estructura completa del contexto,
las etapas y las reglas de registro.

## Interfaz fluida HTTP — caché, reintentos, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Para llamadas sobre transporte HTTP puedes optar por una **interfaz fluida**
que añade caché por llamada, reintentos, deduplicación, tiempo de espera y
más, sin tocar el pipeline de middleware. Se accede a ella
mediante `queryFluentInterface<T>(...)` del peer HTTP (solo transporte
HTTP; no disponible sobre WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

Cada método encadenable (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
devuelve un proxy configurable; accede al método mediante `.api`
(o llámalo directamente en el proxy) para ejecutarlo. La configuración
se aplica únicamente a esa llamada.

> Las primitivas fluidas (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) se reexportan desde la raíz del paquete
> y se comparten con `@omnitron-dev/netron-http-core`.

### Caché {#caching}

La caché la proporciona `HttpCacheManager` de la interfaz fluida,
no un middleware. Configúrala por llamada con `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

Se puede adjuntar un `HttpCacheManager` compartido al peer para que cada
interfaz fluida que cree use la misma caché y estadísticas, y para que
puedas invalidar por **etiqueta** (la forma de arreglo de `invalidate()`
coincide con etiquetas, no con claves):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Nota:** Las opciones `http.caching` / `http.cacheTTL` de `createClient`
> actualmente son inertes: el `HttpClient` básico no almacena en
> caché. Usa la interfaz fluida (o la caché de consultas de netron-react;
> consulta [Caché](./caching.md)) para el almacenamiento en caché de respuestas.

`LRUCache` (de `@omnitron-dev/netron-browser/utils`) es una utilidad
de caché acotada de propósito general, no un middleware de caché
de peticiones.

### Reintentos y circuit breaking {#retry--circuit-breaking}

El método fluido `.retry(...)` recibe un `RetryOptions`:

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
  .api.findById('u_42');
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

Cuando el disyuntor está abierto, las llamadas fallan rápido con un `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, mensaje
`"Circuit breaker is open"`) hasta que transcurra el tiempo de enfriamiento; después
del enfriamiento se ejecuta una sonda y, si tiene éxito, cierra el disyuntor. No
existe una clase `CircuitOpenError`: comprueba `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autenticación {#authentication}

La clase real es **`AuthenticationClient`** (de
`@omnitron-dev/netron-browser`); no existe `AuthManager`.
Instancia una, adjúntala al cliente de transporte y luego contrólala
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
  / `MemoryTokenStorage` (predeterminado) / `NoopTokenStorage` (modo
  cookie).
- **Renovación automática** — programa una renovación antes del vencimiento mediante
  `refreshConfig`; `refreshToken()` agrupa las llamadas concurrentes.
- **Sincronización entre pestañas** — iniciar o cerrar sesión en una pestaña se propaga
  a todas las pestañas abiertas (mediante el evento `storage`).
- **Tiempo de espera por inactividad** — ejecuta `clearAuth()` automáticamente tras N ms sin
  actividad (`inactivityConfig`).
- **Eventos** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lee el token actual con `auth.getToken()` (síncrono,
`string | undefined`) y comprueba el estado con
`auth.isAuthenticated()`. Para la referencia completa —backends de almacenamiento,
transportes de tokens y modo cookie—, consulta
[Autenticación](./auth.md).

## Cliente multi-backend {#multi-backend-client}

Cuando la aplicación se comunica con múltiples servidores Netron —por ejemplo, uno para
identidad, uno para multimedia y uno para analítica—, envuelve cada uno en un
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

Un patrón de cadena coincide por prefijo, no como glob; una `RegExp`
cubre cualquier caso más complejo. Una llamada que no coincida con ninguna regla va a
`defaultBackend` en lugar de lanzar un error.

### Comprobaciones de salud {#health-checks}

`enableHealthChecks` (desactivado de forma predeterminada) y `healthCheckInterval`
(30 s) hacen que el pool sondee sus backends. Nada redirige el tráfico fuera
de uno no saludable: no existe un mapa de conmutación por error ni una
política `onUnhealthy`; una llamada a un backend caído falla como
cualquier otra llamada.

→ [Multi-backend](./multi-backend.md) para el enrutamiento, la autenticación
por backend y el proveedor de React.

## Errores {#errors}

Las subclases de `TitanError` del lado del servidor llegan como la misma clase al
cliente: el formato de cable conserva el nombre del constructor y el
`code`:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ Consulta el [Catálogo de errores de Titan](../../titan/modules/errors-catalog.mdx)
para ver la referencia completa de códigos.

## Subrutas {#subpaths}

| Subruta | Contenido |
| ------- | --------- |
| `@omnitron-dev/netron-browser` | Todo, incluyendo `AuthenticationClient` y los asistentes de almacenamiento y transporte de tokens |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Solo `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Solo `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Todo el middleware integrado |
| `@omnitron-dev/netron-browser/packet` | Asistentes de formato de cable (rara vez usados directamente) |
| `@omnitron-dev/netron-browser/errors` | Espejo de la jerarquía de `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Análisis de URLs, normalización de cabeceras, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Todos los tipos públicos |

No existen las subrutas `/core`, `/core-tasks`, `/transport` ni `/routing`: esas
filas describían una estructura que el paquete no tiene, y cualquier importación que siga
alguna de ellas fallará al resolverse. Lo que nombraban se encuentra en la raíz o bajo `/client`.
`AuthenticationClient` también está en la raíz, no bajo una subruta `/auth`.

## Características de rendimiento {#performance-characteristics}

| Operación | Coste |
| --------- | ----- |
| RPC HTTP sobre LAN | 0,5–2 ms |
| RPC WebSocket tras conectar | 0,1–0,5 ms |
| Reconexión WS en frío | 100 ms – 1 s (depende del backoff) |
| Llamada en caché (acierto LRU) | ~0,01 ms (sin red) |
| Sobrecarga de middleware por llamada | ~0,05 ms por cada middleware registrado |
| Acceso al proxy | ~0,01 ms por lectura de propiedad |

Paquete (bundle): ~20–30 kB comprimido con gzip para la importación raíz. Las importaciones por subruta
permiten incluir únicamente el transporte que uses (solo HTTP: ~12 kB).

## Ejemplos {#examples}

El paquete incluye ejemplos ejecutables en
`packages/netron-browser/examples/` que cubren:

- Uso básico de HTTP
- Suscripciones WebSocket
- Flujo de autenticación
- Enrutamiento multi-backend
- Middleware personalizado

## Mejores prácticas {#best-practices}

- **Usa proxies de servicio, no `invoke` sin procesar.** Los tipos fluyen de extremo a extremo y
  las refactorizaciones se mantienen seguras.
- **Un cliente por backend.** No lo vuelvas a crear en cada renderizado;
  trata el cliente como un singleton de larga duración.
- **Conecta `AuthenticationClient` una sola vez.** La sincronización entre pestañas requiere una
  única instancia para compartir el estado mediante el evento `storage`.
- **Almacena en caché lecturas idempotentes, no escrituras.** Las mutaciones deben
  invalidar por etiqueta, no almacenarse en caché.
- **Circuit breaker antes que el reintento.** Un `RetryManager` configurado
  con `circuitBreaker` comprueba el disyuntor antes de cada intento,
  de modo que un disyuntor disparado evita que el bucle de reintentos sature un
  backend caído.
- **Configura `timeout`** explícitamente. Los valores predeterminados de `fetch` en el navegador
  equivalen a no tener tiempo de espera; exponlo como `TimeoutError` para ofrecer una experiencia
  de cliente limpia.
- **Reconexión acotada.** `maxReconnectAttempts` evita que las pestañas
  intenten conectarse indefinidamente tras una caída permanente.

## Antipatrones {#anti-patterns}

- **Almacenar tokens en cookies + localStorage.** Elige uno. Los contextos entre
  sitios funcionan mejor con cookies HttpOnly; las aplicaciones en el mismo sitio
  funcionan mejor con localStorage + `AuthenticationClient`.
- **Crear un nuevo cliente por llamada.** Anula la caché, rompe la reconexión WS y
  desperdicia conexiones.
- **Capturar `Error` de forma genérica.** Se pierde el `code` tipado;
  comprueba siempre `instanceof TitanError`.
- **Apilar la opción `retry` de `HttpClient` con `.retry(...)` de la interfaz fluida.**
  Los reintentos dobles amplifican la carga de fallos; elige una sola
  capa.
- **`maxReconnectAttempts: Infinity`.** Un servidor realmente caído
  mantendrá conexiones abiertas desde todas las pestañas indefinidamente.

## Véase también {#see-also}

- [netron-react](./react.md) — hooks de React construidos sobre este cliente
- [Titan / Netron](../../titan/netron.md) — lado del servidor
- [Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx) — errores tipados
- [Prism](../prism/index.md) — componentes de interfaz de usuario que se combinan con este cliente
