---
sidebar_position: 1
id: "pl/titan/resilience/overview"
slug: "/pl/docs/titan/resilience/overview"
title: "Odporność na awarie"
description: "Ochrona przed częściowymi awariami — ponawianie prób, wyłącznik obwodu (circuit breaker), limit czasu (timeout), narastające opóźnienie (backoff)."
locale: "pl"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Odporność na awarie {#resilience}

Titan dostarcza niewielki zestaw prymitywów odporności na awarie w pakiecie
`@omnitron-dev/titan/utils`. Są to **funkcje i klasy**, a nie
dekoratory — zaprojektowane do komponowania wewnątrz metod serwisów na
granicy wywołania.

| Prymityw | Działanie | Strona |
| -------- | --------- | ------ |
| `computeBackoff` | Oblicza opóźnienie między kolejnymi próbami | współdzielone w [Ponawianie prób](./retry.md) |
| `retry()` | Ponawia nieudaną operację | [Ponawianie prób](./retry.md) |
| klasa `CircuitBreaker` | Przerywa wywoływanie backendu po serii błędów | [Wyłącznik obwodu](./circuit-breaker.md) |
| `withTimeout()` | Przerywa wywołanie, które trwa zbyt długo | [Limit czasu](./timeout.md) |
| `FailureTracker` | Maszyna stanów dla serii kolejnych błędów zapobiegająca spamowaniu logów (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | źródło: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Zaplanowana sonda stanu / kondycji w tle o ograniczonym cyklu życia | źródło: `utils/periodic-probe.ts` |
| `ResilientHandle` | Samonaprawiający się buforowany uchwyt do niestabilnego zasobu zewnętrznego (automatyczne odtworzenie po błędzie krytycznym) | źródło: `utils/resilience.ts` |

Pakiet `@omnitron-dev/titan/decorators` eksportuje również dwa dekoratory metod: `@Retry`
do prostego ponawiania ze stałym opóźnieniem oraz `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
do wykładniczego narastania opóźnień (exponential backoff) z klasyfikatorem błędów. Aby tworzyć komponowalne łańcuchy
ponawiania + wyłącznika obwodu + limitu czasu, użyj prymitywów z `@omnitron-dev/titan/utils`.

> **Pozostałe eksporty `@omnitron-dev/titan/utils`:** Poza prymitywami odporności na awarie
> ta sama ścieżka podrzędna eksportuje również `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` oraz `fallbackLog`.

## Kiedy którego użyć {#when-you-need-each}

- **Ponawianie prób (Retry)** — przy awariach przejściowych: błędach sieci, odpowiedziach 503,
  przekroczeniach limitu czasu. Do klasyfikacji użyj `isOperationalError(e)`.
- **Wyłącznik obwodu (Circuit breaker)** — gdy ponawianie wywołań zawodzącej zależności
  pogarsza problem. Otwórz obwód i daj mu czas na ostygnięcie.
- **Limit czasu (Timeout)** — dla każdego wywołania zewnętrznego. Wywołanie bez limitu czasu może
  zawisnąć w nieskończoność, blokując slot żądania.
- **FailureTracker** — gdy cykliczna operacja w tle może wielokrotnie zawodzić
  i potrzebujesz ustrukturyzowanych przejść serii błędów (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`), aby zapobiec spamowaniu logów.

Prymitywy te można ze sobą komponować. Typowy wzorzec „wywołania wychodzącego”:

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

- Limit czasu na zewnątrz — nawet ponowne próby nie powinny wydłużać całkowitego terminu realizacji.
- Następnie wyłącznik obwodu — jeśli jest otwarty, kończy się szybkim błędem (bez ponawiania prób).
- Ponawianie prób — ponawia wykonanie przy przejściowych awariach.

Komponuj prymitywy bezpośrednio (tak jak w poniższym przykładzie). Zauważ,
że `ResilientHandle` **nie** jest gotowym pakietem łączącym retry, wyłącznik obwodu i limit czasu —
to samonaprawiająca się pamięć podręczna dla pojedynczego zasobu zewnętrznego (klienta Redis,
procesu pomocniczego esbuild, kanału gRPC), która odtwarza
instancję za pomocą funkcji `factory`, gdy wywołanie rzuci błąd krytyczny. Zobacz
`utils/resilience.ts`, aby zapoznać się z jego API.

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

- [Ponawianie prób](./retry.md) — strategie narastania opóźnień (backoff), funkcja `retry()`,
  dekorator `@Retry`.
- [Wyłącznik obwodu](./circuit-breaker.md) — semantyka klasy `CircuitBreaker`.
- [Limit czasu](./timeout.md) — funkcja `withTimeout()`, sygnały przerwania.
