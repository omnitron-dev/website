---
sidebar_position: 6
id: "es/frontend/netron/caching"
slug: "/es/docs/frontend/netron/caching"
title: "Almacenamiento en caché"
description: "Caché LRU, stale-while-revalidate e invalidación por etiquetas."
locale: "es"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Almacenamiento en caché {#caching}

netron-browser almacena en caché las respuestas HTTP a través de su **interfaz HTTP fluida** (`HttpCacheManager`); netron-react añade encima una caché de consultas con suscripciones adaptadas a React.

## Dos capas de caché {#two-cache-layers}

| Capa | Cuándo usarla |
| ----- | ----------- |
| **Caché fluida de netron-browser** (`HttpCacheManager`) | JS estándar / Web Workers / clientes HTTP sin React |
| **QueryCache de netron-react** | Aplicaciones React — utilizada por `useQuery` |

Ambas comparten la misma semántica de TTL / stale-while-revalidate / invalidación por etiquetas. Elige una — no hagas doble almacenamiento en caché.

> La caché fluida es opcional por llamada (`.cache(...)`) en un
> servicio obtenido mediante `peer.queryFluentInterface(...)`. La
> ruta básica `createClient()` / `HttpClient` **no** almacena en caché —
> sus opciones `http.caching` / `http.cacheTTL` están actualmente
> inactivas.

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
| `staleTime` | `0` | Los datos son recientes durante N ms; mientras estén vigentes, no se vuelve a consultar al suscribirse |
| `cacheTime` | `5 * 60_000` | Elimina de la caché N ms después de que se desmonte el último suscriptor |
| `refetchOnMount` | `true` | Vuelve a consultar cuando se monta un componente que se suscribe a esta clave |
| `refetchOnWindowFocus` | `false` | Vuelve a consultar cuando la pestaña recupera el foco |
| `refetchOnReconnect` | `true` | Vuelve a consultar cuando se reconecta el WS / la red |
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

Los argumentos se comparan por igualdad profunda — `{a:1, b:2}` y `{b:2, a:1}` coinciden.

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

Los métodos de filtrado estilo TanStack viven en el **cliente**; los métodos de lectura/escritura de bajo nivel viven en **QueryCache** (`client.getQueryCache()`):

| Método | Vive en | Efecto |
| ------ | ------- | ------ |
| `getQueryCache().get(key)` | caché | Lee datos en caché sin suscribirse |
| `getQueryCache().set(key, data)` | caché | Escribe directamente en la caché y reemplaza las lecturas en curso para esa clave |
| `getQueryCache().setError(key, error)` | caché | Registra un estado de error explícito en la entrada de la consulta |
| `invalidateQueries(filters)` | cliente | Marca las consultas regulares e infinitas coincidentes como obsoletas manteniendo visibles los valores en caché; los suscriptores activos vuelven a consultar (las consultas infinitas actualizan las páginas retenidas en orden y confirman juntas) |
| `removeQueries(filters)` | cliente | Elimina de la caché |
| `cancelQueries(filters)` | cliente | Cancela las consultas en curso que coincidan con el filtro |
| `prefetchQuery(key, fetcher)` | cliente | Precalienta la caché sin renderizar |
| `clear()` | cliente | Elimina todo |

Las escrituras directas (`set`) y la invalidación reemplazan las lecturas en curso y señalan la cancelación para que una respuesta tardía de una petición anterior no pueda sobrescribir un estado más reciente. Las consultas regulares y las consultas infinitas almacenan entradas de caché separadas, mientras que los métodos de filtrado del cliente (`invalidateQueries`, `removeQueries`, `cancelQueries`) coinciden con ambas usando el mismo `QueryFilters`.

### Límites de cuenta y permisos {#account-and-permission-boundaries}

Cambiar las credenciales de autenticación en un transporte existente no particiona automáticamente `QueryCache`. Para evitar que las lecturas en caché de una cuenta o rol aparezcan después de cambiar de usuario o revocar el acceso:

- Incluye la cuenta activa o el ámbito de permisos en la clave de consulta cuando las vistas en caché puedan sobrevivir a un cambio de identidad.
- Desactiva `keepPreviousData` entre límites de espacios de trabajo o autorización.
- Llama a `client.clear()`, construye un nuevo `NetronReactClient` o vuelve a montar `NetronProvider` / `MultiBackendProvider` con una nueva `key` de React al cerrar sesión o cambiar de cuenta.

Para actualizar un valor en caché de forma funcional, lee y luego escribe:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Patrones de filtrado {#filter-patterns}

Los métodos de filtrado del cliente reciben un objeto `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` realiza una coincidencia por prefijo de forma predeterminada; añade `exact: true` para una coincidencia exacta.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

La forma funcional `predicate` permite invalidar por antigüedad, estado o cualquier condición personalizada.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Flujo cuando se monta el componente:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` se expone en el resultado — los componentes pueden mostrar un indicador sutil de «actualizando» mientras se ejecuta stale-while-revalidate.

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
1. **Cancelar** para evitar condiciones de carrera con peticiones en curso.
2. **Instantánea** para revertir cambios.
3. **Escritura optimista** para ofrecer respuesta inmediata en la interfaz.
4. **Revertir en caso de error** — restaurar la instantánea.
5. **Invalidar al finalizar** — resincronizar con la verdad del servidor.

## Invalidación basada en etiquetas {#tag-based-invalidation}

Para clientes HTTP sin React, adjunta un `HttpCacheManager` al peer y etiqueta las llamadas mediante la interfaz fluida `.cache({ tags })`:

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

Una misma entrada de caché puede llevar múltiples etiquetas; invalidar cualquiera de ellas elimina la entrada. `cache.invalidate()` también acepta una expresión regular (`RegExp`) de clave o una cadena `'prefix*'` para la invalidación basada en patrones.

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

Cuando el usuario pasa el cursor sobre un enlace, precarga los datos del destino para que se renderice al instante.

## Estadísticas de caché {#cache-stats}

La interfaz fluida `HttpCacheManager` expone estadísticas de aciertos y fallos:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Muéstralas en herramientas de desarrollo o en un panel de métricas.

## Paridad con React Query {#react-query-parity}

La API QueryCache de netron-react es intencionadamente compatible con TanStack Query a alto nivel — si has usado React Query, el modelo mental se traslada directamente. Las diferencias:

- La clave de caché es `[service, method, args]`, no de formato libre.
- Está respaldada por netron-browser, no por fetch sin procesar.
- Se suscribe mediante los hooks `useService` / `useQuery`; con la misma estructura.

## Buenas prácticas {#best-practices}

- **`staleTime` ≥ 30 s** para la mayoría de las consultas de lectura — evita reconsultas innecesarias.
- **`refetchOnWindowFocus: true`** para paneles de control y vistas de administración — mantiene los datos actualizados al volver a una pestaña.
- **Actualizaciones optimistas** para mutaciones con respuesta rápida — pero invalida siempre al finalizar para converger con la verdad del servidor.
- **Invalida por la clave más amplia que tenga sentido** después de las mutaciones — invalidar `['users']` tras crear un usuario abarca a quienes llaman a `list` + `count` + `getUser`.
- **Usa etiquetas para clientes sin React** — es más fácil razonar sobre ellas que sobre patrones de claves.
- **No almacenes en caché llamadas mutadoras.** `delete` / `update` nunca deben leer de la caché.

## Antipatrones {#anti-patterns}

- **`staleTime: 0` en todas partes.** Anula el propósito de la caché; cada montaje vuelve a consultar.
- **`cacheTime: Infinity`.** La caché crece sin límite; de todas formas, la primera llamada tras recargar la página es en frío.
- **Escrituras manuales en caché desde múltiples componentes.** Usa invalidación; las escrituras manuales se desincronizan.
- **Almacenar en caché listas paginadas sin claves conscientes de la página.** `[users, list, {page: 1}]` y `[users, list, {page: 2}]` deben ser claves separadas.
- **Invalidar tras cada pulsación de tecla.** Aplica debounce o muévelo a `onBlur`.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — interfaz fluida `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multibackend](./multi-backend.md) — caché compartida entre backends
