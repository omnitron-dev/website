---
sidebar_position: 4
id: "de/frontend/netron/react"
slug: "/de/docs/frontend/netron/react"
title: "React-Bindings für Netron (netron-react)"
description: "Produktionsreife React-Bindings für Netron RPC – typsichere Hooks, Multi-Backend und Authentifizierung."
locale: "de"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# React-Bindings für Netron (netron-react) {#netron-react}

`@omnitron-dev/netron-react` ist der **optionale React-Layer** auf Basis
von [netron-browser](./browser.md). Das Paket stellt Bindings für React 18+ / 19
bereit: typsichere Hooks für Queries, Mutations, Subscriptions und
Infinite Queries, einen Query- und Mutation-Cache, Multi-Backend-Unterstützung,
ein Authentifizierungssystem mit Route-Guards sowie ein
Devtools-Gerüst.

> **Nur installieren, wenn Ihr Frontend React verwendet.** Bei Vue / Svelte
> / Solid / Angular / Lit / Vanilla JS nutzen Sie
> [`netron-browser`](./browser.md) direkt und kapseln die Aufrufe in den
> Reaktivitätsprimitiven Ihres Frameworks.
>
> **Nicht mit serverseitigem Netron verwechseln** (unter
> `@omnitron-dev/titan/netron`) – das ist Teil des Titan-Frameworks.
> Dieses Paket spricht den Server über `netron-browser` an.

Erstellen Sie in einer React-Server-Component-Anwendung den Netron-Client
innerhalb der Client-Komponente, die den Provider rendert. Der Root-Einstiegspunkt
sowie die Einstiegspunkte für Hooks, Authentifizierung und React-Tests behalten
im veröffentlichten Paket die Client-Direktive bei. Serverseitiger Code kann
`@omnitron-dev/netron-react/cache` direkt importieren, und CommonJS-Consumer
lösen dieselben Exporte aus `@omnitron-dev/netron-protocol` (`TitanError`,
`ErrorCode`, `isRetryableError`) auf wie ESM-Consumer.

