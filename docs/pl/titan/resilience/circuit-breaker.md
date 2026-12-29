---
sidebar_position: 3
id: "pl/titan/resilience/circuit-breaker"
slug: "/pl/docs/titan/resilience/circuit-breaker"
title: "Wyłącznik obwodu"
description: "Przestań wywoływać zawodzącą zależność. Pozwól jej ostygnąć. Wznawiaj stopniowo."
locale: "pl"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Wyłącznik obwodu {#circuit-breaker}

`CircuitBreaker` to klasa z `@omnitron-dev/titan/utils`. Nie ma
dekoratora `@CircuitBreaker` — utwórz instancję klasy i użyj
`.execute()` wokół kodu, który chcesz chronić.

## Stany {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Stan         | Zachowanie                                                                |
| ------------ | ------------------------------------------------------------------------- |
| **Closed**   | Wywołania przechodzą. Błędy zliczają się do progu.                        |
| **Open**     | Wywołania kończą się błędem natychmiast. Brak zapytań do backendu.        |
| **HalfOpen** | Przechodzi jedno wywołanie próbne. Sukces → Closed. Błąd → Open.          |

Przejścia:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Podstawowe użycie {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

Pełna definicja `CircuitBreakerConfig` znajduje się w
`utils/resilience.ts`. Typowe opcje konfiguracyjne (kanoniczną listę
znajdziesz w kodzie źródłowym):

- `failureThreshold` — liczba błędów przed otwarciem obwodu (domyślnie `5`).
- `resetTimeout` — czas w ms w stanie `Open` przed przejściem do `HalfOpen`
  (domyślnie `30000`).
- `successThreshold` — liczba udanych prób w `HalfOpen` przed powrotem
  do `Closed` (domyślnie `1`).
- `volumeThreshold` — minimalna liczba wywołań, zanim próg błędów zacznie
  obowiązywać (domyślnie `10`; zapobiega zadziałaniu na pojedynczej błędnej
  próbce).
- `failureRateThreshold` — otwarcie obwodu, gdy *odsetek* błędów (0–100)
  w oknie przesuwnym przekroczy tę wartość, zamiast bezwzględnej liczby błędów.
- `requestTimeout` — opcjonalny limit czasu na pojedyncze wywołanie (ms)
  stosowany wewnątrz `execute()` (timer jest czyszczony natychmiast po
  rozwiązaniu lub odrzuceniu obietnicy).

## Stan na instancję {#per-instance-state}

Każda instancja `CircuitBreaker` ma własny stan. Użyj jednej instancji
dla każdej zależności, którą chcesz chronić:

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

Błąd w `chargeStripe` otwiera *wyłącznie* obwód Stripe;
PayPal pozostaje dostępny.

## Obserwowalność {#observability}

`CircuitBreaker` rozszerza `EventEmitter`. Emitowane zdarzenia to
`stateChange`, `success`, `failure`, `rejected` oraz `reset` — nie ma
osobnych zdarzeń `open` / `close` / `halfOpen`. Nasłuchuj `stateChange`
i reaguj na nowy stan:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Odczyt stanu {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Do imperatywnej kontroli bez `execute()` wyłącznik udostępnia także
`isOpen()`, `recordSuccess()` i `recordFailure()`.

## Łączenie z ponawianiem {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Wyłącznik na zewnątrz, ponawianie w środku. Gdy obwód jest otwarty,
ponowienia nie są uruchamiane — wyłącznik odrzuca wywołanie przed
wywołaniem `retry()`.

## Antywzorce {#anti-patterns}

- **Zbyt niski próg.** Wyłącznik, który otwiera się przy pierwszym błędzie,
  nieustannie przełącza stan. Łącz `failureThreshold` z `volumeThreshold`
  (lub ze zliczaniem w oknie czasowym).
- **Zbyt krótki `timeout`.** Zależność jeszcze nie wróciła do sprawności;
  próba kończy się błędem; obwód otwiera się ponownie. Rzeczywiste
  odzyskiwanie sprawności trwa od sekund do minut.
- **Ten sam wyłącznik dla niepowiązanych zależności.** Błąd w jednej usłudze
  otwiera obwód dla innej. Używaj osobnego wyłącznika dla każdej zależności.
- **Brak strategii awaryjnej (fallback).** Każdy wyłącznik powinien mieć plan
  na sytuację „co robimy, gdy obwód jest otwarty”. Wartość z pamięci podręcznej?
  Wartość domyślna? Błąd dla użytkownika? Zdecyduj świadomie.
