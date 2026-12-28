---
sidebar_position: 6
id: "es/frontend/netron/caching"
slug: "/es/docs/frontend/netron/caching"
title: "Caché"
description: "Caché LRU, stale-while-revalidate e invalidación por etiquetas."
locale: "es"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Caché {#caching}

netron-browser almacena en caché las respuestas HTTP mediante su **interfaz HTTP fluida** (`HttpCacheManager`); netron-react añade encima una caché de consultas con suscripciones compatibles con React.

## Dos capas de caché {#two-cache-layers}

| Capa | Cuándo usarla |
| ---- | ------------- |
| **Caché fluida de netron-browser** (`HttpCacheManager`) | JavaScript puro / Web Workers / clientes HTTP sin React |
| **QueryCache de netron-react** | Aplicaciones React — utilizada por `useQuery` |

Ambas comparten la misma semántica de TTL, stale-while-revalidate e invalidación por etiquetas. Elija una; no almacene en caché por duplicado.

> La caché fluida es opcional por llamada (`.cache(...)`) en un servicio obtenido mediante `peer.queryFluentInterface(...)`. La ruta básica `createClient()` / `HttpClient` **no** almacena en caché — sus opciones `http.caching` / `http.cacheTTL` actualmente no tienen efecto.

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
| `staleTime` | `0` | Los datos son vigentes durante N ms; mientras estén vigentes, no se vuelve a consultar al suscribirse |
| `cacheTime` | `5 * 60_000` | Se elimina de la caché N ms después de que el último suscriptor se desmonte |
| `refetchOnMount` | `true` | Vuelve a consultar cuando se monta un componente que se suscribe a esta clave |
| `refetchOnWindowFocus` | `true` | Vuelve a consultar cuando la pestaña recupera el foco |
| `refetchOnReconnect` | `true` | Vuelve a consultar cuando se reconecta el WebSocket o la red |
| `refetchInterval` | `false` | Nueva consulta periódica en ms |
| `enabled` | `true` | Omite la consulta cuando es `false` |
| `placeholderData` | — | Valor inicial antes de la primera petición |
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

Los argumentos se comparan por igualdad profunda — `{a:1, b:2}` y `{b:2, a:1}` coinciden. Los utilitarios de bajo nivel para coincidencia de claves y procesamiento por lotes (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) también se pueden importar directamente desde `@omnitron-dev/netron-react/cache`.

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

Los métodos de filtrado al estilo de TanStack residen en el **cliente**; los métodos de lectura/escritura de bajo nivel residen en **QueryCache** (`client.getQueryCache()`):

| Método | Reside en | Efecto |
| ------ | --------- | ------ |
| `getQueryCache().get(key)` | caché | Lee los datos en caché sin suscribirse |
| `getQueryCache().set(key, data)` | caché | Escribe directamente en la caché y reemplaza las lecturas en curso para esa clave |
| `getQueryCache().setError(key, error)` | caché | Registra un estado de error explícito en la entrada de la consulta |
| `invalidateQueries(filters)` | cliente | Marca como obsoletas las consultas regulares e infinitas coincidentes manteniendo visibles los valores en caché; los suscriptores activos vuelven a consultar (las consultas infinitas actualizan en orden las páginas retenidas y confirman los cambios de forma conjunta) |
| `removeQueries(filters)` | cliente | Elimina de la caché |
| `cancelQueries(filters)` | cliente | Aborta las consultas en curso que coincidan con el filtro |
| `prefetchQuery(key, fetcher)` | cliente | Precalienta la caché sin renderizar |
| `clear()` | cliente | Elimina todo |

Las escrituras directas (`set`) y la invalidación reemplazan las lecturas en curso y envían una señal de cancelación para que una respuesta tardía de una petición anterior no pueda sobrescribir un estado más reciente. Las consultas regulares y las consultas infinitas almacenan entradas de caché separadas, mientras que los métodos de filtrado del cliente (`invalidateQueries`, `removeQueries`, `cancelQueries`) coinciden con ambas mediante el mismo objeto `QueryFilters`.

### Límites de cuenta y permisos {#account-and-permission-boundaries}

Una vez que el transporte completa cualquier renovación de token, un código final `401` o `403` limpia tanto las entradas regulares como las infinitas para esa clave de consulta exacta (incluidas las páginas retenidas y los cursores) y descarta cualquier copia mostrada mediante `keepPreviousData`. Una interrupción transitoria puede dejar visible la última respuesta exitosa, mientras que una vez denegado el acceso, una interrupción posterior mantiene el resultado vacío.

Cuando el servidor envía un evento de revocación de acceso antes de la siguiente lectura, marque la clave afectada de inmediato:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` cancela las lecturas pendientes para esa clave para que una respuesta tardía no pueda volver a poblarla, y los observadores ignoran `initialData` y `placeholderData` mientras la denegación permanezca en caché hasta una lectura exitosa posterior o una escritura explícita.

Cambiar las credenciales de autenticación en un transporte existente tampoco particiona automáticamente `QueryCache`. Para evitar que las lecturas en caché de una cuenta o rol aparezcan después de cambiar de usuario o revocar el acceso:

- Incluya la cuenta activa o el alcance de permisos en la clave de caché cuando las vistas en caché puedan sobrevivir a un cambio de identidad.
- Desactive `keepPreviousData` entre límites de espacio de trabajo o de autorización.
- Llame a `client.clear()`, cree un nuevo `NetronReactClient` o vuelva a montar `NetronProvider` / `MultiBackendProvider` con una nueva `key` de React al cerrar sesión o cambiar de cuenta.

Para actualizar parcialmente un valor en caché de forma funcional, lea y luego escriba:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Patrones de filtro {#filter-patterns}

Los métodos de filtrado del cliente aceptan un objeto `QueryFilters` — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` realiza una coincidencia por prefijo de forma predeterminada; añada `exact: true` para exigir una coincidencia exacta.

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

`isStale` se expone en el resultado — los componentes pueden mostrar un indicador sutil de actualización mientras se ejecuta stale-while-revalidate.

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
2. **Capturar instantánea** para poder revertir.
3. **Escritura optimista** para ofrecer respuesta inmediata en la interfaz.
4. **Revertir en caso de error** — restaurar la instantánea.
5. **Invalidar al finalizar** — resincronizar con el estado real del servidor.

## Invalidación basada en etiquetas {#tag-based-invalidation}

Para clientes HTTP sin React, adjunte un `HttpCacheManager` al peer y etiquete las llamadas mediante la interfaz fluida `.cache({ tags })`:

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

Una misma entrada de caché puede llevar múltiples etiquetas; invalidar cualquiera de ellas elimina la entrada. `cache.invalidate()` también acepta una expresión regular `RegExp` de clave o una cadena `'prefix*'` para invalidación basada en patrones.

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

Cuando el usuario pasa el cursor sobre un enlace, precargue los datos del destino para que la vista se renderice al instante.

## Estadísticas de la caché {#cache-stats}

El `HttpCacheManager` fluido expone estadísticas de aciertos y fallos:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Muéstrelas en herramientas de desarrollo o en un panel de métricas.

## Paridad con React Query {#react-query-parity}

La API de QueryCache de netron-react es intencionadamente compatible a alto nivel con TanStack Query — si ya ha utilizado React Query, el modelo mental se transfiere directamente. Las diferencias son:

- La clave de caché es `[service, method, args]`, no de formato libre.
- Está respaldada por netron-browser, no por `fetch` directo.
- Se suscribe mediante los hooks `useService` / `useQuery`; mantiene la misma forma.

## Buenas prácticas {#best-practices}

- **`staleTime` ≥ 30 s** para la mayoría de las consultas de lectura — evita peticiones innecesarias.
- **`refetchOnWindowFocus: true`** para paneles de control y superficies de administración — mantiene los datos actualizados al volver a la pestaña.
- **Actualizaciones optimistas** para mutaciones que requieren respuesta rápida — pero invalide siempre al finalizar para converger con el estado del servidor.
- **Invalide por la clave más amplia que tenga sentido** tras las mutaciones — invalidar `['users']` después de crear un usuario cubre a quienes llaman a `list`, `count` y `getUser`.
- **Use etiquetas en clientes sin React** — son más fáciles de razonar que los patrones de claves.
- **No almacene en caché llamadas de mutación.** `delete` / `update` nunca deben leer desde la caché.

## Antipatrones {#anti-patterns}

- **`staleTime: 0` en todas partes.** Anula la utilidad de la caché; cada montaje vuelve a consultar.
- **`cacheTime: Infinity`.** La caché crece sin límite; además, la primera llamada tras recargar la página sigue siendo fría.
- **Escrituras manuales en caché desde múltiples componentes.** Use invalidación; las escrituras manuales tienden a desincronizarse.
- **Almacenar en caché listas paginadas sin claves conscientes de la página.** `[users, list, {page: 1}]` y `[users, list, {page: 2}]` deben ser claves distintas.
- **Invalidar tras cada pulsación de tecla.** Aplique debounce o muévalo a `onBlur`.

## Véase también {#see-also}

- [Cliente de navegador](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — `HttpCacheManager` fluido / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Múltiples backends](./multi-backend.md) — caché compartida entre backends
