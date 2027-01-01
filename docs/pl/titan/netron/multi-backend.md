---
sidebar_position: 6
id: "pl/titan/netron/multi-backend"
slug: "/pl/docs/titan/netron/multi-backend"
title: "Obsługa wielu backendów"
description: "Jeden klient, wiele serwerów — pule, failover i routing na poziomie metod."
locale: "pl"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Obsługa wielu backendów {#multi-backend}

`MultiBackendClient` to klient Netron, który rozsyła żądania do wielu
serwerów. Udostępnia ten sam interfejs co klient pojedynczego backendu;
wybór backendu odbywa się wewnętrznie. Jest eksportowany z
`@omnitron-dev/titan/netron/multi-backend`, a kształt jego opcji definiuje
interfejs `MultiBackendClientOptions` w
`packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Stosuj go, gdy masz:

- **Repliki do odczytu.** Odczyty rozkładane metodą round-robin między replikami; zapisy trafiają
  do serwera głównego.
- **Sharding backendów.** Routing według klucza żądania (ID użytkownika, ID tenanta).
- **Cele failover.** Zdrowe backendy obsługują ruch; niezdrowe
  wypadają z puli, a następnie wracają, gdy sondy kondycji zakończą się powodzeniem.

## Minimalny przykład {#the-minimal-example}

Każdy backend wymaga unikalnego identyfikatora `id` oraz adresu `url`:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Metody cyklu życia i topologii w `MultiBackendClient` obejmują `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()` oraz `getBackendStatuses()` (każdy `BackendStatus` udostępnia pola `draining`
i `inFlight`). Klient emituje zdarzenia `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` oraz
`'failover'`.

Domyślnie każde wywołanie (w tym wywołania przez `client.service<T>()`) wykonuje
**jedną próbę**, nawet jeśli `failover` ma wartość `true`. Failover uruchamia się tylko wtedy, gdy
`failover: true` **oraz** pojedyncze wywołanie wyraźnie włączy tę obsługę przez `hints: { idempotent: true }`
(bez `hints.noFailover: true`), maksymalnie do `maxFailoverAttempts` razy (domyślnie 2).

## Strategie {#strategies}

Strategia równoważenia obciążenia ma typ `LoadBalancingStrategy` (`LoadBalancingStrategy` w `types.ts`)
i ustawia się ją dla trasy (`router.routes[].strategy`) albo jako
`router.defaultStrategy` (domyślnie `round-robin`). Router dokonuje wyboru
na jej podstawie w `ServiceRouter.selectBackend`:

| Strategia            | Zachowanie                                             |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Równomierne przechodzenie kolejno przez backendy (domyślna) |
| `random`             | Losowy wybór backendu                                  |
| `least-connections`  | Kierowanie do backendu z najmniejszą liczbą aktywnych połączeń |
| `weighted`           | Ważony wybór losowy z użyciem `BackendConfig.weight` (przenoszonego w `BackendStatus.weight`; brak wartości przyjmuje domyślnie `1`, jawna wartość `<= 0` wygasza ruch z wagą `0`, przechodząc na losowanie jednostajne tylko wtedy, gdy łączna waga `<= 0`) |

Te cztery wartości są jedynymi dopuszczanymi przez typ oraz mechanizm wyboru. Nie ma
strategii `sticky`, `least-busy` ani `primary`, ani też zaczepu
`stickyKey`/`sessionAffinity`. Semantykę „główny/zapasowy” wyraża się
poprzez listy `backends` i `fallback` danej trasy
(obsługa `backends`/`fallback` trasy w `ServiceRouter`), a nie nazwę strategii.

## Reguły routingu na poziomie usług {#service-level-routing-rules}

Routing dopasowuje się po **nazwie usługi** (z symbolami wieloznacznymi `*`) — a nie po
metodzie. Konfiguruje się go w `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Trasa wskazuje na identyfikatory **backendów** (`id`). Identyfikatory z `fallback` są wypróbowywane, gdy
podstawowe `backends` są niedostępne; wyczerpanie list podstawowych i zapasowych jawnie zdefiniowanej trasy
zwraca `null`, zamiast przechodzić do `defaultBackends`.
Ustaw `router.localityAware: true` wraz z `router.clientRegion` i przypisanym każdemu backendowi
`BackendConfig.region`, aby preferować lokalne backendy przed przejściem do innych
regionów. Samo przekazanie `context.backendId` wyraża **preferencję** w obrębie
dozwolonej listy dla trasy; połącz `context.backendId` z `hints: { noFailover: true }`,
aby bezwzględnie wymagać tego backendu (kończąc błędem przed wysłaniem żądania, jeśli jest niedostępny). Aby rozdzielić odczyty i
zapisy według metod, udostępnij je jako osobne usługi (np. `orders` oraz
`orders-read`) i kieruj ruch osobno dla każdej usługi.

## Monitorowanie kondycji {#health-monitoring}

Opcje sprawdzania kondycji są **płaskimi** polami najwyższego poziomu (`MultiBackendClientOptions` w `types.ts`),
a nie zagnieżdżonym obiektem `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Nie ma pola `timeoutMs` dla pojedynczego sprawdzenia. Router odfiltrowuje każdy
backend o statusie `health` równym `'unhealthy'` przed dokonaniem wyboru
(w `ServiceRouter`, przed wyborem), więc niezdrowe backendy wypadają z
rotacji; pula nadal je sonduje i wracają one do obsługi po osiągnięciu
progu `healthyThreshold` kolejnych udanych sprawdzeń.

## Failover {#failover}

`failover` jest wartością typu **boolean** (domyślnie `true`), a nie obiektem opcji,
zaś `maxFailoverAttempts` (domyślnie 2) ogranicza liczbę dodatkowych ponowień:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Failover wymaga jawnego włączenia dla wywołania i klasyfikacji błędu.** Każde wywołanie (w tym
obiekty proxy z `client.service<T>()`) wykonuje **domyślnie jedną próbę**. Failover
następuje tylko wtedy, gdy:

1. Na kliencie ustawiono `failover: true` oraz `maxFailoverAttempts > 0`.
2. Wywołanie przekazuje `hints: { idempotent: true }` i **nie** ustawia `hints.noFailover: true`.
3. Awaria jest ponawialnym błędem `TitanError` (`error.isRetryable()`) z `retryDelayFloorMs(error) === 0` — odmowy autoryzacji HTTP `401`/`403` oraz odpowiedzi zawierające niezerowe opóźnienie `Retry-After` nigdy nie uruchamiają failover, a błędy `401`/`403` ani anulowanie przez wywołującego (`hints.signal`) nie aktywują wyłączników awaryjnych (circuit breaker) ani liczników awarii backendu.

Cały routing, nasłuchiwacze failover oraz próby dzielą jeden wspólny końcowy termin wykonania (deadline)
ograniczony ewentualnym terminem wywołania nadrzędnego oraz `min(client.timeout, hints.timeout)`
(przekaż `hints.signal`, aby umożliwić anulowanie po stronie wywołującego). Bezpośrednie żądania HTTP POST `/netron/invoke`
wymuszają `redirect: 'error'`.

### Wygaszanie ruchu i inspekcja awarii {#draining-and-failure-inspection}

Ustaw `draining: true` w `BackendConfig` lub wywołaj
`client.setBackendDraining(backendId, true)`, aby wykluczyć backend z nowego
routingu (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` oraz
bezpośrednie `BackendClient.invoke`), przy jednoczesnym utrzymaniu aktywnych sond kondycji i pozwoleniu
bieżącym wywołaniom na dokończenie (`BackendStatus.draining` i `BackendStatus.inFlight`).
`removeBackend(id)` najpierw wygasza backend, a następnie synchronicznie czyści stan routera i wyłącznika awaryjnego
przy zdarzeniu `backendRemoved`.

