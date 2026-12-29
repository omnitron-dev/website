---
sidebar_position: 6
id: "pl/titan/netron/multi-backend"
slug: "/pl/docs/titan/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden klient, wiele serwerów — pule, przełączanie awaryjne i routing na poziomie metod."
locale: "pl"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Wiele backendów {#multi-backend}

`MultiBackendClient` to klient Netron, który rozsyła żądania do wielu
serwerów. Udostępnia ten sam interfejs co klient jednobackendowy —
wybór backendu odbywa się wewnętrznie. Jest eksportowany z
`@omnitron-dev/titan/netron/multi-backend`, a kształt jego opcji definiuje
interfejs `MultiBackendClientOptions` w pliku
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

Użyj go, gdy masz:

- **Repliki do odczytu.** Odczyty rozkładane metodą round-robin między replikami; zapisy
  trafiają do instancji głównej.
- **Backendy z podziałem na shardy.** Routing według klucza żądania (ID użytkownika, ID tenanta).
- **Cele przełączania awaryjnego (failover).** Zdrowe backendy obsługują ruch; niezdrowe
  wypadają z puli, a następnie wracają, gdy sondy zakończą się sukcesem.

## Przykład minimalny {#the-minimal-example}

Każdy backend wymaga unikalnego `id` oraz `url`:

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
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` oraz
`getBackendStatuses()`. Klient emituje zdarzenia `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` i
`'failover'`.

Jeśli wywołanie zakończy się błędem, a opcja `failover` jest włączona (domyślnie), klient
ponawia próbę na innym backendzie (maksymalnie `maxFailoverAttempts` razy, domyślnie 2).

## Strategie {#strategies}

Strategia równoważenia obciążenia to typ `LoadBalancingStrategy` (`LoadBalancingStrategy` w `types.ts`),
ustawiany na trasie (`router.routes[].strategy`) lub jako
`router.defaultStrategy` (domyślnie `round-robin`). Router wybiera na jej podstawie
backend w `ServiceRouter.selectBackend`:

| Strategia            | Zachowanie                                             |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Równomierne przełączanie kolejnych backendów (domyślnie) |
| `random`             | Losowy wybór backendu                                  |
| `least-connections`  | Wysyłanie do backendu z najmniejszą liczbą aktywnych połączeń |
| `weighted`           | Ważony wybór losowy z użyciem `BackendConfig.weight` (przechowywane w `BackendStatus.weight`; brak wartości oznacza domyślnie `1`, jawne `<= 0` wygasza ruch z wagą `0`, przechodząc na losowanie jednostajne tylko wtedy, gdy łączna waga wynosi `<= 0`) |

Te cztery wartości to jedyne opcje dopuszczane przez typ i mechanizm wyboru. Nie ma
strategii `sticky`, `least-busy` ani `primary`, a także brak hooka
`stickyKey`/`sessionAffinity`. Semantykę „primary/fallback”
wyraża się poprzez listy `backends` i `fallback` danej trasy
(obsługa `backends`/`fallback` trasy w `ServiceRouter`), a nie przez nazwę strategii.

## Reguły routingu na poziomie usług {#service-level-routing-rules}

Routing dopasowuje **nazwę usługi** (z symbolami wieloznacznymi `*`) — a nie
metodę. Konfiguruje się go w sekcji `router.routes`:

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

Trasa wskazuje **identyfikatory** backendów. Identyfikatory z `fallback` są próbowane, gdy
podstawowe `backends` są niedostępne. Ustaw `router.localityAware: true` wraz z
`router.clientRegion` oraz `BackendConfig.region` dla poszczególnych backendów, aby preferować lokalne
backendy przed przejściem między regionami; przekaż `context.backendId` w konkretnym
wywołaniu, aby wymusić routing do określonego backendu. Aby rozdzielić odczyty i
zapisy według metody, wystaw je jako osobne usługi (np. `orders` oraz
`orders-read`) i skonfiguruj routing dla każdej usługi.

## Monitorowanie stanu {#health-monitoring}

Opcje sprawdzania stanu to **płaskie** pola najwyższego poziomu (`MultiBackendClientOptions` w `types.ts`),
a nie zagnieżdżony obiekt `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Nie ma pola `timeoutMs` dla pojedynczego sprawdzenia. Przed wyborem router odfiltrowuje każdy
backend, którego stan `health` wynosi `'unhealthy'`
(w `ServiceRouter`, przed wyborem), dzięki czemu niezdrowe backendy wypadają z
rotacji; pula nadal je odpytuje i wracają do obsługi po osiągnięciu
liczby kolejnych sukcesów określonej przez `healthyThreshold`.

## Przełączanie awaryjne (failover) {#failover}

`failover` to wartość **logiczna** (domyślnie `true`), a nie obiekt opcji,
natomiast `maxFailoverAttempts` (domyślnie 2) ogranicza liczbę ponowień:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Pętla failover (blok catch w pętli przełączania awaryjnego `MultiBackendClient`) ponawia próbę przy **każdym**
rzuconym błędzie — nie ma hooka klasyfikatora `retriableErrors`, więc blok
catch nie analizuje błędu przed ponowieniem. Pominie jednak
kandydata, którego wyłącznik (circuit breaker) jest otwarty
(`isCircuitClosed`). Pojedyncze wywołanie może całkowicie zrezygnować z failover
poprzez ustawienie `hints.noFailover` dla danego żądania (`hints.noFailover`).

Aby *odizolować* awarie, skonfiguruj **wyłącznik (circuit breaker)** (`circuitBreaker` w `types.ts`)
— to właściwy mechanizm odcinania wadliwego backendu. Śledzi on
błędy dla każdego backendu i przechodzi przez stany closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Do `threshold` wliczają się wyłącznie błędy mieszczące się w oknie `window`; starsze
wygasają. Sukces w stanie half-open zamyka obwód i czyści
historię. Wyłącznik mierzy więc *częstotliwość* błędów — trzy błędy w odstępie
minuty przy 60-sekundowym oknie nigdy się nie nakładają, a obwód pozostaje
zamknięty.

## Model połączeń {#connection-model}

Nie ma puli połączeń o określonym rozmiarze. `BackendPool` utrzymuje jednego
klienta `BackendClient` na identyfikator backendu (`BackendPool`), a każdy
`BackendClient` przechowuje co najwyżej jeden transport — pojedynczy
`HttpTransportClient` *lub* pojedynczy `WebSocketConnection`
(`BackendClient`), wybrany na podstawie pola `transport` backendu.
Opcja `pool: { min, max, idleTimeoutMs }` dla pojedynczego backendu nie istnieje.

## Obserwowalność {#observability}

Śledź opóźnienie każdego wywołania oraz wybrany backend (dokładny format metryki
zależy od Twojej warstwy metryk — przykład poglądowy):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Przydaje się to do wyłapywania nierównomiernie rozłożonego ruchu, wolnych backendów lub
przeoczonych zdarzeń failover.

## Kiedy nie używać MultiBackend {#when-not-to-use-multibackend}

- **Jeden backend.** Połącz się z pojedynczym węzłem
  (`netron.connect(url)` → `queryInterface`) — to prostsze rozwiązanie.
- **Routing międzyregionalny.** Klient z jednego regionu kierujący ruch do
  innych regionów dodaje opóźnienie round-trip, które lepiej ukrywa regionalny load balancer.
  Logikę multi-backend umieść po stronie LB.
- **Sesje stanowe.** Połączenia WebSocket przechowują stan sesji.
  Klient multi-backend może przekierować ruch w trakcie sesji, co niszczy
  stan. W przypadku sesji stanowych przypnij klienta do konkretnego backendu.

## Antywzorce {#anti-patterns}

- **Kierowanie całej mocno obciążonej usługi do jednego backendu.** Trasa przypinająca
  usługę o dużym ruchu do pojedynczego id backendu uniemożliwia rozłożenie obciążenia. Zapewnij
  obciążonym usługom wiele backendów ze strategią `round-robin` /
  `least-connections`.
- **Zbyt agresywne `unhealthyThreshold`.** Oznaczanie backendu jako niezdrowego
  po jednym błędzie czyni go podatnym na zakłócenia. Wartość trzy (domyślna) to dobry
  punkt wyjścia; zwiększ ją przy bardzo niestabilnej sieci.
- **Poleganie na failover w celu maskowania błędów aplikacji.** Failover obecnie
  ponawia próbę przy każdym błędzie, więc deterministyczny błąd aplikacji zostanie
  ponowiony na każdym backendzie i mimo to zakończy się porażką. W przypadku awarii
  infrastruktury preferuj circuit breaker i nie używaj failover do
  tuszowania błędów klasy 4xx.
