---
sidebar_position: 1
id: "ru/titan/resilience/overview"
slug: "/ru/docs/titan/resilience/overview"
title: "Отказоустойчивость"
description: "Защита от частичных сбоев — повторные попытки, автоматический выключатель, тайм-аут и задержка."
locale: "ru"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Отказоустойчивость {#resilience}

Titan поставляет небольшой набор примитивов отказоустойчивости в `@omnitron-dev/titan/utils`. Это **функции и классы**, а не декораторы — они спроектированы так, чтобы их можно было компоновать внутри методов ваших сервисов на границе вызова.

| Примитив        | Что делает                                            | Страница                          |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Вычисление задержки между попытками                  | общий раздел в [Повторные попытки](./retry.md) |
| `retry()`       | Повторное выполнение сбойной операции                 | [Повторные попытки](./retry.md)   |
| Класс `CircuitBreaker` | Прекращение вызовов бэкенда после сбоев        | [Автоматический выключатель](./circuit-breaker.md) |
| `withTimeout()` | Прерывание вызова, который выполняется слишком долго  | [Тайм-аут](./timeout.md)          |
| `FailureTracker` | Подсчёт ошибок в скользящем окне                    | исходный код: `utils/failure-tracker.ts` |
| `ResilientHandle` | Самовосстанавливающийся кэшированный дескриптор для нестабильного внешнего ресурса (автоматическое пересоздание при фатальной ошибке) | исходный код: `utils/resilience.ts` |

Также в `@omnitron-dev/titan/decorators` есть декоратор `@Retry` для простого повтора метода с фиксированной задержкой — однако он намеренно минималистичен (без экспоненциальной задержки и классификатора). Для сложных сценариев отказоустойчивости используйте примитивы из `utils/`.

## Когда что использовать {#when-you-need-each}

- **Повторные попытки (Retry)** — для временных сбоев: сетевых ошибок, ответов 503 и тайм-аутов. Используйте `isOperationalError(e)` для классификации.
- **Автоматический выключатель (Circuit breaker)** — когда повторные вызовы сбойной зависимости только усугубляют проблему. Разомкните цепь и дайте зависимости время на восстановление.
- **Тайм-аут (Timeout)** — для любого внешнего вызова. Вызов без тайм-аута может зависнуть навсегда, удерживая слот обработки запроса.
- **`FailureTracker`** — когда вам нужен подсчёт ошибок в скользящем окне для собственной логики (например, динамического ограничения скорости на основе текущей частоты ошибок).

Эти примитивы хорошо компонуются. Типичный паттерн «исходящего вызова»:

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

- Тайм-аут снаружи — даже повторные попытки не должны продлевать общий дедлайн.
- Автоматический выключатель следующим — если цепь разомкнута, ошибка возвращается сразу (без повторных попыток).
- Повторные попытки — перезапуск операции при временных сбоях.

Компонуйте примитивы напрямую (как в примере ниже). Обратите внимание, что `ResilientHandle` **не** является комбинацией повторов, выключателя и тайм-аута — это самовосстанавливающийся кэш для одного внешнего ресурса (клиента Redis, сайдкара esbuild, канала gRPC), который пересоздаёт экземпляр через `factory`, когда вызов выбрасывает фатальную ошибку. Подробности его API смотрите в `utils/resilience.ts`.

## Минимальный пример {#the-minimal-example}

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

## Читайте далее {#read-on}

- [Повторные попытки](./retry.md) — стратегии задержки (backoff), функция `retry()`, декоратор `@Retry`.
- [Автоматический выключатель](./circuit-breaker.md) — семантика класса `CircuitBreaker`.
- [Тайм-аут](./timeout.md) — `withTimeout()`, сигналы отмены (`AbortSignal`).
