---
sidebar_position: 6
id: "de/frontend/netron/caching"
slug: "/de/docs/frontend/netron/caching"
title: "Zwischenspeicherung (Caching)"
description: "LRU-Cache, Stale-while-Revalidate und Tag-basierte Invalidierung."
locale: "de"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# Zwischenspeicherung (Caching) {#caching}

netron-browser speichert HTTP-Antworten über seine **Fluent-HTTP-Schnittstelle** (`HttpCacheManager`) zwischen; netron-react legt darüber einen Query-Cache mit React-fähigen Subscriptions.

## Zwei Cache-Schichten {#two-cache-layers}

| Schicht | Wann verwenden |
| ----- | ----------- |
| **netron-browser Fluent-Cache** (`HttpCacheManager`) | Vanilla JS / Web Worker / Nicht-React-HTTP-Clients |
| **netron-react QueryCache** | React-Anwendungen — wird von `useQuery` verwendet |

Beide teilen dieselbe Semantik für TTL, Stale-while-Revalidate und Tag-Invalidierung. Wählen Sie eine Schicht — verwenden Sie kein doppeltes Caching.

> Der Fluent-Cache ist pro Aufruf über `.cache(...)` auf einem Service optional aktivierbar, der über `peer.queryFluentInterface(...)` bezogen wird. Der einfache Pfad über `createClient()` / `HttpClient` speichert **nicht** zwischen — seine Optionen `http.caching` / `http.cacheTTL` sind derzeit ohne Wirkung.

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

| Option | Standard | Bedeutung |
| ------ | ------- | ------- |
| `staleTime` | `0` | Daten gelten für N ms als aktuell; solange sie aktuell sind, erfolgt beim Abonnieren kein Refetch |
| `cacheTime` | `5 * 60_000` | Eintrag N ms nach dem Unmount des letzten Subscribers aus dem Cache entfernen |
| `refetchOnMount` | `true` | Erneut abrufen, wenn eine Komponente gemountet wird, die diesen Key abonniert |
| `refetchOnWindowFocus` | `false` | Erneut abrufen, wenn der Tab wieder den Fokus erhält |
| `refetchOnReconnect` | `true` | Erneut abrufen, wenn WS / Netzwerk wieder verbunden werden |
| `refetchInterval` | `false` | Periodischer Refetch in ms |
| `enabled` | `true` | Query überspringen, wenn `false` |
| `placeholderData` | — | Initialwert vor dem ersten Abruf |
| `select` | — | `data` pro Subscription transformieren |

### Cache-Key {#cache-key}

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

| Methode | Befindet sich auf | Wirkung |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | Cache | Zwischengespeicherte Daten ohne Subscription lesen |
| `getQueryCache().set(key, data)` | Cache | Direkt in den Cache schreiben und laufende Lesevorgänge für diesen Key ablösen |
| `getQueryCache().setError(key, error)` | Cache | Einen expliziten Fehlerzustand für den Query-Eintrag festhalten |
| `invalidateQueries(filters)` | Client | Passende reguläre und Infinite-Queries als veraltet markieren, während zwischengespeicherte Werte sichtbar bleiben; aktive Subscriber rufen neu ab (Infinite-Queries aktualisieren beibehaltene Seiten der Reihe nach und übernehmen sie gemeinsam) |
| `removeQueries(filters)` | Client | Aus dem Cache entfernen |
| `cancelQueries(filters)` | Client | Laufende Queries abbrechen, die dem Filter entsprechen |
| `prefetchQuery(key, fetcher)` | Client | Cache ohne Rendering vorwärmen |
| `clear()` | Client | Alles verwerfen |

Direkte Schreibvorgänge (`set`) und Invalidierungen lösen laufende Lesevorgänge ab und signalisieren einen Abbruch, sodass eine verspätete Antwort einer früheren Anfrage keinen neueren Zustand überschreiben kann. Reguläre Queries und Infinite-Queries speichern getrennte Cache-Einträge, während Client-Filtermethoden (`invalidateQueries`, `removeQueries`, `cancelQueries`) beide über dieselben `QueryFilters` erfassen.

### Konto- und Berechtigungsgrenzen {#account-and-permission-boundaries}

Nachdem der Transport eine eventuelle Token-Aktualisierung abgeschlossen hat, löscht ein finales `401` oder `403` sowohl reguläre als auch Infinite-Einträge für genau diesen Query-Key (einschließlich beibehaltener Seiten und Cursor) und verwirft jede über `keepPreviousData` angezeigte Kopie. Ein vorübergehender Ausfall kann die letzte erfolgreiche Antwort sichtbar lassen, wohingegen nach einer Zugriffsverweigerung ein späterer Ausfall das Ergebnis leer hält.