Verifiziert gegen `packages/netron-react/src/` (Data-Layer über alle drei
Query-Hooks hinweg auf Parität; keine externe Data-Fetching-Abhängigkeit).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` ist eine Peer-Dependency – installieren Sie beide Pakete.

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

`new NetronReactClient(config)` und die Factory-Funktion
`createNetronClient(config)` geben denselben React-Client zurück. Verwenden Sie
`'websocket'` für einen Endpunkt mit einem Netron-WebSocket-Listener. Der
ausschließlich für React geltende Standardwert `'auto'` initialisiert HTTP auf
dem Server. Im Browser muss zuerst der WebSocket-Handshake abgeschlossen werden,
bevor HTTP initialisiert wird. Siehe [Transportauswahl](./transports.md#react-transport-selection).

> Die Namen der Konfigurationsfelder sind exakt: Das Feld heißt `cacheTime` (nicht `gcTime`),
> und `retry` akzeptiert eine einfache Zahl **oder** ein `RetryConfig`-Objekt
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) – ein Feld
> `maxAttempts` gibt es nicht. `defaults` ist ein flaches Objekt, nicht `{ queryOptions: … }`.

## Hooks im Überblick {#hooks-at-a-glance}

| Hook | Form | Zweck |
| ---- | ---- | ----- |
| `useQuery` | eigenständig oder Proxy | Zwischengespeichertes Abrufen von Daten aus einer Service-Methode |
| `useSensitiveQuery` | eigenständig | Visit-gebundener privater Lesevorgang, der bei `pagehide`/hidden/blur zurückgezogen wird, SSR/Dehydration ausschließt und die Wiederherstellung dedupliziert |
| `useMutation` | eigenständig oder Proxy | Schreibender Aufruf mit Invalidierung und optimistischen Updates |
| `useInfiniteQuery` | eigenständig | Paginierte / Cursor-basierte Queries |
| `useQueries` | eigenständig | Parallele Queries – viele auf einmal, optional mit `combine` |
| `useSubscription` | eigenständig | Live-Event-Subscription, synchronisiert mit dem React-State |
| `useService` | — | Typisierter Service-Proxy mit `.call` / `.useQuery` / `.useMutation` pro Methode |
| `createServiceHook` | — | `useService`, gecurried mit einem Servicenamen |

Zusätzliche Kontext-Hooks:

| Hook | Zweck |
| ---- | ----- |
| `useNetronClient` / `useNetronClientSafe` | Zugriff auf den zugrunde liegenden Client aus dem Kontext |
| `useNetronConnection` | Reaktiver Verbindungsstatus |
| `useDefaults` | Auslesen der Standardwerte auf Provider-Ebene |
| `useHydration` | SSR-Hydration-Status |

> **Proxy vs. eigenständig.** Der `useService`-Proxy stellt pro Methode
> `.call`, `.useQuery` und `.useMutation` bereit.
> `useInfiniteQuery`, `useQueries` und `useSubscription` sind
> **eigenständige Hooks** – sie sind keine Methoden auf dem Proxy. Rufen Sie
> diese direkt auf und erstellen Sie `queryKey` / `queryFn` (oder `event`)
> selbst.

## `useQuery` – das Arbeitspferd {#usequery--the-workhorse}

Über den typisierten Proxy (empfohlen – übergeben Sie ein Array mit
Positionsargumenten; die Optionen lassen `queryKey`/`queryFn` weg, da der Proxy
diese bereitstellt):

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

Eigenständige Form – übergeben Sie `queryKey` und `queryFn` selbst:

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

`useQuery`, `useQueries`, `useInfiniteQuery` und `useSensitiveQuery` erweitern
`QueryRead` (`{ lastReadRevision, isReadConfirmed }`):

- `lastReadRevision` beginnt bei `0` und steigt monoton genau einmal pro
  akzeptiertem Cache-Lesevorgang über alle Observer hinweg an (selbst wenn
  Payloads oder Zeitstempel identisch sind).
- `isReadConfirmed` ist nur dann `true`, wenn der angezeigte Wert aus einem
  akzeptierten Lesevorgang für den aktuellen Key stammt: Während einer
  Aktualisierung im Hintergrund bleibt der Wert bis zum ersten Fehlschlag
  `true` und wird sofort zurückgesetzt bei Retry-Backoff (`onBackoff`),
  lokalen Cache-Schreibvorgängen (`set`/`update`), `invalidate`, Fehlern,
  Selection-Fehlern, `initialData`/`placeholderData`/`keepPreviousData`,
  hydrierten SSR-Snapshots oder dem Anhängen einer Seite an eine invalidierte
  Infinite Query.
- **Passive deaktivierte Observer (`QueryObserverOptions`):** `useQuery` und
  `useQueries` erlauben `{ queryKey, enabled: false }` **ohne** `queryFn`, um
  einen gemeinsamen Key zu beobachten, ohne einen RPC-Aufruf auszulösen
  (`refetch()` ohne `queryFn` gibt den aktuell festgeschriebenen Snapshot zurück).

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

Wiederholungsversuche sind standardmäßig auf 3 Versuche eingestellt und hart auf
`MAX_RETRIES = 10` begrenzt. Das erneute Versuchen stoppt sofort bei nicht
wiederholbaren Fehlern (`retryable === false`, einschließlich `QueryCapacityError`),
Abbruch-/Cancellation-Fehlern, Authentifizierungsfehlern oder nicht
wiederholbaren HTTP-Statuscodes (außer `ErrorCode.TOO_EARLY` und wiederholbaren
Codes). Gibt ein Server ein Retry-Fenster zurück (`retryAfterMs` oder
`details.retryAfter`), verwendet `fetchWithRetry` die Funktion
`retryDelayFloorMs(err)` aus `@omnitron-dev/netron-protocol`, um den größeren
Wert aus Backoff-Verzögerung und Server-Fenster einzuhalten, und lehnt sofort
ab, wenn die erforderliche Wartezeit `maxDelay` oder das Timer-Limit
(`2_147_483_647` ms) überschreitet. Intervall-Polling teilt sich ein
`setInterval` pro `(cache, delay, queryKey)` über alle gemounteten Observer
hinweg, überspringt Ticks während `fetchStatus === 'fetching'` (einschließlich
eingereihter Lesevorgänge und Retry-Backoff-Wartezeiten) und pausiert in
ausgeblendeten Tabs, sofern nicht `refetchIntervalInBackground: true` gesetzt ist.

### Cache-Key {#cache-key}

In der Proxy-Form lautet der Key `[service, method, ...args]`. Zwei
Komponenten, die dieselbe Query aufrufen, teilen sich die Daten; eine
Invalidierung aktualisiert beide. In der eigenständigen Form geben Sie den
`queryKey` direkt an.

### `keepPreviousData` {#keeppreviousdata}

Wenn sich der `queryKey` ändert (Paginierung, Filterung, Wechsel der Auswahl),
werden die Daten des vorherigen Keys weiter angezeigt, während der neue lädt,
anstatt auf den Ladezustand auszublenden. Das übernommene Rendering wird mit
`isPreviousData: true` markiert:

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

`isPreviousData` kehrt zu `false` zurück, sobald der neue Key aufgelöst ist,
und `previousDataRef` bindet `{ key, data, dataUpdatedAt }` zusammen, sodass
veraltete Daten bei einem Key-Fehler, Client-Wechsel oder Entfernen aus dem
Cache sofort widerrufen werden. Unterstützt wird dies bei `useQuery`,
`useInfiniteQuery` sowie pro Query in `useQueries`. Deaktivieren Sie
`keepPreviousData`, wenn Konto- oder Berechtigungsgrenzen überschritten werden,
damit kein Snapshot eines vorherigen Principals angezeigt wird, während eine
unautorisierte Ansicht lädt (siehe [Caching – Konto- und Berechtigungsgrenzen](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` – Visit-gebundene private Lesevorgänge {#usesensitivequery}

Verwenden Sie `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
(exportiert aus `@omnitron-dev/netron-react` und `@omnitron-dev/netron-react/hooks`
sowie re-exportiert als `useNetronSensitiveQuery` aus `@omnitron-dev/prism/netron`),
wenn Sie Zugangsdaten, Wiederherstellungscodes, Wallet-Guthaben oder andere
sensible Datensätze anzeigen, die nicht über ausgeblendete Tabs, Navigationen
oder Zugriffsänderungen hinweg im Arbeitsspeicher verbleiben dürfen:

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

`SensitiveQueryOptions` akzeptiert `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
sowie `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (Standardwert
`false`) und `visitKey?: string | number`. Automatische Wiederholungsversuche (`retry: false`),
Polling, `placeholderData`, `initialData`, `keepPreviousData`,
`refetchOnWindowFocus` und `refetchOnReconnect` fehlen bewusst:

- **SSR- und Sichtbarkeitsbarrieren:** Gibt während SSR, im deaktivierten Zustand
  oder im ausgeblendeten/unscharfen Zustand (`hidden`/`blurred`) den Status `idle` zurück
  (automatisch von `QueryCache.dehydrate()` ausgeschlossen). Bei `pagehide`,
  verdecktem `visibilitychange` oder `blur` (sofern `clearOnWindowBlur: true`,
  einschließlich der Durchsetzung verpasster Blur-Ereignisse über `document.hasFocus()`)
  zieht der Hook die Daten synchron über `flushSync` zurück, löscht seine
  privaten Cache-Einträge und bricht ausstehende Lesevorgänge ab. Eine `pagehide`-Barriere
  bleibt über Observer-Unmounts und neue Visits hinweg bestehen, bis `pageshow` eintrifft.
- **Visit- und Cache-Isolation:** Speichert Einträge in privaten Cache-Namespaces,
  die nach Policy, Generation und `visitKey` geschlüsselt sind, isoliert von regulären
  `useQuery`-Einträgen mit demselben öffentlichen `queryKey`, und übernimmt beim Mount
  niemals Daten von einem verlassenden Reader. Öffentliche `remove`-, `invalidate`-,
  `cancelAll`- und 401/403-Widerrufe erreichen dennoch jede aktive sensitive Variante,
  die diesem öffentlichen `queryKey` entspricht.
- **Deduplizierte Wiederherstellung & `refetch()`:** Die Rückkehr über `pageshow` / visible
  / focus löst unabhängig von `staleTime` einen einzelnen gemeinsamen frischen Lesevorgang
  pro Cache, Policy, Visit und Key aus. Der Aufruf von `refetch()` zieht das aktuelle
  private Ergebnis synchron über alle teilenden Observer hinweg zurück und bricht jeden
  vorherigen Lesevorgang ab, bevor neu abgerufen wird (eine fehlgeschlagene Aktualisierung
  setzt `data` auf `undefined`). Beim letzten Unmount verfallen abgeschlossene Ergebnisse
  sofort, während laufende Lesevorgänge einen Microtask lang für eine erneute Verbindung
  im React StrictMode erhalten bleiben.

## `useMutation` – für Schreibvorgänge {#usemutation--for-writes}

Über den Proxy (`mutationFn` wird automatisch bereitgestellt; das Argument von
`mutate` ist das Argument der Methode):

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
| `mutate(variables)` | Fire-and-Forget-Mutation |
| `mutateAsync(variables)` | Gibt ein `Promise` mit dem Ergebnis zurück |
| `isLoading` | Läuft gerade (**nicht** `isPending`) |
| `isIdle` / `isSuccess` / `isError` | Status-Flags |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Ergebnis, Fehler, letzte Variablen |
| `context` | Der von `onMutate` zurückgegebene Wert |
| `reset()` | Setzt den Status zurück auf `idle` |

Optionen: `mutationFn` (nur eigenständig), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables,
context)`, `onSettled(data, error, variables, context)`, `retry`,
`retryDelay` sowie `invalidateQueries: QueryKey[]` (wird bei Erfolg
invalidiert).

### Optimistische Updates {#optimistic-updates}

Der Cache ist über `client.getQueryCache()` für direkte Lese-/Schreibvorgänge
(`get` / `set`) erreichbar, und der Client selbst stellt die `*Queries`-Hilfsmethoden
(`cancelQueries`, `invalidateQueries`) bereit:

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

## `useSubscription` – Live-Daten {#usesubscription--live-data}

`useSubscription` ist ein **eigenständiger, eventbasierter** Hook (er ist keine
Methode auf dem Service-Proxy). Er verwendet native Netron-Wire-Tasks
(`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, eingehendes `CORE_TASK_EMIT`)
beim ersten Verbindungsaufbau und beim Reconnect, funktioniert sowohl unter
`<NetronProvider>` (`backend` weglassen) als auch unter `<MultiBackendProvider>`
(`backend` mit dem Namen eines WebSocket-Backends übergeben) und liefert
serverseitige `emit`-Argumente als Tupel:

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

`SubscriptionResult`: `data` (aktuellstes Element), `history` (empfangene
Elemente, auf 100 begrenzt), `isConnected`, `isSubscribed`, `status`
(`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`),
`generation` (monotoner Zähler pro Verbindung), `gap` (Zähler verpasster Events),
`error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Optionen:
`event` (erforderlich), `backend` (erforderlich unter `MultiBackendProvider`, unzulässig
unter `NetronProvider`), `filter`, `transform`, `buffer` (`{ size,
timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`,
`onError`, `onConnect`, `onDisconnect`.

`isSubscribed` und `onConnect` werden **erst nach einer Server-Antwort `accepted`**
(`null`/`undefined` oder `{ success: true }`) ausgelöst: Eine negative Remote-Antwort
setzt `status: 'refused'`, während ein Transport-/Timeout-Fehler oder eine ungültige
Payload `'unconfirmed'` setzt. Ein Aufruf von `resubscribe()` wiederholt eine
abgelehnte (`refused`) oder unbestätigte (`unconfirmed`) Subscription bei Bedarf, und
das Beenden der Subscription (`unsubscribe`) bricht gepufferte Hook-Updates ab.
Schließen Sie einen autoritativen Lesevorgang für das aktuelle Backend, das Event,
den Zugriffsbereich, `generation` und `gap` ab, bevor Sie das Fallback-HTTP-Polling
aussetzen.

## `useInfiniteQuery` — Paginierung {#useinfinitequery--pagination}

Eigenständiger Hook. Übergeben Sie `queryKey`, eine `queryFn`, die den typisierten `pageParam` erhält, `getNextPageParam` sowie `initialPageParam`:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Die Optionen akzeptieren außerdem `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError` sowie `suspense`, `useErrorBoundary` und `keepPreviousData` (mit derselben Semantik wie bei `useQuery`).

> Die Typen für Infinite-Queries (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) werden aus dem Paket-Root
> exportiert.

## `useQueries` — parallele Lesevorgänge {#usequeries--parallel-reads}

Eigenständiger Hook. Jeder Eintrag ist eine **vollständige Query-Konfiguration** (`queryKey` + `queryFn` sowie beliebige Pro-Query-Optionen) — kein `{ service, method, args }`-Objekt. Ein optionales `combine` reduziert die Ergebnisse zu einem benutzerdefinierten Wert:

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

Jeder Eintrag ist ein `QueryObserverResult<T>` (dieselbe Struktur wie `QueryResult`, einschließlich `isPreviousData`, `lastReadRevision` und `isReadConfirmed`, wobei passive `{ queryKey, enabled: false }`-Einträge ohne `queryFn` akzeptiert werden); alle Queries werden parallel ausgeführt. `suspense`, `useErrorBoundary` und `keepPreviousData` werden **pro Query** berücksichtigt.

## Suspense + Error Boundaries {#suspense--error-boundaries}

Es gibt **keinen** `useSuspenseQuery`-Hook. Suspense ist eine **Option** der bestehenden Hooks — `suspense: true` sorgt dafür, dass der Hook den laufenden Fetch wirft, sodass die nächste `<Suspense>`-Boundary ihren Fallback anzeigt, bis die Daten vorliegen:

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

`useErrorBoundary` wirft einen Query-Fehler erneut an die nächste React-Error-Boundary, anstatt ihn in `error` zurückzugeben. Die Option akzeptiert einen Boolean oder ein Prädikat `(error) => boolean` zur selektiven Eskalation:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Sowohl `suspense` als auch `useErrorBoundary` werden bei `useQuery`, `useInfiniteQuery` und pro Query in `useQueries` unterstützt. (Wenn `suspense` aktiviert ist, eskalieren Query-Fehler automatisch an die Error-Boundary.)

## `useService` — typisierter Proxy {#useservice--typed-proxy}

Der empfohlene Einstiegspunkt. Gibt einen Proxy zurück, bei dem jede Methode `.call`, `.useQuery` und `.useMutation` bereitstellt:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Die Typen fließen direkt aus dem importierten Interface — keine Schema-Synchronisation, kein Codegen, keine Struktur-Abweichungen. (`useInfiniteQuery`, `useQueries` und `useSubscription` sind eigenständig — siehe die jeweiligen Abschnitte.)

### Benutzerdefinierter Service-Hook {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` ist `useService` mit fest gebundenem Servicenamen (Currying) — nützlich, wenn viele Komponenten auf denselben Service zugreifen.

## Authentifizierung {#authentication}

`@omnitron-dev/netron-react/auth` stellt einen Auth-Context sowie Route-Guards bereit. Konfigurieren Sie den Provider mit einem `config`-Block und einem `onLogin`-Handler, der die eigentliche Anmeldung durchführt (z. B. durch Ausführen Ihres Netron-Auth-Core-Tasks) und ein `AuthResult` zurückgibt:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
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

`useAuth()` gibt `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` zurück. (`useUser`, `useIsAuthenticated` und `useAuthRequired` sind praktische Selektoren.) `AuthProvider` lauscht auf `cross-tab-sync`-Ereignisse von `AuthenticationClient` und extrahiert `user.roles` sowie `user.permissions` direkt aus `AuthContext.roles` / `permissions`.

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

Exportierte Guards: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Multi-Backend-Unterstützung {#multi-backend-support}

Wenn die Anwendung mit mehreren Netron-Servern kommuniziert — z. B. einem für Identität, einem für Medien und einem für Analysen — verwenden Sie `createMultiBackendClient` (aus **netron-browser**) + `MultiBackendProvider`:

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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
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

`MultiBackendClientOptions` akzeptiert außerdem `defaultBackend` und einen `shared`-Block (Timeout / Header / Auth für alle Backends); `routing` unterstützt `patterns` sowie explizite `services`-Zuordnungen.

### Backend-spezifische Hooks {#backend-aware-hooks}

| Hook | Zweck |
| ---- | ----- |
| `useBackend(name)` | Typisierten Backend-Client anhand seines Namens abrufen |
| `useBackendConnectionState(name)` | Verbindungsstatus pro Backend |
| `useBackendService(backend, service)` | Typisierter Service von einem bestimmten Backend |
| `useBackendQuery(backend, query)` | Query gegen ein bestimmtes Backend |
| `useBackendMutation(backend, mutation)` | Mutation gegen ein bestimmtes Backend |
| `useAllBackendsConnected()` | True genau dann, wenn alle Backends verbunden sind |
| `useAnyBackendConnected()` | True genau dann, wenn mindestens eines verbunden ist |

### Backend-spezifische Komponenten {#backend-aware-components}

Ein funktionierendes Beispiel mit einem einzelnen benannten Backend, einer Gruppe erforderlicher Backends und einem Failover-Paar finden Sie unter [Verbindungsabhängiges Rendering](./multi-backend.md#connection-aware-rendering).

## Verbindungsabhängiges Rendering (einzelnes Backend) {#connection-aware-rendering-single-backend}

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

Der **Client** stellt die übergreifenden Cache-Operationen bereit; der `QueryCache` (über `client.getQueryCache()`) ermöglicht Lese- und Schreibzugriffe pro Schlüssel.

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
| `invalidateQueries(filters?)` | Passende Queries als veraltet (stale) markieren; abonnierte Komponenten laden neu |
| `removeQueries(filters?)` | Passende Queries aus dem Cache entfernen |
| `cancelQueries(filters?)` | Laufende passende Queries abbrechen |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Cache ohne Rendering vorwärmen (dedupliziert gegen laufende Anfragen; überspringt bei voller Lese-Warteschlange) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Query- und Mutation-Caches leeren und die Scope-Revision erhöhen, damit `<NetronProvider>` Observer ohne Neuverbindung neu einhängt |
| `clear()` | Alles verwerfen |
| `getQueryCache()` / `getMutationCache()` | Die zugrunde liegenden Caches (`getQueryCache().getReadStats()` liefert aggregierte Zähler zur Lese-Zulassung) |
| `getQueryState(queryKey)` | Den vollständigen Zustand einer Query lesen |
| `dehydrate()` / `hydrate(state)` | SSR (siehe unten) |

`QueryCache`-Methoden (für direkte Lese-/Schreibzugriffe in `onMutate`):

| Methode | Wirkung |
| ------- | ------- |
| `get(queryKey)` | Zwischengespeicherte Daten ohne Abonnement lesen |
| `set(queryKey, data, staleTime?)` | In den Cache schreiben |
| `invalidate(queryKey)` | Einen Schlüssel als veraltet markieren |
| `remove(queryKey)` | Einen Schlüssel entfernen |
| `findAll(filters?)` | Passende Queries auflisten |
| `cancelAll(filters?)` | Passende laufende Queries abbrechen |
| `subscribe(queryKey, observer, cacheTime?)` | Low-Level-Änderungsabonnement |

Filter sind ein `QueryFilters`-Objekt — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — **kein** bloßes Schlüssel-Array. Partielle Schlüsselübereinstimmung ist der Standard:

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

Setzen Sie `ssr: { enabled: true, dehydrateTimeout? }` in der Client-Konfiguration für den SSR-Modus. `useHydration()` stellt das Hydration-Flag für Komponenten bereit, die beim ersten Render einen Hydration-Mismatch vermeiden müssen. `<NetronProvider>` schützt die `dehydratedState`-Hydration zudem vor Query-Scope-Änderungen zwischen initialem Render und Effect-Ausführung, sodass nach einem Auth- oder Scope-Reset keine veralteten SSR-Daten angewendet werden.

## State-Management {#state-management}

`netron-react` liefert **keine** allgemeine State-Bibliothek mit. (Ein früheres, nicht exportiertes `state/`-Atom-Modul wurde entfernt — es gibt keinen `@omnitron-dev/netron-react/state`-Subpfad.) Verwenden Sie für lokalen UI-State die React-eigenen Primitiven; bevorzugen Sie für anwendungsweite Stores `createPrismStore` / `createPersistedStore` von Prism aus `@omnitron-dev/prism/state` (versionsbewusste Persistenz). Server-State gehört in den Query-Cache, nicht in einen separaten Store.

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **Grundgerüst vorhanden, rendert noch nicht.** `NetronDevtools` ist derzeit
> ein Platzhalter, der `null` rendert (die vollständige Panel-Implementierung steht
> noch aus). Der `/devtools`-Subpfad exportiert außerdem die Logging-Helfer
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) sowie den Typ
> `DevToolsConfig`. Verlassen Sie sich noch nicht auf ein visuelles
> Devtools-Panel.

## Testing {#testing}

`@omnitron-dev/netron-react/test` liefert einen In-Memory-Test-Provider + Mock-Helfer (ohne echtes WebSocket / fetch):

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

`TestNetronProvider` akzeptiert `testConfig` (woraus ein Client erstellt wird) oder einen `client`, den Sie selbst mit `createTestClient` erstellt haben — es gibt keine `services`-Prop. Mocks werden über das `service.method`-Paar zugeordnet und antworten mit einer **statischen** `response` oder einem geworfenen `error`; `delay` gilt pro Mock, `defaultDelay` dient als Fallback. Es gibt keine Funktionsform pro Aufruf, sodass ein Mock, dessen Antwort von den Argumenten abhängen muss, in einen manuell erstellten Client statt hierher gehört.

`createMockService<T>(implementations)` ist ein eigenständiges Werkzeug und nimmt **ein** Argument entgegen — das Objekt der Methodenimplementierungen, die dynamisch sein können. Es gibt ein einfaches Stub-Objekt zurück, das dort injiziert wird, wo eine Service-Instanz erwartet wird; es registriert nichts beim Provider.

Für Hooks gibt `createWrapper(client?, testConfig?)` einen `renderHook`-Wrapper um denselben Provider zurück.

Ebenfalls exportiert: `createTestClient`, die Query-Helfer `waitForQuery` / `createQueryKey`, die Assertion-Helfer `expectLoading` / `expectSuccess` / `expectError` sowie die Timer-Hilfsfunktionen `advanceTimersAndFlush` / `nextTick`.

## Subpfade {#subpaths}

Das Paket stellt genau diese Einstiegspunkte bereit:

| Subpfad | Inhalt |
| ------- | ------ |
| `@omnitron-dev/netron-react` | Root — Client, Provider, alle Hooks (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, Cache-Klassen (`QueryCapacityError`, `QueryLimits`), Multi-Backend, Context-Hooks |
| `@omnitron-dev/netron-react/hooks` | Die Hooks isoliert (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, Schlüssel-Hilfsfunktionen |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, Guards (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (Platzhalter) + Logging-Helfer |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, Test-Hilfsfunktionen |

`NetronReactClient`, `MultiBackendProvider`, die Multi-Backend-Hooks und `useService` befinden sich alle am **Root**-Einstiegspunkt — es gibt keinen `/core`-, `/service`-, `/multi-backend`- oder `/state`-Subpfad.

## Best Practices {#best-practices}

- **Bevorzugen Sie `useService` gegenüber rohem `useQuery`.** Typen fließen aus dem Interface; Refactorings sind sicher.
- **Ein Client pro Backend.** Behandeln Sie Clients als langlebige Singletons — eine Neuerstellung beim Render zerstört Cache und Verbindung.
- **Mit dem breitesten sinnvollen Filter invalidieren.** Mutationen, die mehrere Ansichten betreffen, sollten `invalidateQueries({ queryKey })` auf dem breitesten gemeinsamen Präfix aufrufen.
- **Verwenden Sie `select`, um Teilbereiche zu extrahieren.** Reduziert Re-Renders, wenn sich nur ein Teil von `data` ändert.
- **`keepPreviousData`** für Paginierung/Filterung, damit die UI zwischen Schlüsseln nicht leer aufblitzt.
- **Optimistic Updates** für schnelles Feedback; Rollback in `onError`; Invalidierung in `onSettled`.
- **`enabled: false`** für bedingte Queries — besser als ein vorzeitiger Return aus der Komponente (erhält Cache + Hook-Reihenfolge).

## Anti-Patterns {#anti-patterns}

- **Aufrufen von `useQuery` innerhalb von Schleifen/Bedingungen.** Regeln für React-Hooks — verwenden Sie `useQueries` für eine dynamische Menge.
- **Speichern von Query-Ergebnissen im Komponenten-State.** Untergräbt das Cache-Sharing; lesen Sie stattdessen aus dem Cache.
- **Nach einem `useSuspenseQuery`-Hook suchen.** Er existiert nicht — übergeben Sie `suspense: true` an `useQuery`.
- **Ein bloßes Schlüssel-Array an `invalidateQueries` übergeben.** Die Methode erwartet ein `QueryFilters`-Objekt: `{ queryKey: [...] }`.
- **Eigene Wiederholungslogik zusätzlich zum Provider-Retry.** Doppelte Retries verstärken die Fehlerlast.
- **Einbinden von `<MultiBackendProvider>` pro Route.** Es handelt sich um anwendungsweiten State — einmal am Root einbinden.
- **Polling statt `useSubscription`**, wenn der Server das Ereignis aussendet. Subscriptions sind günstiger und reaktionsschneller.

## Siehe auch {#see-also}

- [netron-browser](./browser.md) — der zugrunde liegende Transport
- [Caching](./caching.md) — Cache-Interna + Invalidierung
- [SSR](./ssr.md) — Server-Rendering + Hydration
- [Testing](./testing.md) — der Test-Provider + Mocks
- [Multi-Backend](./multi-backend.md) — Multi-Server-Routing
- [Prism](../prism/index.md) — UI-Komponenten, die mit diesen Hooks zusammenspielen
- [Frontend-Übersicht](../overview.md) — das Gesamtbild der drei Pakete
