---
sidebar_position: 1
id: "uk/titan/resilience/overview"
slug: "/uk/docs/titan/resilience/overview"
title: "Відмовостійкість"
description: "Захист від часткових збоїв — повторні спроби, автоматичний вимикач, таймаут, затримка (backoff)."
locale: "uk"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Відмовостійкість {#resilience}

Titan постачає невеликий набір примітивів відмовостійкості в `@omnitron-dev/titan/utils`. Це **функції та класи**, а не декоратори — їх спроєктовано для композиції всередині методів ваших сервісів на межі викликів.

| Примітив              | Призначення                                                                                                                            | Сторінка                                        |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `computeBackoff`      | Обчислення затримки між спробами                                                                                                       | спільно в [Повторні спроби](./retry.md)         |
| `retry()`             | Повторне виконання невдалої операції                                                                                                   | [Повторні спроби](./retry.md)                   |
| Клас `CircuitBreaker` | Припинення викликів бекенду після серії помилок                                                                                        | [Автоматичний вимикач](./circuit-breaker.md)    |
| `withTimeout()`       | Переривання виклику, що триває занадто довго                                                                                           | [Таймаут](./timeout.md)                         |
| `FailureTracker`      | Підрахунок помилок у ковзному вікні                                                                                                    | джерело: `utils/failure-tracker.ts`             |
| `ResilientHandle`     | Самовідновлюваний кешований дескриптор для нестабільного зовнішнього ресурсу (автоматичне перестворення при фатальній помилці)         | джерело: `utils/resilience.ts`                  |

У `@omnitron-dev/titan/decorators` також є декоратор `@Retry` для простих повторних спроб із фіксованою затримкою на методі — однак він навмисно мінімалістичний (без експоненційної затримки та без класифікатора). Для складнішої логіки відмовостійкості використовуйте примітиви з `utils/`.

## Коли який інструмент потрібен {#when-you-need-each}

- **Повторні спроби (Retry)** — для тимчасових збоїв: мережевих помилок, кодів 503, таймаутів. Використовуйте `isOperationalError(e)` для класифікації.
- **Автоматичний вимикач (Circuit breaker)** — коли повторні виклики несправної залежності лише погіршують ситуацію. Розімкніть ланцюг і дайте їй охолонути.
- **Таймаут (Timeout)** — для будь-якого зовнішнього виклику. Виклик без таймауту може зависнути назавжди, утримуючи слот запиту.
- **FailureTracker** — коли потрібен підрахунок помилок у ковзному вікні для власної логіки (наприклад, динамічного обмеження швидкості на основі нещодавньої частоти помилок).

Ці примітиви комбінуються. Типовий патерн «вихідного виклику»:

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
- Далі автоматичний вимикач — якщо розімкнений, миттєва відмова (без повторних спроб).
- Повторні спроби — перезапуск при тимчасових збоях.

Комбінуйте примітиви безпосередньо (як у прикладі нижче). Зверніть увагу, що `ResilientHandle` **не** є обгорткою «retry + вимикач + таймаут» — це самовідновлюваний кеш для одного зовнішнього ресурсу (клієнта Redis, сайдкара esbuild, каналу gRPC), який перестворює екземпляр через `factory`, коли виклик викидає фатальну помилку. Його API дивіться в `utils/resilience.ts`.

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

- [Повторні спроби](./retry.md) — стратегії затримки (backoff), функція `retry()`, декоратор `@Retry`.
- [Автоматичний вимикач](./circuit-breaker.md) — семантика класу `CircuitBreaker`.
- [Таймаут](./timeout.md) — `withTimeout()`, сигнали скасування (abort signals).
