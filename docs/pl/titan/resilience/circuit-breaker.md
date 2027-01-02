---
sidebar_position: 3
id: "pl/titan/resilience/circuit-breaker"
slug: "/pl/docs/titan/resilience/circuit-breaker"
title: "Wyłącznik obwodu"
description: "Przestań wywoływać zawodzącą zależność. Pozwól jej ochłonąć. Wznawiaj wywołania stopniowo."
locale: "pl"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# Wyłącznik obwodu {#circuit-breaker}

`CircuitBreaker` to klasa z `@omnitron-dev/titan/utils`. Nie ma
dekoratora `@CircuitBreaker` — utwórz instancję klasy i użyj
metody `.execute()` wokół operacji, którą chcesz chronić.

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
| **Closed**   | Wywołania przechodzą normalnie. Błędy są zliczane do osiągnięcia progu.   |
| **Open**     | Wywołania kończą się błędem natychmiast. Brak zapytań do backendu.        |
| **HalfOpen** | Przepuszczane jest jedno wywołanie próbne. Sukces → Closed. Błąd → Open. |

Przejścia:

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

Pełna definicja `CircuitBreakerConfig` znajduje się w
`utils/resilience.ts`. Najczęstsze opcje konfiguracji (kanoniczną listę
znajdziesz w kodzie źródłowym):

- `name` — opcjonalny identyfikator dołączany do komunikatów o błędach.
- `failureThreshold` — liczba kolejnych błędów przed otwarciem obwodu
  (domyślnie `5`; pojedynczy sukces zeruje `failureCount` do `0`).
- `resetTimeout` — czas w ms spędzony w stanie `Open` przed przejściem
  do `HalfOpen` (domyślnie `30000`).
- `successThreshold` — liczba udanych wywołań próbnych w stanie `HalfOpen`
  przed powrotem do `Closed` (domyślnie `1`). W stanie `HalfOpen` jednocześnie
  wykonywana jest tylko jedna próba; współbieżne wywołania kończą się
  natychmiastowym błędem (`'... is testing recovery'`).
- `volumeThreshold` — minimalna łączna liczba wywołań w oknie przesuwnym
  (domyślnie `10`), sprawdzana przed oceną liczby błędów — pozostawienie
  domyślnej wartości wymaga co najmniej 10 wywołań, zanim 5 błędów będzie
  mogło otworzyć obwód.
- `slidingWindowSize` — rozmiar przesuwnego okna wywołań (domyślnie `100`).
- `failureRateThreshold` — otwiera obwód, gdy *odsetek* błędów (0–100)
  w oknie przesuwnym przekroczy tę wartość, zamiast opierać się na liczbie
  bezwzględnej.
- `requestTimeout` — opcjonalny limit czasu na pojedyncze wywołanie (w ms)
  stosowany wewnątrz `execute()` (jego timer jest natychmiast czyszczony po
  rozwiązaniu lub odrzuceniu obietnicy).

## Niezależny stan dla każdej instancji {#per-instance-state}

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

`CircuitBreaker` dziedziczy po `EventEmitter`. Emitowane zdarzenia to
`stateChange`, `success`, `failure`, `rejected` oraz `reset` — nie ma
osobnych zdarzeń `open` / `close` / `halfOpen`. Nasłuchuj zdarzenia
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

Na potrzeby imperatywnego blokowania i ręcznych nadpisań przez operatora
wyłącznik udostępnia także metody `isOpen()`, `recordSuccess()`,
`recordFailure()`, `forceOpen()`, `forceClosed()` oraz `reset()`.

## Łączenie z mechanizmem ponawiania {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Wyłącznik na zewnątrz, ponawianie w środku. Gdy obwód jest otwarty,
ponowne próby nie są uruchamiane — wyłącznik odrzuca wywołanie jeszcze
przed uruchomieniem `retry()`.

## Antywzorce {#anti-patterns}

- **Zbyt niski próg.** Wyłącznik, który otwiera się przy pierwszym błędzie,
  ciągle przełącza stan. Połącz `failureThreshold` z `volumeThreshold`
  (lub zliczaniem w oknie).
- **Zbyt krótki `resetTimeout`.** Zależność jeszcze się nie podniosła;
  wywołanie próbne zawodzi; obwód ponownie się otwiera. Rzeczywisty powrót
  do sprawności zajmuje od sekund do minut.
- **Ten sam wyłącznik dla niepowiązanych zależności.** Awaria jednej usługi
  otwiera obwód dla innej. Używaj osobnego wyłącznika dla każdej zależności.
- **Brak ścieżki awaryjnej (fallback).** Każdy wyłącznik powinien mieć plan
  na to, co zrobić, gdy obwód jest otwarty. Wartość z pamięci podręcznej?
  Wartość domyślna? Błąd zwrócony użytkownikowi? Podejmij tę decyzję
  świadomie.
