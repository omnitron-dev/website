---
sidebar_position: 4
id: "es/frontend/netron/react"
slug: "/es/docs/frontend/netron/react"
title: "Bindings de React para netron-react"
description: "Bindings de React de nivel de producción para Netron RPC: hooks con seguridad de tipos, múltiples backends y autenticación."
locale: "es"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# Bindings de React para netron-react {#netron-react}

`@omnitron-dev/netron-react` es la **capa opcional de React** sobre
[netron-browser](./browser.md). Proporciona bindings para React 18+ / 19:
hooks con seguridad de tipos para consultas (*queries*), mutaciones,
suscripciones y consultas infinitas; una caché de consultas + mutaciones;
soporte para múltiples backends; un sistema de autenticación con guardias de rutas;
y estructura base para devtools.

> **Instálalo solo si tu frontend usa React.** Para Vue / Svelte
> / Solid / Angular / Lit / JS puro — usa
> [`netron-browser`](./browser.md) directamente y envuelve las llamadas en
> las primitivas de reactividad de tu framework.
>
> **No lo confundas con Netron del lado del servidor** en
> `@omnitron-dev/titan/netron` — eso forma parte del framework
> Titan. Este paquete consume el servidor a través de
> `netron-browser`.

En una aplicación con React Server Components, crea el cliente de Netron dentro del
componente cliente que renderiza el proveedor. Los puntos de entrada raíz, de hooks,
de autenticación y de pruebas de React preservan la directiva de cliente en el paquete publicado.
El código del lado del servidor puede importar `@omnitron-dev/netron-react/cache` directamente, y
los consumidores CommonJS resuelven las mismas exportaciones de `@omnitron-dev/netron-protocol`
(`TitanError`, `ErrorCode`, `isRetryableError`) que los consumidores ESM.

