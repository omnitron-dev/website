---
sidebar_position: 8
id: "pl/frontend/netron/multi-backend"
slug: "/pl/docs/frontend/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden frontend, wiele serwerów Netron — routing, hooki i komponenty."
locale: "pl"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# Wiele backendów {#multi-backend}

Gdy aplikacja komunikuje się z kilkoma backendami Netron — co jest typowe w
architekturze fan-out — utwórz jednego klienta dla wszystkich z nich i przekaż
go do `MultiBackendProvider`.

Z konstrukcji tego klienta wynikają dwie rzeczy, które warto poznać przed
przejściem do przykładów. Backendy działają pod **jednym adresem `baseUrl`
i są rozdzielone ścieżkami** — jest to bramka (gateway) udostępniająca
`/auth`, `/media`, `/streams`, a nie osobny klient dla każdej nazwy hosta.
Ponadto provider nie tworzy klienta samodzielnie — otrzymuje gotową instancję,
dlatego ten sam obiekt działa też bez Reacta (np. w Web Workerze, podczas
przejścia SSR lub w testach), bez konieczności utrzymywania drugiej
konfiguracji.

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

Wzorzec w postaci ciągu znaków dopasowuje się po **prefiksie**, a nie jako
glob — zobacz [Wzorce routingu](#routing-patterns). Wywołanie niepasujące do
żadnego wzorca trafia do `defaultBackend` i nie zgłasza wyjątku.

## Domyślny backend {#default-backend}

`defaultBackend` to miejsce docelowe dla każdego niezamapowanego wywołania
i w praktyce jest wymagane — bez niego zostanie użyty pierwszy backend z
konfiguracji, przez co zachowanie awaryjne zależy od kolejności kluczy.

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
przydatne, gdy większość usług działa na jednym backendzie, a tylko kilka
zostało wydzielonych osobno.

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

`useBackendService(backend, service)` wskazuje backend bezpośrednio, z
pominięciem dopasowywania wzorców przez router. Gdy do `useBackend` lub
`useBackendService` przekazano `autoConnect: true`, automatyczne łączenie
zostaje zatrzymane, jeśli dany backend zarejestrował już błąd odrzucenia
połączenia (`backendState?.error`), co zapobiega nieskończonym pętlom
ponawiania; aby ponowić próbę po odrzuceniu, wywołaj jawnie `connect()`.

## Hook `useService` z routingiem {#routed-useservice}

Gdy korzystasz z wariantu z routingiem, router sam wybiera backend na
podstawie nazwy usługi:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Forma oparta na routerze jest zalecana — komponenty nie muszą wiedzieć, na
którym backendzie znajduje się dana usługa; kontraktem jest konfiguracja
routingu.

## Hooki per backend {#per-backend-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobranie otypowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia konkretnego backendu |
| `useBackendService(backend, service)` | Otypowana usługa z konkretnego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy co najmniej jeden backend jest połączony |
| `useMultiBackendContext()` | Pełna wartość kontekstu (zaawansowane użycie) |
| `useMultiBackendConnectionState()` | Stany połączeń wszystkich backendów |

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

Użyj `RequireAllBackends` lub `RequireAnyBackend`, aby sprawdzić każdy backend w providerze. Dla wybranego podzbioru przekaż `backends` i `requireAll` do `MultiBackendConnectionAware`. Po dostarczeniu komponentu zastępczego dla stanu rozłączenia (fallback), elementy potomne wyrenderują się, gdy wybrany warunek zostanie spełniony.

## Uwierzytelnianie per backend {#per-backend-auth}

Pole `auth` backendu przyjmuje gotową instancję `AuthenticationClient` albo
obiekt `AuthOptions`, na podstawie którego klient sam ją zbuduje:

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

Pominięcie pola `auth` oznacza backend bez uwierzytelniania — nie istnieje
opcja `auth: false`.

Współdziel jedną instancję `AuthenticationClient` między backendami wyłącznie wtedy, gdy akceptują one te same poświadczenia. Do odrębnych tożsamości przypisuj osobne klienty. Powyższy przykład przechowuje token w pamięci. Gdy aplikacja wymaga trwałości danych w przeglądarce, użyj jawnie adaptera `LocalTokenStorage`.

## Kontrole kondycji (health checks) {#health-checks}

`BackendPool` — warstwa działająca pod klientem — może okresowo odpytywać
swoje backendy: odpowiadają za to opcje `enableHealthChecks` (domyślnie
wyłączona) oraz `healthCheckInterval` (30 s). Daje to **obserwowalność,
a nie automatyczne przełączanie**.

Żaden mechanizm wewnątrz biblioteki nie odczytuje wynikowej flagi:
`invoke(backend, service, method)` przyjmuje nazwę backendu od wywołującego,
więc wynik kontroli kondycji nie ma na co wpłynąć przy wyborze trasy.
Jedynymi odbiorcami są publiczne metody `getHealthyBackends()` /
`getUnhealthyBackends()` — przydatne do wyświetlania wskaźnika statusu oraz
jako punkt wyjścia do własnej logiki failover.

Nie ma więc mapy `failover`, polityki `onUnhealthy` ani kolejki żądań.
Wywołanie skierowane do niedostępnego backendu kończy się błędem jak każde
inne wywołanie.

:::note{title="Ta sama opcja oznacza coś innego po stronie serwera"}
Mechanizm multi-backend w `@omnitron-dev/titan` faktycznie trasuje na
podstawie stanu zdrowia — pomija backendy oznaczone jako niezdrowe i posiada
wyłącznik obwodu (circuit breaker). Jedna nazwa opcji, dwa pakiety w tym
samym monorepo, przy czym wariant przeglądarkowy niczego na jej podstawie nie
decyduje.
:::

## Współdzielony cache {#shared-cache}

Silnik zapytań providera posiada pojedynczą instancję `QueryCache`
współdzieloną między wszystkimi backendami, ograniczoną przez `cacheOptions`
(`MultiBackendQueryEngineConfig`, rozszerzający `QueryLimits` o domyślne
`maxConcurrent` równe `16` i `maxQueued` równe `256`). Klucze cache
rozróżniają wpisy — zakoduj nazwę backendu w kluczu (np.
`['auth', 'users', 'getUser', 'u_42']`), gdy ta sama nazwa usługi występuje na
więcej niż jednym backendzie.

`MultiBackendProvider` subskrybuje `client.onQueryScopeChange` (obserwując
skonfigurowane instancje `AuthenticationClient` oraz zmiany konfiguracji
backendów), a także przyjmuje jawny prop `cacheScope?: string | number` dla
granic na poziomie aplikacji (takich jak tenant, organizacja czy rewizja
uprawnień — nigdy nie przekazuj tu tokenów). Gdy zmieni się zakres
uwierzytelniania lub `cacheScope`, provider buduje świeży
`MultiBackendQueryEngine` bez rozłączania i ponownego otwierania połączeń
transportowych (`pendingConnections` oraz własność transportu pozostają
ściśle powiązane z `client`).

Inwalidacja między backendami — zmostkowany klient wykonuje inwalidację na
współdzielonym cache:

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

Dla czystego JS / Web Workerów / SSR:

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
`client.backend('media')` zwraca jego `BackendClient`. Zaimportowanie
`createMultiBackendClient` / `MultiBackendClient` z
`@omnitron-dev/netron-browser/client/multi-backend` (lub `BackendClient` z
`@omnitron-dev/netron-browser/client/backend`) odracza ładowanie transportu,
dzięki czemu dopiero przy pierwszym `connect()` / `invoke()` dynamicznie
importowany jest wyłącznie skonfigurowany moduł klienta HTTP lub WebSocket —
ze współdzieleniem równoległej inicjalizacji oraz wycofywaniem oczekujących
importów (`DOMException('Backend disconnected', 'AbortError')`), jeśli
wcześniej zostanie wywołane `disconnect()` lub `destroy()`. Tożsamość
konstruktorów jest zachowana między punktem głównym a `/client`,
`/client/backend` i `/client/multi-backend`. `BackendPool` — warstwa poniżej —
pełni wyłącznie rolę rejestru: udostępnia `get(name)`, `connect(name)`,
`connectAll()`, bez własnego routingu.

`MultiBackendProvider` przyjmuje tego samego klienta — routing znajduje się
po stronie klienta, a provider dodaje warstwę subskrypcji dla Reacta. To
rozdzielenie sprawia, że powyższy klient działa bez zmian w Web Workerze lub
podczas renderowania SSR.

## Wzorce routingu {#routing-patterns}

To nie jest glob. Wzorzec w postaci ciągu znaków dopasowuje po **prefiksie**
(albo dokładnie); do bardziej złożonych reguł służy `RegExp`. Wzorce są
sprawdzane w kolejności tablicy i wygrywa pierwsze dopasowanie — długość
wzorca nie ma znaczenia.

| Wzorzec | Pasuje do | Nie pasuje do |
| ------- | --------- | ------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | dokładnie ta nazwa oraz każda nazwa zaczynająca się od niej | — |

Zapisy `'users.*'`, `'*.public'` i `'**'` są tutaj zwykłymi ciągami znaków:
znak `*` nie ma specjalnego znaczenia, więc `'users.*'` dopasuje wyłącznie
usługę o dosłownej nazwie `users.*…`. Dla obsługi „całej reszty” ustaw
`defaultBackend` — jest to opcja zapasowa, która ma zastosowanie zawsze
wtedy, gdy nie zadziała żadne jawne mapowanie ani żaden wzorzec.

Kolejność rozwiązywania: `routing.services` (dopasowanie dokładne, wygrywa
bezwarunkowo) → `routing.patterns` (po kolei) → `defaultBackend`.

Nie ma wariantu funkcyjnego: `routing` przyjmuje `services` oraz `patterns`,
a wzorzec `RegExp` stanowi wyjście awaryjne dla wszystkiego, czego nie da się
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
`useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`,
`QueryLimits` oraz hookami Netron) jako jedną wspólną powierzchnię importów
obok komponentów UI i strażników uwierzytelniania z Prism:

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

