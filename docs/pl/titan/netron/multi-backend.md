---
sidebar_position: 6
id: "pl/titan/netron/multi-backend"
slug: "/pl/docs/titan/netron/multi-backend"
title: "Wiele backendów"
description: "Jeden klient, wiele serwerów — pule, przełączanie awaryjne i routing na poziomie metod."
locale: "pl"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Wiele backendów {#multi-backend}

Klient `MultiBackendClient` to klient Netron, który rozsyła żądania do wielu
serwerów. Udostępnia ten sam interfejs co klient jednobackendowy;
wybór backendu odbywa się wewnętrznie. Jest eksportowany z
`@omnitron-dev/titan/netron/multi-backend`, a kształt jego opcji określa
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

Stosuj go, gdy masz:

- **Repliki do odczytu.** Odczyty w trybie round-robin między replikami; zapisy
  trafiają do serwera głównego (primary).
- **Backendy shardowane.** Routing na podstawie klucza żądania (ID użytkownika, ID tenanta).
- **Cele failover.** Zdrowe backendy obsługują ruch; niesprawne
  wypadają z puli, a następnie wracają, gdy sondy zakończą się powodzeniem.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Jeśli wywołanie się nie powiedzie, a opcja `failover` jest włączona (domyślnie),
klient ponawia próbę na innym backendzie (maksymalnie do wartości `maxFailoverAttempts`, domyślnie 2).

## Strategie {#strategies}

Strategia równoważenia obciążenia ma typ `LoadBalancingStrategy` (`LoadBalancingStrategy` w `types.ts`),
ustawiany na trasie (`router.routes[].strategy`) lub jako
`router.defaultStrategy` (domyślnie `round-robin`). Router dokonuje wyboru
w metodzie `ServiceRouter.selectBackend`:

| Strategia            | Zachowanie                                             |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Równomierne przechodzenie po backendach w pętli (domyślnie) |
| `random`             | Wybór losowego backendu                                |
| `least-connections`  | Kierowanie do backendu z najmniejszą liczbą aktywnych połączeń |
| `weighted`           | Docelowo ważony przez `BackendConfig.weight`, ale **obecnie cofa się do wyboru losowego** — `selectWeighted` deleguje do `selectRandom` (`selectWeighted`), ponieważ pole `weight` nie jest przenoszone na status per backend, na podstawie którego odbywa się wybór |

Te cztery wartości to jedyne opcje dopuszczane przez typ i mechanizm wyboru. Nie
ma strategii `sticky`, `least-busy` ani `primary`, ani hooka
`stickyKey`/`sessionAffinity`. Semantyka „primary/fallback” jest
wyrażana przez listy `backends` i `fallback` danej trasy
(obsługa `backends`/`fallback` trasy w `ServiceRouter`), a nie przez nazwę strategii.

## Reguły routingu na poziomie usług {#service-level-routing-rules}

Routing dopasowuje się do **nazwy usługi** (z symbolami wieloznacznymi `*`) — a nie do
metody. Konfiguruje się go w `router.routes`:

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

Trasa wskazuje na **identyfikatory** (`id`) backendów. Identyfikatory z `fallback` są próbowane wtedy,
gdy główne backendy z `backends` są niedostępne. Aby rozdzielić odczyty od zapisów według
metody, wystaw je jako osobne usługi (np. `orders` oraz
`orders-read`) i skonfiguruj routing dla każdej usługi z osobna.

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

Nie ma pola `timeoutMs` dla pojedynczego sprawdzenia. Przed dokonaniem wyboru router odfiltrowuje każdy
backend, którego `health` ma wartość `'unhealthy'`
(w `ServiceRouter`, przed wyborem), dzięki czemu niesprawne backendy wypadają z
rotacji; pula nadal je odpytuje i wracają do obsługi po spełnieniu
`healthyThreshold` kolejnych udanych sprawdzeń.

## Przełączanie awaryjne (failover) {#failover}

Opcja `failover` jest wartością typu **boolean** (domyślnie `true`), a nie obiektem opcji,
natomiast `maxFailoverAttempts` (domyślnie 2) ogranicza liczbę ponowień:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Pętla failover (blok catch w pętli failover w `MultiBackendClient`) ponawia próbę przy **dowolnym**
rzuconym błędzie — nie ma hooka klasyfikującego `retriableErrors`, więc
blok catch nie analizuje błędu przed ponowieniem. Pominie
jednak kandydata, którego wyłącznik automatyczny (circuit breaker) jest otwarty
(`isCircuitClosed`). Pojedyncze wywołanie może całkowicie zrezygnować z failover
przez przekazanie w żądaniu wskazówki `hints.noFailover` (`hints.noFailover`).

Do *izolacji* awarii skonfiguruj **circuit breaker** (`circuitBreaker` w `types.ts`)
— to właściwy mechanizm odcinania wadliwego backendu. Śledzi on
błędy dla każdego backendu i przechodzi między stanami closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Do `threshold` liczą się wyłącznie błędy mieszczące się w oknie `window`; starsze
wygasają. Udane wywołanie w stanie half-open zamyka obwód i czyści
historię. Wyłącznik mierzy więc *częstotliwość* błędów — trzy błędy
oddalone o minutę przy oknie 60s nigdy się nie skumulują i obwód pozostanie
zamknięty.

## Model połączeń {#connection-model}

Nie ma tu puli połączeń o stałym rozmiarze. `BackendPool` utrzymuje jeden obiekt
`BackendClient` na identyfikator backendu (`BackendPool`), a każdy
`BackendClient` utrzymuje co najwyżej jeden transport — pojedynczy
`HttpTransportClient` *lub* pojedynczy `WebSocketConnection`
(`BackendClient`), wybierany przez pole `transport` backendu.
Opcja per backend w rodzaju `pool: { min, max, idleTimeoutMs }` nie istnieje.

## Obserwowalność {#observability}

Śledź opóźnienia poszczególnych wywołań oraz wybrany backend (dokładny format metryk
zależy od Twojej warstwy metryk — przykład poglądowy):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Przydaje się to do wyłapywania nierównomiernie rozłożonego ruchu, powolnych backendów lub
przeoczonych zdarzeń failover.

## Kiedy nie używać MultiBackend {#when-not-to-use-multibackend}

- **Jeden backend.** Połącz się z pojedynczym węzłem
  (`netron.connect(url)` → `queryInterface`) — to prostsze.
- **Routing między regionami.** Klient w jednym regionie kierujący ruch między
  regionami wprowadza opóźnienie round-trip, które lepiej ukrywa regionalny
  load balancer. Logikę wielu backendów umieść na poziomie LB.
- **Sesje stanowe.** Połączenia WebSocket przechowują stan sesji.
  Klient wielobackendowy może przekierować ruch w trakcie sesji, co psuje
  jej stan. W przypadku sesji stanowych przypnij klienta do jednego backendu.

## Antywzorce {#anti-patterns}

- **Kierowanie całej mocno obciążonej usługi do jednego backendu.** Trasa przypinająca
  usługę o dużym ruchu do pojedynczego identyfikatora backendu niweczy rozkładanie obciążenia. Zapewnij
  obciążonym usługom wiele backendów ze strategią `round-robin` /
  `least-connections`.
- **Zbyt agresywne `unhealthyThreshold`.** Oznaczanie backendu jako niesprawnego
  już po jednym błędzie jest podatne na szum sieciowy. Wartość trzy (domyślna) to dobry
  punkt wyjścia; podnieś ją w bardzo niestabilnych sieciach.
- **Poleganie na failover w celu maskowania błędów aplikacji.** Failover obecnie
  ponawia przy każdym błędzie, więc deterministyczny błąd aplikacji zostanie
  ponowiony na każdym backendzie i i tak zakończy się niepowodzeniem. Do awarii infrastrukturalnych
  używaj circuit breakera i nie opieraj się na failoverze, by
  tuszować błędy klasy 4xx.
