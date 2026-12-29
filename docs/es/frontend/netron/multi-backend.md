---
sidebar_position: 8
id: "es/frontend/netron/multi-backend"
slug: "/es/docs/frontend/netron/multi-backend"
title: "Múltiples backends"
description: "Un frontend, múltiples servidores Netron: enrutamiento, hooks y componentes."
locale: "es"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Múltiples backends {#multi-backend}

Cuando la aplicación se comunica con varios backends de Netron —típico en una arquitectura fan-out—, construye un cliente para todos ellos y pásalo a `MultiBackendProvider`.

De la forma de ese cliente se desprenden dos aspectos que conviene conocer antes de ver los ejemplos. Los backends residen detrás de **una única `baseUrl`, separados por ruta** —una puerta de enlace con `/auth`, `/media`, `/streams` debajo, no un cliente por nombre de host—. Además, el proveedor no construye el cliente: recibe uno que ya construiste, razón por la cual el mismo cliente puede usarse fuera de React (un worker, un paso de SSR, una prueba) sin una segunda configuración.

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

Un patrón de cadena coincide por **prefijo**, no como un glob — consulta [Patrones de enrutamiento](#routing-patterns). Una llamada que no coincide con nada va a `defaultBackend`; no lanza una excepción.

## Backend predeterminado {#default-backend}

`defaultBackend` es adonde llega todo lo que no se enruta y, en la práctica, es obligatorio; sin él, se usa el primer backend de la configuración, lo que hace que el respaldo dependa del orden de las claves.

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

Todo lo que no coincida se enruta a `defaultBackend`. Es útil cuando la mayoría de los servicios residen en un backend y unos pocos se extraen.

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

`useBackendService(backend, service)` apunta explícitamente a un backend; se omite la coincidencia de patrones del enrutador. Cuando se pasa `autoConnect: true` a `useBackend` o `useBackendService`, la conexión automática se detiene si ese backend ya registró un error de rechazo de conexión (`backendState?.error`), evitando bucles infinitos de reconexión; llama explícitamente a `connect()` para reintentar tras un rechazo.

## `useService` enrutado {#routed-useservice}

Cuando usas la forma enrutada, el enrutador resuelve el backend a partir del nombre del servicio:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Se recomienda la forma basada en el enrutador: los componentes no necesitan saber en qué backend reside un servicio; la configuración de enrutamiento es el contrato.

## Hooks por backend {#per-backend-hooks}

| Hook | Propósito |
| ---- | --------- |
| `useBackend(name)` | Obtener el cliente de backend tipado por nombre |
| `useBackendConnectionState(name)` | Estado de conexión por backend |
| `useBackendService(backend, service)` | Servicio tipado de un backend específico |
| `useBackendQuery(backend, query)` | Consulta contra un backend específico |
| `useBackendMutation(backend, mutation)` | Mutación contra un backend específico |
| `useAllBackendsConnected()` | Verdadero si y solo si todos los backends están conectados |
| `useAnyBackendConnected()` | Verdadero si y solo si al menos uno está conectado |
| `useMultiBackendContext()` | Valor completo del contexto (avanzado) |
| `useMultiBackendConnectionState()` | Estados de conexión de todos los backends |

## Renderizado consciente de la conexión {#connection-aware-rendering}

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

Usa `RequireAllBackends` o `RequireAnyBackend` para comprobar todos los backends del proveedor. Para un subconjunto con nombre, pasa `backends` y `requireAll` a `MultiBackendConnectionAware`. Sus hijos se renderizan una vez que se cumple la condición seleccionada cuando proporcionas un respaldo para el estado desconectado.

## Autenticación por backend {#per-backend-auth}

La opción `auth` de un backend acepta un `AuthenticationClient` que ya construiste, o un `AuthOptions` para que el cliente construya uno:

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

Omitir `auth` es la forma en que un backend funciona sin autenticación; no existe `auth: false`.

Comparte un `AuthenticationClient` entre backends únicamente cuando acepten las mismas credenciales. Asigna clientes separados a identidades separadas. El ejemplo mantiene el token en memoria. Usa un adaptador `LocalTokenStorage` explícito cuando la aplicación requiera persistencia en el navegador.

## Comprobaciones de salud {#health-checks}

`BackendPool` —la capa subyacente al cliente— puede sondear sus backends: `enableHealthChecks` (desactivado de forma predeterminada) y `healthCheckInterval` (30 s). Lo que esto aporta es **observabilidad, no conmutación**.

Nada dentro de la biblioteca lee el indicador resultante: `invoke(backend, service, method)` toma el nombre del backend del llamador, por lo que no hay ninguna decisión de enrutamiento que el resultado de salud pueda cambiar. Los únicos consumidores son los métodos públicos `getHealthyBackends()` / `getUnhealthyBackends()`, útiles para un indicador de estado y el lugar adecuado para construir tu propia conmutación por error.

Por lo tanto, no hay mapa `failover`, ni política `onUnhealthy`, ni cola de solicitudes. Una llamada a un backend que está caído falla como cualquier otra llamada.

:::note{title="La misma opción significa algo distinto en el servidor"}
El multibackend de `@omnitron-dev/titan` sí enruta según el estado de salud: omite los backends marcados como no saludables y cuenta con un disyuntor (circuit breaker). Un mismo nombre de opción, dos paquetes en el mismo monorepositorio, y el del navegador es donde no decide nada.
:::

## Caché compartida {#shared-cache}

El motor de consultas del proveedor posee una única `QueryCache` compartida entre todos los backends, limitada por `cacheOptions` (`MultiBackendQueryEngineConfig`, que extiende `QueryLimits` con `maxConcurrent` de `16` por defecto y `maxQueued` de `256` por defecto). Las claves de caché distinguen las entradas: codifica el backend en la clave (p. ej., `['auth', 'users', 'getUser', 'u_42']`) cuando el mismo nombre de servicio resida en más de un backend.

`MultiBackendProvider` se suscribe a `client.onQueryScopeChange` (observando las instancias de `AuthenticationClient` configuradas y los cambios en la configuración de backends) y también acepta una prop explícita `cacheScope?: string | number` para límites a nivel de aplicación (como un inquilino, una organización o una revisión de permisos; nunca pases tokens). Cuando cambia el ámbito de autenticación o `cacheScope`, el proveedor construye un nuevo `MultiBackendQueryEngine` sin desconectar ni reabrir las conexiones de transporte (`pendingConnections` y la propiedad del transporte permanecen vinculados estrictamente a `client`).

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

Para llegar a un backend por nombre en lugar de por enrutamiento, `client.backend('media')` devuelve su `BackendClient`. Importar `createMultiBackendClient` / `MultiBackendClient` desde `@omnitron-dev/netron-browser/client/multi-backend` (o `BackendClient` desde `@omnitron-dev/netron-browser/client/backend`) difiere la carga del transporte para que solo el módulo cliente HTTP o WebSocket configurado se importe dinámicamente en el primer `connect()` / `invoke()`, compartiendo la inicialización concurrente y retirando las importaciones pendientes (`DOMException('Backend disconnected', 'AbortError')`) si `disconnect()` o `destroy()` se ejecutan antes. La identidad del constructor se preserva entre la raíz, `/client`, `/client/backend` y `/client/multi-backend`. `BackendPool` —la capa subyacente— es únicamente el registro: `get(name)`, `connect(name)`, `connectAll()`, sin enrutamiento propio.

`MultiBackendProvider` recibe este mismo cliente: el enrutamiento vive en el cliente y el proveedor añade el pegamento de suscripción de React. Esa separación es la razón por la que el cliente anterior funciona sin cambios en un worker o en un paso de SSR.

## Patrones de enrutamiento {#routing-patterns}

No es glob. Un patrón de cadena coincide por **prefijo** (o de forma exacta); cualquier cosa más expresiva es una `RegExp`. Los patrones se prueban en el orden del arreglo y gana la primera coincidencia — la longitud no influye.

| Patrón | Coincide con | No coincide con |
| ------ | ------------ | --------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | ese nombre exacto y cualquier cosa que empiece por él | — |

`'users.*'`, `'*.public'` y `'**'` son cadenas comunes aquí: `*` no tiene ningún significado especial, así que `'users.*'` solo coincide con un servicio llamado literalmente `users.*…`. Para «todo lo demás», configura `defaultBackend` — ese es el respaldo, y se aplica siempre que no coincidan ni una asignación explícita ni ningún patrón.

Orden de resolución: `routing.services` (exacto, gana directamente) → `routing.patterns` (en orden) → `defaultBackend`.

No existe una forma de función: `routing` recibe `services` y `patterns`, y un patrón `RegExp` es la vía de escape para todo lo que un prefijo no puede expresar.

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

`@omnitron-dev/prism/netron` reexporta `MultiBackendProvider` directamente desde `@omnitron-dev/netron-react` (junto con `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` y los hooks de Netron) como una única superficie de importación junto con los componentes de interfaz de usuario y guardias de autenticación de Prism:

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

Es una reexportación directa con comportamiento idéntico al `MultiBackendProvider` de `@omnitron-dev/netron-react` — monta `<PrismProvider>` por separado para los temas y la configuración de Prism.

## Mejores prácticas {#best-practices}

- **Un `MultiBackendProvider` por aplicación**, montado en la raíz.
- **La configuración de enrutamiento es el contrato.** Los componentes no deben saber a qué backend llaman.
- **Alinea los límites de los backends con responsabilidades lógicas.** No dividas arbitrariamente; divide cuando el escalado, la propiedad o el ciclo de vida difieran realmente.
- **`AuthenticationClient` compartido** entre backends en arquitecturas fan-out.
- **`RequireBackendConnection`** para rutas que necesiten que un backend específico esté activo: una UX de fallo rápido es mejor que un estado de carga misterioso.
- **Gestiona la caída de un backend donde puedas actuar sobre ella.** El cliente no reenvía las llamadas fuera de un backend no saludable, por lo que un componente que deba sobrevivir a su caída necesita su propio respaldo.

## Antipatrones {#anti-patterns}

- **`MultiBackendProvider` por ruta.** Pierde la compartición de conexiones y de caché; se reconecta en cada cambio de ruta.
- **`AuthenticationClient` por backend** en una arquitectura fan-out. Múltiples instancias, tokens desajustados y el cierre de sesión no se propaga.
- **Un patrón comodín (catch-all).** No hay globs para escribir uno, y `defaultBackend` ya cumple la función de respaldo.
- **Codificar nombres de backend de forma rígida en los componentes.** Usa `useService` (enrutado) para que los componentes permanezcan agnósticos al transporte.

## Véase también {#see-also}

- [netron-react](./react.md) — equivalentes para un solo backend
- [Gestor de autenticación](./auth.md) — autenticación compartida entre backends
- [Almacenamiento en caché](./caching.md) — caché compartida entre backends
- [Transportes](./transports.md) — transporte por backend
