---
sidebar_position: 1
id: "uk/titan/resilience/overview"
slug: "/uk/docs/titan/resilience/overview"
title: "Відмовостійкість"
description: "Захист від часткових збоїв — повторні спроби, запобіжник, таймаут, затримка (backoff)."
locale: "uk"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Відмовостійкість {#resilience}

Titan постачає невеликий набір примітивів відмовостійкості у `@omnitron-dev/titan/utils`. Це **функції та класи**, а не декоратори — вони розроблені для композиції всередині методів ваших сервісів на межі виклику.

| Примітив | Що робить | Сторінка |
| -------- | --------- | -------- |
| `computeBackoff` | Обчислює затримку між спробами | разом у [Повторних спробах](./retry.md) |
| `retry()` | Повторно виконує невдалу операцію | [Повторні спроби](./retry.md) |
| Клас `CircuitBreaker` | Припиняє виклики бекенду після збоїв | [Запобіжник](./circuit-breaker.md) |
| `withTimeout()` | Перериває виклик, що триває надто довго (`raceWithDeadline` для перегонів із дедлайном) | [Таймаут](./timeout.md) |
| `FailureTracker` | Скінченний автомат серій послідовних збоїв для придушення спаму в логах (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | джерело: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Запланована фонова перевірка стану / працездатності з обмеженим життєвим циклом | джерело: `utils/periodic-probe.ts` |
| `ResilientHandle` | Самовідновлюваний кешований дескриптор нестабільного зовнішнього ресурсу (автоматичне перестворення при фатальній помилці) | джерело: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` також експортує два декоратори методів: `@Retry` для простих повторних спроб із фіксованою затримкою та `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` для експоненційної затримки з класифікатором помилок. Для композиційних ланцюжків із повторних спроб, запобіжника та таймауту використовуйте примітиви з `@omnitron-dev/titan/utils`.

## Коли що використовувати {#when-you-need-each}

- **Повторна спроба (Retry)** — для тимчасових збоїв: мережевих помилок, відповідей 503, таймаутів. Для класифікації використовуйте `isOperationalError(e)`.
- **Запобіжник (Circuit breaker)** — коли повторні спроби виклику несправної залежності лише погіршують ситуацію. Розмикає ланцюг і дає системі охолонути.
- **Таймаут (Timeout)** — для будь-якого зовнішнього виклику. Виклик без таймауту може зависнути назавжди, зайнявши слот запиту.
- **FailureTracker** — коли регулярна фонова операція може багаторазово завершуватися збоєм і вам потрібні структуровані переходи серій (`first`, `continuing`, `persistent`, `suppress`, `recovery`) для запобігання спаму в логах.

Їх можна поєднувати. Типовий патерн «вихідного виклику»:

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

- Таймаут ззовні — навіть повторні спроби не повинні подовжувати дедлайн.
- Запобіжник далі — якщо розімкнений, миттєвий збій (без повторних спроб).
- Повторна спроба — повторне виконання при тимчасових збоях.

Компонуйте примітиви безпосередньо (як у прикладі нижче). Зауважте, що `ResilientHandle` — це **не** зв'язка retry+breaker+timeout, а самовідновлюваний кеш для одного зовнішнього ресурсу (клієнт Redis, sidecar esbuild, канал gRPC), який перестворює екземпляр через `factory`, коли виклик викидає фатальну помилку. Його API дивіться у `utils/resilience.ts`.

## Мінімальний приклад {#the-minimal-example}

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

## Читайте далі {#read-on}

- [Повторні спроби](./retry.md) — стратегії затримки, функція `retry()`, декоратор `@Retry`.
- [Запобіжник](./circuit-breaker.md) — семантика класу `CircuitBreaker`.
- [Таймаут](./timeout.md) — `withTimeout()`, сигнали переривання (abort signals).
