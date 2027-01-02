---
sidebar_position: 8
id: "es/frontend/netron/multi-backend"
slug: "/es/docs/frontend/netron/multi-backend"
title: "Múltiples backends"
description: "Un frontend, múltiples servidores Netron: enrutamiento, hooks y componentes."
locale: "es"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Múltiples backends {#multi-backend}

Cuando la aplicación se comunica con varios backends de Netron —algo habitual en una arquitectura fan-out—, construye un cliente para todos ellos y pásaselo a `MultiBackendProvider`.

De la estructura de ese cliente se desprenden dos aspectos que conviene conocer antes de ver los ejemplos. Los backends residen detrás de **una única `baseUrl`, separados por ruta**: una puerta de enlace con `/auth`, `/media` y `/streams` por debajo, no un cliente por nombre de host. Y el proveedor no construye el cliente: recibe uno que ya hayas creado, razón por la cual el mismo cliente puede utilizarse fuera de React (un worker, una pasada de SSR, una prueba) sin una segunda configuración.

## Configuración {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Un patrón de cadena coincide por **prefijo**, no como un glob; consulta [Patrones de enrutamiento](#routing-patterns). Una llamada que no coincide con nada se dirige a `defaultBackend`; no lanza una excepción.

## Backend predeterminado {#default-backend}

`defaultBackend` es adonde va a parar todo lo que no está enrutado y, en la práctica, es obligatorio: sin él se utiliza el primer backend de la configuración, lo que hace que el respaldo dependa del orden de las claves.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Todo lo que no coincida se enruta a `defaultBackend`. Resulta útil cuando la mayoría de los servicios residen en un backend y unos pocos se han extraído aparte.

## Hooks de servicio por backend {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` apunta explícitamente a un backend; se omite la coincidencia de patrones del enrutador. Cuando se pasa `autoConnect: true` a `useBackend` o `useBackendService`, la reconexión automática se detiene si ese backend ya registró un error de rechazo de conexión (`backendState?.error`), evitando bucles infinitos de reconexión; llama explícitamente a `connect()` para reintentar tras un rechazo.

## `useService` enrutado {#routed-useservice}

`useService` está pensado para contextos `<NetronProvider>` de un solo backend: llamarlo dentro de `<MultiBackendProvider>` falla porque `MultiBackendQueryEngine` no expone `invoke()`. Dentro de `<MultiBackendProvider>`, utiliza `useBackendService(backend, service)` (o `useBackendQuery` / `useBackendMutation`) cuando apuntes a un backend específico, u obtén un proxy de servicio resuelto por el enrutador mediante `useMultiBackend().client.service<T>(name)` y pasa su llamada a `useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Enrutar a través de `client.service<T>()` mantiene los componentes desacoplados de los nombres de backend: la configuración de enrutamiento sigue siendo el contrato.

## Hooks por backend {#per-backend-hooks}

| Hook | Propósito |
| ---- | ------- |
| `useBackend(name)` | Obtiene el cliente tipado del backend por nombre |
| `useBackendConnectionState(name)` | Estado de conexión por backend |
| `useBackendService(backend, service)` | Servicio tipado de un backend específico |
| `useBackendQuery(backend, query)` | Consulta dirigida a un backend específico |
| `useBackendMutation(backend, mutation)` | Mutación dirigida a un backend específico |
| `useAllBackendsConnected()` | Verdadero si y solo si todos los backends están conectados |
| `useAnyBackendConnected()` | Verdadero si y solo si al menos uno está conectado |
| `useMultiBackendContext()` / `useMultiBackend()` | Valor completo del contexto (avanzado; `useMultiBackend` es un alias; también se exportan las variantes seguras anulables `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` y los contextos sin procesar `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Estados de conexión de todos los backends |

(`@omnitron-dev/netron-react/hooks` también exporta alias de hooks para el contexto predeterminado: `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` y `useServiceDefault`.)

## Renderizado según el estado de conexión {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Utiliza `RequireAllBackends` o `RequireAnyBackend` para comprobar todos los backends del proveedor. Para un subconjunto concreto, pasa `backends` y `requireAll` a `MultiBackendConnectionAware`. Sus hijos se renderizan una vez que se cumple la condición seleccionada cuando proporcionas un respaldo para el estado desconectado.

## Autenticación por backend {#per-backend-auth}

La propiedad `auth` de un backend acepta un `AuthenticationClient` que ya hayas construido, o bien `AuthOptions` para que el cliente cree uno:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Omitir `auth` es la forma de dejar un backend sin autenticación; no existe `auth: false`.

Comparte un `AuthenticationClient` entre backends solo cuando acepten las mismas credenciales. Asigna clientes independientes a identidades separadas. El ejemplo mantiene el token en memoria. Utiliza un adaptador `LocalTokenStorage` explícito cuando la aplicación requiera persistencia en el navegador.

## Comprobaciones de estado {#health-checks}

`BackendPool` —la capa subyacente al cliente— puede sondear sus backends: `enableHealthChecks` (desactivado por defecto) y `healthCheckInterval` (30s). Lo que esto aporta es **observabilidad, no conmutación**.

Nada dentro de la biblioteca lee la bandera resultante: `invoke(backend, service, method)` recibe el nombre del backend de quien realiza la llamada, por lo que no hay ninguna decisión de enrutamiento que un resultado de estado pueda cambiar. Los únicos consumidores son los métodos públicos `getHealthyBackends()` / `getUnhealthyBackends()`, útiles para un indicador de estado y como punto de partida para implementar tú mismo la conmutación por error.

Por tanto, no hay mapa `failover`, ni política `onUnhealthy`, ni cola de peticiones. Una llamada a un backend caído falla igual que cualquier otra llamada.

### Drenado de un backend con nombre {#draining-a-named-backend}

Para pausar nuevas llamadas RPC a un backend específico durante tareas de mantenimiento o retirada mientras se permite que terminen las llamadas en curso, inícialo con `draining: true` o llama a `client.setBackendDraining('core', true)` y consulta `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Las llamadas nuevas (incluidas las realizadas a través de proxies de servicio obtenidos previamente) se rechazan de inmediato con `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), se detienen los reintentos HTTP de autenticación/red y el backend queda excluido de `getHealthyBackends()` y `ServiceRouter.isBackendAvailable()`.
- Los servicios con nombre **nunca** se reenvían a otro backend.
- `BackendPool.removeBackend` y `BackendPool.updateBackend` retiran la entrada anterior del pool de inmediato antes de esperar a `destroy()` para que los proxies retenidos no puedan reabrirse contra un backend de reemplazo con el mismo nombre (`updateBackend` conserva `draining` salvo que se proporcione `config.draining`).