Aby zbadać lokalne dane diagnostyczne wysyłki dla dowolnego nieudanego wywołania, przekaż błąd do
`getBackendCallFailure(error)` z `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Aby uzyskać *izolację* awarii, skonfiguruj **wyłącznik awaryjny** (`circuitBreaker` w `types.ts`)
— to właściwy mechanizm odcinania wadliwego backendu. Śledzi on
awarie dla każdego backendu i przechodzi między stanami zamknięty → otwarty → półotwarty
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Do progu `threshold` liczą się wyłącznie awarie w obrębie okna `window`; starsze wygasają.
Powodzenie w stanie półotwartym zamyka obwód i czyści
historię. Wyłącznik mierzy więc *częstość* awarii — trzy awarie występujące
w odstępie minuty przy oknie 60s nigdy nie zbiegną się w czasie, a obwód pozostanie
zamknięty.

## Model połączeń {#connection-model}

Nie ma wymiarowanej puli połączeń. `BackendPool` przechowuje jednego
klienta `BackendClient` na identyfikator backendu (`BackendPool`), a każdy
`BackendClient` utrzymuje co najwyżej jeden transport — pojedynczy
`HttpTransportClient` *albo* pojedyncze `WebSocketConnection`
(`BackendClient`), wybierane na podstawie pola `transport` danego backendu.
Opcja per-backend `pool: { min, max, idleTimeoutMs }` w rzeczywistości nie istnieje.

## Obserwowalność {#observability}

Śledź opóźnienie każdego wywołania oraz wybrany backend (dokładny kształt metryk
zależy od Twojej warstwy metryk — przykład poglądowy):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Przydatne do wychwytywania nierównomiernie rozłożonego ruchu, powolnych backendów lub
przeoczonych zdarzeń failover.

## Kiedy nie używać MultiBackend {#when-not-to-use-multibackend}

- **Jeden backend.** Połącz się z pojedynczym węzłem
  (`netron.connect(url)` → `queryInterface`) — jest to prostsze.
- **Routing międzyregionalny.** Klient w jednym regionie kierujący ruch do innych
  regionów dodaje opóźnienie w obie strony, które regionalny load balancer
  ukrywa lepiej. Umieść logikę wielu backendów po stronie load balancera.
- **Sesje stanowe.** Połączenia WebSocket utrzymują stan sesji.
  Klient wielu backendów może przekierować ruch w trakcie sesji, co niszczy
  stan. W przypadku sesji stanowych przypnij połączenie do konkretnego backendu.

## Antywzorce {#anti-patterns}

- **Kierowanie całej intensywnie używanej usługi do jednego backendu.** Trasa przypinająca
  usługę o dużym ruchu do jednego identyfikatora backendu niweczy rozkładanie obciążenia. Przydziel
  obciążonym usługom wiele backendów ze strategią `round-robin` /
  `least-connections`.
- **Zbyt agresywne `unhealthyThreshold`.** Oznaczanie backendu jako niezdrowego
  po jednej awarii jest podatne na zakłócenia. Wartość trzy (domyślna) stanowi dobry
  punkt wyjścia; zwiększ ją w przypadku bardzo niestabilnych sieci.
- **Ustawianie `hints.idempotent: true` dla zapisów wywołujących skutki uboczne.** Failover
  ponawia wyłącznie wywołania oznaczone jako `idempotent: true` i pomija odpowiedzi `401`/`403` oraz
  `Retry-After`; rezerwuj `idempotent: true` wyłącznie dla odczytów lub
  zapisów z kluczem idempotencji, a przed ponowieniem mutacji sprawdź `getBackendCallFailure(error)`, gdy
  `outcome === 'unknown'`.
