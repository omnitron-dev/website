---
sidebar_position: 3
id: "pl/titan/resilience/circuit-breaker"
slug: "/pl/docs/titan/resilience/circuit-breaker"
title: "Wyłącznik obwodu"
description: "Przestań wywoływać zawodną zależność. Pozwól jej ochłonąć. Wznawiaj ruch stopniowo."
locale: "pl"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# Wyłącznik obwodu {#circuit-breaker}

`CircuitBreaker` to klasa z pakietu `@omnitron-dev/titan/utils`. Nie ma
dekoratora `@CircuitBreaker` — utwórz instancję klasy i użyj metody
`.execute()` wokół operacji, którą chcesz zabezpieczyć.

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
| **Closed**   | Wywołania przechodzą normalnie. Błędy zliczają się do progu.              |
| **Open**     | Wywołania kończą się natychmiastowym błędem. Brak zapytań do backendu.    |
| **HalfOpen** | Przepuszczane jest jedno wywołanie próbne. Sukces → Closed. Błąd → Open. |

Przejścia między stanami:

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

Pełna definicja `CircuitBreakerConfig` znajduje się w pliku
`utils/resilience.ts`. Najczęstsze opcje konfiguracyjne (kanoniczną
listę znajdziesz w kodzie źródłowym):

- `failureThreshold` — liczba błędów przed otwarciem obwodu (domyślnie `5`).
- `resetTimeout` — czas w ms w stanie `Open` przed przejściem do `HalfOpen`
  (domyślnie `30000`).
- `successThreshold` — liczba udanych prób w stanie `HalfOpen` przed
  powrotem do stanu `Closed` (domyślnie `1`).
- `volumeThreshold` — minimalna liczba wywołań, zanim próg błędów
  zacznie obowiązywać (domyślnie `10`; zapobiega zadziałaniu na podstawie
  pojedynczej nieudanej próbki).
- `failureRateThreshold` — otwiera obwód, gdy *odsetek* błędów (0–100)
  w oknie przesuwnym przekroczy tę wartość, zamiast używać bezwzględnej liczby.
- `requestTimeout` — opcjonalny limit czasu na wywołanie (ms) stosowany
  wewnątrz `execute()`.

## Stan na instancję {#per-instance-state}

Każda instancja `CircuitBreaker` ma własny stan. Używaj jednej instancji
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

Awaria w `chargeStripe` otwiera *wyłącznie* obwód Stripe;
PayPal pozostaje dostępny.

## Obserwowalność {#observability}

`CircuitBreaker` dziedziczy po `EventEmitter`. Emitowane zdarzenia to
`stateChange`, `success`, `failure`, `rejected` oraz `reset` — nie ma
osobnych zdarzeń `open` / `close` / `halfOpen`. Obserwuj
`stateChange` i rozgałęziaj logikę na podstawie nowego stanu:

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

Do imperatywnego bramkowania bez `execute()` wyłącznik udostępnia również
metody `isOpen()`, `recordSuccess()` i `recordFailure()`.

## Łączenie z ponawianiem {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Wyłącznik na zewnątrz, ponawianie wewnątrz. Gdy obwód jest otwarty,
ponowienia nie są uruchamiane — wyłącznik odrzuca wywołanie jeszcze przed
wywołaniem `retry()`.

## Antywzorce {#anti-patterns}

- **Zbyt niski próg.** Wyłącznik otwierający się przy pierwszym błędzie
  nieustannie przełącza się między stanami. Łącz `failureThreshold` z
  `volumeThreshold` (lub zliczaniem w oknie czasowym).
- **Zbyt krótki `timeout`.** Zależność nie zdążyła się podnieść;
  próba kończy się niepowodzeniem; obwód otwiera się ponownie. Realny
  powrót do sprawności zajmuje od sekund do minut.
- **Ten sam wyłącznik dla niepowiązanych zależności.** Awaria w jednej
  usłudze otwiera obwód dla innej. Używaj osobnego wyłącznika dla każdej
  zależności.
- **Brak planu awaryjnego (fallback).** Każdy wyłącznik powinien mieć
  plan na sytuację, gdy obwód jest otwarty. Wartość z pamięci podręcznej?
  Wartość domyślna? Błąd dla użytkownika? Podejmij tę decyzję jawnie.
