---
sidebar_position: 6
id: "es/frontend/netron/caching"
slug: "/es/docs/frontend/netron/caching"
title: "Caché"
description: "Caché LRU, stale-while-revalidate e invalidación por etiquetas."
locale: "es"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Caché {#caching}

netron-browser almacena en caché las respuestas HTTP a través de su **interfaz HTTP fluida** (`HttpCacheManager`); netron-react añade encima una caché de consultas con suscripciones adaptadas a React.

## Dos capas de caché {#two-cache-layers}

| Capa | Cuándo usarla |
| ---- | ------------- |
| **Caché fluida de netron-browser** (`HttpCacheManager`) | JS puro / web workers / clientes HTTP sin React |
| **QueryCache de netron-react** | Aplicaciones React — utilizada por `useQuery` |

Ambas comparten la misma semántica de TTL, stale-while-revalidate e invalidación por etiquetas. Elija una — no almacene en caché por partida doble.

> La caché fluida es opcional por llamada (`.cache(...)`) en un
> servicio obtenido mediante `peer.queryFluentInterface(...)`. La
> ruta básica `createClient()` / `HttpClient` **no** almacena en caché —
> sus opciones `http.caching` / `http.cacheTTL` están actualmente
> inactivas.

## QueryCache de netron-react {#netron-react-querycache}

Utilizada automáticamente por cada `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Opción | Predeterminado | Significado |
| ------ | -------------- | ----------- |
| `staleTime` | `0` | Los datos son vigentes durante N ms; mientras estén vigentes, no se vuelve a consultar al suscribirse |
| `cacheTime` | `5 * 60_000` | Elimina de la caché N ms después de que el último suscriptor se desmonte |
| `refetchOnMount` | `true` | Vuelve a consultar cuando un componente se monta suscribiéndose a esta clave |
| `refetchOnWindowFocus` | `true` | Vuelve a consultar cuando la pestaña recupera el foco |
| `refetchOnReconnect` | `true` | Vuelve a consultar cuando el WS o la red se reconecta |
| `refetchInterval` | `false` | Nueva consulta periódica en ms (comparte un temporizador por `(cache, delay, queryKey)` entre observadores; omite ticks en vuelo, en cola o en backoff, y valores inválidos o `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Continúa el sondeo por intervalo mientras la pestaña está oculta (`document.hidden`) |
| `enabled` | `true` | Omite la consulta cuando es `false` |
| `placeholderData` | — | Valor inicial antes de la primera obtención |
| `select` | — | Transforma `data` por suscripción |

### Clave de caché {#cache-key}

Se genera a partir de `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Los argumentos se comparan mediante igualdad profunda — `{a:1, b:2}` y `{b:2, a:1}`
coinciden. Las utilidades de bajo nivel para coincidencia de claves y procesamiento por lotes (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) también se pueden importar directamente desde
`@omnitron-dev/netron-react/cache`.

### Acceso programático a la caché {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Los métodos de filtrado al estilo TanStack residen en el **cliente**; los
métodos de lectura y escritura de bajo nivel residen en el **QueryCache**
(`client.getQueryCache()`):

| Método | Reside en | Efecto |
| ------ | --------- | ------ |
| `getQueryCache().get(key)` | caché | Lee los datos en caché sin suscribirse |
| `getQueryCache().set(key, data)` | caché | Escribe directamente en la caché y reemplaza las lecturas en vuelo para esa clave |
| `getQueryCache().setError(key, error)` | caché | Registra un estado de error explícito en la entrada de consulta |
| `getQueryCache().getReadStats()` | caché | Contadores agregados de admisión de lecturas (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — sin claves, usuarios ni payloads |
| `invalidateQueries(filters)` | cliente | Marca como obsoletas las consultas regulares e infinitas que coincidan manteniendo visibles los valores en caché; los suscriptores activos vuelven a consultar (las consultas infinitas actualizan las páginas retenidas en orden y confirman juntas) |
| `removeQueries(filters)` | cliente | Elimina de la caché |
| `cancelQueries(filters)` | cliente | Aborta las consultas en vuelo que coincidan con el filtro |
| `prefetchQuery(key, (signal) => ..., opts?)` | cliente | Precarga la caché sin renderizar; se une a una lectura ya pendiente incluso cuando la cola está llena y, en caso contrario, se omite sin asignar estado de caché cuando hay saturación |
| `resetQueryScope()` | cliente | Incrementa la revisión del ámbito de consulta (`getQueryScopeRevision()`), limpia las cachés de consultas y mutaciones y notifica a los proveedores |
| `clear()` | cliente | Elimina todo |

Las escrituras directas (`set`) y la invalidación reemplazan las lecturas en vuelo y envían una señal
de cancelación para que una respuesta tardía de una petición anterior no pueda sobrescribir un estado
más reciente. Cada instantánea de consulta registra `QueryRead` (`lastReadRevision: number` y
`isReadConfirmed: boolean`): `lastReadRevision` avanza de forma monótona una vez por cada
lectura de caché aceptada entre observadores, mientras que las escrituras locales (`set`/`update`),
`invalidate`, `setError`, el backoff de reintento (`onBackoff`) y la hidratación SSR restablecen
`isReadConfirmed` a `false` sin revertir `lastReadRevision`. Al volver a montar
con datos retenidos y un error registrado se expone el estado `'error'` en lugar de
ocultar la lectura en segundo plano fallida. Las consultas regulares y las consultas infinitas almacenan entradas de caché separadas, mientras que
los métodos de filtrado del cliente (`invalidateQueries`, `removeQueries`, `cancelQueries`)
coinciden con ambas mediante el mismo `QueryFilters`.

### Límites de cuenta y permisos {#account-and-permission-boundaries}

Después de que el transporte finalice cualquier renovación de token, un `401` o `403` definitivo limpia
tanto las entradas regulares como las infinitas para esa clave de consulta exacta (incluidas las páginas
y cursores retenidos) y descarta cualquier copia mostrada mediante `keepPreviousData`. Una caída
transitoria puede dejar visible la última respuesta exitosa, mientras que una vez denegado el
acceso, una caída posterior mantiene el resultado vacío.

Cuando el servidor envía un evento de acceso revocado antes de la siguiente lectura, marca la
clave afectada de inmediato:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` cancela las lecturas pendientes para esa clave de modo que una respuesta tardía no pueda
volver a poblarla, y los observadores ignoran `initialData` y `placeholderData` mientras
la denegación permanezca en caché hasta una lectura exitosa posterior o una escritura explícita.

A partir de Omnitron 0.4.42, `NetronReactClient` observa automáticamente su
`AuthenticationClient` configurado mediante `watchAuthScope` (usando una `WeakRef` para que el cliente
no quede retenido en memoria) y restablece las cachés de consultas y mutaciones siempre que
cambie el ámbito autenticado (ID de usuario, ID de sesión, roles, permisos, scopes,
tipo/emisor/audiencia del token, tokens opacos o metadatos de contexto no vacíos).
Las renovaciones ordinarias de token que conservan el mismo ámbito verificado mantienen la caché
intacta.

Cuando tu aplicación cambia un límite de autorización fuera del propio token de autenticación
(por ejemplo, un espacio de trabajo, tenant u organización activa), restablece el
ámbito de la caché explícitamente sin cerrar las conexiones de transporte:

- Llama a `client.resetQueryScope()` en un `NetronReactClient` de un solo backend
  (`<NetronProvider>` asigna clave a su subárbol de contexto mediante `getQueryScopeRevision()` para que
  los observadores se vuelvan a montar limpiamente mientras la propiedad del transporte permanece fuera del límite
  con clave).
- Pasa una prop opaca `cacheScope` (una revisión de tenant/org/permisos, nunca un
  token) a `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Incluye el espacio de trabajo o tenant activo en la clave de consulta y deshabilita
  `keepPreviousData` al cruzar límites de autorización.
- Usa [`useSensitiveQuery`](./react.md#usesensitivequery) para vistas que deban
  retirarse de forma síncrona ante `pagehide`, pestaña oculta o pérdida de foco de la ventana. Las variantes
  sensibles viven en espacios de nombres de caché privados aislados de las entradas ordinarias de `useQuery`
  (y excluidos de `dehydrate()`), expiran de inmediato cuando el último
  observador se desmonta y siguen siendo revocadas por los métodos públicos `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` y por denegaciones de acceso 401/403.

### Lecturas compartidas acotadas y cancelación {#bounded-shared-reads-and-cancellation}

Cada `QueryCache` aplica un `QueryScheduler` por caché después de la coalescencia de claves de consulta
y antes del envío RPC. Configura los límites mediante `QueryLimits` en
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) o
`<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

Los límites inválidos lanzan `RangeError`. Las lecturas distintas que superen la cola FIFO se rechazan
con `QueryCapacityError` (`retryable === false`), mientras que los reintentos conservan el mismo
espacio de admisión. `QueryCache` también rastrea los lectores activos habilitados por separado de los
oyentes pasivos: cuando el último observador habilitado se desmonta o se deshabilita, una
lectura en segundo plano no retenida se aborta tras una microtarea (preservando React
StrictMode y la resuscripción de hermanos). Las consultas explícitas con `refetch()`,
`prefetchQuery()` y `suspense: true` permanecen retenidas tras el desmontaje.

Para aplicar un parche funcional a un valor en caché, lee y luego escribe:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Patrones de filtrado {#filter-patterns}

Los métodos de filtrado del cliente reciben un objeto `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` realiza por defecto una coincidencia por prefijo; añade `exact: true` para
una coincidencia exacta.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forma funcional `predicate` te permite invalidar por antigüedad,
estado o cualquier condición personalizada.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Flujo cuando el componente se monta:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` se expone en el resultado — los componentes pueden mostrar un
sutil indicador de «actualizando» mientras se ejecuta stale-while-revalidate.

## Actualizaciones optimistas {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Patrón:
1. **Cancelar** para evitar condiciones de carrera con consultas en vuelo.
2. **Instantánea** para revertir cambios.
3. **Escritura optimista** para ofrecer respuesta inmediata en la UI.
4. **Reversión ante error** — restaura la instantánea.
5. **Invalidar al finalizar** — vuelve a sincronizar con el estado real del servidor.

## Invalidación basada en etiquetas {#tag-based-invalidation}

Para clientes HTTP sin React, adjunta un `HttpCacheManager` al
peer y etiqueta las llamadas mediante el método fluido `.cache({ tags })`:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Las etiquetas son cadenas arbitrarias — patrones habituales:

- `user:<id>` — invalida las consultas de un usuario
- `tenant:<id>` — invalida las consultas de un tenant
- `entity:<type>` — invalida una colección
- `feature:<flag>` — invalida cuando cambia una bandera de funcionalidad

Una sola entrada de caché puede llevar múltiples etiquetas; al invalidar cualquiera
de ellas se elimina la entrada y se desvincula cualquier lectura pendiente en vuelo que coincida.
`cache.invalidate()` también acepta una `RegExp` de clave o una cadena `'prefix*'` para
la invalidación basada en patrones.

`HttpCacheManager` también expone un objeto `scope` que rota en `clear()` (revocando
los rellenos en vuelo y restableciendo el ámbito de deduplicación), `getShared(key, fetcher, options, onEntry?, signal?)`
para fusionar fallos de caché concurrentes que compartan una política de caché y etiquetas ordenadas coincidentes,
y expulsión combinada por orden de escritura `maxEntries` + `maxSizeBytes` (las entradas que superan el
tamaño máximo omiten el almacenamiento y limpian cualquier valor anterior en esa clave sin expulsar
entradas no relacionadas). En `QueryBuilder`, `.dedupe(intentId)` acota la deduplicación
en vuelo a `(transport, cacheManager.scope, service, method, intent, optimistic)`
(una escritura optimista solo se deduplica con un `.dedupe(intentId)` explícito),
`.optimistic()` y `.background()` no pueden combinarse, y `.invalidateOn(tags)`
invalida etiquetas una vez tras el éxito dentro del `cacheManager.scope` de origen.

## Precarga {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Cuando el usuario pasa el cursor sobre un enlace, precarga los datos del destino para que el
destino se renderice al instante. El `fetcher` recibe un `AbortSignal`;
`prefetchQuery` se une a una lectura ya pendiente para la misma clave incluso si la cola
de lectura está llena y, en caso contrario, se omite sin asignar estado de caché (incrementando
`getReadStats().rejected`) cuando la capacidad está saturada.

## Estadísticas de caché {#cache-stats}

El `HttpCacheManager` fluido expone estadísticas de aciertos y fallos:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Muéstralas en las herramientas de desarrollo o en un panel de métricas.

## Paridad con React Query {#react-query-parity}

La API de QueryCache de netron-react es intencionadamente compatible a alto nivel con TanStack
Query — si ya has usado React Query, el modelo mental se transfiere directamente. Las diferencias:

- La clave de caché es `[service, method, args]`, no de formato libre.
- Respaldada por netron-browser, no por fetch sin procesar.
- Se suscribe mediante los hooks `useService` / `useQuery`; misma forma.

## Buenas prácticas {#best-practices}

- **`staleTime` ≥ 30 s** para la mayoría de las consultas de lectura — evita recargas
  innecesarias.
- **`refetchOnWindowFocus: true`** para paneles de control y superficies de
  administración — mantiene los datos actualizados al volver a una pestaña.
- **Actualizaciones optimistas** para mutaciones con respuesta rápida — pero
  invalida siempre al finalizar para converger con el estado real del servidor.
- **Invalida por la clave más amplia que tenga sentido** después de las mutaciones —
  invalidar `['users']` tras crear un usuario abarca a los llamadores de `list`
  + `count` + `getUser`.
- **Usa etiquetas para clientes sin React** — son más fáciles de razonar
  que los patrones de claves.
- **No almacenes en caché llamadas de mutación.** `delete` / `update` nunca
  deben leer de la caché.

## Antipatrones {#anti-patterns}

- **`staleTime: 0` en todas partes.** Anula el almacenamiento en caché; cada montaje
  vuelve a obtener los datos.
- **`cacheTime: Infinity`.** La caché crece sin límites; de todos modos, la primera llamada
  tras recargar la página es en frío.
- **Escrituras manuales en la caché desde múltiples componentes.** Usa
  invalidación; las escrituras manuales se desincronizan.
- **Almacenar en caché listas paginadas sin claves que incluyan la página.**
  `[users, list, {page: 1}]` y `[users, list, {page: 2}]`
  deben ser claves separadas.
- **Invalidar después de cada pulsación de tecla.** Aplica debounce o muévelo a
  `onBlur`.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` / `.cache()` fluido
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — caché compartida entre backends
