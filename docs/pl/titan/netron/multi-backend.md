---
sidebar_position: 6
id: "pl/titan/netron/multi-backend"
slug: "/pl/docs/titan/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden klient, wiele serwerów — pule, przełączanie awaryjne i routing na poziomie metod."
locale: "pl"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Wiele backendów {#multi-backend}

`MultiBackendClient` to klient Netron, który rozsyła zapytania do wielu serwerów. Udostępnia ten sam interfejs co klient pojedynczego backendu; wybór backendu odbywa się wewnętrznie. Jest eksportowany z `@omnitron-dev/titan/netron/multi-backend`, a kształt jego opcji określa interfejs `MultiBackendClientOptions` w `packages/titan/src/netron/multi-backend/types.ts`.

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
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Używaj, gdy masz:

- **Repliki tylko do odczytu.** Rozkładanie odczytów metodą round-robin między replikami; zapisy trafiają do serwera głównego (primary).
- **Shardowane backendy.** Routing według klucza żądania (ID użytkownika, ID tenanta).
- **Cele przełączania awaryjnego (failover).** Zdrowe backendy obsługują ruch; niesprawne są wyłączane z rotacji, a następnie wracają, gdy sondy zakończą się powodzeniem.

## Minimalny przykład {#the-minimal-example}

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

Metody cyklu życia i topologii w `MultiBackendClient` obejmują `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` oraz `getBackendStatuses()` (każdy `BackendStatus` udostępnia pola `draining` i `inFlight`). Klient emituje zdarzenia `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` oraz `'failover'`.

Domyślnie każde wywołanie (w tym wywołania przez `client.service<T>()`) wykonuje **jedną próbę**, nawet gdy `failover` ma wartość `true`. Przełączanie awaryjne uruchamia się tylko wtedy, gdy `failover: true` **oraz** dane wywołanie jawnie wyrazi na nie zgodę przez `hints: { idempotent: true }` (bez `hints.noFailover: true`), maksymalnie do `maxFailoverAttempts` prób (domyślnie 2).

## Strategie {#strategies}

Strategia równoważenia obciążenia to `LoadBalancingStrategy` (`LoadBalancingStrategy` w `types.ts`), ustawiana na trasie (`router.routes[].strategy`) lub jako `router.defaultStrategy` (domyślnie `round-robin`). Router dokonuje wyboru na jej podstawie w `ServiceRouter.selectBackend`:

| Strategia            | Zachowanie                                             |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Równomierne przechodzenie kolejno przez backendy (domyślna) |
| `random`             | Losowy wybór backendu                                  |
| `least-connections`  | Kierowanie do backendu z najmniejszą liczbą aktywnych połączeń |
| `weighted`           | Ważony wybór losowy z użyciem `BackendConfig.weight` (przenoszonego w `BackendStatus.weight`; brak wartości oznacza domyślnie `1`, jawne `<= 0` wygasza ruch z wagą `0`, przechodząc na jednorodny wybór losowy tylko wtedy, gdy suma wag wynosi `<= 0`) |

Te cztery wartości są jedynymi dopuszczanymi przez typ oraz mechanizm wyboru. Nie istnieje strategia `sticky`, `least-busy` ani `primary`, jak również brak mechanizmu `stickyKey`/`sessionAffinity`. Semantyka „primary/fallback” jest wyrażana przez listy `backends` oraz `fallback` na poziomie trasy (obsługa `backends`/`fallback` trasy w `ServiceRouter`), a nie przez nazwę strategii.

## Reguły routingu na poziomie usług {#service-level-routing-rules}

Routing dopasowuje reguły po **nazwie usługi** (z symbolami wieloznacznymi `*`) — a nie po nazwie metody. Konfiguruje się go w `router.routes`:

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

Trasa wskazuje na **identyfikatory (`id`)** backendów. Identyfikatory z `fallback` są próbowane, gdy główne backendy z `backends` są niedostępne; wyczerpanie głównej listy oraz listy rezerwowej jawnie zdefiniowanej trasy zwraca `null`, zamiast sięgać do `defaultBackends`. Ustaw `router.localityAware: true` wraz z `router.clientRegion` oraz polem `BackendConfig.region` dla poszczególnych backendów, aby preferować lokalne backendy przed przejściem do innych regionów. Przekazanie samego `context.backendId` wyraża jedynie **preferencję** w ramach listy dozwolonych backendów trasy; połącz `context.backendId` z `hints: { noFailover: true }`, aby bezwzględnie wymagać tego konkretnego backendu (zwracając błąd przed wysłaniem żądania, jeśli jest niedostępny). Aby rozdzielić odczyty i zapisy według metod, udostępnij je jako osobne usługi (np. `orders` oraz `orders-read`) i kieruj ruch osobno dla każdej usługi.

## Monitorowanie stanu {#health-monitoring}

Opcje sprawdzania stanu (health-check) to **płaskie** pola najwyższego poziomu (`MultiBackendClientOptions` w `types.ts`), a nie zagnieżdżony obiekt `health`:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Nie ma osobnego pola `timeoutMs` dla pojedynczego sprawdzenia. Przed dokonaniem wyboru router odfiltrowuje każdy backend, którego `health` wynosi `'unhealthy'` (w `ServiceRouter`, przed wyborem), dzięki czemu niesprawne backendy wypadają z rotacji; pula nadal je odpytuje i wracają one do użycia, gdy liczba kolejnych udanych prób osiągnie `healthyThreshold`.

## Przełączanie awaryjne (failover) {#failover}

`failover` to wartość **logiczna (boolean)** (domyślnie `true`), a nie obiekt opcji, natomiast `maxFailoverAttempts` (domyślnie 2) ogranicza liczbę dodatkowych ponowień:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Przełączanie awaryjne wymaga jawnej zgody dla wywołania i zależy od klasyfikacji błędu.** Każde wywołanie (w tym proxy z `client.service<T>()`) domyślnie wykonuje **jedną próbę**. Failover następuje tylko wtedy, gdy:

1. W kliencie ustawiono `failover: true` oraz `maxFailoverAttempts > 0`.
2. Wywołanie przekazuje `hints: { idempotent: true }` i **nie** ustawia `hints.noFailover: true`.
3. Awaria to błąd `TitanError` kwalifikujący się do ponowienia (`error.isRetryable()`) z `retryDelayFloorMs(error) === 0` — odrzucenia uwierzytelniania HTTP `401`/`403` oraz odpowiedzi zawierające niezerowe opóźnienie `Retry-After` nigdy nie uruchamiają przełączania awaryjnego, a błędy `401`/`403` lub anulowanie przez wywołującego (`hints.signal`) nie wyzwalają wyłączników obwodu (circuit breaker) ani liczników błędów backendu.

Cały routing, nasłuchiwacze failover oraz próby wywołania współdzielą jeden wspólny limit czasu (deadline) end-to-end, ograniczony przez nadrzędny limit czasu wywołania oraz `min(client.timeout, hints.timeout)` (przekaż `hints.signal`, aby umożliwić anulowanie przez wywołującego). Bezpośrednie żądania HTTP POST na `/netron/invoke` wymuszają `redirect: 'error'`.

### Drenowanie i inspekcja błędów {#draining-and-failure-inspection}

Ustaw `draining: true` w `BackendConfig` lub wywołaj `client.setBackendDraining(backendId, true)`, aby wykluczyć backend z nowego routingu (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` oraz bezpośredniego `BackendClient.invoke`), przy jednoczesnym utrzymaniu aktywnych sond stanu i pozwoleniu na dokończenie bieżących wywołań (`BackendStatus.draining` i `BackendStatus.inFlight`). `removeBackend(id)` najpierw drenuje backend, a następnie synchronicznie czyści stan routera i wyłącznika obwodu przy zdarzeniu `backendRemoved`.

Aby zbadać lokalne dane dotyczące wysłania nieudanego wywołania, przekaż błąd do funkcji `getBackendCallFailure(error)` z `@omnitron-dev/titan/netron/multi-backend`:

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

Aby zapewnić *izolację* awarii, skonfiguruj **wyłącznik obwodu (circuit breaker)** (`circuitBreaker` w `types.ts`) — to właściwy mechanizm odcinania wadliwego backendu. Śledzi on błędy na poziomie pojedynczego backendu i przechodzi przez stany closed → open → half-open (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Tylko błędy występujące w oknie `window` wliczają się do `threshold`; starsze ulegają przedawnieniu. Sukces w stanie half-open zamyka obwód i czyści historię. Wyłącznik mierzy więc *częstość* awarii — trzy błędy występujące w odstępie minuty przy oknie 60s nigdy nie zbiegną się w jednym oknie, więc obwód pozostaje zamknięty.

## Model połączeń {#connection-model}

Nie ma tu zwymiarowanej puli połączeń. `BackendPool` przechowuje jeden obiekt `BackendClient` na identyfikator backendu (`BackendPool`), a każdy `BackendClient` utrzymuje co najwyżej jeden transport — pojedynczy `HttpTransportClient` *lub* pojedyncze `WebSocketConnection` (`BackendClient`), wybierane przez pole `transport` backendu. Opcja `pool: { min, max, idleTimeoutMs }` dla pojedynczego backendu nie istnieje.

## Obserwowalność {#observability}

Śledź opóźnienie dla każdego wywołania oraz wybrany backend (dokładna postać metryk zależy od Twojej warstwy metryk — przykład poglądowy):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Przydatne do wychwytywania nierównomiernego ruchu, powolnych backendów lub przeoczonych zdarzeń failover.

## Kiedy nie używać MultiBackend {#when-not-to-use-multibackend}

- **Jeden backend.** Połącz się z pojedynczym węzłem (`netron.connect(url)` → `queryInterface`) — to prostsze.
- **Routing międzyregionalny.** Klient w jednym regionie kierujący ruch między regionami dodaje opóźnienie w obie strony (round-trip), które lepiej ukrywa regionalny load balancer. Umieść logikę obsługi wielu backendów po stronie LB.
- **Sesje stanowe.** Połączenia WebSocket przechowują stan sesji. Klient wielobackendowy może przekierować ruch w trakcie sesji, co naruszy jej stan. W przypadku sesji stanowych przypnij połączenie do konkretnego backendu.

## Antywzorce {#anti-patterns}

- **Kierowanie całej intensywnie używanej usługi do jednego backendu.** Trasa przypinająca usługę o dużym ruchu do jednego `id` backendu pozbawia nas rozłożenia obciążenia. Zapewnij obciążonym usługom wiele backendów ze strategią `round-robin` / `least-connections`.
- **Zbyt agresywne `unhealthyThreshold`.** Oznaczanie backendu jako niesprawnego już po jednym błędzie jest podatne na zakłócenia. Wartość trzy (domyślna) to dobry punkt wyjścia; zwiększ ją w przypadku bardzo niestabilnych sieci.
- **Ustawianie `hints.idempotent: true` dla zapisów ze skutkami ubocznymi.** Przełączanie awaryjne ponawia wyłącznie wywołania oznaczone jako `idempotent: true` i pomija odpowiedzi `401`/`403` oraz `Retry-After`; rezerwuj `idempotent: true` wyłącznie dla odczytów lub zapisów z kluczem idempotentności, a przed ponowieniem mutacji sprawdź `getBackendCallFailure(error)`, gdy `outcome === 'unknown'`.
