---
sidebar_position: 6
id: "de/frontend/netron/caching"
slug: "/de/docs/frontend/netron/caching"
title: "Zwischenspeicherung (Caching)"
description: "LRU-Cache, Stale-while-revalidate und Tag-Invalidierung."
locale: "de"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# Zwischenspeicherung (Caching) {#caching}

`netron-browser` speichert HTTP-Antworten über seine **Fluent-HTTP-Schnittstelle** (`HttpCacheManager`) im Cache; `netron-react` legt darüber einen Query-Cache mit React-spezifischen Subscriptions.

## Zwei Cache-Ebenen {#two-cache-layers}

| Ebene | Wann verwenden |
| ----- | -------------- |
| **Fluent-Cache von netron-browser** (`HttpCacheManager`) | Vanilla-JS / Web Worker / Nicht-React-HTTP-Clients |
| **QueryCache von netron-react** | React-Apps — wird von `useQuery` verwendet |

Beide teilen sich dieselbe Semantik für TTL, Stale-while-revalidate und Tag-Invalidierung. Wählen Sie eine Ebene — vermeiden Sie doppeltes Caching.

> Der Fluent-Cache wird pro Aufruf über `.cache(...)` auf einem Service aktiviert, der über `peer.queryFluentInterface(...)` bezogen wurde. Der einfache Pfad über `createClient()` / `HttpClient` speichert **nicht** im Cache — seine Optionen `http.caching` / `http.cacheTTL` sind derzeit wirkungslos.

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
| `staleTime` | `0` | Daten gelten für N ms als frisch; solange sie frisch sind, erfolgt beim Abonnieren kein Refetch |
| `cacheTime` | `5 * 60_000` | Nach dem Unmounten des letzten Abonnenten für N ms im Cache behalten, danach entfernen |
| `refetchOnMount` | `true` | Erneut abrufen, wenn eine Komponente gemountet wird, die diesen Schlüssel abonniert |
| `refetchOnWindowFocus` | `true` | Erneut abrufen, wenn der Tab wieder den Fokus erhält |
| `refetchOnReconnect` | `true` | Erneut abrufen, wenn WebSocket / Netzwerk erneut verbunden wird |
| `refetchInterval` | `false` | Periodischer Refetch in ms (teilt sich einen Timer pro `(cache, delay, queryKey)` über alle Observer hinweg; überspringt laufende/eingereihte/Backoff-Ticks sowie ungültige Werte oder Werte `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Intervall-Polling fortsetzen, während der Tab ausgeblendet ist (`document.hidden`) |
| `enabled` | `true` | Query überspringen, wenn `false` |
| `placeholderData` | — | Initialwert vor dem ersten Abruf |
| `select` | — | `data` pro Subscription transformieren |

### Cache-Schlüssel {#cache-key}

Erzeugt aus `[service, method, args]`:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argumente werden per Deep-Equal verglichen — `{a:1, b:2}` und `{b:2, a:1}` stimmen überein. Low-Level-Hilfsfunktionen für Schlüsselabgleich und Batching (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) lassen sich ebenfalls direkt aus `@omnitron-dev/netron-react/cache` importieren.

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

Die Filtermethoden im TanStack-Stil liegen auf dem **Client**; die Low-Level-Methoden zum Lesen und Schreiben liegen auf dem **QueryCache** (`client.getQueryCache()`):

| Methode | Liegt auf | Wirkung |
| ------- | --------- | ------- |
| `getQueryCache().get(key)` | Cache | Zwischengespeicherte Daten lesen, ohne zu abonnieren |
| `getQueryCache().set(key, data)` | Cache | Direkt in den Cache schreiben und laufende Lesevorgänge für diesen Schlüssel ablösen |
| `getQueryCache().setError(key, error)` | Cache | Expliziten Fehlerzustand für den Query-Eintrag vermerken |
| `getQueryCache().getReadStats()` | Cache | Aggregierte Zähler für die Lese-Zulassung (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — ohne Schlüssel, Benutzer oder Payloads |
| `invalidateQueries(filters)` | Client | Passende reguläre und Infinite-Queries als veraltet (stale) markieren und dabei zwischengespeicherte Werte sichtbar halten; aktive Abonnenten rufen neu ab (Infinite-Queries aktualisieren beibehaltene Seiten der Reihe nach und committen gemeinsam) |
| `removeQueries(filters)` | Client | Aus dem Cache entfernen |
| `cancelQueries(filters)` | Client | Laufende Queries abbrechen, die dem Filter entsprechen |
| `prefetchQuery(key, (signal) => ..., opts?)` | Client | Cache ohne Rendering vorwärmen; schließt sich einem bereits ausstehenden Lesevorgang auch bei voller Warteschlange an, überspringt ansonsten bei Sättigung ohne Cache-Zustand anzulegen |
| `resetQueryScope()` | Client | Die Query-Scope-Revision (`getQueryScopeRevision()`) erhöhen, Query- und Mutation-Caches leeren und Provider benachrichtigen |
| `clear()` | Client | Alles verwerfen |

Direkte Schreibvorgänge (`set`) und Invalidierungen lösen laufende Lesevorgänge ab und signalisieren einen Abbruch, sodass eine verspätete Antwort einer früheren Anfrage keinen neueren Zustand überschreiben kann. Jeder Query-Snapshot verfolgt `QueryRead` (`lastReadRevision: number` und `isReadConfirmed: boolean`): `lastReadRevision` steigt monoton einmal pro akzeptiertem Cache-Lesevorgang über alle Observer hinweg, während lokale Schreibvorgänge (`set`/`update`), `invalidate`, `setError`, Retry-Backoff (`onBackoff`) und SSR-Hydration `isReadConfirmed` auf `false` zurücksetzen, ohne `lastReadRevision` zurückzudrehen. Ein erneutes Mounten mit beibehaltenen Daten und einem vermerkten Fehler zeigt den Status `'error'`, anstatt den fehlgeschlagenen Hintergrund-Lesevorgang zu verbergen. Reguläre Queries und Infinite-Queries speichern getrennte Cache-Einträge, während die Filtermethoden des Clients (`invalidateQueries`, `removeQueries`, `cancelQueries`) beide über dieselben `QueryFilters` abgleichen.

### Konto- und Berechtigungsgrenzen {#account-and-permission-boundaries}

Nachdem der Transport eine etwaige Token-Aktualisierung abgeschlossen hat, löscht ein abschließendes `401` oder `403` sowohl reguläre als auch Infinite-Einträge für genau diesen Query-Schlüssel (einschließlich beibehaltener Seiten und Cursor) und verwirft jede über `keepPreviousData` angezeigte Kopie. Ein vorübergehender Ausfall kann die letzte erfolgreiche Antwort sichtbar lassen, während nach einer Zugriffsverweigerung ein späterer Ausfall das Ergebnis leer hält.

Wenn der Server vor dem nächsten Lesevorgang ein Ereignis zum Widerruf des Zugriffs sendet, markieren Sie den betroffenen Schlüssel sofort:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` bricht ausstehende Lesevorgänge für diesen Schlüssel ab, sodass eine verspätete Antwort ihn nicht wieder füllen kann, und Observer ignorieren `initialData` und `placeholderData`, solange die Verweigerung bis zu einem nachfolgenden erfolgreichen Lesevorgang oder expliziten Schreibvorgang zwischengespeichert ist.

Ab Omnitron 0.4.42 überwacht `NetronReactClient` automatisch seinen konfigurierten `AuthenticationClient` über `watchAuthScope` (unter Verwendung einer `WeakRef`, sodass der Client nicht im Speicher festgehalten wird) und setzt die Query- und Mutation-Caches zurück, sobald sich der authentifizierte Scope ändert (Benutzer-ID, Sitzungs-ID, Rollen, Berechtigungen, Scopes, Token-Typ/-Aussteller/-Zielgruppe, opake Tokens oder nicht-leere Kontext-Metadaten). Gewöhnliche Token-Aktualisierungen, die denselben verifizierten Scope beibehalten, lassen den Cache intakt.

Wenn Ihre Anwendung eine Autorisierungsgrenze außerhalb des Auth-Tokens selbst wechselt (zum Beispiel einen aktiven Workspace, Mandanten oder eine Organisation), setzen Sie den Cache-Scope explizit zurück, ohne Transportverbindungen zu trennen:

- Rufen Sie `client.resetQueryScope()` auf einem Single-Backend-`NetronReactClient` auf (`<NetronProvider>` verschlüsselt seinen Kontext-Teilbaum über `getQueryScopeRevision()`, sodass Observer sauber neu mounten, während die Transport-Zuständigkeit außerhalb der mit Key versehenen Grenze bleibt).
- Übergeben Sie eine opake `cacheScope`-Prop (eine Mandanten-/Organisations-/Berechtigungsrevision, niemals ein Token) an `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Nehmen Sie den aktiven Workspace oder Mandanten in den Query-Schlüssel auf und deaktivieren Sie `keepPreviousData`, wenn Autorisierungsgrenzen überschritten werden.
- Verwenden Sie [`useSensitiveQuery`](./react.md#usesensitivequery) für Ansichten, die bei `pagehide`, ausgeblendetem Tab oder Verlust des Fensterfokus synchron zurückgezogen werden müssen. Sensitive Varianten liegen in privaten Cache-Namespaces, die von gewöhnlichen `useQuery`-Einträgen isoliert (und von `dehydrate()` ausgeschlossen) sind, laufen sofort ab, wenn der letzte Observer unmountet, und werden dennoch durch öffentliches `remove(queryKey)`, `invalidate(queryKey)`, `cancelAll` sowie `401`/`403`-Zugriffsverweigerungen widerrufen.

### Begrenzte gemeinsame Lesevorgänge und Abbruch {#bounded-shared-reads-and-cancellation}

Jeder `QueryCache` erzwingt nach der Koaleszenz des Query-Schlüssels und vor dem RPC-Versand einen eigenen `QueryScheduler` pro Cache. Konfigurieren Sie Grenzwerte über `QueryLimits` auf `NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) oder `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>`:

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

