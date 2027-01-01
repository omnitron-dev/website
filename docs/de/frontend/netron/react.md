---
sidebar_position: 4
id: "de/frontend/netron/react"
slug: "/de/docs/frontend/netron/react"
title: "netron-react (React-Bindings)"
description: "Produktionsreife React-Bindings für Netron RPC — typsichere Hooks, Multi-Backend und Authentifizierung."
locale: "de"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` ist die **optionale React-Schicht** auf Basis von [netron-browser](./browser.md). Es stellt React-18+- / 19-Bindings bereit: typsichere Hooks für Queries, Mutations, Subscriptions und Infinite Queries, einen Query- und Mutation-Cache, Multi-Backend-Unterstützung, ein Authentifizierungssystem mit Route-Guards sowie ein Devtools-Gerüst.

> **Installieren Sie dieses Paket nur, wenn Ihr Frontend React verwendet.** Für Vue / Svelte / Solid / Angular / Lit / Vanilla JS nutzen Sie [`netron-browser`](./browser.md) direkt und binden Aufrufe in die Reaktivitäts-Primitive Ihres Frameworks ein.
>
> **Nicht zu verwechseln mit serverseitigem Netron** unter `@omnitron-dev/titan/netron` — das gehört zum Titan-Framework. Dieses Paket spricht den Server über `netron-browser` an.

In einer React-Server-Component-Anwendung erstellen Sie den Netron-Client innerhalb der Client-Komponente, die den Provider rendert. Die Einstiegspunkte für Root, Hooks, Authentifizierung und React-Tests bewahren die Client-Direktive im veröffentlichten Paket. Serverseitiger Code kann `@omnitron-dev/netron-react/cache` direkt importieren, und CommonJS-Konsumenten lösen dieselben `@omnitron-dev/netron-protocol`-Exporte (`TitanError`, `ErrorCode`, `isRetryableError`) auf wie ESM-Konsumenten.

Verifiziert gegen `packages/netron-react/src/` (Datenschicht mit Funktionsparität über alle drei Query-Hooks hinweg; keine externe Data-Fetching-Abhängigkeit).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` ist eine direkte Abhängigkeit von `netron-react` (es empfiehlt sich, beide explizit zu installieren, wenn Sie `AuthenticationClient` oder Transport-Hilfsfunktionen direkt importieren).

## Provider {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` und die Factory-Funktion `createNetronClient(config)` geben denselben React-Client zurück. Verwenden Sie `'websocket'` für einen Endpunkt mit einem Netron-WebSocket-Listener. Der ausschließlich für React geltende Standardwert `'auto'` initialisiert HTTP auf dem Server. Im Browser muss vor der Initialisierung von HTTP der WebSocket-Handshake abgeschlossen werden. Siehe [Transport-Auswahl](./transports.md#react-transport-selection).

> Die Namen der Konfigurationsfelder sind exakt: Es heißt `cacheTime` (nicht `gcTime`), und `retry` akzeptiert eine einfache Zahl **oder** ein `RetryConfig`-Objekt (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) — es gibt kein `maxAttempts`. `defaults` ist ein flaches Objekt, nicht `{ queryOptions: … }`.

## Hooks im Überblick {#hooks-at-a-glance}

| Hook | Form | Zweck |
| ---- | ---- | ----- |
| `useQuery` | eigenständig oder Proxy | Zwischengespeicherter Datenabruf von einer Service-Methode |
| `useSensitiveQuery` | eigenständig | Besuchsbezogener privater Lesevorgang, der bei `pagehide`/hidden/blur zurückgezogen wird, SSR/Dehydration ausschließt und die Wiederherstellung dedupliziert |
| `useMutation` | eigenständig oder Proxy | Schreibender Aufruf mit Invalidierung + optimistischen Aktualisierungen |
| `useInfiniteQuery` | eigenständig | Paginierte / Cursor-basierte Queries |
| `useQueries` | eigenständig | Parallele Queries — viele gleichzeitig, optional mit `combine` |
| `useSubscription` | eigenständig | Live-Event-Subscription, synchronisiert mit dem React-State |
| `useService` | — | Typisierter Service-Proxy mit `.call` / `.useQuery` / `.useMutation` pro Methode |
| `createServiceHook` | — | Mit einem Servicenamen gecurrytes `useService` |

