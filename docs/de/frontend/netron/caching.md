---
sidebar_position: 6
id: "de/frontend/netron/caching"
slug: "/de/docs/frontend/netron/caching"
title: "Zwischenspeicherung (Caching)"
description: "LRU-Cache, Stale-While-Revalidate und Tag-basierte Invalidierung."
locale: "de"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Zwischenspeicherung (Caching) {#caching}

netron-browser speichert HTTP-Antworten über seine **Fluent-HTTP-Schnittstelle** (`HttpCacheManager`) im Cache; netron-react legt darüber einen Query-Cache mit React-spezifischen Abonnements (Subscriptions).

## Zwei Cache-Ebenen {#two-cache-layers}

| Ebene | Wann verwenden |
| ----- | -------------- |
| **netron-browser Fluent-Cache** (`HttpCacheManager`) | Vanilla-JS / Web Worker / Nicht-React-HTTP-Clients |
| **netron-react QueryCache** | React-Apps — verwendet von `useQuery` |

Beide teilen sich dieselbe Semantik für TTL, Stale-While-Revalidate und Tag-Invalidierung. Wählen Sie eine Ebene — vermeiden Sie doppeltes Caching.

> Der Fluent-Cache ist pro Aufruf auf einem über `peer.queryFluentInterface(...)` bezogenen Service optional aktivierbar (`.cache(...)`). Der einfache Pfad über `createClient()` / `HttpClient` führt **kein** Caching durch — seine Optionen `http.caching` / `http.cacheTTL` sind derzeit wirkungslos.

## QueryCache von netron-react {#netron-react-querycache}

Wird automatisch von jedem `useQuery` / `useService(...).x.useQuery` verwendet:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Option | Standard | Bedeutung |
| ------ | -------- | --------- |
| `staleTime` | `0` | Daten gelten für N ms als aktuell (fresh); solange sie aktuell sind, erfolgt beim Abonnieren kein erneuter Abruf (Refetch) |
| `cacheTime` | `5 * 60_000` | Eintrag N ms nach dem Unmounten des letzten Abonnenten aus dem Cache entfernen |
| `refetchOnMount` | `true` | Erneut abrufen, wenn eine Komponente gemountet wird, die diesen Schlüssel abonniert |
| `refetchOnWindowFocus` | `false` | Erneut abrufen, wenn der Browser-Tab wieder den Fokus erhält |
| `refetchOnReconnect` | `true` | Erneut abrufen, wenn die WebSocket- oder Netzwerkverbindung wiederhergestellt wird |
| `refetchInterval` | `false` | Periodischer erneuter Abruf in ms |
| `enabled` | `true` | Query überspringen, wenn `false` |
| `placeholderData` | — | Anfangswert vor dem ersten Abruf |
| `select` | — | `data` pro Abonnement transformieren |

### Cache-Schlüssel {#cache-key}

Wird aus `[service, method, args]` generiert:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumente werden mittels Deep-Equal verglichen — `{a:1, b:2}` und `{b:2, a:1}` stimmen überein.

### Programmatischer Cache-Zugriff {#programmatic-cache-access}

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

Die Filtermethoden im TanStack-Stil befinden sich auf dem **Client**; die Low-Level-Lese-/Schreibmethoden befinden sich auf dem **QueryCache** (`client.getQueryCache()`):

| Methode | Befindet sich auf | Wirkung |
| ------- | ----------------- | ------- |
| `getQueryCache().get(key)` | Cache | Zwischengespeicherte Daten ohne Abonnement lesen |
| `getQueryCache().set(key, data)` | Cache | Direkt in den Cache schreiben |
| `invalidateQueries(filters)` | Client | Als veraltet markieren → Abonnenten rufen erneut ab |
| `removeQueries(filters)` | Client | Aus dem Cache entfernen |
| `cancelQueries(filters)` | Client | Laufende Queries abbrechen, die zum Filter passen |
| `prefetchQuery(key, fetcher)` | Client | Cache ohne Rendering vorwärmen |
| `clear()` | Client | Alles verwerfen |

Um einen zwischengespeicherten Wert funktional zu aktualisieren, lesen Sie ihn zuerst und schreiben ihn anschließend neu:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Filtermuster {#filter-patterns}

Die Filtermethoden des Clients akzeptieren ein `QueryFilters`-Objekt — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` führt standardmäßig einen Präfix-Abgleich durch; fügen Sie `exact: true` für eine exakte Übereinstimmung hinzu.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Mit der funktionalen `predicate`-Form können Sie nach Alter, Status oder einer beliebigen benutzerdefinierten Bedingung invalidieren.

## Stale-While-Revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Ablauf beim Mounten einer Komponente:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` wird im Ergebnis bereitgestellt — Komponenten können einen dezenten „Aktualisieren“-Indikator anzeigen, während Stale-While-Revalidate im Hintergrund läuft.

## Optimistische Updates {#optimistic-updates}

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

Muster:
1. **Abbrechen (Cancel)**, um Race Conditions mit laufenden Abrufen zu vermeiden.
2. **Snapshot**, für ein Rollback.
3. **Optimistisches Schreiben**, für sofortiges UI-Feedback.
4. **Rollback bei Fehler** — Snapshot wiederherstellen.
5. **Invalidierung nach Abschluss (on settled)** — erneute Synchronisierung mit dem wahren Serverzustand.

## Tag-basierte Invalidierung {#tag-based-invalidation}

Für Nicht-React-HTTP-Clients hängen Sie einen `HttpCacheManager` an den Peer an und versehen Aufrufe über das fließende `.cache({ tags })` mit Tags:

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

Tags sind beliebige Zeichenketten — typische Muster:

- `user:<id>` — Queries eines bestimmten Benutzers invalidieren
- `tenant:<id>` — Queries eines bestimmten Mandanten (Tenant) invalidieren
- `entity:<type>` — eine bestimmte Sammlung (Collection) invalidieren
- `feature:<flag>` — invalidieren, wenn ein Feature-Flag umgeschaltet wird

Ein einzelner Cache-Eintrag kann mehrere Tags tragen; das Invalidieren eines beliebigen Tags entfernt den Eintrag. `cache.invalidate()` akzeptiert für musterbasierte Invalidierungen außerdem einen Schlüssel-`RegExp` oder eine `'prefix*'`-Zeichenkette.

## Vorabladen (Prefetching) {#prefetching}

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

Wenn der Benutzer mit der Maus über einen Link fährt, laden Sie die Zieldaten vorab, sodass die Zielansicht sofort gerendert wird.

## Cache-Statistiken {#cache-stats}

Der Fluent-`HttpCacheManager` stellt Treffer-/Fehlversuchsstatistiken (Hits/Misses) bereit:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Stellen Sie diese in den Devtools oder einem Metrik-Dashboard dar.

## Parität mit React Query {#react-query-parity}

Die QueryCache-API von netron-react ist auf hoher Ebene bewusst kompatibel mit TanStack Query — wenn Sie bereits mit React Query gearbeitet haben, lässt sich das mentale Modell direkt übertragen. Die Unterschiede:

- Der Cache-Schlüssel ist `[service, method, args]` und nicht frei wählbar.
- Basierend auf netron-browser statt auf rohem `fetch`.
- Abonnements erfolgen über `useService`- / `useQuery`-Hooks; gleiche Struktur.

## Best Practices {#best-practices}

- **`staleTime` ≥ 30 s** für die meisten Lese-Queries — spart unnötige erneute Abrufe.
- **`refetchOnWindowFocus: true`** für Dashboards und Admin-Oberflächen — hält Daten aktuell, nachdem zu einem Tab zurückgekehrt wurde.
- **Optimistische Updates** für Mutationen mit schnellem Feedback — aber nach Abschluss immer invalidieren, um mit dem Serverzustand zu konvergieren.
- **Nach Mutationen mit dem breitesten sinnvollen Schlüssel invalidieren** — das Invalidieren von `['users']` nach dem Erstellen eines Benutzers erfasst Aufrufer von `list`, `count` und `getUser`.
- **Tags für Nicht-React-Clients verwenden** — leichter nachvollziehbar als Schlüsselmuster.
- **Keine mutierenden Aufrufe cachen.** `delete` / `update` sollten niemals aus dem Cache lesen.

## Anti-Patterns {#anti-patterns}

- **`staleTime: 0` überall.** Macht das Caching zunichte; jeder Mount löst einen erneuten Abruf aus.
- **`cacheTime: Infinity`.** Der Cache wächst unbegrenzt; der erste Aufruf nach einem Neuladen der Seite ist ohnehin kalt.
- **Manuelle Cache-Schreibvorgänge aus mehreren Komponenten.** Nutzen Sie Invalidierung; manuelle Schreibvorgänge laufen auseinander.
- **Caching paginierter Listen ohne seitenbewusste Schlüssel.** `[users, list, {page: 1}]` und `[users, list, {page: 2}]` müssen getrennte Schlüssel sein.
- **Invalidierung nach jedem Tastenanschlag.** Entprellen (Debounce) oder auf `onBlur` verschieben.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent-`HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-Backend](./multi-backend.md) — gemeinsamer Cache über mehrere Backends hinweg