Jest to przezroczysty reeksport o zachowaniu identycznym z
`MultiBackendProvider` z `@omnitron-dev/netron-react` — zamontuj
`<PrismProvider>` osobno, aby skonfigurować motywy i ustawienia Prism.

## Dobre praktyki {#best-practices}

- **Jeden `MultiBackendProvider` na aplikację**, zamontowany w korzeniu
  drzewa komponentów.
- **Konfiguracja routingu jest kontraktem.** Komponenty nie powinny wiedzieć,
  do którego backendu trafiają.
- **Dopasuj granice backendów do domen logicznych.** Nie dziel arbitralnie;
  rozdzielaj wtedy, gdy skalowanie, odpowiedzialność lub cykl życia
  faktycznie się różnią.
- **Współdzielony `AuthenticationClient`** między backendami w architekturach
  fan-out.
- **`RequireBackendConnection`** dla tras wymagających działania konkretnego
  backendu — szybka informacja o błędzie (fail-fast UX) jest lepsza niż
  tajemniczy stan ładowania.
- **Obsługuj niedostępność backendu tam, gdzie możesz na nią zareagować.**
  Klient nie przekierowuje ruchu z dala od niezdrowego backendu, więc
  komponent, który musi przetrwać jego awarię, potrzebuje własnego
  rozwiązania zapasowego.

## Antywzorce {#anti-patterns}

- **`MultiBackendProvider` per trasa.** Powoduje utratę współdzielenia
  połączeń i cache; wymusza ponowne łączenie przy każdej zmianie trasy.
- **Osobny `AuthenticationClient` na każdy backend** w architekturze fan-out.
  Wiele instancji, rozbieżne tokeny, brak propagacji wylogowania.
- **Wzorzec catch-all.** Nie istnieje tu składnia glob, by taki zapisać,
  a rolę mechanizmu zapasowego pełni już `defaultBackend`.
- **Wpisywanie nazw backendów na sztywno w komponentach.** Używaj
  `useService` (z routingiem), aby komponenty pozostały niezależne od
  transportu.

## Zobacz też {#see-also}

- [netron-react](./react.md) — odpowiedniki dla pojedynczego backendu
- [Menedżer uwierzytelniania](./auth.md) — współdzielone uwierzytelnianie między backendami
- [Buforowanie](./caching.md) — współdzielony cache między backendami
- [Transporty](./transports.md) — konfiguracja transportu per backend