Verificado frente a `packages/netron-react/src/` (capa de datos con
paridad en los tres hooks de consulta; sin dependencia externa de
obtención de datos).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` es una dependencia directa de `netron-react` (se recomienda instalar ambos explícitamente cuando importes `AuthenticationClient` o los helpers de transporte de forma directa).

## Proveedor {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` y la factoría `createNetronClient(config)`
devuelven el mismo cliente de React. Usa `'websocket'` para un endpoint con
un listener WebSocket de Netron. El valor predeterminado exclusivo de React `'auto'` inicializa HTTP
en el servidor. En el navegador debe completar el handshake WebSocket antes de
inicializar HTTP. Consulta [selección de transporte](./transports.md#react-transport-selection).

> Los nombres de los campos de configuración son exactos: es `cacheTime` (no `gcTime`),
> y `retry` acepta un número simple **o** un objeto `RetryConfig`
> (`{ attempts, initialDelay?, maxDelay?, backoff?,
> retryCondition? }`) — no existe `maxAttempts`. `defaults` es un
> objeto plano, no `{ queryOptions: … }`.

## Hooks de un vistazo {#hooks-at-a-glance}

| Hook | Forma | Propósito |
| ---- | ---- | ------- |
| `useQuery` | independiente o proxy | Obtención de datos en caché desde un método de servicio |
| `useSensitiveQuery` | independiente | Lectura privada con alcance por visita que se retira en `pagehide`/hidden/blur, excluye SSR/deshidratación y deduplica la restauración |
| `useMutation` | independiente o proxy | Llamada de mutación con invalidación + actualizaciones optimistas |
| `useInfiniteQuery` | independiente | Consultas paginadas / basadas en cursor |
| `useQueries` | independiente | Consultas en paralelo — muchas a la vez, con `combine` opcional |
| `useSubscription` | independiente | Suscripción a eventos en vivo sincronizada con el estado de React |
| `useService` | — | Proxy de servicio tipado con `.call` / `.useQuery` / `.useMutation` por método |
| `createServiceHook` | — | `useService` currificado con un nombre de servicio |

Además de hooks de contexto:

| Hook | Propósito |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Acceder al cliente sin procesar desde el contexto |
| `useNetronConnection` | Estado reactivo de la conexión |
| `useDefaults` | Leer los valores predeterminados a nivel de proveedor |
| `useHydration` | Estado de hidratación SSR |

> **Proxy vs. independiente.** El proxy `useService` expone
> `.call`, `.useQuery` y `.useMutation` por cada método.
> `useInfiniteQuery`, `useQueries` y `useSubscription` son
> **hooks independientes** — no son métodos del proxy. Llámalos
> directamente y construye el `queryKey` / `queryFn` (o `event`)
> por tu cuenta.

## `useQuery` — el caballo de batalla {#usequery--the-workhorse}

Mediante el proxy tipado (recomendado — pasa un array de argumentos
posicionales; las opciones omiten `queryKey`/`queryFn` porque el proxy
los suministra):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Forma independiente — proporciona `queryKey` + `queryFn` tú mismo:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Qué obtienes de vuelta (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Observar una lectura aceptada (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` y `useSensitiveQuery` extienden
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` comienza en `0` y avanza de forma monótona una vez por cada lectura
  aceptada de caché entre todos los observadores (incluso cuando los payloads o las marcas de tiempo son iguales).
- `isReadConfirmed` es `true` solo cuando el valor mostrado proviene de una
  lectura aceptada para la clave actual: permanece en `true` durante una actualización
  en segundo plano hasta el primer fallo, y se limpia de inmediato ante un backoff de reintento
  (`onBackoff`), escrituras locales en caché (`set`/`update`), `invalidate`, errores,
  errores de selección, `initialData`/`placeholderData`/`keepPreviousData`, instantáneas SSR
  hidratadas o al añadir una página a una consulta infinita invalidada.
- **Observadores pasivos deshabilitados (`QueryObserverOptions`):** `useQuery` y
  `useQueries` permiten `{ queryKey, enabled: false }` **sin** `queryFn` para
  observar una clave compartida sin despachar trabajo RPC (`refetch()` sin un
  `queryFn` devuelve la instantánea confirmada actual).

### Opciones de consulta {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (cuando `retry` es un objeto):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Los reintentos son 3 por defecto y tienen un límite estricto de `MAX_RETRIES = 10`.
Los reintentos se detienen de inmediato ante errores no reintentables (`retryable === false`,
incluido `QueryCapacityError`), errores de aborto/cancelación, fallos de autenticación o
códigos de estado HTTP no reintentables (distintos de `ErrorCode.TOO_EARLY` y códigos
reintentables). Cuando un servidor devuelve una ventana de reintento (`retryAfterMs` o
`details.retryAfter`), `fetchWithRetry` usa `retryDelayFloorMs(err)` de
`@omnitron-dev/netron-protocol` para respetar el mayor valor entre el retardo de backoff y
la ventana del servidor, y rechaza de inmediato si la espera requerida supera
`maxDelay` o el límite del temporizador (`2_147_483_647` ms). El sondeo por intervalos comparte un
`setInterval` por `(cache, delay, queryKey)` entre observadores montados, omite
ticks mientras `fetchStatus === 'fetching'` (incluidas lecturas en cola y esperas de backoff
de reintento) y se pausa en pestañas ocultas salvo que se establezca
`refetchIntervalInBackground: true`.

### Clave de caché {#cache-key}

En la forma proxy la clave es `[service, method, ...args]`. Dos
componentes que llaman a la misma consulta comparten datos; una invalidación
actualiza ambos. En la forma independiente proporcionas el `queryKey`
directamente.

### `keepPreviousData` {#keeppreviousdata}

Cuando cambia el `queryKey` (paginación, filtrado, cambio de
selección), sigue mostrando los datos de la clave anterior mientras carga la nueva
en lugar de pasar en blanco al estado de carga. El
renderizado arrastrado se marca con `isPreviousData: true`:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

`isPreviousData` vuelve a `false` en cuanto se resuelve la nueva clave, y
`previousDataRef` vincula `{ key, data, dataUpdatedAt }` juntos para que los datos obsoletos
se revoquen de inmediato ante un error de clave, cambio de cliente o eliminación de caché.
Es compatible con `useQuery`, `useInfiniteQuery` y por consulta en
`useQueries`. Deshabilita `keepPreviousData` al cruzar límites de cuenta o de permisos
para que no se muestre la instantánea de un titular anterior mientras carga una vista
no autorizada (consulta [Caché — límites de cuenta y permisos](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — lecturas privadas con alcance por visita {#usesensitivequery}

Usa `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(exportado desde `@omnitron-dev/netron-react` y `@omnitron-dev/netron-react/hooks`,
y reexportado como `useNetronSensitiveQuery` desde `@omnitron-dev/prism/netron`)
al mostrar credenciales, códigos de recuperación, saldos de billetera u otros registros
sensibles que no deben permanecer en memoria entre pestañas ocultas, navegación o
cambios de acceso:

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` acepta `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
además de `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (por defecto
`false`) y `visitKey?: string | number`. Los reintentos automáticos (`retry: false`),
el sondeo periódico, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` y `refetchOnReconnect` se omiten deliberadamente:

- **Barreras de SSR y visibilidad:** Devuelve estado inactivo durante SSR, mientras está deshabilitado o
  mientras está oculto/desenfocado (excluido automáticamente de `QueryCache.dehydrate()`).
  En `pagehide`, `visibilitychange` oculto o `blur` (cuando
  `clearOnWindowBlur: true`, incluida la aplicación ante eventos `blur` perdidos mediante
  `document.hasFocus()`), se retira de forma síncrona mediante `flushSync`, elimina
  sus entradas privadas de caché y aborta las lecturas pendientes. Una barrera `pagehide`
  persiste entre desmontajes de observadores y nuevas visitas hasta que llega `pageshow`.
- **Aislamiento de visitas y caché:** Almacena las entradas en espacios de nombres de caché privados con clave
  por política, generación y `visitKey`, aislados de las entradas normales de `useQuery`
  con el mismo `queryKey` público, y nunca se inicializan al montar desde un
  lector saliente. Los métodos públicos `remove`, `invalidate`, `cancelAll` y las revocaciones 401/403
  siguen alcanzando cada variante sensible activa que coincida con ese `queryKey`
  público.
- **Restauración deduplicada y `refetch()`:** Volver mediante `pageshow` / visible
  / focus dispara una única lectura nueva compartida por caché, política, visita y clave
  sin importar `staleTime`. Llamar a `refetch()` retira el resultado privado actual
  de forma síncrona entre observadores compartidos y aborta cualquier lectura previa antes de
  volver a obtener datos (un refresco fallido limpia `data` a `undefined`). Al desmontar el último observador,
  los resultados completados expiran de inmediato mientras que las lecturas en curso retienen una
  microtarea para la reconexión de React StrictMode.

## `useMutation` — para escrituras {#usemutation--for-writes}

Mediante el proxy (`mutationFn` se suministra automáticamente;
el argumento de `mutate` es la tupla de argumentos del método `TArgs`):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Campos de `MutationResult`:

| Campo | Propósito |
| ----- | ------- |
| `mutate(variables)` | Mutación de tipo disparar y olvidar (*fire-and-forget*) |
| `mutateAsync(variables)` | Devuelve una `Promise` con el resultado |
| `isLoading` | Actualmente en ejecución (**no** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Banderas de estado |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Resultado, error, últimas variables |
| `context` | Valor devuelto por `onMutate` |
| `reset()` | Restablece el estado a inactivo (`idle`) |

Opciones: `mutationFn` (solo en forma independiente), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` e `invalidateQueries: QueryKey[]` (invalidadas al
tener éxito).

### Actualizaciones optimistas {#optimistic-updates}

Se accede a la caché mediante `client.getQueryCache()` para lecturas/escrituras
directas (`get` / `set`), y el propio cliente expone los
helpers `*Queries` (`cancelQueries`, `invalidateQueries`):

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — datos en tiempo real {#usesubscription--live-data}

`useSubscription` es un hook **independiente basado en eventos** (no es
un método en el proxy de servicio). Utiliza tareas nativas del protocolo de Netron
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EMIT` entrante) en
la primera conexión y al reconectar, funciona tanto bajo `<NetronProvider>` (omita
`backend`) como bajo `<MultiBackendProvider>` (pase `backend` indicando el nombre de un backend
WebSocket) y entrega los argumentos de `emit` del servidor como una tupla:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (último elemento), `history` (elementos
recibidos, limitados a 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (contador monótono por conexión), `gap` (contador de eventos perdidos),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Opciones:
`event` (obligatorio), `backend` (obligatorio bajo `MultiBackendProvider`, prohibido
bajo `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` y `onConnect` se disparan **solo después de una respuesta `accepted` del servidor**
(`null`/`undefined` o `{ success: true }`): una respuesta negativa remota establece
`status: 'refused'`, mientras que un error de transporte/tiempo de espera o un payload no válido establece
`'unconfirmed'`. Llamar a `resubscribe()` reintenta bajo demanda una suscripción rechazada o no confirmada,
y cancelar la suscripción anula las actualizaciones almacenadas en búfer del hook.
Complete una lectura autoritativa para el backend, evento, ámbito de acceso,
`generation` y `gap` actuales antes de suspender el sondeo HTTP de respaldo.

## `useInfiniteQuery` — paginación {#useinfinitequery--pagination}

Hook independiente. Proporcione `queryKey`, una función `queryFn` que recibe el
`pageParam` tipado, `getNextPageParam` e `initialPageParam`:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Las opciones también aceptan
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, además de `suspense`,
`useErrorBoundary` y `keepPreviousData` (con la misma semántica que
`useQuery`).

> Los tipos de consultas infinitas (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) se exportan desde la raíz del
> paquete.

## `useQueries` — lecturas en paralelo {#usequeries--parallel-reads}

Hook independiente. Cada entrada es una **configuración de consulta completa** (`queryKey`
+ `queryFn`, más cualquier opción por consulta), no una estructura
`{ service, method, args }`. Una función opcional `combine` reduce
los resultados a un valor personalizado:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

Con `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Cada entrada es un `QueryObserverResult<T>` (la misma estructura que
`QueryResult`, incluyendo `isPreviousData`, `lastReadRevision` e
`isReadConfirmed`, y aceptando entradas pasivas `{ queryKey, enabled: false }`
sin `queryFn`); todas las consultas se ejecutan en
paralelo. `suspense`, `useErrorBoundary` y `keepPreviousData`
se respetan **por consulta**.

## Suspense y límites de error {#suspense--error-boundaries}

**No** existe un hook `useSuspenseQuery`. Suspense es una **opción**
en los hooks existentes: `suspense: true` hace que el hook lance la
petición en curso para que el límite `<Suspense>` más cercano muestre su
respaldo hasta que se resuelvan los datos:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` vuelve a lanzar un error de consulta al límite de error
de React más cercano en lugar de devolverlo en `error`. Acepta un
booleano o un predicado `(error) => boolean` para un escalado
selectivo:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Tanto `suspense` como `useErrorBoundary` son compatibles con `useQuery`,
`useInfiniteQuery` y por consulta en `useQueries`. (Cuando `suspense`
está activado, los errores de consulta escalan al límite de error automáticamente).

## `useService` — proxy tipado {#useservice--typed-proxy}

El punto de entrada recomendado. Devuelve un proxy donde cada método
expone `.call`, `.useQuery` y `.useMutation`:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Los tipos fluyen desde la interfaz importada: sin sincronización de esquemas,
sin generación de código y sin divergencia de estructuras. (`useInfiniteQuery`, `useQueries` y
`useSubscription` son independientes; consulte sus secciones).

### Hook de servicio personalizado {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` es `useService` currificado
con un nombre de servicio, lo cual resulta útil cuando muchos componentes acceden al mismo
servicio.

## Autenticación {#authentication}

`@omnitron-dev/netron-react/auth` proporciona un contexto de autenticación y guardas
de ruta. Cree **un único** `AuthenticationClient` compartido y páselo tanto a
`NetronReactClient({ auth: { client: auth } })` como a `<AuthProvider client={auth} ...>`
para que las llamadas RPC salientes incluyan el token de sesión y `NetronReactClient` limpie
las consultas en caché al iniciar sesión, cerrar sesión o cambiar de cuenta (pasar `config={...}`
sin un `client` compartido aísla `AuthProvider` de `NetronReactClient`):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` devuelve `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`. (`useUser`, `useIsAuthenticated` y
`useAuthRequired` son selectores de conveniencia). `AuthProvider` escucha
los eventos `cross-tab-sync` de `AuthenticationClient` y extrae `user.roles`
y `user.permissions` directamente de `AuthContext.roles` / `permissions`.

### Guardas {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Guardas exportadas: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Soporte para múltiples backends {#multi-backend-support}

Cuando la aplicación se comunica con varios servidores Netron —por ejemplo, uno para
identidad, otro para medios y otro para analítica—, use
`createMultiBackendClient` (de **netron-browser**) +
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` también acepta `defaultBackend` y un
bloque `shared` (tiempo de espera / encabezados / autenticación aplicados a todos los backends);
`routing` admite `patterns` y mapas explícitos de `services`.

### Hooks conscientes del backend {#backend-aware-hooks}

| Hook | Propósito |
| ---- | --------- |
| `useBackend(name)` | Obtener el cliente tipado del backend por nombre |
| `useBackendConnectionState(name)` | Estado de conexión por backend |
| `useBackendService(backend, service)` | Servicio tipado de un backend específico |
| `useBackendQuery(backend, query)` | Consulta contra un backend específico |
| `useBackendMutation(backend, mutation)` | Mutación contra un backend específico |
| `useAllBackendsConnected()` | Verdadero si y solo si todos los backends están conectados |
| `useAnyBackendConnected()` | Verdadero si y solo si al menos uno está conectado |

### Componentes conscientes del backend {#backend-aware-components}

Consulte [renderizado consciente de la conexión](./multi-backend.md#connection-aware-rendering) para ver un ejemplo funcional con un único backend nombrado, un grupo de backends requeridos y un par de conmutación por error.

## Renderizado consciente de la conexión (backend único) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Gestión de la caché {#cache-management}

El **cliente** expone las operaciones generales sobre la caché;
`QueryCache` (a través de `client.getQueryCache()`) expone lecturas y
escrituras por clave.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

Métodos del cliente:

| Método | Efecto |
| ------ | ------ |
| `invalidateQueries(filters?)` | Marca las consultas coincidentes como obsoletas; los componentes suscritos vuelven a obtener los datos |
| `removeQueries(filters?)` | Elimina las consultas coincidentes de la caché |
| `cancelQueries(filters?)` | Aborta las consultas coincidentes en curso |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Precarga la caché sin renderizar (deduplica frente a peticiones en curso; omite si la cola de lectura está llena) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Limpia las cachés de consultas y mutaciones e incrementa la revisión del ámbito para que `<NetronProvider>` vuelva a montar los observadores sin reconectar |
| `clear()` | Elimina todo |
| `getQueryCache()` / `getMutationCache()` | Las cachés subyacentes (`getQueryCache().getReadStats()` devuelve contadores agregados de admisión de lectura) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Lee o actualiza funcionalmente los datos en caché de forma directa (emitiendo `'queryUpdated'`) |
| `getQueryState(queryKey)` | Lee el estado completo de una consulta |
| `dehydrate()` / `hydrate(state)` | SSR (véase más abajo) |

Métodos de `QueryCache` (para lecturas y escrituras directas en `onMutate`):

| Método | Efecto |
| ------ | ------ |
| `get(queryKey)` | Lee datos en caché sin suscribirse |
| `set(queryKey, data, staleTime?)` | Escribe en la caché |
| `invalidate(queryKey)` | Marca una clave como obsoleta |
| `remove(queryKey)` | Elimina una clave |
| `findAll(filters?)` | Lista las consultas coincidentes |
| `cancelAll(filters?)` | Aborta las consultas coincidentes en curso |
| `subscribe(queryKey, observer, cacheTime?)` | Suscripción a cambios de bajo nivel |

Los filtros son un objeto `QueryFilters` — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **no** un arreglo de claves
simple. La coincidencia parcial de claves es el comportamiento predeterminado:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## Soporte SSR {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

`client.dehydrate()` y `client.hydrate(dehydratedState)` funcionan directamente sin
indicadores SSR adicionales (`ssr.enabled` no se utiliza actualmente y `ssr.dehydrateTimeout` aún
no está implementado). Pase `dehydratedState` a `<NetronProvider>` para que
`useHydration()` exponga el indicador de hidratación a los componentes que deben evitar una
discordancia de hidratación en el primer renderizado. `<NetronProvider>` también protege
la hidratación de `dehydratedState` frente a cambios en el ámbito de consultas que ocurran entre
el renderizado inicial y la ejecución del efecto, de modo que no se apliquen datos SSR obsoletos tras un
restablecimiento de autenticación o de ámbito.

## Gestión del estado {#state-management}

`netron-react` **no** incluye una biblioteca de estado de propósito general.
(Se eliminó un módulo anterior de átomos `state/` no exportado; no existe
el subruta `@omnitron-dev/netron-react/state`). Para el estado local de la interfaz de usuario,
use las primitivas propias de React; para almacenes a nivel de aplicación, prefiera
`createPrismStore` / `createPersistedStore` de Prism desde
`@omnitron-dev/prism/state` (persistencia consciente de versiones). El estado del servidor
pertenece a la caché de consultas, no a un almacén
separado.

## Herramientas de desarrollo {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Andamiaje listo, aún sin renderizar.** `NetronDevtools` es actualmente
> un marcador de posición que renderiza `null` (la implementación completa del panel está
> pendiente). La subruta `/devtools` también exporta los helpers de
> registro (`setLogger`, `getLogger`, `setLogLevel`, `log`) y el
> tipo `DevToolsConfig`. No dependa todavía de un panel visual de
> herramientas de desarrollo.

## Pruebas {#testing}

`@omnitron-dev/netron-react/test` incluye un proveedor de pruebas en memoria
y helpers de simulación (sin WebSocket ni fetch reales):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` recibe `testConfig` (a partir del cual construye un
cliente) o un `client` que usted mismo haya construido con
`createTestClient`; no existe una prop `services`. Los mocks se
emparejan según el par `service.method` y responden con una `response` **estática**
o un `error` lanzado; `delay` es por mock y
`defaultDelay` es el valor de respaldo. No existe una forma de función por llamada,
por lo que un mock cuya respuesta deba depender de los argumentos debe ir en un
cliente construido manualmente en lugar de aquí.

`createMockService<T>(implementations)` es una herramienta independiente que
toma **un** argumento: el objeto de implementaciones de métodos,
el cual puede ser dinámico. Devuelve un objeto stub plano para inyectar
donde se espera una instancia de servicio; no registra
nada en el proveedor.

Para hooks, `createWrapper(client?, testConfig?)` devuelve un
envoltorio para `renderHook` alrededor del mismo proveedor.

También se exportan: `createTestClient`, los helpers de consulta
`waitForQuery` / `createQueryKey`, los helpers de aserción
`expectLoading` / `expectSuccess` / `expectError` y las utilidades de temporizadores
`advanceTimersAndFlush` / `nextTick`.

## Subrutas {#subpaths}

El paquete expone exactamente estos puntos de entrada:

| Subruta | Contenido |
| ------- | --------- |
| `@omnitron-dev/netron-react` | Raíz — cliente, proveedor, todos los hooks (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, clases de caché (`QueryCapacityError`, `QueryLimits`), multi-backend, hooks de contexto |
| `@omnitron-dev/netron-react/hooks` | Los hooks de forma aislada (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, utilidades de claves |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, guardas (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (marcador de posición) + utilidades de registro |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, utilidades de prueba |

`NetronReactClient`, `MultiBackendProvider`, los hooks multi-backend
y `useService` están todos en el punto de entrada **raíz** — no existe
ninguna subruta `/core`, `/service`, `/multi-backend` ni `/state`.

## Buenas prácticas {#best-practices}

- **Prefiere `useService` sobre `useQuery` directo.** Los tipos fluyen
  desde la interfaz; las refactorizaciones son seguras.
- **Un cliente por backend.** Trátalos como singletons de larga duración —
  recrearlos en cada render destruye la caché y la conexión.
- **Invalida con el filtro razonable más amplio.** Las mutaciones que
  afectan a múltiples vistas deben llamar a `invalidateQueries({ queryKey })`
  en el prefijo compartido más amplio.
- **Usa `select` para extraer porciones.** Reduce los re-renderizados cuando
  solo cambia una parte de `data`.
- **`keepPreviousData`** para paginación y filtrado, de modo que la interfaz
  no parpadee en vacío entre claves.
- **Actualizaciones optimistas** para obtener respuesta rápida; revierte en
  `onError`; invalida en `onSettled`.
- **`enabled: false`** para consultas condicionales — es mejor que un
  retorno anticipado en el componente (preserva la caché y el orden de los hooks).

## Antipatrones {#anti-patterns}

- **Llamar a `useQuery` dentro de bucles o condicionales.** Por las reglas de
  los hooks de React — usa `useQueries` para un conjunto dinámico.
- **Guardar resultados de consultas en el estado del componente.** Anula el
  uso compartido de la caché; lee directamente desde la caché en su lugar.
- **Buscar un hook `useSuspenseQuery`.** No existe — pasa
  `suspense: true` a `useQuery`.
- **Pasar un arreglo de claves sin envolver a `invalidateQueries`.** Recibe un
  objeto `QueryFilters`: `{ queryKey: [...] }`.
- **Reintentos personalizados encima de los reintentos del proveedor.** Los reintentos
  duplicados amplifican la carga de fallos.
- **Montar `<MultiBackendProvider>` por ruta.** Es estado a nivel de
  aplicación — móntalo una sola vez en la raíz.
- **Hacer polling en lugar de usar `useSubscription`** cuando el servidor emite
  el evento. Las suscripciones son más económicas y reactivas.

## Ver también {#see-also}

- [netron-browser](./browser.md) — el transporte subyacente
- [Caché](./caching.md) — funcionamiento interno de la caché e invalidación
- [SSR](./ssr.md) — renderizado en servidor e hidratación
- [Pruebas](./testing.md) — el proveedor de pruebas y los mocks
- [Multi-backend](./multi-backend.md) — enrutamiento entre múltiples servidores
- [Prism](../prism/index.md) — componentes de interfaz que se combinan con estos hooks
- [Resumen del frontend](../overview.md) — el panorama de los tres paquetes