Ungültige Grenzwerte lösen einen `RangeError` aus. Unterschiedliche Lesevorgänge jenseits der FIFO-Warteschlange werden mit `QueryCapacityError` (`retryable === false`) abgelehnt, während Wiederholungsversuche denselben Zulassungs-Slot behalten. `QueryCache` verfolgt zudem aktivierte aktive Leser getrennt von passiven Listenern: Wenn der letzte aktivierte Observer unmountet oder deaktiviert wird, bricht ein nicht beibehaltener Hintergrund-Lesevorgang nach einem Microtask ab (wobei React `StrictMode` und erneute Subscriptions durch Geschwisterkomponenten erhalten bleiben). Explizite `refetch()`-, `prefetchQuery()`- und `suspense: true`-Abrufe bleiben über das Unmounten hinaus erhalten.

Um einen zwischengespeicherten Wert funktional zu patchen, lesen und anschließend schreiben:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Filtermuster {#filter-patterns}

Die Filtermethoden des Clients erwarten ein `QueryFilters`-Objekt — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` ist standardmäßig ein Präfix-Abgleich; fügen Sie `exact: true` für einen exakten Abgleich hinzu.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Mit der funktionalen Form `predicate` können Sie nach Alter, Zustand oder beliebigen eigenen Bedingungen invalidieren.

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

`isStale` wird im Ergebnis bereitgestellt — Komponenten können einen dezenten Hinweis wie „wird aktualisiert“ anzeigen, während Stale-while-revalidate läuft.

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
1. **Abbrechen (Cancel)**, um Wettlaufsituationen mit laufenden Abrufen zu vermeiden.
2. **Snapshot** für ein Rollback erstellen.
3. **Optimistisches Schreiben** für sofortiges UI-Feedback.
4. **Rollback bei Fehler** — Snapshot wiederherstellen.
5. **Invalidieren nach Abschluss (on settled)** — wieder mit dem Serverzustand synchronisieren.

## Tag-basierte Invalidierung {#tag-based-invalidation}

Für Nicht-React-HTTP-Clients hängen Sie einen `HttpCacheManager` an den Peer und versehen Aufrufe über das Fluent-`.cache({ tags })` mit Tags:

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

- `user:<id>` — alle Queries eines Benutzers invalidieren
- `tenant:<id>` — alle Queries eines Mandanten invalidieren
- `entity:<type>` — eine Collection invalidieren
- `feature:<flag>` — invalidieren, wenn ein Feature-Flag umschaltet

Ein einzelner Cache-Eintrag kann mehrere Tags tragen; das Invalidieren eines beliebigen davon entfernt den Eintrag und löst alle passenden laufenden ausstehenden Lesevorgänge ab. `cache.invalidate()` akzeptiert auch einen Schlüssel-`RegExp` oder einen `'prefix*'`-String für musterbasierte Invalidierung.

`HttpCacheManager` stellt außerdem ein `scope`-Objekt bereit, das bei `clear()` rotiert wird (wodurch laufende Befüllungen widerrufen und der Deduplizierungs-Scope zurückgesetzt wird), `getShared(key, fetcher, options, onEntry?, signal?)`, um gleichzeitige Cache-Misses mit übereinstimmender Cache-Policy und sortierten Tags zusammenzuführen, sowie eine kombinierte Verdrängung nach Schreibreihenfolge über `maxEntries` + `maxSizeBytes` (übergroße Einträge umgehen die Speicherung und löschen jeden älteren Wert unter diesem Schlüssel, ohne unbeteiligte Einträge zu verdrängen). Im `QueryBuilder` begrenzt `.dedupe(intentId)` die Deduplizierung laufender Anfragen auf `(transport, cacheManager.scope, service, method, intent, optimistic)` (ein optimistischer Schreibvorgang dedupliziert nur mit explizitem `.dedupe(intentId)`), `.optimistic()` und `.background()` lassen sich nicht kombinieren, und `.invalidateOn(tags)` invalidiert Tags bei Erfolg einmalig innerhalb des ursprünglichen `cacheManager.scope`.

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
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Wenn der Benutzer mit der Maus über einen Link fährt, laden Sie die Daten des Ziels vorab, sodass die Zielansicht sofort gerendert wird. Der `fetcher` erhält ein `AbortSignal`; `prefetchQuery` schließt sich einem bereits ausstehenden Lesevorgang für denselben Schlüssel an, selbst wenn die Lese-Warteschlange voll ist, und überspringt ansonsten bei gesättigter Kapazität ohne Cache-Zustand anzulegen (wobei `getReadStats().rejected` hochgezählt wird).

## Cache-Statistiken {#cache-stats}

Der Fluent-`HttpCacheManager` stellt Treffer-/Fehlversuchs-Statistiken (Hit/Miss) bereit:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Stellen Sie diese in Devtools oder einem Metrik-Dashboard dar.

## Parität zu React Query {#react-query-parity}

Die QueryCache-API von `netron-react` ist auf hoher Ebene bewusst kompatibel zu TanStack Query — wenn Sie React Query verwendet haben, lässt sich das mentale Modell direkt übertragen. Die Unterschiede:

- Der Cache-Schlüssel ist `[service, method, args]` statt frei wählbar.
- Gestützt durch `netron-browser`, nicht durch rohes `fetch`.
- Abonniert wird über die Hooks `useService` / `useQuery`; gleiche Form.

## Best Practices {#best-practices}

- **`staleTime` ≥ 30 s** für die meisten Lese-Queries — spart unnötige Refetches.
- **`refetchOnWindowFocus: true`** für Dashboards und Admin-Oberflächen — hält Daten nach der Rückkehr zu einem Tab frisch.
- **Optimistische Updates** für Mutationen mit schnellem Feedback — aber nach Abschluss immer invalidieren, um wieder mit dem Serverzustand zu konvergieren.
- **Nach dem breitesten sinnvollen Schlüssel invalidieren** nach Mutationen — das Invalidieren von `['users']` nach dem Anlegen eines Benutzers erfasst Aufrufer von `list` + `count` + `getUser`.
- **Tags für Nicht-React-Clients verwenden** — leichter nachzuvollziehen als Schlüsselmuster.
- **Keine mutierenden Aufrufe cachen.** `delete` / `update` sollten niemals aus dem Cache lesen.

## Anti-Patterns {#anti-patterns}

- **`staleTime: 0` überall.** Hebelt das Caching aus; bei jedem Mount
  wird erneut abgerufen.
- **`cacheTime: Infinity`.** Der Cache wächst unbegrenzt; der erste Aufruf
  nach einem Neuladen der Seite ist ohnehin kalt.
- **Manuelle Schreibvorgänge in den Cache aus mehreren Komponenten.** Verwenden Sie
  Invalidierung; manuelle Schreibvorgänge laufen auseinander.
- **Caching paginierter Listen ohne seitenabhängige Keys.**
  `[users, list, {page: 1}]` und `[users, list, {page: 2}]`
  müssen separate Keys sein.
- **Invalidierung nach jedem Tastenanschlag.** Nutzen Sie Debouncing oder verlagern Sie
  die Invalidierung auf `onBlur`.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-Backend](./multi-backend.md) — gemeinsamer Cache über Backends hinweg
