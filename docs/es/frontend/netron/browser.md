---
sidebar_position: 3
id: "es/frontend/netron/browser"
slug: "/es/docs/frontend/netron/browser"
title: "Cliente netron-browser"
description: "Cliente RPC de Netron optimizado para navegador — HTTP / WebSocket / multi-backend."
locale: "es"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` es el **cliente RPC para navegador
independiente del framework** destinado a los servicios de Titan. Incluye
transporte dual (HTTP + WebSocket), proxies de servicio con seguridad de tipos,
un pipeline de middleware (autenticación / registro / medición de tiempos /
transformación de errores / CSRF), una interfaz fluida HTTP opcional para caché /
reintentos / circuit breaking, un `AuthenticationClient` con sincronización entre
pestañas y un pool multi-backend cuando te comunicas con más de un servidor Netron.

> **Funciona con cualquier frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderizadores de Electron —
> cualquier entorno donde puedas usar `import` con un módulo ES. No está atado a React.
> Para hooks / proveedores / integración de caché específicos de React, consulta
> [netron-react](./react.md) — una capa **opcional** sobre este paquete.
>
> El **lado del servidor** vive dentro de Titan en
> `@omnitron-dev/titan/netron` (con los cuatro transportes). Empareja
> este cliente con ese servidor.

Verificado respecto a `packages/netron-browser/src/`.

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

> El almacenamiento en caché, los reintentos avanzados y el circuit breaking **no** están en el
> pipeline de invocación — viven en la [interfaz fluida
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking) opcional
> a la que se accede mediante `peer.queryFluentInterface(...)`.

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
los reintentos y esa llamada declara `idempotent: true`. La cancelación y el vencimiento del plazo
finalizan la invocación. Cuando el servidor responde con HTTP `429` o `503`,
`HttpClient` analiza encabezados `Retry-After` numéricos o con fecha RFC-UTC y adjunta
`retryAfterMs?: number` al `RefusalError` lanzado. Tanto `HttpClient` como
`WebSocketClient` capturan la revisión de sesión actual de `AuthenticationClient`
antes de `PRE_REQUEST` y abortan con `DOMException('Session changed', 'AbortError')`
si la sesión cambia antes de la transmisión. Una reconexión WebSocket abre una nueva
conexión; las llamadas que sigan pendientes en el socket cerrado se rechazan.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Consulta [Transportes](./transports.md) para ver el formato de transmisión, el handshake, los eventos de
reconexión y las políticas de reintento. Para caché y deduplicación por lectura, consulta la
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
llamada RPC contra el servicio indicado. No requiere generación de código —
tu `.d.ts` compartido es suficiente.

Para evitar repetir nombres de servicio en cadena y genéricos entre servidor y cliente,
pasa un `ServiceDescriptor.of<T>(name, version?)` compartido desde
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

Cada middleware tiene una `priority` — un valor menor se ejecuta primero dentro de su
etapa.

### Middleware integrado {#built-in-middleware}

Todo el middleware integrado consiste en **funciones fábrica** (`create*`):

| Middleware | Etapa | Propósito |
| ---------- | ----- | --------- |
| `createAuthMiddleware` | pre | Adjuntar `Authorization: Bearer ...` desde un proveedor de tokens |
| `createLoggingMiddleware` | pre + post + error | Registro estructurado de solicitudes y respuestas |
| `createTimingMiddleware` | pre + post | Métricas de duración por llamada |
| `createErrorTransformMiddleware` | error | Normalizar los errores de transporte a una forma consistente |
| `createCsrfMiddleware` | pre | Adjuntar el encabezado CSRF de doble envío (modo cookie) |

> **No** existe middleware de reintentos, caché ni circuit breaker.
> El reintento es una opción de `HttpClient`; la caché y el circuit breaking
> viven en la [interfaz fluida
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Consulta [Middleware → Qué no es middleware](./middleware.md#not-middleware).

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

## Interfaz fluida HTTP — caché, reintentos, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Para las llamadas con transporte HTTP puedes optar por una **interfaz fluida**
que agrega caché por llamada, reintentos, deduplicación, tiempo límite y
más — sin tocar el pipeline de middleware. Se accede a ella
mediante `queryFluentInterface<T>(...)` del peer HTTP (solo transporte HTTP;
no disponible sobre WebSocket):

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
(o llámalo directamente sobre el proxy) para ejecutarlo. La configuración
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

> **Nota:** Las opciones `http.caching` / `http.cacheTTL` de `createClient`
> están actualmente inactivas — el `HttpClient` básico no
> almacena en caché. Usa la interfaz fluida (o la caché de consultas de netron-react —
> consulta [Caché](./caching.md)) para el almacenamiento en caché de respuestas.

`LRUCache` (de `@omnitron-dev/netron-browser/utils`) es una
utilidad de caché acotada de propósito general — no un middleware de caché
de solicitudes.

### Reintentos y circuit breaking {#retry--circuit-breaking}

El método fluido `.retry(...)` recibe un `RetryOptions` (el `shouldRetry` predeterminado
requiere `idempotent: true` para HTTP `429`, así como `408`, `5xx`, reinicios y
tiempos límite; solo los fallos previos a la conexión como `ECONNREFUSED`/`ENOTFOUND` se reintentan
sin `idempotent: true`, y `TitanError.responseStatus` tiene prioridad
sobre los códigos decodificados). `RetryManager` respeta las ventanas del servidor `retryAfterMs` /
`details.retryAfter` (fallando de inmediato si la espera requerida supera
`maxDelay` o `2_147_483_647` ms), utiliza una ventana móvil de marcas de tiempo con una
única sonda semiabierta para el circuit breaking y aísla las excepciones de observadores
de modo que los errores de listeners nunca repitan una llamada confirmada:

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

Cuando el circuit breaker está abierto, las llamadas fallan rápido con un `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, mensaje
`"Circuit breaker is open"`) hasta que transcurra el tiempo de enfriamiento; después del
enfriamiento se ejecuta una sonda y el éxito cierra el breaker. No
existe una clase `CircuitOpenError` — comprueba `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Autenticación {#authentication}

La clase real es **`AuthenticationClient`** (de
`@omnitron-dev/netron-browser`) — no existe `AuthManager`.
Construye una instancia, adjúntala al cliente de transporte y luego contrólala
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
  / `MemoryTokenStorage` (predeterminado) / `NoopTokenStorage` (modo cookie).
- **Renovación automática y aislamiento de sesión** — programa una renovación antes del vencimiento mediante
  `refreshConfig`; `refreshToken()` agrupa llamadas por token de actualización y aborta
  las renovaciones reemplazadas cuando cambia la sesión (`getSessionRevision()`).
- **Observación de alcance** — `watchAuthScope(auth, onChange)` notifica a los propietarios de caché
  cuando cambian la identidad efectiva o los permisos, ignorando las renovaciones rutinarias
  con el mismo alcance.
- **Sincronización entre pestañas** — el inicio o cierre de sesión en una pestaña se propaga
  a todas las pestañas abiertas (mediante el evento `storage`).
- **Tiempo límite de inactividad** — ejecuta `clearAuth()` automáticamente tras N ms sin
  actividad (`inactivityConfig`).
- **Eventos** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Lee el token actual con `auth.getToken()` (síncrono,
`string | undefined`) y comprueba el estado con
`auth.isAuthenticated()`. Para la referencia completa — backends de almacenamiento,
transportes de tokens, modo cookie — consulta
[Autenticación](./auth.md).

## Cliente multi-backend {#multi-backend-client}

Cuando la aplicación se comunica con múltiples servidores Netron — por ejemplo, uno para
identidad, uno para multimedia y uno para analíticas — envuelve cada uno en un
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

Un patrón en cadena coincide por prefijo, no como un glob; una `RegExp`
cubre cualquier caso más complejo. Una llamada que no coincide con ninguna regla va al
`defaultBackend` en lugar de lanzar una excepción. `MultiBackendClient` y `BackendPool`
también exponen `getQueryScopeRevision()` y `onQueryScopeChange(listener)` — observan
automáticamente las instancias de `AuthenticationClient` configuradas mediante
`watchAuthScope` e incrementan la revisión cuando los backends se actualizan o
se eliminan.

### Comprobaciones de estado {#health-checks}

`enableHealthChecks` (desactivado de forma predeterminada) y `healthCheckInterval`
(30 s) hacen que el pool sondee sus backends. Nada redirige las llamadas fuera
de un backend no saludable — no hay mapa de conmutación por error ni
política `onUnhealthy`; una llamada a un backend caído falla como
cualquier otra llamada.

→ Consulta [Multi-backend](./multi-backend.md) para ver el enrutamiento, la autenticación por backend
y el proveedor de React.

## Errores {#errors}

Las subclases de `TitanError` del lado del servidor llegan como la misma clase en
el cliente — el formato de transmisión conserva el nombre del constructor y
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

→ Consulta [Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx)
para ver la referencia completa de códigos.

## Subrutas {#subpaths}

| Subruta | Contenido |
| ------- | --------- |
| `@omnitron-dev/netron-browser` | Todo, incluidos `AuthenticationClient`, helpers de almacenamiento y transporte de tokens, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` para gestión del ciclo de vida/reconexión de WebSocket en pool) y `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Únicamente `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Únicamente `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Únicamente `BackendClient` (carga dinámicamente solo el transporte configurado en la primera llamada a `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (carga bajo demanda solo los transportes necesarios) |
| `@omnitron-dev/netron-browser/middleware` | Todo el middleware integrado |
| `@omnitron-dev/netron-browser/packet` | Helpers del formato de transmisión (rara vez usados directamente) |
| `@omnitron-dev/netron-browser/errors` | Espejo de la jerarquía `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Análisis de URL, normalización de encabezados, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Todos los tipos públicos |

No existen las subrutas `/core`, `/core-tasks`, `/transport` ni `/routing` — esas
filas describían una estructura que el paquete no tiene, y cualquier importación que siga alguna
de ellas falla al resolverse. Lo que nombraban está en la raíz o bajo `/client`.
Asimismo, `AuthenticationClient` está en la raíz, no bajo una subruta `/auth`.

## Características de rendimiento {#performance-characteristics}

| Operación | Costo |
| --------- | ----- |
| RPC HTTP sobre LAN | 0.5–2 ms |
| RPC WebSocket tras la conexión | 0.1–0.5 ms |
| Reconexión WS en frío | 100 ms – 1 s (depende del backoff) |
| Llamada en caché (acierto LRU) | ~0.01 ms (sin red) |
| Sobrecarga de middleware por llamada | ~0.05 ms por middleware registrado |
| Acceso por proxy | ~0.01 ms por lectura de propiedad |

Paquete: ~20–30 kB comprimido con gzip para la importación raíz. Las importaciones
de subruta pueden incluir únicamente el transporte que utilices (solo HTTP: ~12 kB).

## Ejemplos {#examples}

El paquete incluye ejemplos ejecutables en
`packages/netron-browser/examples/` que cubren:

- Uso básico de HTTP
- Suscripciones WebSocket
- Flujo de autenticación
- Enrutamiento multibackend
- Middleware personalizado

## Mejores prácticas {#best-practices}

- **Usa proxies de servicio, no `invoke` sin procesar.** Los tipos se propagan de extremo a extremo;
  las refactorizaciones se mantienen seguras.
- **Un cliente por backend.** No lo recrees en cada renderizado;
  trata al cliente como un singleton de larga duración.
- **Conecta `AuthenticationClient` una sola vez.** La sincronización entre pestañas requiere una
  única instancia para compartir el estado mediante el evento `storage`.
- **Almacena en caché lecturas idempotentes, no escrituras.** Las mutaciones deben
  invalidar por etiqueta, no almacenarse en caché.
- **Circuit breaker antes del reintento.** Un `RetryManager` configurado
  con `circuitBreaker` verifica el disyuntor antes de cada intento,
  de modo que un disyuntor abierto evita que el bucle de reintentos sature un
  backend caído.
- **Configura `timeout`** explícitamente. Los valores predeterminados de `fetch` en el navegador prácticamente
  no tienen tiempo de espera; exponlo como `TimeoutError` para ofrecer una experiencia
  de usuario limpia en el cliente.
- **Reconexión acotada.** `maxReconnectAttempts` evita que las pestañas
  intenten conectarse indefinidamente tras una interrupción permanente.

## Antipatrones {#anti-patterns}

- **Almacenar tokens en cookies + localStorage.** Elige uno. Los contextos
  entre sitios funcionan mejor con cookies HttpOnly; las aplicaciones del mismo sitio
  funcionan mejor con localStorage + `AuthenticationClient`.
- **Un cliente nuevo por llamada.** Anula el almacenamiento en caché, rompe la reconexión de WS
  y desperdicia conexiones.
- **Capturar `Error` de forma genérica.** Se pierde el `code` tipado;
  verifica siempre `instanceof TitanError`.
- **Combinar la opción `retry` de `HttpClient` con el método fluido
  `.retry(...)`.** Los reintentos dobles amplifican la carga de fallos; elige una sola
  capa.
- **`maxReconnectAttempts: Infinity`.** Un servidor realmente caído
  tendrá conexiones abiertas desde cada pestaña para siempre.

## Véase también {#see-also}

- [netron-react](./react.md) — Hooks de React construidos sobre este cliente
- [Titan / Netron](../../titan/netron.md) — lado del servidor
- [Titan / Catálogo de errores](../../titan/modules/errors-catalog.mdx) — errores tipados
- [Prism](../prism/index.md) — componentes de interfaz de usuario que se combinan con este cliente
