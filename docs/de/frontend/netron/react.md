---
sidebar_position: 4
id: "de/frontend/netron/react"
slug: "/de/docs/frontend/netron/react"
title: "netron-react – React-Anbindung"
description: "Produktionsreife React-Bindings für Netron RPC – typsichere Hooks, Multi-Backend, Authentifizierung."
locale: "de"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` ist der **optionale React-Layer** auf Basis von [netron-browser](./browser.md). Das Paket bietet Bindings für React 18+ / 19: typsichere Hooks für Queries, Mutations, Subscriptions und Infinite Queries, einen Query- und Mutation-Cache, Multi-Backend-Unterstützung, ein Authentifizierungssystem mit Route Guards sowie Devtools-Scaffolding.

> **Nur installieren, wenn Ihr Frontend React verwendet.** Für Vue / Svelte / Solid / Angular / Lit / Vanilla JS verwenden Sie [`netron-browser`](./browser.md) direkt und binden die Aufrufe in die Reaktivitätsprimitive Ihres Frameworks ein.
>
> **Nicht mit dem serverseitigen Netron verwechseln** unter `@omnitron-dev/titan/netron` – dieses gehört zum Titan-Framework. Das vorliegende Paket spricht den Server über `netron-browser` an.

In einer React-Server-Component-Anwendung erstellen Sie den Netron-Client innerhalb der Client-Komponente, die den Provider rendert. Die Root-, Hooks-, Authentifizierungs- und React-Test-Einstiegspunkte behalten die Client-Direktive im veröffentlichten Paket bei. Serverseitiger Code kann `@omnitron-dev/netron-react/cache` direkt importieren, und CommonJS-Consumer lösen dieselben `@omnitron-dev/netron-protocol`-Exporte (`TitanError`, `ErrorCode`, `isRetryableError`) auf wie ESM-Consumer.

Verifiziert anhand von `packages/netron-react/src/` (Data-Layer über alle drei Query-Hooks hinweg funktionsgleich; keine externe Data-Fetching-Abhängigkeit).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` ist eine direkte Abhängigkeit von `netron-react` (es empfiehlt sich, beide explizit zu installieren, wenn Sie `AuthenticationClient` oder Transport-Helper direkt importieren).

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

