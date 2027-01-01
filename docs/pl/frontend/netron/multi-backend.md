---
sidebar_position: 8
id: "pl/frontend/netron/multi-backend"
slug: "/pl/docs/frontend/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden frontend, wiele serwerów Netron — routing, hooki i komponenty."
locale: "pl"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# Wiele backendów {#multi-backend}

Gdy aplikacja komunikuje się z kilkoma backendami Netron — co jest typowe w architekturze fan-out — utwórz klienta obejmującego je wszystkie i przekaż go do `MultiBackendProvider`.

Z konstrukcji tego klienta wynikają dwie kwestie, o których warto wiedzieć przed przejściem do przykładów. Backendy działają pod **jednym adresem `baseUrl` i są rozróżniane ścieżką** — jest to jedna brama z trasami `/auth`, `/media` i `/streams`, a nie osobny klient dla każdego hosta. Ponadto dostawca nie tworzy klienta samodzielnie: przyjmuje gotową instancję utworzoną przez Ciebie, dzięki czemu ten sam obiekt działa zarówno w środowisku React, jak i bez niego (w workerze, podczas renderowania SSR czy w testach), bez konieczności powielania konfiguracji.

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

Wzorzec w postaci ciągu znaków dopasowuje usługi po **prefiksie**, a nie jako glob — zobacz [Wzorce routingu](#routing-patterns). Wywołanie, które nie pasuje do żadnego wzorca, trafia do `defaultBackend` i nie zgłasza wyjątku.

## Domyślny backend {#default-backend}

`defaultBackend` to miejsce, do którego trafia wszystko, co nie zostało przekierowane przez routing, i w praktyce jest wymagane — bez niego używany jest pierwszy backend z konfiguracji, co uzależnia zachowanie zapasowe od kolejności kluczy.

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

Wszystko, co nie zostało dopasowane, trafia do `defaultBackend`. Jest to przydatne, gdy większość usług działa na jednym backendzie, a tylko kilka zostało wydzielonych osobno.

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

`useBackendService(backend, service)` jawnie wskazuje konkretny backend; dopasowywanie wzorców przez router jest pomijane. Gdy do `useBackend` lub `useBackendService` przekazana zostanie opcja `autoConnect: true`, automatyczne łączenie zatrzymuje się, jeśli dany backend zarejestrował już błąd odrzucenia połączenia (`backendState?.error`), co zapobiega nieskończonym pętlom ponownych połączeń; aby ponowić próbę po odrzuceniu, wywołaj jawnie `connect()`.

## `useService` z routingiem {#routed-useservice}

Gdy używasz wariantu z routingiem, router wyznacza backend na podstawie nazwy usługi:

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

Zalecany jest wariant oparty na routerze — komponenty nie muszą wiedzieć, na którym backendzie działa dana usługa; kontraktem jest konfiguracja routingu.

## Hooki dla poszczególnych backendów {#per-backend-hooks}

| Hook | Przeznaczenie |
| ---- | ------------- |
| `useBackend(name)` | Pobiera typowanego klienta backendu po nazwie |
| `useBackendConnectionState(name)` | Stan połączenia konkretnego backendu |
| `useBackendService(backend, service)` | Typowana usługa z określonego backendu |
| `useBackendQuery(backend, query)` | Zapytanie kierowane do konkretnego backendu |
| `useBackendMutation(backend, mutation)` | Mutacja kierowana do konkretnego backendu |
| `useAllBackendsConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy wszystkie backendy są połączone |
| `useAnyBackendConnected()` | Zwraca `true` wtedy i tylko wtedy, gdy połączony jest co najmniej jeden backend |
| `useMultiBackendContext()` / `useMultiBackend()` | Pełna wartość kontekstu (zaawansowane; `useMultiBackend` to alias; eksportowane są również bezpieczne warianty dopuszczające `null`: `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` oraz surowe konteksty `MultiBackendContext` / `MultiBackendConnectionContext`) |
| `useMultiBackendConnectionState()` | Stany połączeń wszystkich backendów |

(Pakiet `@omnitron-dev/netron-react/hooks` eksportuje także aliasy hooków dla domyślnego kontekstu: `useQueryDefault`, `useQueriesDefault`, `useInfiniteQueryDefault`, `useMutationDefault`, `useSubscriptionDefault` oraz `useServiceDefault`.)

## Renderowanie zależne od połączenia {#connection-aware-rendering}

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

Użyj `RequireAllBackends` lub `RequireAnyBackend`, aby sprawdzać wszystkie backendy w dostawcy. W przypadku wskazanego podzbioru przekaż właściwości `backends` oraz `requireAll` do komponentu `MultiBackendConnectionAware`. Po dostarczeniu komponentu zastępczego na wypadek braku połączenia jego elementy potomne są renderowane po spełnieniu wybranego warunku.

## Uwierzytelnianie dla poszczególnych backendów {#per-backend-auth}

Pole `auth` backendu przyjmuje utworzoną wcześniej instancję `AuthenticationClient` albo obiekt `AuthOptions`, na podstawie którego klient ją utworzy:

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

Pominięcie pola `auth` oznacza, że backend nie używa uwierzytelniania; opcja `auth: false` nie istnieje.

Współdziel instancję `AuthenticationClient` między backendami tylko wtedy, gdy akceptują te same poświadczenia. Do odrębnych tożsamości przypisuj osobne klienty. W powyższym przykładzie token jest przechowywany w pamięci. Jeśli aplikacja wymaga trwałości w przeglądarce, użyj jawnego adaptera `LocalTokenStorage`.

## Kontrole kondycji {#health-checks}

`BackendPool` — warstwa znajdująca się pod klientem — może odpytywać swoje backendy: odpowiadają za to opcje `enableHealthChecks` (domyślnie wyłączona) oraz `healthCheckInterval` (30 s). Daje to **obserwowalność, a nie automatyczne przełączanie**.

Nic wewnątrz biblioteki nie odczytuje wynikowej flagi: `invoke(backend, service, method)` przyjmuje nazwę backendu od wywołującego, więc wynik kontroli kondycji nie wpływa na żadną decyzję routingu. Jedynymi odbiorcami są publiczne metody `getHealthyBackends()` i `getUnhealthyBackends()` — przydatne we wskaźniku statusu oraz jako punkt wyjścia do samodzielnego zbudowania mechanizmu failover.

Nie ma więc mapy `failover`, polityki `onUnhealthy` ani kolejki żądań. Wywołanie skierowane do niedostępnego backendu kończy się błędem jak każde inne wywołanie.

### Opróżnianie wskazanego backendu {#draining-a-named-backend}

Aby wstrzymać nowe wywołania RPC do konkretnego backendu podczas prac serwisowych lub wycofywania go z użycia, pozwalając jednocześnie na dokończenie bieżących żądań, uruchom go z opcją `draining: true` lub wywołaj `client.setBackendDraining('core', true)` i sprawdzaj `client.getBackendStatus('core')` (`BackendAdmission`: `{ draining, inFlight }`):

- Nowe wywołania (w tym przez wcześniej uzyskane proxy usług) są natychmiast odrzucane z błędem `TitanError` (`ErrorCode.SERVICE_UNAVAILABLE`, `details: { draining: true }`), ponowienia uwierzytelniania HTTP i sieciowe zostają zatrzymane, a backend jest wykluczany z `getHealthyBackends()` oraz `ServiceRouter.isBackendAvailable()`.
- Nazwane usługi **nigdy** nie są przekierowywane do innego backendu.
- `removeBackend` oraz `updateBackend` natychmiast wycofują poprzedni wpis w puli przed oczekiwaniem na `destroy()`, dzięki czemu utrzymywane proxy nie mogą ponownie otworzyć połączenia na zastępczym backendzie o tej samej nazwie (`updateBackend` zachowuje stan `draining`, chyba że przekazano `config.draining`).

### Subskrypcje WebSocket pod `MultiBackendProvider` {#multi-backend-subscriptions}

Używając [`useSubscription`](./react.md#usesubscription--live-data) wewnątrz `MultiBackendProvider`, przekaż `backend: '<ws-backend-name>'` wskazujący backend z obsługą WebSocket (jest to wymagane w `MultiBackendProvider` i zabronione w jednobackendowym `NetronProvider`). Jeśli ten backend inicjalizuje się leniwie, subskrypcja podłącza się automatycznie przy jego pierwszym wywołaniu `connect`.

:::note{title="Ta sama opcja oznacza co innego po stronie serwera"}
Wielobackendowy mechanizm w `@omnitron-dev/titan` rzeczywiście kieruje ruchem na podstawie kondycji — pomija backendy oznaczone jako niesprawne i ma wyłącznik awaryjny (circuit breaker). Ta sama nazwa opcji, dwa pakiety w tym samym monorepo, przy czym w wariancie przeglądarkowym nie podejmuje ona żadnych decyzji.
:::

## Wspólna pamięć podręczna {#shared-cache}

Silnik zapytań dostawcy zarządza jedną instancją `QueryCache` współdzieloną przez wszystkie backendy, ograniczoną przez `cacheOptions` (`MultiBackendQueryEngineConfig`, rozszerzające `QueryLimits` o domyślne `maxConcurrent: 16` i `maxQueued: 256`). Klucze pamięci podręcznej rozróżniają wpisy — zakoduj nazwę backendu w kluczu (np. `['auth', 'users', 'getUser', 'u_42']`), gdy usługa o tej samej nazwie działa na więcej niż jednym backendzie.

`MultiBackendProvider` subskrybuje `client.onQueryScopeChange` (obserwując skonfigurowane instancje `AuthenticationClient` oraz zmiany konfiguracji backendów), a także przyjmuje jawny prop `cacheScope?: string | number` dla granic na poziomie aplikacji (takich jak dzierżawca, organizacja czy rewizja uprawnień — nigdy nie przekazuj tokenów). Gdy zmieni się zakres uwierzytelniania lub `cacheScope`, dostawca tworzy nową instancję `MultiBackendQueryEngine` bez rozłączania ani ponownego otwierania połączeń transportowych (`pendingConnections` oraz własność transportu pozostają ściśle powiązane z `client`).

Unieważnianie między backendami — zmostkowany klient unieważnia wpisy we wspólnej pamięci podręcznej:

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

Aby sięgnąć do backendu po nazwie zamiast przez routing, wywołaj `client.backend('media')`, co zwraca jego `BackendClient`. Importowanie `createMultiBackendClient` / `MultiBackendClient` z `@omnitron-dev/netron-browser/client/multi-backend` (lub `BackendClient` z `@omnitron-dev/netron-browser/client/backend`) odracza ładowanie transportu tak, aby przy pierwszym `connect()` / `invoke()` dynamicznie zaimportować tylko skonfigurowany moduł klienta HTTP lub WebSocket, współdzieląc współbieżną inicjalizację i wycofując oczekujące importy (`DOMException('Backend disconnected', 'AbortError')`), jeśli wcześniej zostanie uruchomione `disconnect()` lub `destroy()`. Tożsamość konstruktora jest zachowana pomiędzy ścieżkami główną, `/client`, `/client/backend` oraz `/client/multi-backend`. `BackendPool` — warstwa poniżej — pełni wyłącznie rolę rejestru: `get(name)`, `connect(name)`, `connectAll()`, bez własnego routingu.

`MultiBackendProvider` przyjmuje tego samego klienta — routing znajduje się w kliencie, a dostawca dodaje warstwę subskrypcji dla Reacta. To rozdzielenie sprawia, że powyższy klient działa bez zmian także w workerze lub podczas renderowania SSR.

## Wzorce routingu {#routing-patterns}

To nie jest glob. Wzorzec w postaci ciągu znaków dopasowuje po **prefiksie** (lub dokładnie); wszystko bardziej złożone wyraża się za pomocą `RegExp`. Wzorce są sprawdzane w kolejności tablicy i wygrywa pierwsze dopasowanie — długość nie ma znaczenia.

| Wzorzec | Dopasowuje | Nie dopasowuje |
| ------- | ---------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | dokładnie tę nazwę oraz wszystko, co się od niej zaczyna | — |

`'users.*'`, `'*.public'` i `'**'` są tutaj zwykłymi ciągami znaków: znak `*` nie ma żadnego specjalnego znaczenia, więc `'users.*'` dopasuje wyłącznie usługę o nazwie zaczynającej się dosłownie od `users.*…`. Aby obsłużyć „wszystko inne”, ustaw `defaultBackend` — jest to mechanizm zapasowy i ma zastosowanie zawsze wtedy, gdy nie zadziałało żadne jawne mapowanie ani żaden wzorzec.

Kolejność rozwiązywania: `routing.services` (dokładne dopasowanie, wygrywa bezwarunkowo) → `routing.patterns` (w kolejności) → `defaultBackend`.

Nie ma wariantu opartego na funkcji: `routing` przyjmuje `services` oraz `patterns`, a wzorzec `RegExp` stanowi wyjście awaryjne dla wszystkiego, czego nie da się wyrazić prefiksem.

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

Pakiet `@omnitron-dev/prism/netron` reeksportuje `MultiBackendProvider` bezpośrednio z `@omnitron-dev/netron-react` (wraz z `createMultiBackendClient`, `useNetronSensitiveQuery`, `SensitiveQueryOptions`, `QueryCapacityError`, `QueryLimits` oraz hookami Netron) jako jedną powierzchnię importu obok komponentów UI i strażników uwierzytelniania Prism:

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

Jest to bezpośredni reeksport o zachowaniu identycznym z `MultiBackendProvider` z `@omnitron-dev/netron-react` — zamontuj `<PrismProvider>` osobno na potrzeby motywów i ustawień Prism.

## Dobre praktyki {#best-practices}

- **Jeden `MultiBackendProvider` na aplikację**, zamontowany w korzeniu.
- **Konfiguracja routingu jest kontraktem.** Komponenty nie powinny wiedzieć, do jakiego backendu trafiają.
- **Dopasowuj granice backendów do zagadnień logicznych.** Nie dziel ich arbitralnie; dziel wtedy, gdy skalowanie, własność lub cykl życia rzeczywiście się różnią.
- **Współdzielony `AuthenticationClient`** między backendami w architekturach fan-out.
- **`RequireBackendConnection`** dla tras wymagających działania konkretnego backendu — UX typu fail-fast jest lepszy niż tajemniczy stan ładowania.
- **Obsługuj niedostępność backendu tam, gdzie możesz na nią zareagować.** Klient nie przekierowuje ruchu z dala od niesprawnego backendu, więc komponent, który musi przetrwać jego wyłączenie, potrzebuje własnego rozwiązania zapasowego.

## Antywzorce {#anti-patterns}

- **`MultiBackendProvider` na każdą trasę.** Powoduje utratę współdzielenia połączeń i pamięci podręcznej; nawiązuje połączenia na nowo przy każdej zmianie trasy.
- **Osobny `AuthenticationClient` na backend** w architekturze fan-out. Prowadzi do wielu instancji, niezgodnych tokenów i braku propagacji wylogowania.
- **Wzorzec typu catch-all.** Nie istnieje składnia glob, za pomocą której można by go zapisać, a funkcję mechanizmu zapasowego pełni już `defaultBackend`.
- **Wpisywanie nazw backendów na sztywno w komponentach.** Używaj `useService` (z routingiem), aby komponenty pozostały niezależne od transportu.

## Zobacz też {#see-also}

- [netron-react](./react.md) — odpowiedniki dla pojedynczego backendu
- [Menedżer uwierzytelniania](./auth.md) — współdzielone uwierzytelnianie między backendami
- [Buforowanie](./caching.md) — współdzielona pamięć podręczna między backendami
- [Transporty](./transports.md) — transport dla każdego backendu
