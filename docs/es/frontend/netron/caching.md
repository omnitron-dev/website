---
sidebar_position: 6
id: "es/frontend/netron/caching"
slug: "/es/docs/frontend/netron/caching"
title: "Almacenamiento en caché"
description: "Caché LRU, stale-while-revalidate e invalidación por etiquetas."
locale: "es"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# Almacenamiento en caché {#caching}

netron-browser almacena en caché las respuestas HTTP a través de su **interfaz
HTTP fluida** (`HttpCacheManager`); netron-react añade encima una caché de
consultas con suscripciones adaptadas a React.

## Dos capas de caché {#two-cache-layers}

| Capa | Cuándo usarla |
| ---- | ------------- |
| **Caché fluida de netron-browser** (`HttpCacheManager`) | JS puro / web workers / clientes HTTP sin React |
| **QueryCache de netron-react** | Aplicaciones React — utilizada por `useQuery` |

Ambas comparten la misma semántica de TTL / stale-while-revalidate /
invalidación por etiquetas. Elige una — no hagas doble caché.

> La caché fluida es opcional por llamada (`.cache(...)`) en un servicio
> obtenido mediante `peer.queryFluentInterface(...)`. La ruta básica de
> `createClient()` / `HttpClient` **no** almacena en caché — sus opciones
> `http.caching` / `http.cacheTTL` están actualmente inactivas.

## QueryCache de netron-react {#netron-react-querycache}

Se utiliza automáticamente en cada `useQuery` / `useService(...).x.useQuery`:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Opción | Valor predeterminado | Significado |
| ------ | -------------------- | ----------- |
| `staleTime` | `0` | Los datos permanecen vigentes durante N ms; mientras estén vigentes, no se vuelve a consultar al suscribirse |
| `cacheTime` | `5 * 60_000` | Se elimina de la caché N ms después de que el último suscriptor se desmonte |
| `refetchOnMount` | `true` | Vuelve a consultar cuando un componente se monta suscribiéndose a esta clave |
| `refetchOnWindowFocus` | `false` | Vuelve a consultar cuando la pestaña recupera el foco |
| `refetchOnReconnect` | `true` | Vuelve a consultar cuando WS / la red se reconecta |
| `refetchInterval` | `false` | Reconsulta periódica en ms |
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

Los argumentos se comparan por igualdad profunda — `{a:1, b:2}` y `{b:2, a:1}`
coinciden.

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

Los métodos de filtro al estilo de TanStack residen en el **cliente**; los
métodos de lectura/escritura de bajo nivel residen en el **QueryCache**
(`client.getQueryCache()`):

| Método | Reside en | Efecto |
| ------ | --------- | ------ |
| `getQueryCache().get(key)` | caché | Lee datos en caché sin suscribirse |
| `getQueryCache().set(key, data)` | caché | Escribe directamente en la caché y reemplaza lecturas en curso para esa clave |
| `getQueryCache().setError(key, error)` | caché | Registra un estado de error explícito en la entrada de la consulta |
| `invalidateQueries(filters)` | cliente | Marca como obsoletas las consultas regulares e infinitas coincidentes manteniendo visibles los valores en caché; los suscriptores activos vuelven a consultar (las consultas infinitas actualizan las páginas retenidas en orden y confirman los cambios en conjunto) |
| `removeQueries(filters)` | cliente | Elimina de la caché |
| `cancelQueries(filters)` | cliente | Aborta las consultas en curso que coinciden con el filtro |
| `prefetchQuery(key, fetcher)` | cliente | Precarga la caché sin renderizar |
| `clear()` | cliente | Elimina todo |

Las escrituras directas (`set`) y la invalidación reemplazan las lecturas en
curso y emiten una señal de cancelación para que una respuesta tardía de una
solicitud anterior no sobrescriba el estado más reciente. Las consultas
regulares y las consultas infinitas almacenan entradas de caché separadas,
mientras que los métodos de filtro del cliente (`invalidateQueries`,
`removeQueries`, `cancelQueries`) coinciden con ambas mediante el mismo
`QueryFilters`.

### Límites de cuenta y permisos {#account-and-permission-boundaries}

Después de que el transporte finalice cualquier renovación de token, un `401` o
`403` definitivo borra tanto las entradas regulares como las infinitas para esa
clave de consulta exacta (incluidas las páginas retenidas y los cursores) y
descarta cualquier copia mostrada mediante `keepPreviousData`. Una interrupción
transitoria puede dejar visible la última respuesta exitosa, mientras que una
vez denegado el acceso, una interrupción posterior mantiene el resultado vacío.