`new NetronReactClient(config)` und die Factory `createNetronClient(config)` liefern denselben React-Client zurück. Verwenden Sie `'websocket'` für einen Endpunkt mit einem Netron-WebSocket-Listener. Der React-spezifische Standardwert `'auto'` initialisiert HTTP auf dem Server. Im Browser muss zuerst der WebSocket-Handshake abgeschlossen werden, bevor HTTP initialisiert wird. Siehe [Transportauswahl](./transports.md#react-transport-selection).

> Die Namen der Konfigurationsfelder sind exakt einzuhalten: Es heißt `cacheTime` (nicht `gcTime`), und `retry` akzeptiert eine einfache Zahl **oder** ein `RetryConfig`-Objekt (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) – ein Feld `maxAttempts` existiert nicht. `defaults` ist ein flaches Objekt, nicht `{ queryOptions: … }`.

## Hooks im Überblick {#hooks-at-a-glance}

| Hook | Form | Zweck |
| ---- | ---- | ----- |
| `useQuery` | Eigenständig oder Proxy | Zwischengespeicherter Datenabruf über eine Service-Methode |
| `useSensitiveQuery` | Eigenständig | Visit-bezogener privater Lesevorgang, der bei `pagehide`/hidden/blur zurückgezogen wird, SSR/Dehydration ausschließt und die Wiederherstellung dedupliziert |
| `useMutation` | Eigenständig oder Proxy | Verändernder Aufruf mit Invalidierung + optimistischen Updates |
| `useInfiniteQuery` | Eigenständig | Paginierte / Cursor-basierte Queries |
| `useQueries` | Eigenständig | Parallele Queries – mehrere gleichzeitig, optional mit `combine` |
| `useSubscription` | Eigenständig | Live-Event-Subscription, synchronisiert mit dem React-State |
| `useService` | — | Typisierter Service-Proxy mit `.call` / `.useQuery` / `.useMutation` pro Methode |
| `createServiceHook` | — | Auf einen Service-Namen gecurrytes `useService` |

Hinzu kommen Context-Hooks:

| Hook | Zweck |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Zugriff auf den zugrunde liegenden Client aus dem Context |
| `useNetronConnection` | Reaktiver Verbindungsstatus |
| `useDefaults` | Provider-weite Standardwerte auslesen |
| `useHydration` | SSR-Hydration-Status |

> **Proxy vs. eigenständig.** Der `useService`-Proxy stellt pro Methode `.call`, `.useQuery` und `.useMutation` bereit. `useInfiniteQuery`, `useQueries` und `useSubscription` sind **eigenständige Hooks** – sie sind keine Methoden auf dem Proxy. Rufen Sie diese direkt auf und konstruieren Sie `queryKey` / `queryFn` (bzw. `event`) selbst.

## `useQuery` – das Arbeitspferd {#usequery--the-workhorse}

Über den typisierten Proxy (empfohlen – übergeben Sie ein positionales Argument-Array; in den Optionen entfallen `queryKey`/`queryFn`, da der Proxy diese bereitstellt):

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

Eigenständige Form – übergeben Sie `queryKey` + `queryFn` selbst:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Das erhalten Sie zurück (`QueryResult<T>`):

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

### Akzeptierte Lesevorgänge beobachten (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` und `useSensitiveQuery` erweitern `QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` beginnt bei `0` und steigt über alle Observer hinweg einmal pro akzeptiertem Cache-Lesevorgang monoton an (selbst wenn Payloads oder Zeitstempel identisch sind).
- `isReadConfirmed` ist nur dann `true`, wenn der angezeigte Wert aus einem akzeptierten Lesevorgang für den aktuellen Key stammt: Während einer Aktualisierung im Hintergrund bleibt der Wert bis zum ersten Fehler `true` und wird sofort zurückgesetzt bei Retry-Backoff (`onBackoff`), lokalen Cache-Schreibvorgängen (`set`/`update`), `invalidate`, Fehlern, Selection-Fehlern, `initialData`/`placeholderData`/`keepPreviousData`, hydrierten SSR-Snapshots oder beim Anhängen einer Seite an eine invalidierte Infinite Query.
- **Passive deaktivierte Observer (`QueryObserverOptions`):** `useQuery` und `useQueries` erlauben `{ queryKey, enabled: false }` **ohne** `queryFn`, um einen gemeinsam genutzten Key zu beobachten, ohne RPC-Aufrufe abzusetzen (`refetch()` ohne `queryFn` liefert den aktuell bestätigten Snapshot zurück).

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

Standardmäßig werden bis zu 3 Wiederholungsversuche durchgeführt; die harte Obergrenze liegt bei `MAX_RETRIES = 10`. Weitere Versuche werden sofort abgebrochen bei nicht wiederholbaren Fehlern (`retryable === false`, einschließlich `QueryCapacityError`), Abbruch-/Cancellation-Fehlern, Authentifizierungsfehlern oder nicht wiederholbaren HTTP-Statuscodes (abgesehen von `ErrorCode.TOO_EARLY` und wiederholbaren Codes). Liefert ein Server ein Retry-Zeitfenster zurück (`retryAfterMs` oder `details.retryAfter`), verwendet `fetchWithRetry` die Funktion `retryDelayFloorMs(err)` aus `@omnitron-dev/netron-protocol`, um den größeren Wert aus Backoff-Verzögerung und Server-Zeitfenster einzuhalten, und weist den Vorgang sofort zurück, wenn die erforderliche Wartezeit `maxDelay` oder das Timer-Limit (`2_147_483_647` ms) überschreitet. Intervall-Polling teilt sich ein `setInterval` pro `(cache, delay, queryKey)` über gemountete Observer hinweg, überspringt Ticks während `fetchStatus === 'fetching'` (einschließlich eingereihter Lesevorgänge und Retry-Backoff-Wartezeiten) und pausiert in verborgenen Tabs, sofern nicht `refetchIntervalInBackground: true` gesetzt ist.

### Cache-Key {#cache-key}

In der Proxy-Form lautet der Key `[service, method, ...args]`. Zwei Komponenten, die dieselbe Query aufrufen, teilen sich die Daten; eine einzige Invalidierung aktualisiert beide. In der eigenständigen Form geben Sie den `queryKey` direkt an.

### `keepPreviousData` {#keeppreviousdata}

Wenn sich der `queryKey` ändert (Paginierung, Filterung, Wechsel der Auswahl), bleiben die Daten des vorherigen Keys während des Ladens der neuen Daten sichtbar, statt in einen leeren Ladezustand zu wechseln. Das übernommene Rendering wird mit `isPreviousData: true` gekennzeichnet:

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

`isPreviousData` springt wieder auf `false`, sobald der neue Key aufgelöst wurde, und `previousDataRef` verknüpft `{ key, data, dataUpdatedAt }` miteinander, sodass veraltete Daten bei einem Key-Fehler, einem Client-Wechsel oder dem Entfernen aus dem Cache sofort widerrufen werden. Unterstützt wird dies bei `useQuery`, `useInfiniteQuery` sowie pro Query in `useQueries`. Deaktivieren Sie `keepPreviousData` beim Überschreiten von Konto- oder Berechtigungsgrenzen, damit beim Laden einer nicht autorisierten Ansicht kein Snapshot eines vorherigen Principals angezeigt wird (siehe [Caching – Konto- und Berechtigungsgrenzen](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` – visit-bezogene private Lesevorgänge {#usesensitivequery}

Verwenden Sie `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` (exportiert aus `@omnitron-dev/netron-react` und `@omnitron-dev/netron-react/hooks` sowie re-exportiert als `useNetronSensitiveQuery` aus `@omnitron-dev/prism/netron`), wenn Sie Zugangsdaten, Wiederherstellungscodes, Wallet-Guthaben oder andere sensible Datensätze anzeigen, die nicht über verborgene Tabs, Navigationen oder Zugriffsänderungen hinweg im Speicher verbleiben dürfen:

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

`SensitiveQueryOptions` akzeptiert `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` sowie `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (Standard `false`) und `visitKey?: string | number`. Automatische Retries (`retry: false`), Polling, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` und `refetchOnReconnect` werden bewusst ausgelassen:

- **SSR- und Sichtbarkeitsbarrieren:** Liefert während SSR, im deaktivierten Zustand oder im verborgenen/unfokussierten Zustand den Status idle zurück (automatisch von `QueryCache.dehydrate()` ausgeschlossen). Bei `pagehide`, verborgenem `visibilitychange` oder `blur` (wenn `clearOnWindowBlur: true`, einschließlich Durchsetzung verpasster Blur-Ereignisse über `document.hasFocus()`) zieht der Hook die Daten synchron über `flushSync` zurück, löscht seine privaten Cache-Einträge und bricht laufende Lesevorgänge ab. Eine `pagehide`-Barriere bleibt über Observer-Unmounts und neue Besuche hinweg bestehen, bis `pageshow` eintrifft.
- **Visit- und Cache-Isolation:** Speichert Einträge in privaten Cache-Namespaces, die nach Policy, Generation und `visitKey` geschlüsselt und von regulären `useQuery`-Einträgen mit demselben öffentlichen `queryKey` isoliert sind, und wird beim Mounten niemals aus einem vorherigen Reader vorbefüllt. Öffentliche `remove`-, `invalidate`-, `cancelAll`-Aufrufe sowie 401/403-Widerrufe erreichen dennoch jede aktive sensitive Variante, die zu diesem öffentlichen `queryKey` passt.
- **Deduplizierte Wiederherstellung & `refetch()`:** Die Rückkehr über `pageshow` / visible / focus löst unabhängig von `staleTime` einen einzelnen gemeinsam genutzten frischen Lesevorgang pro Cache, Policy, Visit und Key aus. Der Aufruf von `refetch()` zieht das aktuelle private Ergebnis synchron über alle teilenden Observer hinweg zurück und bricht jeden vorherigen Lesevorgang vor dem erneuten Abruf ab (eine fehlgeschlagene Aktualisierung setzt `data` auf `undefined`). Beim letzten Unmount verfallen abgeschlossene Ergebnisse sofort, während laufende Lesevorgänge noch einen Microtask lang für die Wiederverbindung im React StrictMode erhalten bleiben.

## `useMutation` – für Schreibvorgänge {#usemutation--for-writes}

Über den Proxy (die `mutationFn` wird automatisch bereitgestellt; das Argument von `mutate` ist das Argument-Tupel `TArgs` der Methode):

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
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
| `mutate(variables)` | Fire-and-Forget-Mutation |
| `mutateAsync(variables)` | Gibt ein `Promise` mit dem Ergebnis zurück |
| `isLoading` | Wird aktuell ausgeführt (**nicht** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Status-Flags |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Ergebnis, Fehler, letzte Variablen |
| `context` | Rückgabewert von `onMutate` |
| `reset()` | Status zurück auf idle setzen |

Optionen: `mutationFn` (nur eigenständig), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` und `invalidateQueries: QueryKey[]` (werden bei Erfolg invalidiert).

### Optimistische Updates {#optimistic-updates}

Der Cache wird über `client.getQueryCache()` für direkte Lese-/Schreibvorgänge (`get` / `set`) angesprochen, und der Client selbst stellt die `*Queries`-Helper (`cancelQueries`, `invalidateQueries`) bereit:

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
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
nicht um eine Methode auf dem Service-Proxy). Er verwendet native Netron-Wire-Tasks
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, eingehende `CORE_TASK_EMIT`) bei
der ersten Verbindung sowie beim erneuten Verbinden, funktioniert sowohl unter `<NetronProvider>` (`backend`
weglassen) als auch unter `<MultiBackendProvider>` (`backend` mit dem Namen eines WebSocket-Backends
übergeben) und liefert Server-`emit`-Argumente als Tupel:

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
Elemente, begrenzt auf 100), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (monotoner Zähler pro Verbindung), `gap` (Zähler verpasster Ereignisse),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Optionen:
`event` (erforderlich), `backend` (erforderlich unter `MultiBackendProvider`, unzulässig
unter `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` und `onConnect` werden **erst nach einer `accepted`-Serverantwort**
ausgelöst (`null`/`undefined` oder `{ success: true }`): Eine negative Antwort vom Remote-Server setzt
`status: 'refused'`, während ein Transport-/Timeout-Fehler oder eine ungültige Payload
`'unconfirmed'` setzt. Der Aufruf von `resubscribe()` wiederholt eine abgelehnte oder unbestätigte
Subscription bei Bedarf, und das Abbestellen bricht gepufferte Hook-Aktualisierungen ab.
Führen Sie einen autoritativen Lesevorgang für das aktuelle Backend, das Ereignis, den Zugriffs-Scope,
`generation` und `gap` durch, bevor Sie das Fallback-HTTP-Polling aussetzen.

## `useInfiniteQuery` — Paginierung {#useinfinitequery--pagination}

Eigenständiger Hook. Übergeben Sie `queryKey`, eine `queryFn`, die das
typisierte `pageParam` erhält, `getNextPageParam` sowie `initialPageParam`:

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
`useErrorBoundary` und `keepPreviousData` (gleiche Semantik wie bei
`useQuery`).

> Die Infinite-Query-Typen (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) werden vom Paket-Root
> exportiert.

## `useQueries` — Parallele Lesevorgänge {#usequeries--parallel-reads}

Eigenständiger Hook. Jeder Eintrag ist eine **vollständige Query-Konfiguration** (`queryKey`
+ `queryFn` sowie beliebige Pro-Query-Optionen) — kein
`{ service, method, args }` -Format. Ein optionales `combine` reduziert
die Ergebnisse auf einen benutzerdefinierten Wert:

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
`isReadConfirmed`, und akzeptiert passive `{ queryKey, enabled: false }`-Einträge
ohne `queryFn`); alle Queries werden parallel
ausgeführt. `suspense`, `useErrorBoundary` und `keepPreviousData`
werden **pro Query** berücksichtigt.

