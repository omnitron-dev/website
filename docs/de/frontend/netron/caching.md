---
sidebar_position: 6
id: "de/frontend/netron/caching"
slug: "/de/docs/frontend/netron/caching"
title: "Zwischenspeicherung (Caching)"
description: "LRU-Cache, Stale-While-Revalidate und Tag-basierte Invalidierung."
locale: "de"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# Zwischenspeicherung (Caching) {#caching}

netron-browser speichert HTTP-Antworten über seine **Fluent-HTTP-Schnittstelle** (`HttpCacheManager`) im Cache zwischen; netron-react legt darüber einen Query-Cache mit React-fähigen Subscriptions.

## Zwei Cache-Schichten {#two-cache-layers}

| Schicht | Wann verwenden |
| ----- | ----------- |
| **netron-browser Fluent-Cache** (`HttpCacheManager`) | Vanilla-JS / Web Worker / HTTP-Clients ohne React |
| **netron-react QueryCache** | React-Anwendungen — wird von `useQuery` verwendet |

Beide teilen sich dieselbe Semantik für TTL, Stale-While-Revalidate und Tag-Invalidierung. Wählen Sie eine Schicht — cachen Sie nicht doppelt.

> Der Fluent-Cache ist pro Aufruf opt-in (`.cache(...)`) auf einem
> Service, der über `peer.queryFluentInterface(...)` bezogen wird. Der
> einfache `createClient()`- / `HttpClient`-Pfad cached **nicht**
> (`NetronClientOptions.http` besitzt keine Caching-Optionen; lediglich
> `HttpBackendOptions` für Multi-Backend behält wirkungslose Legacy-Felder
> `caching`/`cacheTTL`/`batching` bei).