Cuando el servidor envía un evento de acceso revocado antes de la siguiente
lectura, marca la clave afectada inmediatamente:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` cancela las lecturas pendientes para esa clave para que una respuesta
tardía no pueda volver a poblarla, y los observadores ignoran `initialData` y
`placeholderData` mientras el rechazo permanezca en caché hasta una lectura
exitosa posterior o una escritura explícita.

Cambiar las credenciales de autenticación en un transporte existente aún no
particiona automáticamente `QueryCache`. Para evitar que las lecturas en caché
de una cuenta o rol aparezcan después de cambiar de usuario o revocar el acceso:

- Incluye el ámbito de la cuenta o del permiso activo en la clave de consulta
  cuando las vistas en caché puedan sobrevivir a un cambio de identidad.
- Deshabilita `keepPreviousData` entre límites de espacio de trabajo o de
  autorización.
- Llama a `client.clear()`, construye un nuevo `NetronReactClient`, o vuelve a
  montar `NetronProvider` / `MultiBackendProvider` con una nueva `key` de React
  al cerrar sesión o cambiar de cuenta.

Para actualizar parcialmente un valor en caché de forma funcional, lee y luego
escribe:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Patrones de filtro {#filter-patterns}

Los métodos de filtro del cliente aceptan un objeto `QueryFilters` —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` es
una coincidencia por prefijo de forma predeterminada; añade `exact: true` para
una coincidencia exacta.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forma funcional `predicate` te permite invalidar por antigüedad, estado o
cualquier condición personalizada.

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
indicador sutil de «actualizando» mientras se ejecuta stale-while-revalidate.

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
1. **Cancelar** para evitar condiciones de carrera con consultas en curso.
2. **Instantánea** para revertir cambios.
3. **Escritura optimista** para una respuesta instantánea en la interfaz.
4. **Reversión en caso de error** — restaurar la instantánea.
5. **Invalidar al finalizar** — resincronizar con la verdad del servidor.

## Invalidación basada en etiquetas {#tag-based-invalidation}

Para clientes HTTP sin React, adjunta un `HttpCacheManager` al par y etiqueta
las llamadas mediante el método fluido `.cache({ tags })`:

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
- `tenant:<id>` — invalida las consultas de un inquilino
- `entity:<type>` — invalida una colección
- `feature:<flag>` — invalida cuando cambia una bandera de funcionalidad

Una misma entrada de caché puede tener múltiples etiquetas; invalidar
cualquiera de ellas elimina la entrada. `cache.invalidate()` también acepta una
`RegExp` de clave o una cadena `'prefix*'` para invalidación basada en
patrones.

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Cuando el usuario pasa el cursor sobre un enlace, precarga los datos del destino
para que se renderice al instante.

## Estadísticas de la caché {#cache-stats}

El `HttpCacheManager` fluido expone estadísticas de aciertos y fallos:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Muéstralas en herramientas de desarrollo o en un panel de métricas.

## Paridad con React Query {#react-query-parity}

La API de QueryCache de netron-react es intencionadamente compatible con
TanStack Query a alto nivel — si has usado React Query, el modelo mental se
traslada directamente. Las diferencias:

- La clave de caché es `[service, method, args]`, no de formato libre.
- Respaldada por netron-browser, no por `fetch` sin procesar.
- Se suscribe mediante los hooks `useService` / `useQuery`; misma estructura.

## Buenas prácticas {#best-practices}

- **`staleTime` ≥ 30 s** para la mayoría de las consultas de lectura — ahorra
  reconsultas innecesarias.
- **`refetchOnWindowFocus: true`** para paneles de control y superficies de
  administración — mantiene los datos actualizados al volver a una pestaña.
- **Actualizaciones optimistas** para mutaciones con respuesta rápida — pero
  invalida siempre al finalizar para converger con la verdad del servidor.
- **Invalida por la clave más amplia que tenga sentido** después de las
  mutaciones — invalidar `['users']` después de crear un usuario cubre a los
  llamadores de `list` + `count` + `getUser`.
- **Usa etiquetas para clientes sin React** — son más fáciles de razonar que
  los patrones de claves.
- **No almacenes en caché llamadas de mutación.** `delete` / `update` nunca
  deben leer de la caché.

## Antipatrones {#anti-patterns}

- **`staleTime: 0` en todas partes.** Anula el propósito de la caché; cada
  montaje vuelve a consultar.
- **`cacheTime: Infinity`.** La caché crece sin límite; la primera llamada tras
  recargar la página está fría de todos modos.
- **Escrituras manuales en caché desde múltiples componentes.** Usa invalidación;
  las escrituras manuales se desincronizan.
- **Almacenar en caché listas paginadas sin claves conscientes de la página.**
  `[users, list, {page: 1}]` y `[users, list, {page: 2}]` deben ser claves
  separadas.
- **Invalidar después de cada pulsación de tecla.** Aplica debounce o muévelo a
  `onBlur`.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluido / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multibackend](./multi-backend.md) — caché compartida entre backends
