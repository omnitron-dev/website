---
sidebar_position: 6
id: "de/frontend/netron/caching"
slug: "/de/docs/frontend/netron/caching"
title: "Zwischenspeicherung (Caching)"
description: "LRU-Cache, Stale-While-Revalidate und Tag-basierte Invalidierung."
locale: "de"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# Zwischenspeicherung (Caching) {#caching}

netron-browser speichert HTTP-Antworten über seine **Fluent-HTTP-Schnittstelle**
(`HttpCacheManager`) im Cache; netron-react legt darüber einen
Query-Cache mit React-spezifischen Subscriptions.

## Zwei Cache-Ebenen {#two-cache-layers}

| Ebene | Wann verwenden |
| ----- | -------------- |
| **netron-browser Fluent-Cache** (`HttpCacheManager`) | Vanilla JS / Web Worker / HTTP-Clients ohne React |
| **netron-react QueryCache** | React-Anwendungen – verwendet von `useQuery` |

Beide teilen sich dieselbe Semantik für TTL, Stale-While-Revalidate und
Tag-Invalidierung. Wählen Sie eine der beiden – vermeiden Sie doppeltes Caching.

> Der Fluent-Cache ist pro Aufruf (`.cache(...)`) auf einem Service
> aktivierbar (Opt-in), der über `peer.queryFluentInterface(...)` bezogen wird.
> Der einfache Pfad über `createClient()` / `HttpClient` speichert **nicht** im
> Cache (`NetronClientOptions.http` besitzt keine Caching-Optionen; lediglich
> Multi-Backend-`HttpBackendOptions` behält wirkungslose Legacy-Felder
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
| ------ | -------- | --------- |
| `staleTime` | `0` | Daten gelten N ms lang als aktuell (fresh); solange sie aktuell sind, erfolgt kein Refetch beim Mounten/Abonnieren |
| `cacheTime` | `5 * 60_000` | Eintrag N ms nach dem Unmounten des letzten Subscribers aus dem Cache entfernen |
| `refetchOnWindowFocus` | `true` | Erneut abrufen, wenn der Tab wieder den Fokus erhält |
| `refetchOnReconnect` | `true` | Erneut abrufen, wenn die WebSocket- oder Netzwerkverbindung wiederhergestellt wird |
| `refetchInterval` | `false` | Periodischer Refetch in ms (teilt sich einen Timer pro `(cache, delay, queryKey)` über alle Observer hinweg; überspringt laufende/eingereihte/Backoff-Ticks sowie ungültige Werte oder Werte `> 2_147_483_647` ms) |
| `refetchIntervalInBackground` | `false` | Intervall-Polling fortsetzen, während der Tab ausgeblendet ist (`document.hidden`) |
| `enabled` | `true` | Query überspringen, wenn `false` |
| `placeholderData` | — | Initialwert vor dem ersten Abruf |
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

Argumente werden mittels Deep-Equal verglichen – `{a:1, b:2}` und `{b:2, a:1}`
stimmen überein. Low-Level-Hilfsfunktionen für Schlüsselabgleich und Batching
(`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`,
`deepEqual`, `calculateRetryDelay`, `createAbortSignal`) können außerdem direkt
aus `@omnitron-dev/netron-react/cache` importiert werden.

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

Die Filtermethoden im TanStack-Stil befinden sich auf dem **Client**; die
Low-Level-Lese-/Schreibmethoden befinden sich auf dem **QueryCache**
(`client.getQueryCache()`):

| Methode | Befindet sich auf | Wirkung |
| ------- | ----------------- | ------- |
| `getQueryCache().get(key)` | Cache | Zwischengespeicherte Daten ohne Subscription lesen |
| `getQueryCache().set(key, data)` | Cache | Direkt in den Cache schreiben und laufende Lesevorgänge für diesen Schlüssel ablösen |
| `getQueryCache().setError(key, error)` | Cache | Expliziten Fehlerzustand auf dem Query-Eintrag erfassen |
| `getQueryCache().getReadStats()` | Cache | Aggregierte Zulassungszähler für Lesevorgänge (`active`, `queued`, `peak`, `peakQueued`, `started`, `joined`, `rejected`, `cancelled`, `retries`) – ohne Schlüssel, Benutzer oder Payloads |
| `invalidateQueries(filters)` | Client | Passende reguläre und Infinite-Queries als veraltet (stale) markieren, während zwischengespeicherte Werte sichtbar bleiben; aktive Subscriber rufen neu ab (Infinite-Queries aktualisieren beibehaltene Seiten der Reihe nach und committen gemeinsam) |
| `removeQueries(filters)` | Client | Aus dem Cache entfernen |
| `cancelQueries(filters)` | Client | Laufende Queries abbrechen, die dem Filter entsprechen |
| `prefetchQuery(key, (signal) => ..., opts?)` | Client | Cache ohne Rendering vorwärmen; schließt sich einem bereits ausstehenden Lesevorgang auch bei voller Warteschlange an und überspringt andernfalls bei Auslastung ohne Allokation von Cache-Zustand |
| `resetQueryScope()` | Client | Revision des Query-Scopes erhöhen (`getQueryScopeRevision()`), Query- und Mutation-Caches leeren sowie Provider benachrichtigen |
| `clear()` | Client | Alles verwerfen |

Direkte Schreibvorgänge (`set`) und Invalidierungen lösen laufende Lesevorgänge
ab und signalisieren einen Abbruch, sodass eine verspätete Antwort einer
früheren Anfrage keinen neueren Zustand überschreiben kann. Jeder Query-Snapshot
verfolgt `QueryRead` (`lastReadRevision: number` und `isReadConfirmed: boolean`):
`lastReadRevision` steigt monoton einmal pro akzeptiertem Cache-Lesevorgang über
alle Observer hinweg, während lokale Schreibvorgänge (`set`/`update`),
`invalidate`, `setError`, Retry-Backoff (`onBackoff`) und SSR-Hydratation
`isReadConfirmed` auf `false` zurücksetzen, ohne `lastReadRevision` zurückzudrehen.
Ein erneutes Mounten mit beibehaltenen Daten und einem erfassten Fehler zeigt den
Status `'error'` an, statt den fehlgeschlagenen Hintergrund-Lesevorgang zu
verbergen. Reguläre Queries und Infinite-Queries speichern getrennte
Cache-Einträge, während die Filtermethoden des Clients (`invalidateQueries`,
`removeQueries`, `cancelQueries`) beide über dieselben `QueryFilters` erfassen.

### Konto- und Berechtigungsgrenzen {#account-and-permission-boundaries}

Nachdem der Transport eine eventuelle Token-Aktualisierung abgeschlossen hat,
leert ein endgültiger Status `401` oder `403` sowohl reguläre als auch
Infinite-Einträge für genau diesen Query-Schlüssel (einschließlich beibehaltener
Seiten und Cursor) und verwirft jede über `keepPreviousData` angezeigte Kopie.
Ein vorübergehender Ausfall kann die letzte erfolgreiche Antwort sichtbar lassen,
während nach einer Zugriffsverweigerung ein späterer Ausfall das Ergebnis leer
hält.

Wenn der Server vor dem nächsten Lesevorgang ein Ereignis zum Widerruf des
Zugriffs sendet, markieren Sie den betroffenen Schlüssel sofort:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` bricht ausstehende Lesevorgänge für diesen Schlüssel ab, sodass eine
verspätete Antwort ihn nicht erneut befüllen kann, und Observer ignorieren
`initialData` und `placeholderData`, solange die Verweigerung zwischengespeichert
ist – bis zu einem anschließenden erfolgreichen Lesevorgang oder einem expliziten
Schreibvorgang.

Ab Omnitron 0.4.42 überwacht `NetronReactClient` automatisch seinen konfigurierten
`AuthenticationClient` über `watchAuthScope` (unter Verwendung einer `WeakRef`,
damit der Client nicht im Speicher festgehalten wird) und setzt die Query- sowie
Mutation-Caches zurück, sobald sich der authentifizierte Scope ändert
(Benutzer-ID, Sitzungs-ID, Rollen, Berechtigungen, Scopes,
Token-Typ/-Aussteller/-Zielgruppe, opake Token oder nicht-leere
Kontext-Metadaten). Gewöhnliche Token-Aktualisierungen, bei denen derselbe
verifizierte Scope erhalten bleibt, lassen den Cache intakt.

Wenn Ihre Anwendung eine Autorisierungsgrenze außerhalb des Auth-Tokens selbst
wechselt (zum Beispiel einen aktiven Workspace, Mandanten oder eine Organisation),
setzen Sie den Cache-Scope explizit zurück, ohne Transportverbindungen zu
trennen:

- Rufen Sie `client.resetQueryScope()` auf einem Single-Backend-`NetronReactClient`
  auf (`<NetronProvider>` versieht seinen Context-Teilbaum mit einem Key aus
  `getQueryScopeRevision()`, sodass Observer sauber neu mounten, während die
  Transport-Verantwortlichkeit außerhalb der mit Key versehenen Grenze bleibt).
- Übergeben Sie eine opake `cacheScope`-Prop (eine Mandanten-/Organisations-/Berechtigungs-Revision,
  niemals ein Token) an `<MultiBackendProvider cacheScope={scopeRevision}>`.
- Nehmen Sie den aktiven Workspace oder Mandanten in den Query-Schlüssel auf und
  deaktivieren Sie `keepPreviousData`, wenn Autorisierungsgrenzen überschritten
  werden.
- Verwenden Sie [`useSensitiveQuery`](./react.md#usesensitivequery) für Ansichten,
  die bei `pagehide`, ausgeblendetem Tab oder Fenster-Blur synchron zurückgezogen
  werden müssen. Sensitive Varianten befinden sich in privaten Cache-Namespaces,
  die von regulären `useQuery`-Einträgen isoliert sind (und von `dehydrate()`
  ausgeschlossen werden), laufen sofort ab, sobald der letzte Observer unmountet,
  und werden weiterhin durch öffentliches `remove(queryKey)`,
  `invalidate(queryKey)`, `cancelAll` sowie `401`/`403`-Zugriffsverweigerungen
  widerrufen.

### Begrenzte gemeinsame Lesevorgänge und Abbruch {#bounded-shared-reads-and-cancellation}

Jeder `QueryCache` erzwingt nach der Zusammenführung (Coalescing) von
Query-Schlüsseln und vor dem RPC-Versand einen `QueryScheduler` pro Cache.
Konfigurieren Sie Limits über `QueryLimits` auf `NetronReactClient`
(`cache: { maxConcurrent, maxQueued }`) oder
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

Ungültige Limits lösen einen `RangeError` aus. Unterschiedliche Lesevorgänge
jenseits der FIFO-Warteschlange werden mit `QueryCapacityError`
(`retryable === false`) abgelehnt, während Wiederholungsversuche denselben
Zulassungs-Slot behalten. `QueryCache` verfolgt zudem aktive, aktivierte Reader
getrennt von passiven Listenern: Wenn der letzte aktivierte Observer unmountet
oder deaktiviert wird, bricht ein nicht beibehaltener Hintergrund-Lesevorgang
nach einem Microtask ab (wobei React StrictMode und die erneute Subscription von
Geschwisterkomponenten erhalten bleiben). Explizite `refetch()`-,
`prefetchQuery()`- und `suspense: true`-Abrufe bleiben über ein Unmount hinaus
beibehalten.

Um einen zwischengespeicherten Wert direkt auszulesen oder funktional zu patchen,
verwenden Sie `client.getQueryData(queryKey)` und
`client.setQueryData(queryKey, updater)` (was `'queryUpdated'` an aktive Observer
emittiert):

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### Filtermuster {#filter-patterns}

Die Filtermethoden des Clients erwarten ein `QueryFilters`-Objekt –
`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`.
`queryKey` führt standardmäßig einen Präfixabgleich durch; fügen Sie
`exact: true` für eine exakte Übereinstimmung hinzu.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Die funktionale `predicate`-Form ermöglicht die Invalidierung nach Alter, Zustand
oder jeder beliebigen benutzerdefinierten Bedingung.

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

`isStale` wird im Ergebnis bereitgestellt – Komponenten können während des
laufenden Stale-While-Revalidate einen dezenten „Wird aktualisiert“-Indikator
anzeigen.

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
2. **Snapshot**, um ein Rollback zu ermöglichen.
3. **Optimistisches Schreiben** für unmittelbares UI-Feedback.
4. **Rollback bei Fehler** – Snapshot wiederherstellen.
5. **Bei Abschluss invalidieren (Invalidate on settled)** – erneut mit dem wahren Serverzustand synchronisieren.

## Tag-basierte Invalidierung {#tag-based-invalidation}

Für HTTP-Clients ohne React hängen Sie einen `HttpCacheManager` an den Peer und
versehen Sie Aufrufe über das Fluent-`.cache({ tags })` mit Tags:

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

Tags sind beliebige Zeichenketten – typische Muster:

- `user:<id>` – die Queries eines bestimmten Benutzers invalidieren
- `tenant:<id>` – die Queries eines bestimmten Mandanten invalidieren
- `entity:<type>` – eine bestimmte Sammlung invalidieren
- `feature:<flag>` – invalidieren, wenn ein Feature-Flag umschaltet

Ein einzelner Cache-Eintrag kann mehrere Tags tragen; das Invalidieren eines
einzigen davon verwirft den Eintrag und trennt alle passenden laufenden
ausstehenden Lesevorgänge ab. `cache.invalidate()` akzeptiert zudem ein
Schlüssel-`RegExp` oder eine `'prefix*'`-Zeichenkette für musterbasierte
Invalidierung.

`HttpCacheManager` stellt außerdem ein `scope`-Objekt bereit, das bei `clear()`
rotiert wird (wodurch laufende Befüllungen widerrufen und der
Deduplizierungs-Scope zurückgesetzt werden),
`getShared(key, fetcher, options, onEntry?, signal?)` zur Zusammenführung
gleichzeitiger Cache-Misses mit übereinstimmender Cache-Policy und sortierten
Tags sowie eine kombinierte Verdrängung nach Schreibreihenfolge über
`maxEntries` + `maxSizeBytes` (übergroße Einträge umgehen die Speicherung und
löschen jeden älteren Wert unter diesem Schlüssel, ohne unbeteiligte Einträge zu
verdrängen). Im `QueryBuilder` begrenzt `.dedupe(intentId)` die
In-Flight-Deduplizierung auf
`(transport, cacheManager.scope, service, method, intent, optimistic)` (ein
optimistischer Schreibvorgang dedupliziert nur mit einem expliziten
`.dedupe(intentId)`), `.optimistic()` und `.background()` können nicht
kombiniert werden, und `.invalidateOn(tags)` invalidiert Tags einmalig bei
Erfolg innerhalb des ursprünglichen `cacheManager.scope`.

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

Wenn Benutzer mit dem Mauszeiger über einen Link fahren, laden Sie die Daten
des Ziels vorab, sodass die Zielansicht sofort gerendert wird. Der `fetcher`
erhält ein `AbortSignal`; `prefetchQuery` schließt sich einem bereits
ausstehenden Lesevorgang für denselben Schlüssel an, selbst wenn die
Lese-Warteschlange voll ist, und überspringt andernfalls bei erschöpfter
Kapazität ohne Allokation von Cache-Zustand (wobei `getReadStats().rejected`
inkrementiert wird).

## Cache-Statistiken {#cache-stats}

Der Fluent-`HttpCacheManager` stellt Hit-/Miss-Statistiken bereit:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Stellen Sie diese in DevTools oder einem Metrik-Dashboard dar.

## Parität mit React Query {#react-query-parity}

Die QueryCache-API von netron-react ist auf hoher Ebene bewusst kompatibel zu
TanStack Query gestaltet – wenn Sie React Query bereits verwendet haben, lässt
sich das mentale Modell direkt übertragen. Die Unterschiede:

- Der Cache-Schlüssel ist `[service, method, args]` und nicht frei wählbar.
- Wird durch netron-browser gestützt, nicht durch rohes `fetch`.
- Subscription über die Hooks `useService` / `useQuery`; gleiche Form.

## Best Practices {#best-practices}

- **`staleTime` ≥ 30 s** für die meisten Lese-Queries – spart unnötige Refetches.
- **`refetchOnWindowFocus: true`** für Dashboards und Admin-Oberflächen – hält
  Daten aktuell, nachdem man zu einem Tab zurückkehrt.
- **Optimistische Updates** für Mutationen mit schnellem Feedback – aber immer
  bei Abschluss (`onSettled`) invalidieren, um mit dem wahren Serverzustand zu
  konvergieren.
- **Nach Mutationen mit dem breitesten sinnvollen Schlüssel invalidieren** –
  das Invalidieren von `['users']` nach dem Erstellen eines Benutzers erfasst
  `list`-, `count`- und `getUser`-Aufrufer zugleich.
- **Tags für Clients ohne React verwenden** – leichter nachzuvollziehen als
  Schlüsselmuster.
- **Keine mutierenden Aufrufe cachen.** `delete` / `update` sollten niemals aus
  dem Cache lesen.

## Anti-Patterns {#anti-patterns}

- **`staleTime: 0` überall.** Macht das Caching zunichte; jedes Mount
  löst einen erneuten Abruf aus.
- **`cacheTime: Infinity`.** Der Cache wächst unbegrenzt; der erste
  Aufruf nach einem Neuladen der Seite ist ohnehin kalt.
- **Manuelle Cache-Schreibvorgänge aus mehreren Komponenten.** Nutzen
  Sie Invalidierung; manuelle Schreibvorgänge laufen auseinander.
- **Caching paginierter Listen ohne seitenabhängige Keys.**
  `[users, list, {page: 1}]` und `[users, list, {page: 2}]`
  müssen separate Keys sein.
- **Invalidierung nach jedem Tastenanschlag.** Nutzen Sie Debouncing
  oder verlagern Sie dies in `onBlur`.

## Siehe auch {#see-also}

- [Browser-Client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent-API für `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-Backend](./multi-backend.md) — gemeinsamer Cache über Backends hinweg