## QueryCache in netron-react {#netron-react-querycache}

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
| `staleTime` | `0` | Daten sind N ms lang aktuell (fresh); solange sie aktuell sind, erfolgt beim Mounten/Abonnieren kein Refetch |
| `cacheTime` | `5 * 60_000` | Eintrag N ms nach dem Unmounten des letzten Subscribers aus dem Cache entfernen |
| `refetchOnWindowFocus` | `true` | Erneut abrufen, wenn der Tab wieder den Fokus erhält |
| `refetchOnReconnect` | `true` | Erneut abrufen, wenn WS / Netzwerk die Verbindung wiederherstellt |
| `refetchInterval` | `false` | Periodischer Refetch in ms (teilt sich einen Timer pro `(cache, delay, queryKey)` über alle Observer hinweg; überspringt laufende/eingereihte/Backoff-Ticks sowie ungültige oder Werte `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Intervall-Polling fortsetzen, während der Tab ausgeblendet ist (`document.hidden`) |
| `enabled` | `true` | Query bei `false` überspringen |
| `placeholderData` | — | Initialer Wert vor dem ersten Abruf |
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

Argumente werden per Deep-Equal verglichen — `{a:1, b:2}` und `{b:2, a:1}`
stimmen überein. Low-Level-Hilfsfunktionen für Schlüsselabgleich und Batching (`hashQueryKey`,
`matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`,
`calculateRetryDelay`, `createAbortSignal`) können ebenfalls direkt aus
`@omnitron-dev/netron-react/cache` importiert werden.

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
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

Die Filter-Methoden im TanStack-Stil befinden sich auf dem **Client**; die
Low-Level-Lese-/Schreibmethoden befinden sich auf dem **QueryCache**
(`client.getQueryCache()`):

| Methode | Befindet sich auf | Wirkung |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | Cache | Gecachte Daten ohne Subscription lesen |
| `getQueryCache().set(key, data)` | Cache | Direkt in den Cache schreiben und laufende Lesevorgänge für diesen Schlüssel verdrängen |
| `getQueryCache().setError(key, error)` | Cache | Expliziten Fehlerzustand auf dem Query-Eintrag vermerken |
| `getQueryCache().getReadStats()` | Cache | Aggregierte Zähler für die Lese-Zulassung (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) — ohne Schlüssel, Benutzer oder Payloads |
| `invalidateQueries(filters)` | Client | Passende reguläre und Infinite-Queries als veraltet (stale) markieren und dabei gecachte Werte sichtbar halten; aktive Subscriber rufen neu ab (Infinite-Queries aktualisieren beibehaltene Seiten der Reihe nach und committen gemeinsam) |
| `removeQueries(filters)` | Client | Aus dem Cache entfernen |
| `cancelQueries(filters)` | Client | Laufende Queries abbrechen, die dem Filter entsprechen |
| `prefetchQuery(key, (signal) => ..., opts?)` | Client | Cache ohne Rendering vorwärmen; schließt sich einem bereits ausstehenden Lesevorgang auch dann an, wenn die Warteschlange voll ist, und überspringt bei Sättigung andernfalls ohne Allokation von Cache-Zustand |
| `resetQueryScope()` | Client | Die Query-Scope-Revision (`getQueryScopeRevision()`) erhöhen, Query- + Mutation-Caches leeren und Provider benachrichtigen |
| `clear()` | Client | Alles verwerfen |

Direkte Schreibvorgänge (`set`) und Invalidierung verdrängen laufende Lesevorgänge und signalisieren
einen Abbruch, sodass eine verspätete Antwort einer früheren Anfrage keinen neueren
Zustand überschreiben kann. Jeder Query-Snapshot verfolgt `QueryRead` (`lastReadRevision: number` und
`isReadConfirmed: boolean`): `lastReadRevision` wird pro akzeptiertem Cache-Lesevorgang über alle Observer hinweg einmal monoton hochgezählt, während lokale Schreibvorgänge (`set`/`update`),
`invalidate`, `setError`, Retry-Backoff (`onBackoff`) und SSR-Hydration
`isReadConfirmed` auf `false` zurücksetzen, ohne `lastReadRevision` zurückzurollen. Ein erneutes Mounten
mit beibehaltenen Daten und einem vermerkten Fehler zeigt den Status `'error'` an, anstatt
den fehlgeschlagenen Hintergrund-Lesevorgang zu verbergen. Reguläre Queries und Infinite-Queries speichern getrennte Cache-Einträge, während
Client-Filtermethoden (`invalidateQueries`, `removeQueries`, `cancelQueries`)
beide anhand derselben `QueryFilters` erfassen.

### Konto- und Berechtigungsgrenzen {#account-and-permission-boundaries}

Nachdem der Transport eine eventuelle Token-Aktualisierung abgeschlossen hat, leert ein endgültiges `401` oder `403`
sowohl reguläre als auch Infinite-Einträge für exakt diesen Query-Schlüssel (einschließlich beibehaltener
Seiten und Cursor) und verwirft jede über `keepPreviousData` angezeigte Kopie. Ein vorübergehender
Ausfall kann die letzte erfolgreiche Antwort sichtbar lassen; sobald der Zugriff jedoch
verweigert wurde, hält ein späterer Ausfall das Ergebnis leer.

Wenn der Server ein Access-Revoked-Ereignis vor dem nächsten Lesevorgang pusht, markieren Sie den
betroffenen Schlüssel sofort:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` bricht ausstehende Lesevorgänge für diesen Schlüssel ab, sodass eine verspätete Antwort ihn nicht
erneut füllen kann, und Observer ignorieren `initialData` und `placeholderData`, solange
die Verweigerung bis zu einem nachfolgenden erfolgreichen Lesevorgang oder expliziten Schreibvorgang gecacht ist.

Ab Omnitron 0.4.42 überwacht `NetronReactClient` automatisch seinen konfigurierten
`AuthenticationClient` über `watchAuthScope` (unter Verwendung eines `WeakRef`, sodass der Client
nicht im Speicher gehalten wird) und setzt die Query- und Mutation-Caches immer dann zurück, wenn sich der
authentifizierte Scope ändert (Benutzer-ID, Sitzungs-ID, Rollen, Berechtigungen, Scopes,
Token-Typ/-Aussteller/-Zielgruppe, opake Tokens oder nicht-leere Kontext-Metadaten).
Gewöhnliche Token-Aktualisierungen, die denselben verifizierten Scope beibehalten, lassen den Cache
intakt.

Wenn Ihre Anwendung eine Autorisierungsgrenze außerhalb des Auth-Tokens selbst wechselt
(zum Beispiel einen aktiven Workspace, Mandanten oder eine Organisation), setzen Sie den
Cache-Scope explizit zurück, ohne Transportverbindungen zu trennen:

- Rufen Sie `client.resetQueryScope()` auf einem Single-Backend-`NetronReactClient` auf
  (`<NetronProvider>` versieht seinen Context-Teilbaum mit `getQueryScopeRevision()` als Key, sodass
  Observer sauber neu mounten, während die Transport-Eigentümerschaft außerhalb der mit Key versehenen
  Grenze bleibt).
- Übergeben Sie eine opake Prop `cacheScope` (eine Mandanten-/Organisations-/Berechtigungsrevision, niemals ein
  Token) an `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Nehmen Sie den aktiven Workspace oder Mandanten in den Query-Schlüssel auf und deaktivieren Sie
  `keepPreviousData`, wenn Autorisierungsgrenzen überschritten werden.
- Verwenden Sie [`useSensitiveQuery`](./react.md#usesensitivequery) für Ansichten, die sich
  bei `pagehide`, ausgeblendetem Tab oder Verlust des Fensterfokus synchron zurückziehen müssen. Sensitive
  Varianten leben in privaten Cache-Namespaces, die von gewöhnlichen `useQuery`-Einträgen isoliert sind
  (und von `dehydrate()` ausgeschlossen werden), verfallen sofort, wenn der letzte
  Observer unmountet, und werden dennoch durch öffentliches `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` und 401/403-Zugriffsverweigerungen widerrufen.

### Begrenzte gemeinsame Lesevorgänge und Abbruch {#bounded-shared-reads-and-cancellation}

Jeder `QueryCache` erzwingt nach der Query-Schlüssel-Koaleszierung und vor dem RPC-Versand einen `QueryScheduler` pro Cache. Konfigurieren Sie Grenzwerte über `QueryLimits` auf
`NetronReactClient` (`cache: { maxConcurrent, maxQueued }`) oder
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

Ungültige Grenzwerte werfen `RangeError`. Eigenständige Lesevorgänge jenseits der FIFO-Warteschlange werden
mit `QueryCapacityError` (`retryable === false`) abgewiesen, während Wiederholungsversuche denselben
Zulassungsplatz behalten. `QueryCache` verfolgt außerdem aktive aktivierte Leser getrennt von
passiven Listenern: Wenn der letzte aktivierte Observer unmountet oder deaktiviert wird, bricht ein
nicht beibehaltener Hintergrund-Lesevorgang nach einem Microtask ab (wobei React
StrictMode und ein erneutes Abonnieren durch Geschwisterkomponenten erhalten bleiben). Explizite `refetch()`-,
`prefetchQuery()`- und `suspense: true`-Abrufe bleiben über ein Unmount hinaus erhalten.

Um einen gecachten Wert direkt zu lesen oder funktional zu patchen, verwenden Sie
`client.getQueryData(queryKey)` und `client.setQueryData(queryKey, updater)`
(was `'queryUpdated'` an aktive Observer ausgibt):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Filter-Muster {#filter-patterns}

Die Filtermethoden des Clients akzeptieren ein `QueryFilters`-Objekt —
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` ist standardmäßig ein Präfix-Abgleich; fügen Sie `exact: true` für
einen exakten Abgleich hinzu.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Die funktionale `predicate`-Form ermöglicht die Invalidierung nach Alter,
Zustand oder einer beliebigen benutzerdefinierten Bedingung.

## Stale-While-Revalidate {#stale-while-revalidate}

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

`isStale` wird im Ergebnis bereitgestellt — Komponenten können einen
dezenten „Aktualisierung“-Indikator anzeigen, während Stale-While-Revalidate
läuft.

## Optimistische Aktualisierungen {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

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
1. **Abbrechen**, um Race-Conditions mit laufenden Abrufen zu vermeiden.
2. **Snapshot** für das Rollback erstellen.
3. **Optimistisches Schreiben** für sofortiges UI-Feedback.
4. **Rollback bei Fehler** — Snapshot wiederherstellen.
5. **Invalidieren bei Abschluss (`settled`)** — mit der Server-Wahrheit neu synchronisieren.

## Tag-basierte Invalidierung {#tag-based-invalidation}

Für HTTP-Clients ohne React hängen Sie einen `HttpCacheManager` an den
Peer an und versehen Aufrufe über das fluente `.cache({ tags })` mit Tags:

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
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Tags sind beliebige Zeichenketten — typische Muster:

- `user:<id>` — Queries eines einzelnen Benutzers invalidieren
- `tenant:<id>` — Queries eines einzelnen Mandanten invalidieren
- `entity:<type>` — eine einzelne Collection invalidieren
- `feature:<flag>` — invalidieren, wenn ein Flag umschaltet

Ein einzelner Cache-Eintrag kann mehrere Tags tragen; das Invalidieren eines beliebigen
Tags verwirft den Eintrag und löst alle passenden laufenden ausstehenden Lesevorgänge ab.
`cache.invalidate()` akzeptiert auch einen Schlüssel-`RegExp` oder eine `'prefix*'`-Zeichenkette für
musterbasierte Invalidierung.

`HttpCacheManager` stellt außerdem ein `scope`-Objekt bereit, das bei `clear()` rotiert wird (wodurch
laufende Befüllungen widerrufen und der Deduplizierungs-Scope zurückgesetzt wird), `getShared(key, fetcher, options, onEntry?, signal?)`
zur Zusammenführung gleichzeitiger Cache-Misses mit übereinstimmender Cache-Policy und sortierten Tags,
sowie eine kombinierte `maxEntries` + `maxSizeBytes`-Verdrängung nach Schreibreihenfolge (übergroße
Einträge umgehen die Speicherung und löschen jeden älteren Wert unter diesem Schlüssel, ohne
unbeteiligte Einträge zu verdrängen). Im `QueryBuilder` begrenzt `.dedupe(intentId)` die In-Flight-Deduplizierung
auf `(transport, cacheManager.scope, service, method, intent, optimistic)`
(ein optimistisches Schreiben dedupliziert nur mit explizitem `.dedupe(intentId)`),
`.optimistic()` und `.background()` können nicht kombiniert werden, und `.invalidateOn(tags)`
invalidiert Tags bei Erfolg einmalig innerhalb des ursprünglichen `cacheManager.scope`.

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
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Wenn der Benutzer über einen Link fährt, laden Sie die Daten des Ziels vorab, sodass die
Zielansicht sofort gerendert wird. Der `fetcher` erhält ein `AbortSignal`;
`prefetchQuery` schließt sich einem bereits ausstehenden Lesevorgang für denselben Schlüssel an, selbst wenn die Lese-Warteschlange
voll ist, und überspringt bei gesättigter Kapazität andernfalls ohne Allokation von Cache-Zustand (wobei
`getReadStats().rejected` erhöht wird).

## Cache-Statistiken {#cache-stats}

Der fluente `HttpCacheManager` stellt Treffer-/Fehlversuch-Statistiken bereit:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

In DevTools oder einem Metriken-Dashboard anzeigen.

## Parität mit React Query {#react-query-parity}

Die QueryCache-API von netron-react ist auf hoher Ebene bewusst
zu TanStack Query kompatibel — wenn Sie React
Query verwendet haben, lässt sich das mentale Modell direkt übertragen. Die Unterschiede:

- Der Cache-Schlüssel ist `[service, method, args]` und nicht frei wählbar.
- Gestützt durch netron-browser, nicht durch rohes fetch.
- Abonniert über die Hooks `useService` / `useQuery`; gleiche Form.

## Bewährte Praktiken {#best-practices}

- **`staleTime` ≥ 30 s** für die meisten Lese-Queries — spart unnötige
  Refetches.
- **`refetchOnWindowFocus: true`** für Dashboards und Admin-Oberflächen
  — hält Daten nach der Rückkehr zu einem Tab aktuell.
- **Optimistische Aktualisierungen** für Mutationen mit schnellem Feedback — aber
  bei Abschluss (`settled`) immer invalidieren, um mit der Server-Wahrheit zu konvergieren.
- **Nach dem breitesten sinnvollen Schlüssel invalidieren** nach Mutationen —
  das Invalidieren von `['users']` nach dem Erstellen eines Benutzers erfasst `list`-
  + `count`- + `getUser`-Aufrufer.
- **Tags für Clients ohne React verwenden** — leichter nachzuvollziehen
  als Schlüssel-Muster.
- **Mutierende Aufrufe nicht cachen.** `delete` / `update` sollten
  niemals aus dem Cache lesen.

## Anti-Patterns {#anti-patterns}

- **`staleTime: 0` überall.** Hebelt das Caching aus; bei jedem Mount
  wird erneut abgerufen.
- **`cacheTime: Infinity`.** Der Cache wächst unbegrenzt; der erste
  Aufruf nach einem Neuladen der Seite ist ohnehin kalt.
- **Manuelle Cache-Schreibvorgänge aus mehreren Komponenten.** Nutzen Sie
  Invalidierung; manuelle Schreibvorgänge laufen auseinander.
- **Caching paginierter Listen ohne seitenbezogene Keys.**
  `[users, list, {page: 1}]` und `[users, list, {page: 2}]`
  müssen separate Keys sein.
- **Invalidierung nach jedem Tastenanschlag.** Nutzen Sie Debouncing
  oder verlagern Sie dies auf `onBlur`.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluenter `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-Backend](./multi-backend.md) — gemeinsamer Cache über Backends hinweg
