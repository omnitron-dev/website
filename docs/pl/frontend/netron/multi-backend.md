---
sidebar_position: 8
id: "pl/frontend/netron/multi-backend"
slug: "/pl/docs/frontend/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden frontend, wiele serwerów Netron — routing, hooki i komponenty."
locale: "pl"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# Wiele backendów {#multi-backend}

Gdy aplikacja komunikuje się z kilkoma backendami Netron — co jest typowe w architekturze typu fan-out — utwórz klienta obejmującego wszystkie z nich i przekaż go do `MultiBackendProvider`.

Z konstrukcji tego klienta wynikają dwie kwestie, o których warto wiedzieć przed przejściem do przykładów. Backendy działają pod **jednym `baseUrl` i są rozróżniane ścieżką** — jest to bramka z prefiksami takimi jak `/auth`, `/media` czy `/streams`, a nie osobny klient dla każdej nazwy hosta. Ponadto provider sam nie buduje klienta, lecz przyjmuje instancję utworzoną przez Ciebie. Dzięki temu tę samą instancję klienta wykorzystasz również w kodzie niezależnym od Reacta — na przykład w wątku Web Worker, przy renderowaniu SSR lub w testach — bez tworzenia osobnej konfiguracji.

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

Wzorzec tekstowy dopasowuje po **prefiksie**, a nie jako glob — zobacz [Wzorce routingu](#routing-patterns). Wywołanie, które nie pasuje do żadnego wzorca, trafia do `defaultBackend` i nie zgłasza błędu.

## Domyślny backend {#default-backend}

`defaultBackend` to miejsce docelowe dla wszystkich niedopasowanych wywołań i w praktyce jest wymagany — bez niego używany jest pierwszy backend z konfiguracji, co uzależnia mechanizm awaryjny od kolejności kluczy.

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

Wszystko, co nie zostanie dopasowane, jest kierowane do `defaultBackend`. Jest to przydatne, gdy większość usług działa na jednym backendzie, a tylko kilka zostało wydzielonych osobno.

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

`useBackendService(backend, service)` jawnie wskazuje konkretny backend; dopasowywanie wzorców przez router jest w tym przypadku pomijane.

## Trasowany `useService` {#routed-useservice}

Gdy korzystasz z formy trasowanej, router ustala docelowy backend na podstawie nazwy usługi:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Wariant oparty na routerze jest zalecany — komponenty nie muszą wiedzieć, na którym backendzie znajduje się dana usługa; kontraktem jest konfiguracja routingu.

## Hooki dla konkretnego backendu {#per-backend-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobranie typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia dla konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z wybranego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |
| `useMultiBackendContext()` | Pełna wartość kontekstu (zaawansowane) |
| `useMultiBackendConnectionState()` | Stany połączenia wszystkich backendów |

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

Użyj `RequireAllBackends` lub `RequireAnyBackend`, aby sprawdzać każdy backend w providerze. Dla nazwanego podzbioru przekaż `backends` oraz `requireAll` do `MultiBackendConnectionAware`. Gdy podasz komponent zastępczy dla stanu rozłączenia, elementy podrzędne zostaną wyrenderowane po spełnieniu wybranego warunku.

## Uwierzytelnianie dla poszczególnych backendów {#per-backend-auth}

Opcja `auth` danego backendu przyjmuje utworzoną wcześniej instancję `AuthenticationClient` albo obiekt `AuthOptions`, na podstawie którego klient zbuduje ją samodzielnie:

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

Pominięcie `auth` sprawia, że backend działa bez uwierzytelniania; opcja `auth: false` nie istnieje.

Współdziel `AuthenticationClient` między backendami tylko wtedy, gdy akceptują one te same dane uwierzytelniające. Dla oddzielnych tożsamości przypisuj osobne instancje klienta. W powyższym przykładzie token jest przechowywany w pamięci. Jeśli aplikacja wymaga trwałości w przeglądarce, użyj jawnego adaptera `LocalTokenStorage`.

## Kontrole stanu (health checks) {#health-checks}

`BackendPool` — warstwa znajdująca się pod klientem — może okresowo odpytywać swoje backendy: odpowiadają za to opcje `enableHealthChecks` (domyślnie wyłączona) oraz `healthCheckInterval` (30s). Zapewnia to jednak **obserwowalność, a nie automatyczne przełączanie**.

Żaden mechanizm wewnątrz biblioteki nie odczytuje wynikowej flagi: `invoke(backend, service, method)` przyjmuje nazwę backendu od wywołującego, więc wynik kontroli stanu nie wpływa na żadną decyzję routingu. Jedynymi odbiorcami są publiczne metody `getHealthyBackends()` i `getUnhealthyBackends()` — przydatne do wskaźnika statusu oraz jako podstawa do samodzielnego zaimplementowania mechanizmu failover.

Nie ma więc mapy `failover`, polityki `onUnhealthy` ani kolejki żądań. Wywołanie skierowane do niedostępnego backendu kończy się błędem tak jak każde inne wywołanie.

:::note{title="Ta sama opcja oznacza na serwerze coś innego"}
Obsługa wielu backendów w `@omnitron-dev/titan` faktycznie routuje na podstawie stanu zdrowia — pomija backendy oznaczone jako niezdrowe i posiada wyłącznik obwodu (circuit breaker). Ta sama nazwa opcji występuje w dwóch pakietach tego samego monorepo, przy czym w wersji przeglądarkowej nie steruje ona żadnymi decyzjami.
:::

## Współdzielona pamięć podręczna {#shared-cache}

Silnik zapytań providera zarządza jedną instancją QueryCache współdzieloną przez wszystkie backendy. Klucze pamięci podręcznej rozróżniają wpisy — gdy ta sama nazwa usługi występuje na więcej niż jednym backendzie, zakoduj nazwę backendu w kluczu (np. `['auth', 'users', 'getUser', 'u_42']`).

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

Dla czystego JS / workerów webowych / SSR:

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

Aby odwołać się do backendu po nazwie zamiast przez routing, wywołaj `client.backend('media')`, co zwróci odpowiedni obiekt `BackendClient`. Warstwa pod spodem — `BackendPool` — pełni wyłącznie rolę rejestru: udostępnia `get(name)`, `connect(name)` i `connectAll()`, bez własnego routingu.

`MultiBackendProvider` przyjmuje tego samego klienta — routing znajduje się po stronie klienta, a provider dokłada jedynie warstwę subskrypcji Reacta. Dzięki temu rozdzieleniu powyższy klient działa bez żadnych zmian również w wątku Web Worker czy podczas renderowania SSR.

## Wzorce routingu {#routing-patterns}

To nie jest glob. Wzorzec tekstowy dopasowuje po **prefiksie** (lub dokładnie); wszystko bardziej złożone wymaga wyrażenia `RegExp`. Wzorce są sprawdzane w kolejności występowania w tablicy i wygrywa pierwsze dopasowanie — długość wzorca nie ma znaczenia.

| Wzorzec | Dopasowuje | Nie dopasowuje |
| ------- | ---------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | dokładnie tę nazwę oraz wszystko, co się od niej zaczyna | — |

Wzorce `'users.*'`, `'*.public'` i `'**'` są tutaj zwykłymi ciągami znaków: `*` nie ma specjalnego znaczenia, więc `'users.*'` dopasuje jedynie usługę o dosłownej nazwie `users.*…`. Dla „całej reszty” ustaw `defaultBackend` — jest to mechanizm awaryjny stosowany zawsze wtedy, gdy nie zadziała żadne jawne mapowanie ani żaden wzorzec.

Kolejność rozwiązywania: `routing.services` (dopasowanie dokładne, wygrywa bezwarunkowo) → `routing.patterns` (po kolei) → `defaultBackend`.

Nie ma wariantu opartego na funkcji: `routing` przyjmuje `services` oraz `patterns`, a wzorzec `RegExp` stanowi furtkę dla wszystkiego, czego nie da się wyrazić prefiksem.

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

Prism ponownie eksportuje `MultiBackendProvider` z dodatkowymi ustawieniami domyślnymi (motywy, hooki magazynu ustawień, host powiadomień snackbar):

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

W aplikacjach, które już korzystają z Prism, preferuj wersję z Prism — integruje się ona z kontekstem Prism.

## Dobre praktyki {#best-practices}

- **Jeden `MultiBackendProvider` na aplikację**, zamontowany w korzeniu aplikacji.
- **Konfiguracja routingu jest kontraktem.** Komponenty nie powinny wiedzieć, do którego backendu trafiają wywołania.
- **Dopasowuj granice backendów do podziału logicznego.** Nie rozdzielaj ich arbitralnie; rób to wtedy, gdy skalowanie, własność kodu lub cykl życia faktycznie się różnią.
- **Współdzielony `AuthenticationClient`** między backendami w architekturach fan-out.
- **`RequireBackendConnection`** dla tras wymagających działania konkretnego backendu — szybkie poinformowanie o braku połączenia (fail-fast UX) jest lepsze niż niejasny stan ładowania.
- **Obsługuj niedostępność backendu tam, gdzie możesz na nią zareagować.** Klient nie przekierowuje ruchu z niezdrowego backendu, więc komponent, który musi przetrwać jego awarię, potrzebuje własnego rozwiązania awaryjnego.

## Antywzorce {#anti-patterns}

- **Osobny `MultiBackendProvider` dla każdej trasy.** Prowadzi to do utraty współdzielenia połączeń i pamięci podręcznej oraz wymusza ponowne łączenie przy każdej zmianie trasy.
- **Osobny `AuthenticationClient` dla każdego backendu** w architekturze fan-out. Powoduje to powielanie instancji, rozbieżne tokeny oraz brak propagacji wylogowania.
- **Wzorzec catch-all.** Nie ma tu składni glob, w której można by go zapisać, a rolę mechanizmu awaryjnego pełni już `defaultBackend`.
- **Wpisywanie nazw backendów na sztywno w komponentach.** Używaj `useService` (trasowanego), aby komponenty pozostały niezależne od warstwy transportu.

## Zobacz też {#see-also}

- [netron-react](./react.md) — odpowiedniki dla pojedynczego backendu
- [Menedżer uwierzytelniania](./auth.md) — współdzielone uwierzytelnianie między backendami
- [Buforowanie](./caching.md) — współdzielona pamięć podręczna między backendami
- [Transporty](./transports.md) — konfiguracja transportu dla poszczególnych backendów
