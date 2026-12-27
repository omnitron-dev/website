---
sidebar_position: 1
id: "pl/titan/resilience/overview"
slug: "/pl/docs/titan/resilience/overview"
title: "Odporność na błędy"
description: "Ochrona przed częściowymi awariami — ponawianie, wyłącznik obwodu, limity czasu i wycofywanie (backoff)."
locale: "pl"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Odporność na błędy {#resilience}

Titan dostarcza niewielki zestaw prymitywów odpornościowych w pakiecie
`@omnitron-dev/titan/utils`. Są to **funkcje i klasy**, a nie
dekoratory — zaprojektowane do komponowania wewnątrz metod serwisów na
granicy wywołań.

| Prymityw | Działanie | Strona |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Obliczanie opóźnienia między próbami | opisane w [Ponawianie](./retry.md) |
| `retry()` | Ponowne wykonanie nieudanej operacji | [Ponawianie](./retry.md) |
| klasa `CircuitBreaker` | Zatrzymanie wywołań backendu po serii błędów | [Wyłącznik obwodu](./circuit-breaker.md) |
| `withTimeout()` | Porzucenie wywołania trwającego zbyt długo | [Limity czasu](./timeout.md) |
| `FailureTracker` | Zliczanie błędów w oknie przesuwnym | źródło: `utils/failure-tracker.ts` |
| `ResilientHandle` | Samonaprawialny, buforowany uchwyt do niestabilnego zasobu zewnętrznego (automatyczne odtworzenie przy błędzie krytycznym) | źródło: `utils/resilience.ts` |

W pakiecie `@omnitron-dev/titan/decorators` dostępny jest również
dekorator `@Retry` do prostego ponawiania metody ze stałym opóźnieniem —
jest on jednak celowo minimalistyczny (bez wykładniczego opóźnienia ani
klasyfikatora błędów). Do bardziej zaawansowanej obsługi odporności używaj
prymitywów z `utils/`.

## Kiedy czego użyć {#when-you-need-each}

- **Ponawianie (Retry)** — przy błędach przejściowych: błędach sieciowych,
  kodach 503, przekroczeniach czasu. Do klasyfikacji użyj `isOperationalError(e)`.
- **Wyłącznik obwodu (Circuit breaker)** — gdy ponawianie zapytań do
  wadliwej zależności pogarsza problem. Otwórz obwód i pozwól jej ochłonąć.
- **Limit czasu (Timeout)** — dla każdego wywołania zewnętrznego. Wywołanie
  bez limitu czasu może zawisnąć na zawsze, blokując slot żądania.
- **FailureTracker** — gdy potrzebujesz zliczania błędów w oknie przesuwnym
  na potrzeby własnej logiki (np. dynamicznego ograniczania przepustowości
  na podstawie bieżącego odsetka błędów).

Te mechanizmy można ze sobą łączyć. Typowy wzorzec „wywołania wychodzącego”:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Limit czasu na samym zewnątrz — nawet ponowienia nie powinny wydłużać
  ostatecznego terminu.
- Wyłącznik obwodu jako kolejny — jeśli jest otwarty, następuje szybkie
  odrzucenie (bez ponowień).
- Ponawianie — ponowna próba przy błędach przejściowych.

Komponuj prymitywy bezpośrednio (jak w przykładzie poniżej). Zwróć uwagę,
że `ResilientHandle` **nie** jest zestawem retry+breaker+timeout — to
samonaprawialna pamięć podręczna dla pojedynczego zasobu zewnętrznego (klienta
Redis, procesu pomocniczego esbuild, kanału gRPC), która odtwarza instancję
przez `factory`, gdy wywołanie rzuci błąd krytyczny. Szczegóły API
znajdziesz w `utils/resilience.ts`.

## Minimalny przykład {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Czytaj dalej {#read-on}

- [Ponawianie](./retry.md) — strategie opóźnień (backoff), funkcja `retry()`,
  dekorator `@Retry`.
- [Wyłącznik obwodu](./circuit-breaker.md) — semantyka klasy `CircuitBreaker`.
- [Limity czasu](./timeout.md) — `withTimeout()`, sygnały przerwania.
