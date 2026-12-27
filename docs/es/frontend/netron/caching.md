---
sidebar_position: 6
id: "es/frontend/netron/caching"
slug: "/es/docs/frontend/netron/caching"
title: "Almacenamiento en caché"
description: "Caché LRU, stale-while-revalidate e invalidación por etiquetas."
locale: "es"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Almacenamiento en caché {#caching}

netron-browser almacena en caché las respuestas HTTP mediante su **interfaz HTTP fluida** (`HttpCacheManager`); netron-react añade encima una caché de consultas con suscripciones adaptadas a React.

## Dos capas de caché {#two-cache-layers}

| Capa | Cuándo usarla |
| ----- | ----------- |
| **Caché fluida de netron-browser** (`HttpCacheManager`) | JS estándar / web workers / clientes HTTP sin React |
| **QueryCache de netron-react** | Aplicaciones React — usada por `useQuery` |

Ambas comparten la misma semántica de TTL, stale-while-revalidate e invalidación por etiquetas. Elige una: no almacenes en caché por duplicado.

> La caché fluida es opcional por llamada (`.cache(...)`) en un
> servicio obtenido mediante `peer.queryFluentInterface(...)`. La
> ruta básica `createClient()` / `HttpClient` **no** almacena en
> caché; sus opciones `http.caching` / `http.cacheTTL` son
> actualmente inactivas.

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

| Opción | Valor por defecto | Significado |
| ------ | ------- | ------- |
| `staleTime` | `0` | Los datos permanecen vigentes durante N ms; mientras estén vigentes, no se vuelve a consultar al suscribirse |
| `cacheTime` | `5 * 60_000` | Se elimina de la caché N ms después de que el último suscriptor se desmonte |
| `refetchOnMount` | `true` | Vuelve a consultar cuando un componente se monta suscribiéndose a esta clave |
| `refetchOnWindowFocus` | `false` | Vuelve a consultar cuando la pestaña recupera el foco |
| `refetchOnReconnect` | `true` | Vuelve a consultar cuando se reconecta el WS o la red |
| `refetchInterval` | `false` | Consulta periódica en ms |
| `enabled` | `true` | Omite la consulta cuando es `false` |
| `placeholderData` | — | Valor inicial antes de la primera consulta |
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

Los argumentos se comparan por igualdad profunda: `{a:1, b:2}` y `{b:2, a:1}`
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

Los métodos de filtrado al estilo de TanStack residen en el **cliente**; los
métodos de lectura/escritura de bajo nivel residen en **QueryCache**
(`client.getQueryCache()`):

| Método | Reside en | Efecto |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | caché | Lee datos en caché sin suscribirse |
| `getQueryCache().set(key, data)` | caché | Escribe directamente en la caché |
| `invalidateQueries(filters)` | cliente | Marca como obsoleta → los suscriptores vuelven a consultar |
| `removeQueries(filters)` | cliente | Elimina de la caché |
| `cancelQueries(filters)` | cliente | Aborta consultas en curso que coincidan con el filtro |
| `prefetchQuery(key, fetcher)` | cliente | Precalienta la caché sin renderizar |
| `clear()` | cliente | Elimina todo |

Para modificar funcionalmente un valor en caché, lee y luego escribe:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Patrones de filtro {#filter-patterns}

Los métodos de filtrado del cliente aceptan un objeto `QueryFilters`:
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
Por defecto, `queryKey` realiza una coincidencia por prefijo; añade `exact: true` para
una coincidencia exacta.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forma funcional `predicate` te permite invalidar según la antigüedad,
el estado o cualquier condición personalizada.

## Estrategia stale-while-revalidate {#stale-while-revalidate}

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

`isStale` se expone en el resultado; los componentes pueden mostrar un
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
2. **Instantánea (snapshot)** para revertir en caso de error.
3. **Escritura optimista** para ofrecer respuesta inmediata en la interfaz.
4. **Reversión en caso de error**: restaurar la instantánea.
5. **Invalidar al finalizar**: volver a sincronizar con el estado real del servidor.

## Invalidación basada en etiquetas {#tag-based-invalidation}

Para clientes HTTP sin React, adjunta un `HttpCacheManager` al
peer y etiqueta las llamadas mediante `.cache({ tags })` en la interfaz fluida:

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

Las etiquetas son cadenas arbitrarias; patrones habituales:

- `user:<id>` — invalida las consultas de un usuario
- `tenant:<id>` — invalida las consultas de un inquilino
- `entity:<type>` — invalida una colección
- `feature:<flag>` — invalida cuando cambia una marca de funcionalidad

Una misma entrada de caché puede llevar múltiples etiquetas; invalidar cualquiera
de ellas elimina la entrada. `cache.invalidate()` también acepta una clave
`RegExp` o una cadena `'prefix*'` para invalidación basada en patrones.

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

Cuando el usuario pasa el cursor sobre un enlace, precarga los datos del destino para que
la vista de destino se renderice al instante.

## Estadísticas de la caché {#cache-stats}

El `HttpCacheManager` fluido expone estadísticas de aciertos y fallos:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Muéstralas en las herramientas de desarrollo o en un panel de métricas.

## Paridad con React Query {#react-query-parity}

La API QueryCache de netron-react es intencionadamente compatible con TanStack
Query a alto nivel; si ya has usado React
Query, el modelo mental se traslada directamente. Las diferencias:

- La clave de caché es `[service, method, args]`, no de formato libre.
- Respaldada por netron-browser, no por `fetch` sin procesar.
- Se suscribe mediante los hooks `useService` / `useQuery`; con la misma estructura.

## Buenas prácticas {#best-practices}

- **`staleTime` ≥ 30 s** para la mayoría de las consultas de lectura: evita
  reconsultas innecesarias.
- **`refetchOnWindowFocus: true`** para paneles de control y vistas de
  administración: mantiene los datos actualizados al volver a una pestaña.
- **Actualizaciones optimistas** para mutaciones con respuesta rápida, pero
  invalida siempre al finalizar para converger con el estado real del servidor.
- **Invalida por la clave más amplia que tenga sentido** tras las mutaciones:
  invalidar `['users']` después de crear un usuario cubre a quienes llaman a `list`,
  `count` y `getUser`.
- **Usa etiquetas en clientes sin React**: son más fáciles de razonar
  que los patrones de claves.
- **No almacenes en caché llamadas de mutación.** `delete` / `update` no
  deben leer nunca de la caché.

## Antipatrones {#anti-patterns}

- **`staleTime: 0` en todas partes.** Anula el propósito de la caché; cada montaje
  vuelve a consultar.
- **`cacheTime: Infinity`.** La caché crece sin límite; de todos modos, la primera llamada
  tras recargar la página es en frío.
- **Escrituras manuales en caché desde múltiples componentes.** Usa
  invalidación; las escrituras manuales divergen entre sí.
- **Almacenar en caché listas paginadas sin claves que contemplen la página.**
  `[users, list, {page: 1}]` y `[users, list, {page: 2}]`
  deben ser claves distintas.
- **Invalidar tras cada pulsación de tecla.** Aplica debounce o muévelo a
  `onBlur`.

## Véase también {#see-also}

- [Cliente del navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluido / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Múltiples backends](./multi-backend.md) — caché compartida entre backends
