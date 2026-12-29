---
sidebar_position: 3
id: "pl/titan/resilience/circuit-breaker"
slug: "/pl/docs/titan/resilience/circuit-breaker"
title: "Wyłącznik obwodu (Circuit Breaker)"
description: "Przestań wywoływać zawodzącą zależność. Daj jej ostygnąć. Wznawiaj ruch stopniowo."
locale: "pl"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Wyłącznik obwodu (Circuit Breaker) {#circuit-breaker}

`CircuitBreaker` to klasa z pakietu `@omnitron-dev/titan/utils`. Nie ma tu
dekoratora `@CircuitBreaker` — utwórz instancję tej klasy i używaj
`.execute()` wokół operacji, które chcesz chronić.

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
| **Closed**   | Wywołania przechodzą. Błędy są zliczane do osiągnięcia progu.             |
| **Open**     | Wywołania natychmiast kończą się błędem. Brak zapytań do backendu.        |
| **HalfOpen** | Przechodzi jedno wywołanie próbne. Sukces → Closed. Błąd → Open.          |

Przejścia między stanami:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Podstawowe użycie {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

Pełna definicja `CircuitBreakerConfig` znajduje się w pliku
`utils/resilience.ts`. Najczęstsze opcje konfiguracji (kanoniczną listę
sprawdź w kodzie źródłowym):

- `name` — opcjonalny identyfikator dołączany do komunikatów błędów.
- `failureThreshold` — liczba kolejnych błędów przed otwarciem obwodu (domyślnie `5`;
  każdy pojedynczy sukces zeruje `failureCount` do `0`).
- `resetTimeout` — czas w ms w stanie `Open` przed przejściem do stanu `HalfOpen`
  (domyślnie `30000`).
- `successThreshold` — liczba udanych wywołań próbnych w stanie `HalfOpen` przed
  powrotem do stanu `Closed` (domyślnie `1`). W stanie `HalfOpen` w danym momencie
  wykonuje się tylko jedna próba; współbieżne wywołania kończą się szybkim błędem (`'... is testing recovery'`).
- `volumeThreshold` — minimalna łączna liczba wywołań w oknie przesuwnym (domyślnie `10`),
  sprawdzana przed oceną liczby błędów — pozostawienie jej nieustawionej wymaga co najmniej
  10 wywołań, zanim 5 błędów będzie mogło otworzyć obwód.
- `slidingWindowSize` — rozmiar kroczącego okna wywołań (domyślnie `100`).
- `failureRateThreshold` — otwiera obwód, gdy *odsetek* błędów (0–100)
  w oknie przesuwnym przekroczy tę wartość, zamiast opierać się na liczbie bezwzględnej.
- `requestTimeout` — opcjonalny limit czasu na pojedyncze wywołanie (ms) stosowany wewnątrz
  `execute()` (jego timer limitu czasu jest czyszczony natychmiast po spełnieniu lub odrzuceniu).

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

Awaria w `chargeStripe` otwiera *tylko* obwód Stripe;
PayPal pozostaje dostępny.

## Obserwowalność {#observability}

`CircuitBreaker` rozszerza klasę `EventEmitter`. Emitowane zdarzenia to
`stateChange`, `success`, `failure`, `rejected` oraz `reset` — nie ma
osobnych zdarzeń `open` / `close` / `halfOpen`. Obserwuj zdarzenie
`stateChange` i rozgałęziaj logikę na podstawie nowego stanu:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Odczyt stanu {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Do imperatywnego bramkowania i ręcznych nadpisań operatorskich wyłącznik udostępnia również metody
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()` oraz `reset()`.

## Łączenie z mechanizmem ponawiania {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Wyłącznik na zewnątrz, ponawianie wewnątrz. Gdy obwód jest otwarty, ponowienia
nie są uruchamiane — wyłącznik odrzuca wywołanie jeszcze przed wywołaniem `retry()`.

## Antywzorce {#anti-patterns}

- **Zbyt niski próg.** Wyłącznik, który otwiera się po pierwszym błędzie,
  nieustannie przełącza się tam i z powrotem. Łącz `failureThreshold` z `volumeThreshold`
  (lub zliczeniami w oknie).
- **Zbyt krótki `timeout`.** Zależność nie zdążyła się podnieść;
  próba kończy się błędem; obwód otwiera się ponownie. Rzeczywisty powrót do sprawności
  zajmuje od kilku sekund do kilku minut.
- **Ten sam wyłącznik dla niepowiązanych zależności.** Awaria w jednej
  usłudze otwiera obwód dla innej. Używaj jednego wyłącznika na
  zależność.
- **Brak strategii awaryjnej (fallback).** Każdy wyłącznik powinien mieć plan na to, „co robimy, gdy
  obwód jest otwarty”. Wartość z pamięci podręcznej? Wartość domyślna? Błąd dla
  użytkownika? Zdecyduj o tym jawnie.