### Suscripciones WebSocket bajo `MultiBackendProvider` {#multi-backend-subscriptions}

Al usar [`useSubscription`](./react.md#usesubscription--live-data) dentro de `MultiBackendProvider`, pasa `backend: '<ws-backend-name>'` apuntando a un backend con WebSocket habilitado (obligatorio bajo `MultiBackendProvider`, prohibido bajo `NetronProvider` de un solo backend). Si ese backend se inicializa de forma perezosa, la suscripción se acopla automáticamente en su primer `connect`.

:::note{title="La misma opción significa algo distinto en el servidor"}
La implementación multibackend de `@omnitron-dev/titan` sí enruta según el estado de salud: omite los backends marcados como no saludables y dispone de un disyuntor (circuit breaker). Un mismo nombre de opción, dos paquetes en el mismo monorepo, y el del navegador es donde no decide nada.
:::

## Caché compartida {#shared-cache}

El motor de consultas del proveedor posee una única `QueryCache` compartida entre todos los backends, acotada por `cacheOptions` (`MultiBackendQueryEngineConfig`, que extiende `QueryLimits` con `maxConcurrent` por defecto en `16` y `maxQueued` por defecto en `256`). Las claves de caché distinguen las entradas: codifica el backend dentro de la clave (por ejemplo, `['auth', 'users', 'getUser', 'u_42']`) cuando el mismo nombre de servicio exista en más de un backend.

`MultiBackendProvider` se suscribe a `client.onQueryScopeChange` (observando las instancias de `AuthenticationClient` configuradas y los cambios en la configuración de backends) y también acepta una prop explícita `cacheScope?: string | number` para límites a nivel de aplicación (como un inquilino, organización o revisión de permisos; nunca pases tokens). Cuando cambia el ámbito de autenticación o `cacheScope`, el proveedor construye un nuevo `MultiBackendQueryEngine` sin desconectar ni reabrir las conexiones de transporte (`pendingConnections` y la titularidad del transporte permanecen ligadas estrictamente a `client`).

Invalidación entre backends — el cliente puenteado invalida sobre la caché compartida:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Pool de backends (sin React) {#backend-pool-no-react}

Para JS nativo / web workers / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Para acceder a un backend por nombre en lugar de por enrutamiento, `client.backend('media')` devuelve su `BackendClient`. Importar `createMultiBackendClient` / `MultiBackendClient` desde `@omnitron-dev/netron-browser/client/multi-backend` (o `BackendClient` desde `@omnitron-dev/netron-browser/client/backend`) difiere la carga del transporte de modo que solo el módulo cliente HTTP o WebSocket configurado se importa dinámicamente en el primer `connect()` / `invoke()`, compartiendo la inicialización concurrente y retirando las importaciones pendientes (`DOMException('Backend disconnected', 'AbortError')`) si `disconnect()` o `destroy()` se ejecutan antes. La identidad del constructor se preserva en la raíz, `/client`, `/client/backend` y `/client/multi-backend`. `BackendPool` —la capa subyacente— es únicamente el registro: `get(name)`, `connect(name)`, `connectAll()`, sin enrutamiento propio.

`MultiBackendProvider` recibe este mismo cliente: el enrutamiento vive en el cliente y el proveedor añade el pegamento de suscripción de React. Esa separación es la razón por la que el cliente anterior funciona sin cambios en un worker o en una pasada de SSR.

## Patrones de enrutamiento {#routing-patterns}

No es un glob. Un patrón de cadena coincide por **prefijo** (o exactamente); cualquier cosa más expresiva es una `RegExp`. Los patrones se prueban en el orden del arreglo y gana la primera coincidencia — la longitud no influye.

| Patrón | Coincide con | No coincide con |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ese nombre exactamente y todo lo que comience por él | — |

`'users.*'`, `'*.public'` y `'**'` son cadenas ordinarias aquí: `*` no tiene ningún significado especial, así que `'users.*'` solo coincide con un servicio llamado literalmente `users.*…`. Para «todo lo demás», establece `defaultBackend`: ese es el respaldo y se aplica siempre que no haya coincidencia explícita ni de patrón.

Orden de resolución: `routing.services` (exacto, gana directamente) → `routing.patterns` (en orden) → `defaultBackend`.

No existe forma funcional: `routing` acepta `services` y `patterns`, y un patrón `RegExp` es la válvula de escape para todo aquello que un prefijo no pueda expresar.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Integración con Prism {#prism-integration}

`@omnitron-dev/prism/netron` reexporta `MultiBackendProvider` directamente desde `@omnitron-dev/netron-react` (junto con `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` y los hooks de Netron) como una única superficie de importación junto con los componentes de interfaz y de guardia de autenticación de Prism:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Es una reexportación directa con comportamiento idéntico al de `MultiBackendProvider` de `@omnitron-dev/netron-react` — monta `<PrismProvider>` por separado para los temas y ajustes de Prism.

## Buenas prácticas {#best-practices}

- **Un `MultiBackendProvider` por aplicación**, montado en la raíz.
- **La configuración de enrutamiento es el contrato.** Los componentes no deberían saber a qué backend llaman.
- **Alinea los límites de los backends con responsabilidades lógicas.** No dividas de forma arbitraria; hazlo cuando el escalado, la titularidad o el ciclo de vida difieran realmente.
- **`AuthenticationClient` compartido** entre backends en arquitecturas fan-out.
- **`RequireBackendConnection`** para rutas que necesiten un backend específico activo — una UX de fallo rápido es mejor que un estado de carga inexplicable.
- **Gestiona la caída de un backend donde puedas actuar sobre ella.** El cliente no redirige fuera de un backend no saludable, por lo que un componente que deba sobrevivir a su desaparición necesita su propio respaldo.

## Antipatrones {#anti-patterns}

- **Un `MultiBackendProvider` por ruta.** Se pierde el uso compartido de conexiones y caché; vuelve a conectarse en cada cambio de ruta.
- **Un `AuthenticationClient` por backend** en una arquitectura fan-out. Múltiples instancias, tokens discordantes y el cierre de sesión no se propaga.
- **Un patrón comodín.** No existe sintaxis glob para escribir uno y `defaultBackend` ya cumple esa función de respaldo.
- **Llamar a `useService` dentro de `MultiBackendProvider` o fijar nombres de backend en el código de los componentes.** `useService` es solo para `<NetronProvider>` de un único backend; dentro de `<MultiBackendProvider>`, enruta mediante `useMultiBackend().client.service<T>(name)` o centraliza los nombres de backend en hooks de dominio que envuelvan `useBackendService`.

## Véase también {#see-also}

- [netron-react](./react.md) — equivalentes para un único backend
- [Gestor de autenticación](./auth.md) — autenticación compartida entre backends
- [Caché](./caching.md) — caché compartida entre backends
- [Transportes](./transports.md) — transporte por backend
