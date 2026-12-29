---
sidebar_position: 1
id: "ru/titan/resilience/overview"
slug: "/ru/docs/titan/resilience/overview"
title: "Отказоустойчивость"
description: "Защита от частичных сбоев — повторные попытки, автоматический выключатель, тайм-аут, задержка перед повтором."
locale: "ru"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Отказоустойчивость {#resilience}

Titan поставляет небольшой набор примитивов отказоустойчивости в
`@omnitron-dev/titan/utils`. Это **функции и классы**, а не
декораторы — они спроектированы так, чтобы объединяться в композицию внутри методов вашего сервиса на
границе вызова.

| Примитив       | Что делает                                          | Страница                              |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Вычисляет задержку между попытками | описана в разделе [Повторные попытки](./retry.md) |
| `retry()`       | Повторно выполняет неудавшуюся операцию | [Повторные попытки](./retry.md) |
| класс `CircuitBreaker` | Прекращает вызовы бэкенда после сбоев | [Автоматический выключатель](./circuit-breaker.md) |
| `withTimeout()` | Прерывает слишком долгий вызов (`raceWithDeadline` для гонки с дедлайном) | [Тайм-аут](./timeout.md) |
| `FailureTracker` | Конечный автомат серии последовательных сбоев для подавления спама в логах (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | исходный код: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Запланированная фоновая проверка состояния или работоспособности с ограниченным жизненным циклом | исходный код: `utils/periodic-probe.ts` |
| `ResilientHandle` | Самовосстанавливающийся кэшированный дескриптор нестабильного внешнего ресурса (автоматически пересоздаётся при фатальной ошибке) | исходный код: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` также экспортирует два декоратора методов: `@Retry`
для простых повторов с фиксированной задержкой и `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
для экспоненциальной задержки с классификатором ошибок. Для компонуемых цепочек из
повторных попыток, автоматического выключателя и тайм-аута используйте примитивы из `@omnitron-dev/titan/utils`.

## Когда какой примитив использовать {#when-you-need-each}

- **Повторные попытки** — для временных сбоев: сетевых ошибок, ответов 503,
  тайм-аутов. Для классификации используйте `isOperationalError(e)`.
- **Автоматический выключатель** — когда повторные вызовы сбоящей зависимости только
  усугубляют проблему. Разомкните цепь и дайте системе остыть.
- **Тайм-аут** — для любого внешнего вызова. Вызов без тайм-аута может
  зависнуть навсегда, удерживая слот обработки запроса.
- **`FailureTracker`** — когда повторяющаяся фоновая операция может многократно завершаться сбоем,
  и вам нужны структурированные переходы серии сбоев (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) для предотвращения спама в логах.

Эти примитивы можно комбинировать. Типичный шаблон «исходящего вызова»:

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

- Тайм-аут снаружи — даже повторные попытки не должны выходить за пределы общего дедлайна.
- Автоматический выключатель следующим — если цепь разомкнута, отказ должен происходить мгновенно (без повторов).
- Повторные попытки — повторяют операцию при временных сбоях.

Объединяйте примитивы напрямую (как в примере ниже). Обратите внимание,
что `ResilientHandle` — это **не** связка из retry + breaker + timeout:
это самовосстанавливающийся кэш для одного внешнего ресурса (клиента
Redis, sidecar-процесса esbuild, канала gRPC), который пересоздаёт
экземпляр через `factory`, когда вызов выбрасывает фатальную ошибку. См.
`utils/resilience.ts`, чтобы ознакомиться с его API.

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

- [Повторные попытки](./retry.md) — стратегии задержки, функция `retry()`,
  декоратор `@Retry`.
- [Автоматический выключатель](./circuit-breaker.md) — семантика класса
  `CircuitBreaker`.
- [Тайм-аут](./timeout.md) — `withTimeout()`, сигналы отмены.
