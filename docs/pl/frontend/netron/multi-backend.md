---
sidebar_position: 8
id: "pl/frontend/netron/multi-backend"
slug: "/pl/docs/frontend/netron/multi-backend"
title: "Obsługa wielu backendów"
description: "Jeden frontend, wiele serwerów Netron — routing, hooki i komponenty."
locale: "pl"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# Obsługa wielu backendów {#multi-backend}

Gdy aplikacja komunikuje się z kilkoma backendami Netron — co jest typowe dla architektury fan-out — utwórz wspólnego klienta dla wszystkich z nich i przekaż go do komponentu `MultiBackendProvider`.

Z konstrukcji tego klienta wynikają dwie istotne kwestie, o których warto wiedzieć przed przejściem do przykładów. Backendy działają pod **jednym adresem `baseUrl`, rozdzielone ścieżkami** — jest to brama (gateway) udostępniająca prefiksy `/auth`, `/media` i `/streams`, a nie osobny klient dla każdej nazwy hosta. Ponadto provider nie tworzy klienta samodzielnie, lecz przyjmuje gotową instancję utworzoną przez aplikację; dlatego ten sam obiekt działa również poza komponentami Reacta (np. w wątku Web Worker, podczas renderowania SSR lub w testach) bez konieczności tworzenia osobnej konfiguracji.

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