## Suspense + Error Boundaries {#suspense--error-boundaries}

Es gibt **keinen** `useSuspenseQuery`-Hook. Suspense ist eine **Option**
der bestehenden Hooks — `suspense: true` veranlasst den Hook dazu, den
laufenden Abruf zu werfen, sodass die nächstgelegene `<Suspense>`-Boundary ihren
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

`useErrorBoundary` wirft einen Query-Fehler erneut an die nächstgelegene React-Error-Boundary
weiter, anstatt ihn in `error` zurückzugeben. Die Option akzeptiert einen
booleschen Wert oder ein Prädikat `(error) => boolean` für selektive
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

## `useService` — Typisierter Proxy {#useservice--typed-proxy}

Der empfohlene Einstiegspunkt. Gibt einen Proxy zurück, bei dem jede Methode
`.call`, `.useQuery` und `.useMutation` bereitstellt:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Typen fließen direkt aus dem importierten Interface — keine Schema-Synchronisation,
kein Codegen, keine Strukturabweichungen. (`useInfiniteQuery`, `useQueries` und
`useSubscription` sind eigenständig — siehe deren jeweilige Abschnitte.)

### Benutzerdefinierter Service-Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` ist ein mit einem Service-Namen vorgebundenes
`useService` — nützlich, wenn viele Komponenten auf denselben
Service zugreifen.

