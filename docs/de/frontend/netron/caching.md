---
sidebar_position: 6
id: "de/frontend/netron/caching"
slug: "/de/docs/frontend/netron/caching"
title: "Zwischenspeicherung (Caching)"
description: "LRU-Cache, Stale-While-Revalidate und Tag-Invalidierung."
locale: "de"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# Zwischenspeicherung (Caching) {#caching}

netron-browser speichert HTTP-Antworten über seine **Fluent-HTTP-Schnittstelle** (`HttpCacheManager`) zwischen; netron-react legt darüber einen Query-Cache mit React-fähigen Subscriptions.

## Zwei Cache-Ebenen {#two-cache-layers}

| Ebene | Wann verwenden |
| ----- | -------------- |
| **netron-browser Fluent-Cache** (`HttpCacheManager`) | Vanilla JS / Web Worker / Nicht-React-HTTP-Clients |
| **netron-react QueryCache** | React-Apps — verwendet von `useQuery` |

Beide teilen sich dieselbe Semantik für TTL, Stale-While-Revalidate und Tag-Invalidierung. Wählen Sie eine Ebene — cachen Sie nicht doppelt.

> Der Fluent-Cache ist pro Aufruf opt-in (`.cache(...)`) auf einem Service, der über `peer.queryFluentInterface(...)` bezogen wird. Der einfache `createClient()`- / `HttpClient`-Pfad speichert **nicht** zwischen — seine Optionen `http.caching` / `http.cacheTTL` sind derzeit wirkungslos.

## netron-react QueryCache {#netron-react-querycache}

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

| Option | Standardwert | Bedeutung |
| ------ | ------------ | --------- |
| `staleTime` | `0` | Daten sind N ms lang aktuell (fresh); solange sie aktuell sind, erfolgt beim Abonnieren kein Refetch |
| `cacheTime` | `5 * 60_000` | Aus dem Cache entfernen, N ms nachdem der letzte Subscriber ausgehängt (unmounted) wurde |
| `refetchOnMount` | `true` | Erneut abrufen, wenn eine Komponente eingehängt (mounted) wird, die diesen Key abonniert |
| `refetchOnWindowFocus` | `false` | Erneut abrufen, wenn der Tab wieder den Fokus erhält |
| `refetchOnReconnect` | `true` | Erneut abrufen, wenn die WS- oder Netzwerkverbindung wiederhergestellt wird |
| `refetchInterval` | `false` | Periodischer Refetch in ms |
| `enabled` | `true` | Query überspringen, wenn `false` |
| `placeholderData` | — | Initialer Wert vor dem ersten Fetch |
| `select` | — | `data` pro Subscription transformieren |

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

Argumente werden per Deep-Equal verglichen — `{a:1, b:2}` und `{b:2, a:1}` stimmen überein.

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

Die Filtermethoden im TanStack-Stil befinden sich auf dem **Client**; die Low-Level-Lese- und Schreibmethoden befinden sich auf dem **QueryCache** (`client.getQueryCache()`):

| Methode | Befindet sich auf | Auswirkung |
| ------- | ----------------- | ---------- |
| `getQueryCache().get(key)` | Cache | Zwischengespeicherte Daten ohne Subscription lesen |
| `getQueryCache().set(key, data)` | Cache | Direkt in den Cache schreiben und laufende Lesevorgänge für diesen Key verdrängen |
| `getQueryCache().setError(key, error)` | Cache | Einen expliziten Fehlerzustand auf dem Query-Eintrag vermerken |
| `invalidateQueries(filters)` | Client | Passende reguläre und Infinite-Queries als veraltet (stale) markieren, während zwischengespeicherte Werte sichtbar bleiben; aktive Subscriber rufen neu ab (Infinite-Queries aktualisieren beibehaltene Seiten der Reihe nach und übernehmen sie gemeinsam) |
| `removeQueries(filters)` | Client | Aus dem Cache entfernen |
| `cancelQueries(filters)` | Client | Laufende Queries abbrechen, die dem Filter entsprechen |
| `prefetchQuery(key, fetcher)` | Client | Cache ohne Rendering vorwärmen |
| `clear()` | Client | Alles verwerfen |

Direkte Schreibvorgänge (`set`) und Invalidierung verdrängen laufende Lesevorgänge und signalisieren einen Abbruch, sodass eine verspätete Antwort einer früheren Anfrage keinen neueren Zustand überschreiben kann. Reguläre Queries und Infinite-Queries speichern getrennte Cache-Einträge, während Client-Filtermethoden (`invalidateQueries`, `removeQueries`, `cancelQueries`) beide anhand derselben `QueryFilters` erfassen.

### Konto- und Berechtigungsgrenzen {#account-and-permission-boundaries}

Das Ändern von Authentifizierungsdaten auf einem bestehenden Transport partitioniert den `QueryCache` nicht automatisch. Um zu verhindern, dass zwischengespeicherte Lesevorgänge eines Kontos oder einer Rolle nach einem Benutzerwechsel oder dem Entzug von Zugriffsrechten erscheinen:

- Nehmen Sie den aktiven Konto- oder Berechtigungs-Scope in den Query-Key auf, wenn zwischengespeicherte Ansichten einen Identitätswechsel überdauern können.
- Deaktivieren Sie `keepPreviousData` über Workspace- oder Autorisierungsgrenzen hinweg.
- Rufen Sie beim Abmelden oder Kontowechsel `client.clear()` auf, erstellen Sie einen neuen `NetronReactClient` oder mounten Sie `NetronProvider` / `MultiBackendProvider` mit einem neuen React-`key` neu.

Um einen zwischengespeicherten Wert funktional zu aktualisieren, lesen Sie ihn zuerst und schreiben ihn dann zurück:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Filtermuster {#filter-patterns}

Die Filtermethoden des Clients erwarten ein `QueryFilters`-Objekt — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` ist standardmäßig ein Präfixabgleich; fügen Sie `exact: true` für eine exakte Übereinstimmung hinzu.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Die funktionale `predicate`-Form ermöglicht Ihnen eine Invalidierung nach Alter, Zustand oder jeder beliebigen eigenen Bedingung.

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

`isStale` wird im Ergebnis bereitgestellt — Komponenten können einen dezenten „Aktualisierung läuft“-Indikator anzeigen, während Stale-While-Revalidate ausgeführt wird.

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
1. **Abbrechen (Cancel)**, um Race Conditions mit laufenden Fetches zu vermeiden.
2. **Snapshot** für das Rollback.
3. **Optimistisches Schreiben** für sofortiges UI-Feedback.
4. **Rollback bei Fehler** — Snapshot wiederherstellen.
5. **Bei Abschluss invalidieren (settled)** — erneut mit dem Serverzustand synchronisieren.

## Tag-basierte Invalidierung {#tag-based-invalidation}

Für Nicht-React-HTTP-Clients hängen Sie einen `HttpCacheManager` an den Peer an und versehen Aufrufe über das Fluent-Interface `.cache({ tags })` mit Tags:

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

Tags sind beliebige Strings — typische Muster:

- `user:<id>` — Queries eines einzelnen Benutzers invalidieren
- `tenant:<id>` — Queries eines einzelnen Mandanten invalidieren
- `entity:<type>` — eine einzelne Collection invalidieren
- `feature:<flag>` — invalidieren, wenn ein Feature-Flag umgeschaltet wird

Ein einzelner Cache-Eintrag kann mehrere Tags tragen; das Invalidieren eines beliebigen Tags entfernt den Eintrag. `cache.invalidate()` akzeptiert zudem ein Key-`RegExp` oder einen `'prefix*'`-String für eine musterbasierte Invalidierung.

## Prefetching {#prefetching}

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

Wenn ein Benutzer über einen Link fährt, laden Sie die Daten des Ziels vorab, sodass die Zielansicht sofort gerendert wird.

## Cache-Statistiken {#cache-stats}

Der Fluent-`HttpCacheManager` stellt Hit-/Miss-Statistiken bereit:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Stellen Sie diese in den DevTools oder einem Metrik-Dashboard dar.

## Parität zu React Query {#react-query-parity}

Die QueryCache-API von netron-react ist auf hoher Ebene bewusst mit TanStack Query kompatibel — wenn Sie bereits React Query verwendet haben, lässt sich das mentale Modell direkt übertragen. Die Unterschiede:

- Der Cache-Key ist `[service, method, args]` und nicht frei wählbar.
- Basiert auf netron-browser und nicht auf rohem fetch.
- Abonniert über `useService`- / `useQuery`-Hooks; gleiches Format.

## Best Practices {#best-practices}

- **`staleTime` ≥ 30 s** für die meisten Lese-Queries — spart unnötige Refetches.
- **`refetchOnWindowFocus: true`** für Dashboards und Admin-Oberflächen — hält Daten aktuell, nachdem man zu einem Tab zurückkehrt.
- **Optimistische Updates** für Mutationen mit schnellem Feedback — aber nach Abschluss (settled) immer invalidieren, um mit dem Serverzustand zu konvergieren.
- **Nach Mutationen mit dem breitesten sinnvollen Key invalidieren** — das Invalidieren von `['users']` nach dem Erstellen eines Benutzers erfasst Aufrufer von `list` + `count` + `getUser`.
- **Tags für Nicht-React-Clients verwenden** — leichter nachzuvollziehen als Key-Muster.
- **Mutierende Aufrufe nicht cachen.** `delete` / `update` sollten niemals aus dem Cache lesen.

## Anti-Patterns {#anti-patterns}

- **`staleTime: 0` überall.** Macht Caching zunichte; jeder Mount löst einen Refetch aus.
- **`cacheTime: Infinity`.** Der Cache wächst unbegrenzt; der erste Aufruf nach einem Neuladen der Seite ist ohnehin kalt.
- **Manuelle Cache-Schreibvorgänge aus mehreren Komponenten.** Verwenden Sie Invalidierung; manuelle Schreibvorgänge driften auseinander.
- **Paginierte Listen ohne seitenbewusste Keys cachen.** `[users, list, {page: 1}]` und `[users, list, {page: 2}]` müssen separate Keys sein.
- **Nach jedem Tastenanschlag invalidieren.** Entprellen (Debounce) oder auf `onBlur` verschieben.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent-`HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-Backend](./multi-backend.md) — gemeinsamer Cache über mehrere Backends hinweg
