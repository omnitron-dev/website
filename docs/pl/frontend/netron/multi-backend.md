---
sidebar_position: 8
id: "pl/frontend/netron/multi-backend"
slug: "/pl/docs/frontend/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden frontend, wiele serwerów Netron — trasowanie, hooki, komponenty."
locale: "pl"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# Wiele backendów {#multi-backend}

Gdy aplikacja komunikuje się z kilkoma backendami Netron — co jest typowe dla
architektury fan-out — utwórz jednego klienta dla wszystkich i przekaż go do
`MultiBackendProvider`.

Z kształtu tego klienta wynikają dwie rzeczy, o których warto wiedzieć przed
przykładami. Backendy działają pod **jednym `baseUrl`, rozdzielone ścieżkami** —
jest to brama udostępniająca `/auth`, `/media`, `/streams`, a nie osobny klient
dla każdego hosta. Ponadto provider nie tworzy klienta samodzielnie: przyjmuje
gotową instancję, dlatego ten sam obiekt może pracować również bez biblioteki React
(w workerze, podczas renderowania SSR albo w teście) bez konieczności
tworzenia drugiej konfiguracji.

## Konfiguracja {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Wzorzec tekstowy dopasowuje po **prefiksie**, a nie jako glob — zobacz
[Wzorce trasowania](#routing-patterns). Wywołanie, które nie pasuje do
żadnego wzorca, trafia do `defaultBackend` i nie rzuca wyjątku.

## Domyślny backend {#default-backend}

Do `defaultBackend` trafia wszystko, co nie zostało dopasowane przez trasowanie,
i w praktyce warto tę opcję ustawiać — bez niej używany jest pierwszy backend
z konfiguracji, przez co zachowanie awaryjne zależy od kolejności kluczy.

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

Wszystko, co nie zostanie dopasowane, jest kierowane do `defaultBackend`. Jest
to przydatne, gdy większość usług działa na jednym backendzie, a tylko kilka
wydzielono na osobne.

## Hooki usług dla konkretnego backendu {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` wskazuje backend jawnie, z pominięciem
dopasowywania wzorców w routerze. Gdy do `useBackend` lub `useBackendService`
przekażesz `autoConnect: true`, automatyczne łączenie zatrzymuje się, jeśli
dany backend zapisał już błąd odrzucenia połączenia (`backendState?.error`),
co zapobiega nieskończonym pętlom ponownych połączeń; aby spróbować ponownie po
odrzuceniu, wywołaj jawnie `connect()`.

## Trasowany `useService` {#routed-useservice}

`useService` jest przeznaczony do kontekstu jednobackendowego
`<NetronProvider>` — jego wywołanie wewnątrz `<MultiBackendProvider>` kończy
się błędem, ponieważ `MultiBackendQueryEngine` nie udostępnia `invoke()`.
Wewnątrz `<MultiBackendProvider>` użyj `useBackendService(backend, service)`
(albo `useBackendQuery` / `useBackendMutation`), gdy kierujesz wywołanie do
konkretnego backendu, lub pobierz proxy usługi rozwiązane przez router za
pomocą `useMultiBackend().client.service<T>(name)` i przekaż jego wywołanie
do `useQuery` / `useMutation`:

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

Trasowanie przez `client.service<T>()` uniezależnia komponenty od nazw
backendów — kontraktem pozostaje konfiguracja trasowania.

## Hooki dla poszczególnych backendów {#per-backend-hooks}

| Hook | Zastosowanie |
| ---- | ------- |
| `useBackend(name)` | Pobranie typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z wybranego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Prawda wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Prawda wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |
| `useMultiBackendContext()` / `useMultiBackend()` | Pełna wartość kontekstu (zaawansowane; `useMultiBackend` jest aliasem; eksportowane są też bezpieczne warianty nullable `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` oraz surowe konteksty `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Stany połączeń wszystkich backendów |

(`@omnitron-dev/netron-react/hooks` eksportuje także aliasy hooków dla
domyślnego kontekstu: `useQueryDefault`, `useQueriesDefault`,
`useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault`
oraz `useServiceDefault`.)

## Renderowanie zależne od stanu połączenia {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

Użyj `RequireAllBackends` lub `RequireAnyBackend`, aby sprawdzać wszystkie backendy w providerze. Dla wskazanego podzbioru przekaż `backends` oraz `requireAll` do `MultiBackendConnectionAware`. Gdy podasz komponent zastępczy dla stanu rozłączenia, elementy potomne wyrenderują się dopiero po spełnieniu wybranego warunku.

## Uwierzytelnianie dla poszczególnych backendów {#per-backend-auth}

Pole `auth` backendu przyjmuje już utworzoną instancję `AuthenticationClient`
lub obiekt `AuthOptions`, na podstawie którego klient sam ją zbuduje:

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

Aby backend działał bez uwierzytelniania, pomiń pole `auth`; opcja
`auth: false` nie istnieje.

Współdziel `AuthenticationClient` między backendami tylko wtedy, gdy akceptują te same poświadczenia. Dla odrębnych tożsamości przypisz osobnych klientów. W przykładzie token jest przechowywany w pamięci. Jeśli aplikacja wymaga trwałości w przeglądarce, użyj jawnego adaptera `LocalTokenStorage`.

## Kontrola stanu backendów {#health-checks}

`BackendPool` — warstwa znajdująca się pod klientem — może okresowo odpytywać
swoje backendy: służą do tego opcje `enableHealthChecks` (domyślnie wyłączona)
oraz `healthCheckInterval` (30 s). Daje to **obserwowalność, a nie
automatyczne przełączanie**.

Nic wewnątrz biblioteki nie odczytuje wynikowej flagi:
`invoke(backend, service, method)` pobiera nazwę backendu od wywołującego,
więc nie ma tu decyzji trasowania, na którą wynik kontroli stanu mógłby
wpłynąć. Jedynymi odbiorcami są publiczne metody
`getHealthyBackends()` / `getUnhealthyBackends()` — przydatne do wskaźnika
statusu i jako punkt wyjścia do samodzielnej implementacji przełączania
awaryjnego.

Nie ma więc mapy `failover`, polityki `onUnhealthy` ani kolejki żądań.
Wywołanie niedostępnego backendu kończy się błędem tak samo jak każde inne
nieudane wywołanie.

### Opróżnianie wskazanego backendu {#draining-a-named-backend}

Aby wstrzymać nowe wywołania RPC do konkretnego backendu podczas konserwacji
lub wycofywania, pozwalając jednocześnie na dokończenie bieżących operacji,
uruchom go z opcją `draining: true` lub wywołaj
`client.setBackendDraining('core', true)` i sprawdzaj status przez
`client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Nowe wywołania (również przez wcześniej uzyskane proxy usług) są natychmiast
  odrzucane błędem `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`,
  `details: { draining: true }`), ponawianie żądań HTTP związanych z
  uwierzytelnianiem i siecią zostaje zatrzymane, a backend jest wykluczany z
  `getHealthyBackends()` oraz `ServiceRouter.isBackendAvailable()`.
- Nazwane usługi **nigdy** nie są przekierowywane do innego backendu.
- `BackendPool.removeBackend` i `BackendPool.updateBackend` wycofują poprzedni
  wpis w puli natychmiast przed oczekiwaniem na `destroy()`, dzięki czemu
  przechowywane proxy nie mogą ponownie otworzyć się na zastępczym backendzie
  o tej samej nazwie (`updateBackend` zachowuje wartość `draining`, o ile nie
  przekazano `config.draining`).

### Subskrypcje WebSocket w `MultiBackendProvider` {#multi-backend-subscriptions}

Podczas korzystania z [`useSubscription`](./react.md#usesubscription--live-data)
wewnątrz `MultiBackendProvider` przekaż `backend: '<ws-backend-name>'`
wskazujący backend z obsługą WebSocket (jest to wymagane w
`MultiBackendProvider` i zabronione w jednobackendowym `NetronProvider`). Jeśli
ten backend inicjalizuje się leniwie, subskrypcja podłączy się automatycznie
przy pierwszym `connect`.

:::note{title="Ta sama opcja oznacza co innego po stronie serwera"}
Wielobackendowy mechanizm w `@omnitron-dev/titan` faktycznie trasuje ruch na
podstawie stanu zdrowia — pomija backendy oznaczone jako niesprawne i ma
wyłącznik obwodu (circuit breaker). Ta sama nazwa opcji, dwa pakiety w tym
samym monorepo, a właśnie w pakiecie przeglądarkowym nie wpływa ona na żadne
decyzje.
:::

## Wspólna pamięć podręczna {#shared-cache}

Silnik zapytań providera posiada pojedynczą instancję `QueryCache` współdzieloną
między wszystkimi backendami, ograniczoną przez `cacheOptions`
(`MultiBackendQueryEngineConfig`, rozszerzający `QueryLimits` z domyślnymi
wartościami `maxConcurrent` równym `16` i `maxQueued` równym `256`). Klucze
pamięci podręcznej rozróżniają wpisy — zakoduj nazwę backendu w kluczu
(np. `['auth', 'users', 'getUser', 'u_42']`), gdy usługa o tej samej nazwie
istnieje na więcej niż jednym backendzie.

`MultiBackendProvider` subskrybuje `client.onQueryScopeChange` (monitorując
skonfigurowane instancje `AuthenticationClient` oraz zmiany konfiguracji
backendów) i przyjmuje też jawny prop `cacheScope?: string | number` dla granic
na poziomie aplikacji (takich jak dzierżawca, organizacja lub rewizja uprawnień
— nigdy nie przekazuj tokenów). Gdy zmieni się zakres uwierzytelniania albo
`cacheScope`, provider buduje nowy `MultiBackendQueryEngine` bez rozłączania
i ponownego otwierania połączeń transportowych (`pendingConnections` i własność
transportu pozostają ściśle powiązane z `client`).

Inwalidacja między backendami — klient mostkujący unieważnia wpisy we wspólnej
pamięci podręcznej:

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## Pula backendów (bez biblioteki React) {#backend-pool-no-react}

Dla czystego JS / workerów / SSR:

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

Aby sięgnąć do backendu po nazwie zamiast przez trasowanie,
`client.backend('media')` zwraca jego `BackendClient`. Importowanie
`createMultiBackendClient` / `MultiBackendClient` z
`@omnitron-dev/netron-browser/client/multi-backend` (lub `BackendClient` z
`@omnitron-dev/netron-browser/client/backend`) opóźnia ładowanie transportu,
dzięki czemu dopiero przy pierwszym `connect()` / `invoke()` dynamicznie
importowany jest wyłącznie skonfigurowany moduł klienta HTTP lub WebSocket;
równoległa inicjalizacja jest współdzielona, a oczekujące importy są wycofywane
błędem (`DOMException('Backend disconnected', 'AbortError')`), jeśli wcześniej
wykona się `disconnect()` lub `destroy()`. Tożsamość konstruktora jest
zachowana pomiędzy punktem głównym, `/client`, `/client/backend` oraz
`/client/multi-backend`. `BackendPool` — warstwa leżąca niżej — pełni rolę
samego rejestru: udostępnia `get(name)`, `connect(name)`, `connectAll()` i nie
ma własnego trasowania.

`MultiBackendProvider` przyjmuje dokładnie tego samego klienta — logika
trasowania żyje w kliencie, a provider dodaje jedynie warstwę subskrypcji
dla Reacta. Dzięki temu rozdzieleniu powyższy klient działa bez zmian w
workerze lub podczas renderowania SSR.

## Wzorce trasowania {#routing-patterns}

Nie są to wzorce glob. Wzorzec tekstowy dopasowuje po **prefiksie** (albo
dokładnie); bardziej złożone dopasowania zapisuje się jako `RegExp`. Wzorce są
sprawdzane w kolejności występowania w tablicy i wygrywa pierwsze dopasowanie —
długość wzorca nie ma znaczenia.

| Wzorzec | Pasuje | Nie pasuje |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | dokładnie ta nazwa oraz wszystko, co się od niej zaczyna | — |

`'users.*'`, `'*.public'` oraz `'**'` są tutaj zwykłymi ciągami znaków: znak
`*` nie ma żadnego specjalnego znaczenia, więc `'users.*'` dopasuje wyłącznie
usługę nazwaną dosłownie `users.*…`. Dla „całej reszty” ustaw
`defaultBackend` — to właśnie wartość domyślna, stosowana zawsze, gdy nie
pasuje żadne jawne mapowanie ani żaden wzorzec.

Kolejność rozwiązywania: `routing.services` (dokładne dopasowanie, wygrywa
bezwarunkowo) → `routing.patterns` (w podanej kolejności) → `defaultBackend`.

Nie istnieje wariant funkcyjny: `routing` przyjmuje `services` i `patterns`,
a wzorzec `RegExp` służy jako furtka dla wszystkiego, czego nie da się wyrazić
prefiksem.

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Integracja z Prism {#prism-integration}

`@omnitron-dev/prism/netron` reeksportuje `MultiBackendProvider` bezpośrednio z
`@omnitron-dev/netron-react` (razem z `createMultiBackendClient`,
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` i hookami Netron) jako jeden wspólny punkt importu obok
komponentów UI i strażników uwierzytelniania Prism:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Jest to przezroczysty reeksport o identycznym zachowaniu jak
`MultiBackendProvider` z `@omnitron-dev/netron-react` — zamontuj
`<PrismProvider>` osobno, aby skonfigurować motywy i ustawienia Prism.

## Dobre praktyki {#best-practices}

- **Jeden `MultiBackendProvider` na aplikację**, zamontowany w korzeniu drzewa.
- **Konfiguracja trasowania jest kontraktem.** Komponenty nie powinny wiedzieć,
  do którego backendu trafiają.
- **Dopasowuj granice backendów do obszarów logicznych.** Nie dziel ich
  arbitralnie; rozdzielaj wtedy, gdy skalowanie, odpowiedzialność lub cykl
  życia rzeczywiście się różnią.
- **Współdzielony `AuthenticationClient`** między backendami w architekturach
  fan-out.
- **`RequireBackendConnection`** na trasach wymagających dostępności konkretnego
  backendu — szybkie zgłoszenie błędu w UX jest lepsze niż zagadkowy stan
  ładowania.
- **Obsługuj niedostępność backendu tam, gdzie możesz zareagować.** Klient nie
  przekierowuje wywołań z niesprawnego backendu, więc komponent, który musi
  przetrwać awarię jednego z nich, potrzebuje własnego mechanizmu zastępczego.

## Antywzorce {#anti-patterns}

- **`MultiBackendProvider` na każdej trasie.** Prowadzi do utraty współdzielenia
  połączeń i pamięci podręcznej oraz wymusza ponowne łączenie przy każdej
  zmianie trasy.
- **Osobny `AuthenticationClient` dla każdego backendu** w architekturze
  fan-out. Wiele instancji, rozbieżne tokeny i brak propagacji wylogowania.
- **Wzorzec przechwytujący wszystko (catch-all).** Nie ma składni glob, którą
  można by go zapisać, a funkcję awaryjnego celu pełni już `defaultBackend`.
- **Wywoływanie `useService` wewnątrz `MultiBackendProvider` albo wpisywanie nazw backendów na sztywno w komponentach.** `useService` służy wyłącznie do jednobackendowego `<NetronProvider>`; wewnątrz `<MultiBackendProvider>` trasuj wywołania przez `useMultiBackend().client.service<T>(name)` albo scentralizuj nazwy backendów w hookach domenowych opakowujących `useBackendService`.

## Zobacz także {#see-also}

- [netron-react](./react.md) — odpowiedniki dla pojedynczego backendu
- [Menedżer uwierzytelniania](./auth.md) — współdzielone uwierzytelnianie między backendami
- [Buforowanie](./caching.md) — współdzielona pamięć podręczna między backendami
- [Transporty](./transports.md) — transport dla każdego backendu
