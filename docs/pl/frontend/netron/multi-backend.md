---
sidebar_position: 8
id: "pl/frontend/netron/multi-backend"
slug: "/pl/docs/frontend/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden frontend, wiele serwerów Netron — routing, hooki, komponenty."
locale: "pl"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# Wiele backendów {#multi-backend}

Gdy aplikacja komunikuje się z kilkoma backendami Netron — co jest typowe w
architekturze typu fan-out — utwórz wspólnego klienta dla nich wszystkich i
przekaż go do `MultiBackendProvider`.

Z konstrukcji tego klienta wynikają dwie kwestie, o których warto wiedzieć przed
przejściem do przykładów. Backendy działają pod **jednym adresem `baseUrl` i są
rozdzielane ścieżkami** — jak brama API udostępniająca `/auth`, `/media` i
`/streams`, a nie osobny klient dla każdego hosta. Ponadto provider nie tworzy
klienta samodzielnie, lecz przyjmuje utworzoną wcześniej instancję. Dzięki temu
tego samego klienta wykorzystasz także poza środowiskiem React (w wątku Web
Worker, podczas renderowania SSR czy w testach) bez potrzeby tworzenia drugiej
konfiguracji.

## Konfiguracja {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

Wzorzec tekstowy dopasowuje nazwy po **prefiksie**, a nie jak glob — zobacz
sekcję [Wzorce routingu](#routing-patterns). Wywołanie, które nie pasuje do
żadnego wzorca, trafia do `defaultBackend` i nie zgłasza błędu.

## Domyślny backend {#default-backend}

`defaultBackend` to miejsce docelowe dla wszystkiego, co nie zostało jawnie
przekierowane, i w praktyce jest wymagane — bez niego używany jest pierwszy
backend z konfiguracji, co uzależnia mechanizm fallback od kolejności kluczy.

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

Wszystko, co nie zostanie dopasowane, trafia do `defaultBackend`. Jest to
przydatne, gdy większość serwisów działa na jednym backendzie, a tylko kilka
zostało wydzielonych.

## Hooki serwisów dla konkretnego backendu {#per-backend-service-hooks}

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

`useBackendService(backend, service)` jawnie wskazuje docelowy backend,
pomijając dopasowywanie wzorców przez router. Gdy do `useBackend` lub
`useBackendService` przekażesz `autoConnect: true`, automatyczne łączenie
zatrzyma się, jeśli ten backend odnotował już błąd odrzucenia połączenia
(`backendState?.error`), co zapobiega nieskończonym pętlom ponawiania; aby
spróbować ponownie po odrzuceniu, wywołaj jawnie `connect()`.

## `useService` z routingiem {#routed-useservice}

Gdy korzystasz z wariantu z routingiem, router sam wyznacza backend na podstawie
nazwy serwisu:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Zalecamy korzystanie z wariantu opartego na routerze — komponenty nie muszą
wiedzieć, na którym backendzie działa dany serwis; kontraktem jest konfiguracja
routingu.

## Hooki dla poszczególnych backendów {#per-backend-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobranie otypowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia konkretnego backendu |
| `useBackendService(backend, service)` | Otypowany serwis z konkretnego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Prawda wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Prawda wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |
| `useMultiBackendContext()` | Pełna wartość kontekstu (zaawansowane) |
| `useMultiBackendConnectionState()` | Stany połączeń wszystkich backendów |

## Renderowanie świadome stanu połączenia {#connection-aware-rendering}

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

Użyj `RequireAllBackends` lub `RequireAnyBackend`, aby sprawdzić wszystkie backendy w providerze. Dla wybranego podzbioru przekaż `backends` oraz `requireAll` do `MultiBackendConnectionAware`. Gdy podasz komponent fallback dla stanu rozłączenia, elementy potomne wyrenderują się dopiero po spełnieniu wybranego warunku.

## Uwierzytelnianie dla poszczególnych backendów {#per-backend-auth}

Pole `auth` backendu przyjmuje utworzoną już instancję `AuthenticationClient`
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

Pominięcie pola `auth` oznacza, że backend działa bez uwierzytelniania — nie ma
opcji `auth: false`.

Współdziel instancję `AuthenticationClient` między backendami wyłącznie wtedy, gdy akceptują one te same poświadczenia. Do osobnych tożsamości przypisuj osobne instancje klientów. W przykładzie token jest przechowywany w pamięci. Jeśli aplikacja wymaga trwałości w przeglądarce, użyj jawnie adaptera `LocalTokenStorage`.

## Kontrola kondycji (health checks) {#health-checks}

`BackendPool` — warstwa pod spodem klienta — może odpytywać swoje backendy za
pomocą opcji `enableHealthChecks` (domyślnie wyłączona) oraz
`healthCheckInterval` (30s). Daje to **obserwowalność, a nie przełączanie**.

Nic wewnątrz biblioteki nie odczytuje wynikowej flagi:
`invoke(backend, service, method)` przyjmuje nazwę backendu od wywołującego,
więc wynik kontroli kondycji nie zmienia żadnej decyzji routingowej. Jedynymi
odbiorcami są publiczne metody `getHealthyBackends()` /
`getUnhealthyBackends()` — przydatne do wskaźnika statusu oraz jako podstawa do
własnej implementacji mechanizmu failover.

Nie ma więc mapy `failover`, polityki `onUnhealthy` ani kolejki żądań.
Wywołanie niedostępnego backendu kończy się błędem tak samo jak każde inne
wywołanie.

:::note{title="Ta sama opcja oznacza coś innego po stronie serwera"}
Mechanizm multi-backend w `@omnitron-dev/titan` kieruje ruch na podstawie
kondycji — pomija backendy oznaczone jako niesprawne i ma wyłącznik automatyczny
(circuit breaker). Jedna nazwa opcji, dwa pakiety w tym samym monorepo, przy
czym w wersji przeglądarkowej o niczym nie decyduje.
:::

## Wspólna pamięć podręczna {#shared-cache}

Silnik zapytań providera zarządza jedną instancją `QueryCache` współdzieloną
między wszystkimi backendami, ograniczoną przez `cacheOptions`
(`MultiBackendQueryEngineConfig`, rozszerzający `QueryLimits` o domyślne wartości
`maxConcurrent` równe `16` i `maxQueued` równe `256`). Klucze pamięci podręcznej
rozróżniają wpisy — zakoduj nazwę backendu w kluczu (np.
`['auth', 'users', 'getUser', 'u_42']`), gdy ta sama nazwa serwisu występuje na
więcej niż jednym backendzie.

`MultiBackendProvider` subskrybuje `client.onQueryScopeChange` (obserwując
skonfigurowane instancje `AuthenticationClient` oraz zmiany konfiguracji
backendów), a także akceptuje jawny prop `cacheScope?: string | number` dla
granic na poziomie aplikacji (takich jak tenant, organizacja czy rewizja
uprawnień — nigdy nie przekazuj tokenów). Gdy zmieni się zakres
uwierzytelniania lub `cacheScope`, provider buduje nowy
`MultiBackendQueryEngine` bez rozłączania ani ponownego otwierania połączeń
transportowych (`pendingConnections` i własność transportu pozostają ściśle
powiązane z `client`).

Unieważnianie między backendami — zmostkowany klient unieważnia wpisy we
wspólnej pamięci podręcznej:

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

Dla czystego JS / wątków Web Worker / SSR:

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

Aby odwołać się do backendu po nazwie zamiast przez routing,
`client.backend('media')` zwraca jego `BackendClient`. `BackendPool` — warstwa
znajdująca się pod spodem — pełni wyłącznie rolę rejestru: `get(name)`,
`connect(name)`, `connectAll()`, bez własnego routingu.

`MultiBackendProvider` przyjmuje tego samego klienta — routing znajduje się
w kliencie, a provider dodaje warstwę subskrypcji Reacta. Dzięki temu rozdziałowi
powyższy klient działa bez zmian w Web Workerze lub podczas renderowania SSR.

## Wzorce routingu {#routing-patterns}

To nie glob. Wzorzec tekstowy dopasowuje nazwy po **prefiksie** (lub dokładnie);
wszystko bardziej złożone wymaga `RegExp`. Wzorce są sprawdzane w kolejności
występowania w tablicy i wygrywa pierwsze dopasowanie — długość nie ma
znaczenia.

| Wzorzec | Pasuje | Nie pasuje |
| ------- | ------ | ---------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | dokładnie ta nazwa oraz wszystko, co się od niej zaczyna | — |

`'users.*'`, `'*.public'` i `'**'` są tutaj zwykłymi napisami: `*` nie ma
specjalnego znaczenia, więc `'users.*'` pasuje wyłącznie do serwisu o
dosłownej nazwie `users.*…`. Dla „wszystkiego innego” ustaw `defaultBackend` —
to jest fallback i ma zastosowanie zawsze wtedy, gdy nie zadziałało żadne jawne
mapowanie ani żaden wzorzec.

Kolejność rozwiązywania: `routing.services` (dokładne dopasowanie, wygrywa od
razu) → `routing.patterns` (po kolei) → `defaultBackend`.

Nie ma postaci funkcyjnej: `routing` przyjmuje `services` i `patterns`, a
wzorzec `RegExp` stanowi wyjście awaryjne dla przypadków, których nie da się
wyrazić prefiksem.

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
`@omnitron-dev/netron-react` (wraz z `createMultiBackendClient`,
`QueryCapacityError`, `QueryLimits` oraz hookami Netron) jako jeden punkt
importu obok komponentów UI i strażników uwierzytelniania Prism:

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

Jest to bezpośredni reeksport o zachowaniu identycznym z `MultiBackendProvider`
z `@omnitron-dev/netron-react` — zamontuj `<PrismProvider>` osobno, aby uzyskać
motywy i ustawienia Prism.

## Dobre praktyki {#best-practices}

- **Jeden `MultiBackendProvider` na aplikację**, zamontowany w korzeniu drzewa.
- **Konfiguracja routingu jest kontraktem.** Komponenty nie powinny wiedzieć, do
  którego backendu trafiają.
- **Dopasuj granice backendów do obszarów logicznych.** Nie dziel ich
  arbitralnie; rozdzielaj je wtedy, gdy skalowanie, własność lub cykl życia
  rzeczywiście się różnią.
- **Współdzielony `AuthenticationClient`** między backendami w architekturach
  typu fan-out.
- **`RequireBackendConnection`** dla tras wymagających działania konkretnego
  backendu — szybkie zgłoszenie błędu (fail-fast) jest lepsze niż zagadkowy
  stan ładowania.
- **Obsługuj niedostępność backendu tam, gdzie możesz na nią zareagować.**
  Klient nie przekierowuje ruchu z niesprawnego backendu, więc komponent, który
  musi przetrwać jego awarię, potrzebuje własnego rozwiązania awaryjnego.

## Antywzorce {#anti-patterns}

- **Osobny `MultiBackendProvider` dla każdej trasy.** Prowadzi do utraty
  współdzielenia połączeń i pamięci podręcznej oraz wymusza ponowne łączenie przy
  każdej zmianie trasy.
- **Osobny `AuthenticationClient` dla każdego backendu** w architekturze typu
  fan-out. Skutkuje wieloma instancjami, niezgodnymi tokenami i brakiem
  propagacji wylogowania.
- **Wzorzec przechwytujący wszystko (catch-all).** Nie ma składni glob, w
  której można by go zapisać, a funkcję fallback pełni już `defaultBackend`.
- **Wpisywanie nazw backendów na sztywno w komponentach.** Korzystaj z
  `useService` (z routingiem), aby komponenty pozostały niezależne od
  transportu.

## Zobacz także {#see-also}

- [netron-react](./react.md) — odpowiedniki dla pojedynczego backendu
- [Menedżer uwierzytelniania](./auth.md) — współdzielone uwierzytelnianie między backendami
- [Pamięć podręczna](./caching.md) — wspólna pamięć podręczna między backendami
- [Transporty](./transports.md) — konfiguracja transportu dla każdego backendu