## Authentifizierung {#authentication}

`@omnitron-dev/netron-react/auth` stellt einen Auth-Kontext sowie Route-Guards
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
`useAuthRequired` sind Komfort-Selektoren.) `AuthProvider` lauscht auf
`cross-tab-sync`-Ereignisse des `AuthenticationClient` und extrahiert `user.roles`
und `user.permissions` direkt aus `AuthContext.roles` / `permissions`.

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
Identität, einem für Medien und einem für Analysen — verwenden Sie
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

`MultiBackendClientOptions` akzeptiert außerdem `defaultBackend` sowie einen
`shared`-Block (Timeout / Header / Auth, die auf alle Backends angewendet werden);
`routing` unterstützt `patterns` und explizite `services`-Zuordnungen.

### Backend-spezifische Hooks {#backend-aware-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Typisierten Backend-Client anhand seines Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungszustand pro Backend |
| `useBackendService(backend, service)` | Typisierter Service aus einem bestimmten Backend |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | `true` genau dann, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | `true` genau dann, wenn mindestens ein Backend verbunden ist |

### Backend-spezifische Komponenten {#backend-aware-components}

Siehe [Verbindungsbewusstes Rendering](./multi-backend.md#connection-aware-rendering) für ein funktionierendes Beispiel mit einem einzelnen benannten Backend, einer Gruppe erforderlicher Backends und einem Failover-Paar.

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
`QueryCache` (über `client.getQueryCache()`) ermöglicht Lese- und Schreibzugriffe
pro Schlüssel.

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
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Cache ohne Rendering vorwärmen (dedupliziert gegen laufende Queries; wird bei voller Lese-Queue übersprungen) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Query- und Mutation-Caches leeren und die Scope-Revision erhöhen, sodass `<NetronProvider>` Observer neu einhängt, ohne die Verbindung neu aufzubauen |
| `clear()` | Alles verwerfen |
| `getQueryCache()` / `getMutationCache()` | Die zugrunde liegenden Caches (`getQueryCache().getReadStats()` liefert aggregierte Zähler für die Lese-Zulassung) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Zwischengespeicherte Daten direkt lesen oder funktional aktualisieren (löst `'queryUpdated'` aus) |
| `getQueryState(queryKey)` | Vollständigen Zustand einer Query lesen |
| `dehydrate()` / `hydrate(state)` | SSR (siehe unten) |

`QueryCache`-Methoden (für direkte Lese-/Schreibzugriffe in `onMutate`):

| Methode | Wirkung |
| ------- | ------- |
| `get(queryKey)` | Zwischengespeicherte Daten ohne Subscription lesen |
| `set(queryKey, data, staleTime?)` | In den Cache schreiben |
| `invalidate(queryKey)` | Einen einzelnen Schlüssel als veraltet markieren |
| `remove(queryKey)` | Einen einzelnen Schlüssel entfernen |
| `findAll(filters?)` | Passende Queries auflisten |
| `cancelAll(filters?)` | Passende laufende Queries abbrechen |
| `subscribe(queryKey, observer, cacheTime?)` | Low-Level-Änderungs-Subscription |

Filter sind ein `QueryFilters`-Objekt — `{ queryKey?, exact?,
status?, stale?, fetching?, predicate? }` — und **kein** bloßes Schlüssel-Array.
Partielle Schlüsselübereinstimmung ist der Standard:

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

`client.dehydrate()` und `client.hydrate(dehydratedState)` funktionieren direkt ohne
zusätzliche SSR-Flags (`ssr.enabled` wird derzeit nicht verwendet und `ssr.dehydrateTimeout` ist
noch nicht implementiert). Übergeben Sie `dehydratedState` an `<NetronProvider>`, damit
`useHydration()` das Hydration-Flag für Komponenten bereitstellt, die beim ersten Render einen
Hydration-Mismatch vermeiden müssen. `<NetronProvider>` schützt die Hydration von
`dehydratedState` außerdem vor Änderungen des Query-Scopes zwischen
initialem Render und Effect-Ausführung, sodass veraltete SSR-Daten nach einem
Auth- oder Scope-Reset nicht angewendet werden.

## Zustandsverwaltung {#state-management}

`netron-react` liefert **keine** allgemeine State-Bibliothek mit.
(Ein früheres, nicht exportiertes `state/`-Atom-Modul wurde entfernt — es gibt
keinen Subpath `@omnitron-dev/netron-react/state`.) Verwenden Sie für lokalen UI-Zustand
die eigenen Primitive von React; für anwendungsweite Stores bevorzugen Sie
`createPrismStore` / `createPersistedStore` von Prism aus
`@omnitron-dev/prism/state` (versionsbewusste Persistenz). Server-Zustand
gehört in den Query-Cache, nicht in einen
separaten Store.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Vorgesehen, noch nicht gerendert.** `NetronDevtools` ist derzeit
> ein Platzhalter, der `null` rendert (die vollständige Panel-Implementierung steht
> noch aus). Der Subpath `/devtools` exportiert außerdem die Logging-Hilfsfunktionen
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) sowie den
> Typ `DevToolsConfig`. Verlassen Sie sich noch nicht auf ein visuelles Devtools-Panel.