Zusätzliche Kontext-Hooks:

| Hook | Zweck |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Zugriff auf den Roh-Client aus dem Kontext |
| `useNetronConnection` | Reaktiver Verbindungsstatus |
| `useDefaults` | Provider-weite Standardwerte auslesen |
| `useHydration` | SSR-Hydration-Status |

> **Proxy vs. eigenständig.** Der `useService`-Proxy stellt `.call`, `.useQuery` und `.useMutation` pro Methode bereit. `useInfiniteQuery`, `useQueries` und `useSubscription` sind **eigenständige Hooks** — sie sind keine Methoden auf dem Proxy. Rufen Sie sie direkt auf und erstellen Sie `queryKey` / `queryFn` (bzw. `event`) selbst.

## `useQuery` — das Zugpferd {#usequery--the-workhorse}

Über den typisierten Proxy (empfohlen — übergeben Sie ein positionales Argument-Array; die Optionen lassen `queryKey`/`queryFn` weg, da der Proxy diese bereitstellt):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Eigenständige Form — geben Sie `queryKey` + `queryFn` selbst an:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Was Sie zurückerhalten (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Akzeptierten Lesevorgang beobachten (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` und `useSensitiveQuery` erweitern `QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` beginnt bei `0` und steigt monoton um jeweils eins pro akzeptiertem Cache-Lesevorgang über alle Observer hinweg (selbst wenn Payloads oder Zeitstempel identisch sind).
- `isReadConfirmed` ist nur dann `true`, wenn der angezeigte Wert von einem akzeptierten Lesevorgang für den aktuellen Key stammt: Es bleibt während einer Hintergrundaktualisierung bis zum ersten Fehler `true` und wird sofort gelöscht bei Retry-Backoff (`onBackoff`), lokalen Cache-Schreibvorgängen (`set`/`update`), `invalidate`, Fehlern, Selection-Fehlern, `initialData`/`placeholderData`/`keepPreviousData`, hydrierten SSR-Snapshots oder beim Anhängen einer Seite an eine invalidierte Infinite-Query.
- **Passive deaktivierte Observer (`QueryObserverOptions`):** `useQuery` und `useQueries` erlauben `{ queryKey, enabled: false }` **ohne** `queryFn`, um einen gemeinsamen Key zu beobachten, ohne RPC-Arbeit auszulösen (`refetch()` ohne `queryFn` gibt den aktuell festgeschriebenen Snapshot zurück).

### Query-Optionen {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (wenn `retry` ein Objekt ist):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Wiederholungsversuche sind standardmäßig auf 3 Versuche eingestellt und hart bei `MAX_RETRIES = 10` gedeckelt. Wiederholungen stoppen sofort bei nicht wiederholbaren Fehlern (`retryable === false`, einschließlich `QueryCapacityError`), Abbruch-/Stornierungsfehlern, Authentifizierungsfehlern oder nicht wiederholbaren HTTP-Statuscodes (außer `ErrorCode.TOO_EARLY` und wiederholbaren Codes). Wenn ein Server ein Wiederholungsfenster zurückgibt (`retryAfterMs` oder `details.retryAfter`), nutzt `fetchWithRetry` die Funktion `retryDelayFloorMs(err)` aus `@omnitron-dev/netron-protocol`, um den größeren Wert aus Backoff-Verzögerung und Serverfenster einzuhalten, und weist sofort zurück, falls die erforderliche Wartezeit `maxDelay` oder das Timer-Limit (`2_147_483_647` ms) überschreitet. Intervall-Polling teilt sich ein `setInterval` pro `(cache, delay, queryKey)` über eingehängte Observer hinweg, überspringt Ticks während `fetchStatus === 'fetching'` (einschließlich eingereihter Lesevorgänge und Retry-Backoff-Wartezeiten) und pausiert in versteckten Tabs, sofern nicht `refetchIntervalInBackground: true` gesetzt ist.

### Cache-Schlüssel {#cache-key}

In der Proxy-Form lautet der Schlüssel `[service, method, ...args]`. Zwei Komponenten, die dieselbe Query aufrufen, teilen sich die Daten; eine Invalidierung aktualisiert beide. In der eigenständigen Form geben Sie `queryKey` direkt an.

### `keepPreviousData` {#keeppreviousdata}

Wenn sich der `queryKey` ändert (Paginierung, Filterung, Wechsel der Auswahl), bleiben die Daten des vorherigen Schlüssels sichtbar, während der neue geladen wird, anstatt auf einen leeren Ladezustand zurückzufallen. Der übernommene Render-Zustand wird mit `isPreviousData: true` markiert:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

`isPreviousData` wird wieder `false`, sobald der neue Schlüssel aufgelöst ist, und `previousDataRef` verknüpft `{ key, data, dataUpdatedAt }` miteinander, sodass veraltete Daten bei einem Key-Fehler, Client-Wechsel oder einer Cache-Entfernung sofort widerrufen werden. Unterstützt in `useQuery`, `useInfiniteQuery` und pro Query in `useQueries`. Deaktivieren Sie `keepPreviousData` beim Überschreiten von Konto- oder Berechtigungsgrenzen, damit kein Snapshot eines vorherigen Principals angezeigt wird, während eine nicht autorisierte Ansicht geladen wird (siehe [Caching — Konto- und Berechtigungsgrenzen](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — besuchsbezogene private Lesevorgänge {#usesensitivequery}

Verwenden Sie `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` (exportiert aus `@omnitron-dev/netron-react` und `@omnitron-dev/netron-react/hooks` sowie re-exportiert als `useNetronSensitiveQuery` aus `@omnitron-dev/prism/netron`), wenn Sie Zugangsdaten, Wiederherstellungscodes, Wallet-Guthaben oder andere sensible Datensätze anzeigen, die nicht über versteckte Tabs, Navigationen oder Zugriffsänderungen hinweg im Speicher verbleiben dürfen:

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` akzeptiert `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` sowie `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (Standard `false`) und `visitKey?: string | number`. Automatische Wiederholungsversuche (`retry: false`), Polling, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` und `refetchOnReconnect` sind bewusst weggelassen:

- **SSR- & Sichtbarkeitsbarrieren:** Gibt während SSR, im deaktivierten Zustand oder während der Tab versteckt/unscharf (hidden/blurred) ist den Idle-Zustand zurück (automatisch von `QueryCache.dehydrate()` ausgeschlossen). Bei `pagehide`, verstecktem `visibilitychange` oder `blur` (wenn `clearOnWindowBlur: true`, einschließlich der Durchsetzung verpasster Blur-Ereignisse über `document.hasFocus()`) zieht der Hook Daten synchron über `flushSync` zurück, löscht seine privaten Cache-Einträge und bricht laufende Lesevorgänge ab. Eine `pagehide`-Barriere bleibt über das Unmounten von Observern und neue Besuche hinweg bestehen, bis `pageshow` eintrifft.
- **Besuchs- & Cache-Isolation:** Speichert Einträge in privaten Cache-Namespaces, die nach Richtlinie, Generation und `visitKey` geschlüsselt sind, isoliert von regulären `useQuery`-Einträgen mit demselben öffentlichen `queryKey`, und wird beim Mounten niemals aus einem scheidenden Reader vorbefüllt. Öffentliches `remove`, `invalidate`, `cancelAll` und 401/403-Widerrufe erreichen dennoch jede aktive sensitive Variante, die auf diesen öffentlichen `queryKey` passt.
- **Deduplizierte Wiederherstellung & `refetch()`:** Die Rückkehr über `pageshow` / visible / focus löst einen gemeinsamen frischen Lesevorgang pro Cache, Richtlinie, Besuch und Schlüssel aus — unabhängig von `staleTime`. Der Aufruf von `refetch()` zieht das aktuelle private Ergebnis synchron über alle teilenden Observer hinweg zurück und bricht jeden vorherigen Lesevorgang ab, bevor neu abgerufen wird (ein fehlgeschlagener Refresh setzt `data` auf `undefined` zurück). Beim letzten Unmount verfallen abgeschlossene Ergebnisse sofort, während laufende Lesevorgänge einen Microtask lang für eine React-StrictMode-Wiederverbindung erhalten bleiben.

## `useMutation` — für Schreibvorgänge {#usemutation--for-writes}

Über den Proxy (die `mutationFn` wird automatisch bereitgestellt; das Argument von `mutate` ist das Argument der Methode):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

Felder von `MutationResult`:

| Feld | Zweck |
| ---- | ----- |
| `mutate(variables)` | Fire-and-forget-Mutation |
| `mutateAsync(variables)` | Gibt ein `Promise` des Ergebnisses zurück |
| `isLoading` | Wird aktuell ausgeführt (**nicht** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Status-Flags |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Ergebnis, Fehler, letzte Variablen |
| `context` | Von `onMutate` zurückgegebener Wert |
| `reset()` | Status auf Idle zurücksetzen |

Optionen: `mutationFn` (nur eigenständig), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` und `invalidateQueries: QueryKey[]` (werden bei Erfolg invalidiert).

### Optimistische Aktualisierungen {#optimistic-updates}

Der Cache wird für direkte Lese-/Schreibvorgänge (`get` / `set`) über `client.getQueryCache()` erreicht, und der Client selbst stellt die `*Queries`-Hilfsfunktionen (`cancelQueries`, `invalidateQueries`) bereit:

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — Live-Daten {#usesubscription--live-data}

`useSubscription` ist ein **eigenständiger, ereignisbasierter** Hook (es handelt sich
nicht um eine Methode auf dem Service-Proxy). Er verwendet beim ersten Verbindungsaufbau
und bei Wiederverbindungen native Netron-Wire-Tasks
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, eingehendes `CORE_TASK_EMIT`),
funktioniert sowohl unter `<NetronProvider>` (`backend` weglassen) als auch unter
`<MultiBackendProvider>` (`backend` mit dem Namen eines WebSocket-Backends übergeben)
und liefert serverseitige `emit`-Argumente als Tupel:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (neuestes Element), `history` (empfangene
Elemente, auf 100 begrenzt), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (monotoner Zähler pro Verbindung), `gap` (Zähler für verpasste Ereignisse),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Optionen:
`event` (erforderlich), `backend` (erforderlich unter `MultiBackendProvider`, unzulässig
unter `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` und `onConnect` werden **erst nach einer `accepted`-Antwort des Servers**
ausgelöst (`null`/`undefined` oder `{ success: true }`): Eine negative Antwort vom Server setzt
`status: 'refused'`, während ein Transport-/Timeout-Fehler oder eine ungültige Payload
`'unconfirmed'` setzt. Ein Aufruf von `resubscribe()` wiederholt eine abgelehnte oder
unbestätigte Subscription bei Bedarf, und das Abbestellen bricht gepufferte Hook-Updates ab.
Führen Sie einen autoritativen Lesevorgang für das aktuelle Backend, das Ereignis, den
Zugriffsbereich, `generation` und `gap` durch, bevor Sie das Fallback-HTTP-Polling aussetzen.

## `useInfiniteQuery` — Paginierung {#useinfinitequery--pagination}

Eigenständiger Hook. Übergeben Sie `queryKey`, eine `queryFn`, die den
typisierten `pageParam` erhält, `getNextPageParam` sowie `initialPageParam`:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Die Optionen akzeptieren außerdem
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError` sowie `suspense`,
`useErrorBoundary` und `keepPreviousData` (mit derselben Semantik wie bei
`useQuery`).

> Die Infinite-Query-Typen (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) werden aus dem Paket-Root
> exportiert.

## `useQueries` — parallele Lesezugriffe {#usequeries--parallel-reads}

Eigenständiger Hook. Jeder Eintrag ist eine **vollständige Query-Konfiguration** (`queryKey`
+ `queryFn`, zuzüglich beliebiger Optionen pro Query) — nicht die Form
`{ service, method, args }`. Ein optionales `combine` reduziert
die Ergebnisse zu einem benutzerdefinierten Wert:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

Mit `combine`:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Jeder Eintrag ist ein `QueryObserverResult<T>` (dieselbe Struktur wie
`QueryResult`, einschließlich `isPreviousData`, `lastReadRevision` und
`isReadConfirmed`, wobei auch passive `{ queryKey, enabled: false }`-Einträge
ohne `queryFn` akzeptiert werden); alle Queries werden parallel
ausgeführt. `suspense`, `useErrorBoundary` und `keepPreviousData`
werden **pro Query** berücksichtigt.

## Suspense + Error Boundaries {#suspense--error-boundaries}

Es gibt **keinen** `useSuspenseQuery`-Hook. Suspense ist eine **Option**
an den bestehenden Hooks — `suspense: true` veranlasst den Hook, den
laufenden Fetch zu werfen, sodass die nächstgelegene `<Suspense>`-Boundary ihren
Fallback anzeigt, bis die Daten vorliegen:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` wirft einen Query-Fehler erneut an die nächstgelegene
React-Error-Boundary, anstatt ihn in `error` zurückzugeben. Die Option akzeptiert
einen Boolean oder ein Prädikat `(error) => boolean` zur selektiven
Eskalation:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Sowohl `suspense` als auch `useErrorBoundary` werden bei `useQuery`,
`useInfiniteQuery` und pro Query in `useQueries` unterstützt. (Wenn `suspense`
aktiviert ist, eskalieren Query-Fehler automatisch an die Error Boundary.)

## `useService` — typisierter Proxy {#useservice--typed-proxy}

Der empfohlene Einstiegspunkt. Gibt einen Proxy zurück, bei dem jede Methode
`.call`, `.useQuery` und `.useMutation` bereitstellt:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Die Typen fließen direkt aus dem importierten Interface — keine Schema-Synchronisation,
keine Codegenerierung, kein Shape-Drift. (`useInfiniteQuery`, `useQueries` und
`useSubscription` sind eigenständig — siehe die jeweiligen Abschnitte.)

### Benutzerdefinierter Service-Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` ist `useService` als Currying-Variante
mit einem Servicenamen — nützlich, wenn viele Komponenten denselben
Service ansprechen.

## Authentifizierung {#authentication}

`@omnitron-dev/netron-react/auth` stellt einen Auth-Kontext samt Route-Guards
bereit. Erstellen Sie **einen** gemeinsamen `AuthenticationClient` und übergeben Sie ihn sowohl an
`NetronReactClient({ auth: { client: auth } })` als auch an `<AuthProvider client={auth} ...>`,
damit ausgehende RPC-Aufrufe das Session-Token mitführen und `NetronReactClient`
zwischengespeicherte Queries bei Login, Logout oder Kontowechsel leert (die Übergabe von `config={...}`
ohne gemeinsamen `client` isoliert `AuthProvider` von `NetronReactClient`):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` gibt `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }` zurück. (`useUser`, `useIsAuthenticated` und
`useAuthRequired` sind Convenience-Selektoren.) `AuthProvider` hört auf
`cross-tab-sync`-Ereignisse des `AuthenticationClient` und extrahiert `user.roles`
sowie `user.permissions` direkt aus `AuthContext.roles` / `permissions`.

### Guards {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Exportierte Guards: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

## Multi-Backend-Unterstützung {#multi-backend-support}

Wenn die Anwendung mit mehreren Netron-Servern kommuniziert — z. B. einem für
Identität, einem für Medien und einem für Analytics — verwenden Sie
`createMultiBackendClient` (aus **netron-browser**) +
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` akzeptiert außerdem `defaultBackend` und einen
`shared`-Block (Timeout / Header / Auth für alle Backends);
`routing` unterstützt `patterns` und explizite `services`-Maps.

### Backend-bewusste Hooks {#backend-aware-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Den typisierten Backend-Client nach Namen abrufen |
| `useBackendConnectionState(name)` | Verbindungsstatus pro Backend |
| `useBackendService(backend, service)` | Typisierter Service eines bestimmten Backends |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | True, genau dann wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | True, wenn mindestens eines verbunden ist |

### Backend-bewusste Komponenten {#backend-aware-components}

Ein funktionierendes Beispiel mit einem einzelnen benannten Backend, einer Gruppe erforderlicher Backends und einem Failover-Paar finden Sie unter [verbindungsbewusstes Rendering](./multi-backend.md#connection-aware-rendering).

## Verbindungsbewusstes Rendering (einzelnes Backend) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Cache-Verwaltung {#cache-management}

Der **Client** stellt die übergreifenden Cache-Operationen bereit; der
`QueryCache` (über `client.getQueryCache()`) ermöglicht schlüsselbezogene
Lese- und Schreibzugriffe.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

Client-Methoden:

| Methode | Wirkung |
| ------- | ------- |
| `invalidateQueries(filters?)` | Passende Queries als veraltet markieren; abonnierte Komponenten laden neu |
| `removeQueries(filters?)` | Passende Queries aus dem Cache entfernen |
| `cancelQueries(filters?)` | Laufende passende Queries abbrechen |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Den Cache ohne Rendering vorwärmen (dedupliziert gegen laufende Anfragen; wird übersprungen, wenn die Lese-Warteschlange voll ist) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Query- + Mutation-Caches leeren und die Scope-Revision erhöhen, sodass `<NetronProvider>` Observer ohne Neuverbindung neu einhängt |
| `clear()` | Alles verwerfen |
| `getQueryCache()` / `getMutationCache()` | Die zugrunde liegenden Caches (`getQueryCache().getReadStats()` liefert aggregierte Lese-Zulassungszähler) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Zwischengespeicherte Daten direkt lesen oder funktional aktualisieren (emittiert `'queryUpdated'`) |
| `getQueryState(queryKey)` | Vollständigen Zustand einer Query lesen |
| `dehydrate()` / `hydrate(state)` | SSR (siehe unten) |

`QueryCache`-Methoden (für direkte Lese-/Schreibzugriffe in `onMutate`):

| Methode | Wirkung |
| ------- | ------- |
| `get(queryKey)` | Zwischengespeicherte Daten ohne Abonnement lesen |
| `set(queryKey, data, staleTime?)` | In den Cache schreiben |
| `invalidate(queryKey)` | Einen einzelnen Schlüssel als veraltet markieren |
| `remove(queryKey)` | Einen einzelnen Schlüssel entfernen |
| `findAll(filters?)` | Passende Queries auflisten |
| `cancelAll(filters?)` | Laufende passende Queries abbrechen |
| `subscribe(queryKey, observer, cacheTime?)` | Low-Level-Änderungsabonnement |

Filter sind ein `QueryFilters`-Objekt — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — **kein** bloßes
Schlüssel-Array. Partielle Schlüsselübereinstimmung ist der Standard:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR-Unterstützung {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

Setzen Sie `ssr: { enabled: true, dehydrateTimeout? }` in der
Client-Konfiguration für den SSR-Modus. `useHydration()` stellt das Hydration-Flag
für Komponenten bereit, die beim ersten Render einen Hydration-Mismatch
vermeiden müssen. `<NetronProvider>` schützt die `dehydratedState`-Hydration
zudem vor Query-Scope-Änderungen zwischen dem initialen Render und der Effect-Ausführung,
sodass nach einem Auth- oder Scope-Reset keine veralteten SSR-Daten angewendet werden.

## State-Management {#state-management}

`netron-react` liefert **keine** allgemeine State-Bibliothek mit.
(Ein früheres, nicht exportiertes `state/`-Atom-Modul wurde entfernt — es gibt
keinen Subpath `@omnitron-dev/netron-react/state`.) Für lokalen UI-State
verwenden Sie die React-eigenen Primitive; für anwendungsweite Stores bevorzugen Sie Prisms
`createPrismStore` / `createPersistedStore` aus
`@omnitron-dev/prism/state` (versionsbewusste Persistenz). Server-State
gehört in den Query-Cache, nicht in einen
separaten Store.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Vorbereitet, rendert noch nicht.** `NetronDevtools` ist derzeit
> ein Platzhalter, der `null` rendert (die vollständige Panel-Implementierung steht noch
> aus). Der Subpath `/devtools` exportiert außerdem die Logging-Hilfsfunktionen
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) sowie den Typ
> `DevToolsConfig`. Verlassen Sie sich noch nicht auf ein visuelles
> Devtools-Panel.

## Testen {#testing}

`@omnitron-dev/netron-react/test` liefert einen In-Memory-Test-Provider
+ Mock-Hilfsfunktionen (ohne echtes WebSocket / Fetch):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` akzeptiert `testConfig` (woraus er einen
Client erstellt) oder einen `client`, den Sie selbst mit
`createTestClient` erstellt haben — eine `services`-Prop gibt es nicht. Mocks werden
anhand des Paars `service.method` zugeordnet und antworten mit einer **statischen**
`response` oder einem geworfenen `error`; `delay` gilt pro Mock,
`defaultDelay` dient als Fallback. Es gibt keine Funktionsform pro Aufruf,
sodass ein Mock, dessen Antwort von den Argumenten abhängen muss, stattdessen in einen
manuell erstellten Client gehört.

`createMockService<T>(implementations)` ist ein separates Werkzeug und
akzeptiert **ein** Argument — das Objekt der Methodenimplementierungen,
die dynamisch sein dürfen. Es gibt ein einfaches Stub-Objekt zurück, das dort
injiziert wird, wo eine Service-Instanz erwartet wird; es registriert nichts beim Provider.

Für Hooks gibt `createWrapper(client?, testConfig?)` einen
`renderHook`-Wrapper um denselben Provider zurück.

Ebenfalls exportiert: `createTestClient`, die Query-Hilfsfunktionen
`waitForQuery` / `createQueryKey`, die Assertion-Hilfsfunktionen
`expectLoading` / `expectSuccess` / `expectError` sowie die Timer-Utilities
`advanceTimersAndFlush` / `nextTick`.

## Subpaths {#subpaths}

Das Paket stellt genau diese Einstiegspunkte bereit:

| Subpath | Inhalt |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Root — Client, Provider, alle Hooks (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, Cache-Klassen (`QueryCapacityError`, `QueryLimits`), Multi-Backend, Context-Hooks |
| `@omnitron-dev/netron-react/hooks` | Die Hooks isoliert (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, Key-Hilfsfunktionen |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, Guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (Platzhalter) + Logging-Hilfsfunktionen |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, Test-Hilfsfunktionen |

`NetronReactClient`, `MultiBackendProvider`, die Multi-Backend-Hooks
und `useService` befinden sich alle im **Root**-Einstiegspunkt — es gibt
keinen `/core`-, `/service`-, `/multi-backend`- oder `/state`-Subpath.

## Best Practices {#best-practices}

- **`useService` gegenüber rohem `useQuery` bevorzugen.** Typen fließen
  aus dem Interface; Refactorings sind sicher.
- **Ein Client pro Backend.** Behandeln Sie Clients als langlebige
  Singletons — ein erneutes Erstellen beim Rendern zerstört Cache und Verbindung.
- **Mit dem breitesten sinnvollen Filter invalidieren.** Mutationen, die
  mehrere Ansichten betreffen, sollten `invalidateQueries({ queryKey })`
  auf dem breitesten gemeinsamen Präfix aufrufen.
- **`select` zum Extrahieren von Teilbereichen verwenden.** Reduziert
  Re-Renders, wenn sich nur ein Teil von `data` ändert.
- **`keepPreviousData`** für Paging/Filterung, damit die UI zwischen
  Keys nicht kurzzeitig leer aufblitzt.
- **Optimistische Updates** für schnelles Feedback; Rollback in
  `onError`; Invalidierung in `onSettled`.
- **`enabled: false`** für bedingte Queries — besser als ein
  vorzeitiges Return aus der Komponente (erhält Cache + Hook-Reihenfolge).

## Anti-Patterns {#anti-patterns}

- **Aufrufen von `useQuery` innerhalb von Schleifen/Bedingungen.** Regeln für
  React-Hooks — verwenden Sie `useQueries` für eine dynamische Menge.
- **Speichern von Query-Ergebnissen im Komponenten-State.** Unterläuft das
  Cache-Sharing; lesen Sie stattdessen aus dem Cache.
- **Griff zu einem `useSuspenseQuery`-Hook.** Dieser existiert nicht —
  übergeben Sie `suspense: true` an `useQuery`.
- **Übergeben eines bloßen Key-Arrays an `invalidateQueries`.** Die Methode
  erwartet ein `QueryFilters`-Objekt: `{ queryKey: [...] }`.
- **Eigenes Retry zusätzlich zum Provider-Retry.** Doppelte Retries
  verstärken die Fehlerlast.
- **Einbinden von `<MultiBackendProvider>` pro Route.** Es handelt sich um
  State auf App-Ebene — binden Sie ihn einmalig im Root ein.
- **Polling statt `useSubscription`**, wenn der Server das Event
  aussendet. Subscriptions sind ressourcenschonender und reaktionsschneller.

## Siehe auch {#see-also}

- [netron-browser](./browser.md) — der zugrunde liegende Transport
- [Caching](./caching.md) — Cache-Interna + Invalidierung
- [SSR](./ssr.md) — Server-Rendering + Hydration
- [Testing](./testing.md) — der Test-Provider + Mocks
- [Multi-Backend](./multi-backend.md) — Multi-Server-Routing
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesen Hooks zusammenspielen
- [Frontend-Übersicht](../overview.md) — das Gesamtbild der drei Pakete