Wzorzec tekstowy dopasowuje nazwy po **prefiksie**, a nie jako glob — zobacz [Wzorce routingu](#routing-patterns). Wywołanie, które nie pasuje do żadnego wzorca, trafia do `defaultBackend` i nie zgłasza wyjątku.

## Domyślny backend {#default-backend}

Do `defaultBackend` trafia każde niedopasowane wywołanie i w praktyce parametr ten jest wymagany — bez niego używany jest pierwszy backend z konfiguracji, co uzależnia zachowanie awaryjne od kolejności kluczy.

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

Wszystko, co nie zostanie dopasowane, jest kierowane do `defaultBackend`. Przydaje się to wtedy, gdy większość usług działa na jednym backendzie, a jedynie kilka zostało wydzielonych.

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

`useBackendService(backend, service)` wskazuje backend bezpośrednio, z pominięciem dopasowywania wzorców przez router. Gdy do `useBackend` lub `useBackendService` zostanie przekazane `autoConnect: true`, automatyczne łączenie zatrzymuje się, jeśli dany backend zarejestrował już błąd odrzucenia połączenia (`backendState?.error`), co zapobiega nieskończonym pętlom ponownych prób; aby ponowić próbę po odrzuceniu, wywołaj jawnie `connect()`.

## Hook `useService` z routingiem {#routed-useservice}

Gdy korzystasz z wariantu z routingiem, router wyznacza backend na podstawie nazwy usługi:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Zalecane jest podejście oparte na routerze — komponenty nie muszą wiedzieć, na którym backendzie działa dana usługa, a kontraktem pozostaje konfiguracja routingu.

## Hooki dla poszczególnych backendów {#per-backend-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobiera typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z konkretnego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |
| `useMultiBackendContext()` / `useMultiBackend()` | Pełna wartość kontekstu (zaawansowane; `useMultiBackend` to alias; eksportowane są również bezpieczne warianty dopuszczające `null`: `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` oraz surowe konteksty `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Stany połączeń wszystkich backendów |

(`@omnitron-dev/netron-react/hooks` eksportuje również aliasy hooków domyślnego kontekstu: `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` oraz `useServiceDefault`.)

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

Użyj `RequireAllBackends` lub `RequireAnyBackend`, aby sprawdzać wszystkie backendy w providerze. Dla nazwanego podzbioru przekaż `backends` oraz `requireAll` do komponentu `MultiBackendConnectionAware`. Jego elementy potomne zostaną wyrenderowane po spełnieniu wybranego warunku, jeśli podasz komponent zastępczy dla stanu rozłączenia.

## Uwierzytelnianie dla poszczególnych backendów {#per-backend-auth}

Pole `auth` backendu przyjmuje utworzoną wcześniej instancję `AuthenticationClient` albo obiekt `AuthOptions`, na podstawie którego klient utworzy ją samodzielnie:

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

Aby backend nie wymagał uwierzytelniania, należy pominąć pole `auth` — nie ma opcji `auth: false`.

Współdziel `AuthenticationClient` między backendami wyłącznie wtedy, gdy akceptują te same poświadczenia. Oddzielnym tożsamościom przypisuj osobne instancje klienta. Powyższy przykład przechowuje token w pamięci; gdy aplikacja wymaga trwałości danych w przeglądarce, użyj jawnie adaptera `LocalTokenStorage`.

## Kontrole kondycji (health checks) {#health-checks}

`BackendPool` — warstwa poniżej klienta — może odpytywać swoje backendy za pomocą opcji `enableHealthChecks` (domyślnie wyłączona) oraz `healthCheckInterval` (30 s). Daje to **obserwowalność, a nie przełączanie ruchu**.

Żaden element wewnątrz biblioteki nie odczytuje wynikowej flagi: `invoke(backend, service, method)` otrzymuje nazwę backendu od wywołującego, więc wynik kontroli kondycji nie ma żadnej decyzji routingowej do zmiany. Jedynymi odbiorcami są publiczne metody `getHealthyBackends()` / `getUnhealthyBackends()` — przydatne do wyświetlania wskaźnika statusu oraz jako punkt wyjścia do samodzielnego zbudowania mechanizmu failover.

Nie ma więc mapy `failover`, polityki `onUnhealthy` ani kolejki żądań. Wywołanie skierowane do niedostępnego backendu kończy się błędem tak jak każde inne wywołanie.

:::note{title="Ta sama opcja oznacza na serwerze coś innego"}
Mechanizm multi-backend w `@omnitron-dev/titan` faktycznie kieruje ruchem na podstawie kondycji — pomija backendy oznaczone jako niezdrowe i posiada wyłącznik obwodu (circuit breaker). Ta sama nazwa opcji występuje w dwóch pakietach w tym samym monorepo, przy czym wariant przeglądarkowy o niczym nie decyduje.
:::

## Współdzielona pamięć podręczna {#shared-cache}

Silnik zapytań providera zarządza pojedynczą pamięcią `QueryCache` współdzieloną między wszystkimi backendami i ograniczoną przez `cacheOptions` (`MultiBackendQueryEngineConfig`, rozszerzające `QueryLimits` o `maxConcurrent` z wartością domyślną `16` oraz `maxQueued` z wartością domyślną `256`). Klucze pamięci podręcznej rozróżniają wpisy — jeśli ta sama nazwa usługi istnieje na więcej niż jednym backendzie, zakoduj nazwę backendu w kluczu (np. `['auth', 'users', 'getUser', 'u_42']`).

`MultiBackendProvider` subskrybuje `client.onQueryScopeChange` (monitorując skonfigurowane instancje `AuthenticationClient` oraz zmiany konfiguracji backendów) i przyjmuje również jawny prop `cacheScope?: string | number` dla granic na poziomie aplikacji (takich jak tenant, organizacja czy rewizja uprawnień — nigdy nie przekazuj tam tokenów). Gdy zmieni się zakres uwierzytelniania lub `cacheScope`, provider tworzy nowy obiekt `MultiBackendQueryEngine` bez rozłączania ani ponownego otwierania połączeń transportowych (`pendingConnections` oraz własność transportu pozostają ściśle powiązane z obiektem `client`).

Unieważnianie między backendami — zmostkowany klient unieważnia wpisy we współdzielonej pamięci podręcznej:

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

## Pula backendów (bez Reacta) {#backend-pool-no-react}

Dla czystego JS, wątków Web Worker oraz SSR:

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

Aby odwołać się do backendu po nazwie zamiast przez routing, wywołaj `client.backend('media')`, co zwraca odpowiedni obiekt `BackendClient`. Zaimportowanie `createMultiBackendClient` / `MultiBackendClient` z `@omnitron-dev/netron-browser/client/multi-backend` (lub `BackendClient` z `@omnitron-dev/netron-browser/client/backend`) odracza ładowanie transportu tak, aby przy pierwszym wywołaniu `connect()` / `invoke()` dynamicznie zaimportować wyłącznie skonfigurowany moduł klienta HTTP lub WebSocket, współdzieląc równoległą inicjalizację i wycofując oczekujące importy (`DOMException('Backend disconnected', 'AbortError')`), jeśli wcześniej uruchomione zostanie `disconnect()` lub `destroy()`. Tożsamość konstruktorów jest zachowana między punktem głównym a ścieżkami `/client`, `/client/backend` oraz `/client/multi-backend`. `BackendPool` — warstwa znajdująca się poniżej — pełni wyłącznie rolę rejestru: udostępnia `get(name)`, `connect(name)` i `connectAll()`, bez własnego routingu.

`MultiBackendProvider` przyjmuje dokładnie tego samego klienta — routing znajduje się po stronie klienta, natomiast provider dodaje warstwę subskrypcji dla Reacta. Dzięki temu rozdzieleniu opisany wyżej klient działa bez żadnych zmian w wątku Web Worker lub podczas renderowania SSR.

## Wzorce routingu {#routing-patterns}

To nie jest glob. Wzorzec tekstowy dopasowuje nazwy po **prefiksie** (lub dokładnie); wszystko, co wymaga większej ekspresji, zapisuje się jako `RegExp`. Wzorce sprawdzane są w kolejności elementów tablicy i wygrywa pierwsze dopasowanie — długość wzorca nie ma znaczenia.

| Wzorzec | Dopasowania | Brak dopasowania |
| ------- | ----------- | ---------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | dokładnie ta nazwa oraz wszystko, co się od niej zaczyna | — |

Wzorce `'users.*'`, `'*.public'` oraz `'**'` są tu zwykłymi łańcuchami znaków: `*` nie ma żadnego specjalnego znaczenia, więc `'users.*'` dopasuje wyłącznie usługę o dosłownej nazwie zaczynającej się od `users.*…`. Dla obsługi „wszystkiego pozostałego” ustaw `defaultBackend` — jest to opcja awaryjna stosowana zawsze wtedy, gdy nie pasuje żadne jawne mapowanie ani żaden wzorzec.

Kolejność rozwiązywania: `routing.services` (dopasowanie dokładne, wygrywa bezwarunkowo) → `routing.patterns` (po kolei) → `defaultBackend`.

Nie ma wariantu funkcyjnego: `routing` przyjmuje pola `services` i `patterns`, a wyrażenie `RegExp` stanowi wyjście awaryjne dla wszystkiego, czego nie da się wyrazić prefiksem.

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

`@omnitron-dev/prism/netron` reeksportuje `MultiBackendProvider` bezpośrednio z `@omnitron-dev/netron-react` (wraz z `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` oraz hookami Netron) jako jednolitą powierzchnię importu obok komponentów UI i strażników uwierzytelniania z pakietu Prism:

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

Jest to bezpośredni reeksport o identycznym działaniu jak `MultiBackendProvider` z `@omnitron-dev/netron-react` — komponent `<PrismProvider>` na potrzeby motywów i ustawień Prism należy zamontować osobno.

## Dobre praktyki {#best-practices}

- **Jeden `MultiBackendProvider` na aplikację**, zamontowany w korzeniu drzewa komponentów.
- **Konfiguracja routingu stanowi kontrakt.** Komponenty nie powinny wiedzieć, z którym backendem się komunikują.
- **Dopasuj granice backendów do obszarów logicznych.** Nie dziel ich arbitralnie; wydzielaj je wtedy, gdy skalowanie, własność lub cykl życia faktycznie się różnią.
- **Współdzielony `AuthenticationClient`** między backendami w architekturach fan-out.
- **`RequireBackendConnection`** dla tras wymagających działania konkretnego backendu — szybka reakcja na błąd (fail-fast UX) jest lepsza niż niejasny stan ładowania.
- **Obsługuj niedostępność backendu tam, gdzie możesz na nią zareagować.** Klient nie przekierowuje ruchu z niezdrowego backendu, więc komponent, który musi przetrwać jego awarię, potrzebuje własnego rozwiązania zastępczego.

## Antywzorce {#anti-patterns}

- **`MultiBackendProvider` dla każdej trasy osobno.** Traci współdzielenie połączeń i pamięci podręcznej oraz nawiązuje połączenia na nowo przy każdej zmianie trasy.
- **Osobny `AuthenticationClient` dla każdego backendu** w architekturze fan-out. Prowadzi do wielu instancji, niespójnych tokenów i braku propagacji wylogowania.
- **Wzorzec catch-all.** Nie ma składni glob, w której można by go zapisać, a funkcję mechanizmu zapasowego pełni już `defaultBackend`.
- **Wpisywanie nazw backendów na sztywno w komponentach.** Używaj `useService` (z routingiem), aby komponenty pozostały niezależne od warstwy transportowej.

## Zobacz też {#see-also}

- [netron-react](./react.md) — odpowiedniki dla pojedynczego backendu
- [Menedżer uwierzytelniania](./auth.md) — współdzielone uwierzytelnianie między backendami
- [Buforowanie](./caching.md) — współdzielona pamięć podręczna między backendami
- [Transporty](./transports.md) — konfiguracja transportu dla poszczególnych backendów
