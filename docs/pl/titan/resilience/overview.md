---
sidebar_position: 1
id: "pl/titan/resilience/overview"
slug: "/pl/docs/titan/resilience/overview"
title: "Odporność"
description: "Ochrona przed częściowymi awariami — ponawianie prób, wyłącznik automatyczny, limit czasu i opóźnienie wykładnicze."
locale: "pl"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Odporność {#resilience}

Titan dostarcza niewielki zestaw prymitywów odpornościowych w
`@omnitron-dev/titan/utils`. Są to **funkcje i klasy**, a nie
dekoratory — zaprojektowane tak, aby komponować je wewnątrz metod serwisowych
na granicy wywołania.

| Prymityw        | Do czego służy                                        | Strona                            |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Obliczanie opóźnienia między próbami                  | wspólna w [Ponawianie prób](./retry.md) |
| `retry()`       | Ponowne wykonanie operacji zakończonej błędem         | [Ponawianie prób](./retry.md)     |
| Klasa `CircuitBreaker` | Wstrzymanie wywołań backendu po serii błędów   | [Wyłącznik automatyczny](./circuit-breaker.md) |
| `withTimeout()` | Przerwanie wywołania trwającego zbyt długo (`raceWithDeadline` do wyścigów z terminem) | [Limit czasu](./timeout.md) |
| `FailureTracker` | Maszyna stanów dla serii kolejnych błędów ograniczająca spam w logach (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | źródło: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Zaplanowana sonda stanu / kondycji w tle z ograniczonym cyklem życia | źródło: `utils/periodic-probe.ts` |
| `ResilientHandle` | Samonaprawiający się buforowany uchwyt do niestabilnego zasobu zewnętrznego (automatyczne odtwarzanie po błędzie krytycznym) | źródło: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` eksportuje również dwa dekoratory metod: `@Retry`
do prostego ponawiania ze stałym opóźnieniem oraz `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
do wykładniczego opóźnienia (backoff) z klasyfikatorem błędów. Dla komponowalnych
łańcuchów ponawiania + wyłącznika automatycznego + limitu czasu użyj prymitywów
z `@omnitron-dev/titan/utils`.

## Kiedy używać poszczególnych mechanizmów {#when-you-need-each}

- **Ponawianie (Retry)** — dla błędów przejściowych: błędów sieciowych,
  kodów 503, przekroczeń limitu czasu. Użyj `isOperationalError(e)` do klasyfikacji.
- **Wyłącznik automatyczny (Circuit breaker)** — gdy ponawianie zawodzącej
  zależności pogarsza problem. Otwórz obwód i pozwól usłudze ostygnąć.
- **Limit czasu (Timeout)** — dla każdego wywołania zewnętrznego. Wywołanie
  bez limitu czasu może zawisnąć na zawsze, blokując slot żądania.
- **FailureTracker** — gdy cykliczna operacja w tle może wielokrotnie
  kończyć się błędem i potrzebujesz uporządkowanych przejść serii błędów
  (`first`, `continuing`, `persistent`, `suppress`, `recovery`), aby zapobiec
  spamowi w logach.

Mechanizmy te można komponować. Typowy wzorzec „wywołania wychodzącego”:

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

- Limit czasu na samym zewnątrz — nawet ponowne próby nie powinny wydłużać
  terminu wykonania.
- Wyłącznik automatyczny jako kolejny — jeśli jest otwarty, zawiedź szybko
  (bez ponownych prób).
- Ponawianie — ponowna próba przy błędach przejściowych.

Komponuj prymitywy bezpośrednio (tak jak w poniższym przykładzie). Zauważ,
że `ResilientHandle` **nie** jest zestawem ponawianie+wyłącznik+limit czasu —
jest to samonaprawiająca się pamięć podręczna dla pojedynczego zasobu zewnętrznego
(klienta Redis, procesu pomocniczego esbuild, kanału gRPC), która odtwarza
instancję poprzez `factory`, gdy wywołanie rzuci błąd krytyczny. Zobacz
`utils/resilience.ts`, aby poznać jego API.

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

- [Ponawianie prób](./retry.md) — strategie opóźnień (backoff), funkcja `retry()`,
  dekorator `@Retry`.
- [Wyłącznik automatyczny](./circuit-breaker.md) — semantyka klasy
  `CircuitBreaker`.
- [Limit czasu](./timeout.md) — `withTimeout()`, sygnały przerwania (abort signals).