## Tests {#testing}

`@omnitron-dev/netron-react/test` liefert einen In-Memory-Test-Provider
samt Mock-Hilfsfunktionen (kein echtes WebSocket / fetch):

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

`TestNetronProvider` akzeptiert `testConfig` (woraus ein Client erstellt wird)
oder einen selbst mit `createTestClient` erstellten `client`
— es gibt kein `services`-Prop. Mocks werden anhand des Paars
`service.method` zugeordnet und antworten mit einer **statischen**
`response` oder einem geworfenen `error`; `delay` gilt pro Mock,
`defaultDelay` dient als Fallback. Es gibt keine Pro-Aufruf-Funktionsform;
ein Mock, dessen Antwort von den Argumenten abhängen muss, gehört daher in einen
manuell erstellten Client statt hierher.

`createMockService<T>(implementations)` ist ein separates Werkzeug und
akzeptiert **ein** Argument — das Objekt mit den Methodenimplementierungen,
die dynamisch sein dürfen. Es gibt ein einfaches Stub-Objekt zurück, das dort injiziert wird,
wo eine Service-Instanz erwartet wird; es registriert nichts
beim Provider.

Für Hooks gibt `createWrapper(client?, testConfig?)` einen
`renderHook`-Wrapper um denselben Provider zurück.