Wenn der Server vor dem nächsten Lesevorgang ein Ereignis über den Entzug von Berechtigungen sendet, markieren Sie den betroffenen Key sofort:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` bricht ausstehende Lesevorgänge für diesen Key ab, sodass eine verspätete Antwort ihn nicht erneut befüllen kann, und Observer ignorieren `initialData` sowie `placeholderData`, solange die Ablehnung zwischengespeichert ist, bis ein nachfolgender erfolgreicher Lesevorgang oder ein expliziter Schreibvorgang erfolgt.

Das Ändern von Authentifizierungsdaten auf einem bestehenden Transport partitioniert `QueryCache` weiterhin nicht automatisch. Um zu verhindern, dass zwischengespeicherte Lesevorgänge eines Kontos oder einer Rolle nach einem Benutzerwechsel oder Berechtigungsentzug erscheinen:

- Nehmen Sie das aktive Konto oder den Berechtigungs-Scope in den Query-Key auf, wenn zwischengespeicherte Ansichten einen Identitätswechsel überdauern können.
- Deaktivieren Sie `keepPreviousData` über Workspace- oder Autorisierungsgrenzen hinweg.
- Rufen Sie beim Abmelden oder Kontowechsel `client.clear()` auf, erstellen Sie einen neuen `NetronReactClient` oder mounten Sie `NetronProvider` / `MultiBackendProvider` mit einem neuen React-`key` neu.

Um einen zwischengespeicherten Wert funktional zu aktualisieren, lesen Sie ihn zunächst und schreiben ihn dann zurück:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Filtermuster {#filter-patterns}

Die Filtermethoden des Clients erwarten ein `QueryFilters`-Objekt — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` führt standardmäßig einen Präfix-Abgleich durch; fügen Sie `exact: true` für eine exakte Übereinstimmung hinzu.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Die funktionale Variante `predicate` ermöglicht es Ihnen, nach Alter, Zustand oder einer beliebigen benutzerdefinierten Bedingung zu invalidieren.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Ablauf beim Mounten der Komponente:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` wird im Ergebnis bereitgestellt — Komponenten können einen dezenten „Wird aktualisiert“-Indikator anzeigen, während Stale-while-Revalidate ausgeführt wird.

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
1. **Abbrechen (Cancel)**, um Race-Conditions mit laufenden Abrufen zu vermeiden.
2. **Snapshot** für ein Rollback.
3. **Optimistisch schreiben** für sofortiges UI-Feedback.
4. **Rollback bei Fehler** — Snapshot wiederherstellen.
5. **Nach Abschluss invalidieren** — erneut mit dem Server-Zustand synchronisieren.

## Tag-basierte Invalidierung {#tag-based-invalidation}

Für Nicht-React-HTTP-Clients hängen Sie einen `HttpCacheManager` an den Peer an und versehen Aufrufe über die Fluent-API `.cache({ tags })` mit Tags:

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

- `user:<id>` — Queries eines Benutzers invalidieren
- `tenant:<id>` — Queries eines Mandanten invalidieren
- `entity:<type>` — eine Collection invalidieren
- `feature:<flag>` — invalidieren, wenn ein Flag umschaltet

Ein einzelner Cache-Eintrag kann mehrere Tags tragen; das Invalidieren eines beliebigen dieser Tags entfernt den Eintrag. `cache.invalidate()` akzeptiert außerdem ein Key-`RegExp` oder einen `'prefix*'`-String für eine musterbasierte Invalidierung.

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

Wenn Benutzer den Mauszeiger über einen Link bewegen, rufen Sie die Daten des Ziels vorab ab, sodass die Zielseite sofort gerendert wird.

## Cache-Statistiken {#cache-stats}

Der Fluent-`HttpCacheManager` stellt Treffer-/Fehlversuchs-Statistiken bereit:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Diese lassen sich in DevTools oder einem Metrik-Dashboard anzeigen.

## Parität mit React Query {#react-query-parity}

Die QueryCache-API von netron-react ist auf hoher Ebene bewusst kompatibel zu TanStack Query — wenn Sie bereits mit React Query gearbeitet haben, lässt sich das mentale Modell direkt übertragen. Die Unterschiede:

- Der Cache-Key ist `[service, method, args]` und kein beliebiges Format.
- Basiert auf netron-browser, nicht auf rohem `fetch`.
- Subscriptions erfolgen über die Hooks `useService` / `useQuery`; identische Struktur.

## Bewährte Praktiken {#best-practices}

- **`staleTime` ≥ 30 s** für die meisten Lese-Queries — spart unnötige Refetches.
- **`refetchOnWindowFocus: true`** für Dashboards und Admin-Oberflächen — hält Daten aktuell, wenn man zu einem Tab zurückkehrt.
- **Optimistische Updates** für Mutationen mit schnellem Feedback — aber nach Abschluss immer invalidieren, um wieder mit dem Server-Zustand übereinzustimmen.
- **Nach Mutationen mit dem breitesten sinnvollen Key invalidieren** — das Invalidieren von `['users']` nach dem Anlegen eines Benutzers erfasst Aufrufer von `list` + `count` + `getUser`.
- **Tags für Nicht-React-Clients verwenden** — leichter nachvollziehbar als Key-Muster.
- **Keine mutierenden Aufrufe cachen.** `delete` / `update` sollten niemals aus dem Cache lesen.

## Anti-Patterns {#anti-patterns}

- **Überall `staleTime: 0`.** Macht das Caching wirkungslos; jeder Mount löst einen Refetch aus.
- **`cacheTime: Infinity`.** Der Cache wächst unbegrenzt; der erste Aufruf nach einem Seiten-Reload ist ohnehin kalt.
- **Manuelle Cache-Schreibvorgänge aus mehreren Komponenten.** Verwenden Sie Invalidierung; manuelle Schreibvorgänge laufen auseinander.
- **Paginierte Listen ohne seitenabhängige Keys cachen.** `[users, list, {page: 1}]` und `[users, list, {page: 2}]` müssen getrennte Keys sein.
- **Nach jedem Tastenanschlag invalidieren.** Nutzen Sie Debouncing oder wechseln Sie zu `onBlur`.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent-`HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-Backend](./multi-backend.md) — gemeinsamer Cache über mehrere Backends hinweg