Ebenfalls exportiert: `createTestClient`, die Query-Hilfsfunktionen
`waitForQuery` / `createQueryKey`, die Assertion-Hilfsfunktionen
`expectLoading` / `expectSuccess` / `expectError` sowie die Timer-Hilfsprogramme
`advanceTimersAndFlush` / `nextTick`.

## Unterpfade {#subpaths}

Das Paket stellt genau diese Einstiegspunkte bereit:

| Unterpfad | Inhalt |
| --------- | ------ |
| `@omnitron-dev/netron-react` | Root — Client, Provider, alle Hooks (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, Cache-Klassen (`QueryCapacityError`, `QueryLimits`), Multi-Backend, Context-Hooks |
| `@omnitron-dev/netron-react/hooks` | Die Hooks isoliert (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, Key-Hilfsfunktionen |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, Guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (Platzhalter) + Logging-Helfer |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, Test-Hilfsfunktionen |

`NetronReactClient`, `MultiBackendProvider`, die Multi-Backend-Hooks
und `useService` befinden sich alle im **Root**-Einstiegspunkt — es gibt keinen
Unterpfad `/core`, `/service`, `/multi-backend` oder `/state`.

## Bewährte Praktiken {#best-practices}

- **Bevorzugen Sie `useService` gegenüber dem rohen `useQuery`.** Typen fließen
  aus dem Interface; Refactorings sind sicher.
- **Ein Client pro Backend.** Behandeln Sie Clients als langlebige Singletons —
  ein Neuerstellen beim Rendern zerstört Cache und Verbindung.
- **Mit dem breitesten sinnvollen Filter invalidieren.** Mutations, die
  mehrere Ansichten betreffen, sollten `invalidateQueries({ queryKey })`
  auf dem breitesten gemeinsamen Präfix aufrufen.
- **`select` zum Extrahieren von Teilbereichen verwenden.** Reduziert Re-Renders, wenn
  sich nur ein Teil von `data` ändert.
- **`keepPreviousData`** für Paging/Filterung einsetzen, damit die UI zwischen Keys
  nicht leer aufblitzt.
- **Optimistische Updates** für schnelles Feedback nutzen; in `onError` zurückrollen;
  in `onSettled` invalidieren.
- **`enabled: false`** für bedingte Queries — besser als ein vorzeitiges `return`
  aus der Komponente (erhält Cache und Hook-Reihenfolge).

## Anti-Patterns {#anti-patterns}

- **`useQuery` innerhalb von Schleifen oder Bedingungen aufrufen.** Verstößt gegen die
  React-Hook-Regeln — verwenden Sie `useQueries` für eine dynamische Menge.
- **Query-Ergebnisse im Komponenten-State speichern.** Untergräbt das Cache-Sharing;
  lesen Sie stattdessen aus dem Cache.
- **Nach einem `useSuspenseQuery`-Hook greifen.** Dieser existiert nicht —
  übergeben Sie `suspense: true` an `useQuery`.
- **Ein reines Key-Array an `invalidateQueries` übergeben.** Die Methode erwartet ein
  `QueryFilters`-Objekt: `{ queryKey: [...] }`.
- **Eigene Retries zusätzlich zum Provider-Retry.** Doppelte Wiederholungsversuche
  verstärken die Fehlerlast.
- **`<MultiBackendProvider>` pro Route einbinden.** Es handelt sich um App-weiten
  State — binden Sie ihn einmalig an der Wurzel ein.
- **Polling statt `useSubscription`**, wenn der Server das Event aussendet.
  Subscriptions sind ressourcenschonender und reaktionsschneller.

## Siehe auch {#see-also}

- [netron-browser](./browser.md) — der zugrunde liegende Transport
- [Caching](./caching.md) — Cache-Interna + Invalidierung
- [SSR](./ssr.md) — Server-Rendering + Hydration
- [Testing](./testing.md) — der Test-Provider + Mocks
- [Multi-Backend](./multi-backend.md) — Multi-Server-Routing
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesen Hooks zusammenspielen
- [Frontend-Übersicht](../overview.md) — das Gesamtbild der drei Pakete
