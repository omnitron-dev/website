---
sidebar_position: 1
id: "ru/titan/resilience/overview"
slug: "/ru/docs/titan/resilience/overview"
title: "Отказоустойчивость"
description: "Защита от частичных сбоев — повторные попытки, предохранитель, таймаут и задержка между попытками."
locale: "ru"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Отказоустойчивость {#resilience}

Titan поставляется с небольшим набором примитивов отказоустойчивости в
`@omnitron-dev/titan/utils`. Это **функции и классы**, а не
декораторы — они спроектированы для композиции внутри методов вашего сервиса
на границе вызова.

| Примитив | Что делает | Страница |
| -------- | ---------- | -------- |
| `computeBackoff` | Вычисляет задержку между попытками | описана в разделе [Повторные попытки](./retry.md) |
| `retry()` | Повторно выполняет завершившуюся сбоем операцию | [Повторные попытки](./retry.md) |
| Класс `CircuitBreaker` | Прекращает вызовы бэкенда после серии сбоев | [Предохранитель](./circuit-breaker.md) |
| `withTimeout()` | Прерывает вызов, который выполняется слишком долго | [Таймаут](./timeout.md) |
| `FailureTracker` | Конечный автомат для отслеживания серий последовательных сбоев и подавления спама в логах (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | исходный код: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Запланированная фоновая проверка состояния или работоспособности с ограниченным жизненным циклом | исходный код: `utils/periodic-probe.ts` |
| `ResilientHandle` | Самовосстанавливающийся кэшируемый дескриптор для нестабильного внешнего ресурса (автоматическое пересоздание при фатальной ошибке) | исходный код: `utils/resilience.ts` |

Пакет `@omnitron-dev/titan/decorators` также экспортирует два декоратора методов: `@Retry`
для простых повторных попыток с фиксированной задержкой и `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
для экспоненциальной задержки с классификатором ошибок. Для композируемых цепочек из повторных попыток,
предохранителя и таймаута используйте примитивы из `@omnitron-dev/titan/utils`.

> **Другие экспорты `@omnitron-dev/titan/utils`:** Помимо примитивов отказоустойчивости,
> этот же подпуть экспортирует `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` и `fallbackLog`.

## Когда и что использовать {#when-you-need-each}

- **Повторные попытки (Retry)** — для временных сбоев: сетевых ошибок, ответов 503,
  таймаутов. Для классификации используйте `isOperationalError(e)`.
- **Предохранитель (Circuit breaker)** — когда повторные попытки обращения к сбойной зависимости
  лишь усугубляют проблему. Разомкните цепь и дайте ей время на восстановление.
- **Таймаут (Timeout)** — для любого внешнего вызова. Вызов без таймаута может
  зависнуть навсегда, удерживая слот запроса.
- **FailureTracker** — когда повторяющаяся фоновая операция может многократно завершаться сбоем,
  и вам нужны структурированные переходы состояний серии сбоев (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) для предотвращения спама в логах.

Эти примитивы можно комбинировать. Типичный паттерн «исходящего вызова»:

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

- Таймаут на внешнем уровне — даже повторные попытки не должны продлевать общий дедлайн.
- Предохранитель следующим — если цепь разомкнута, ошибка возвращается немедленно (без повторных попыток).
- Повторные попытки — перезапуск операции при временных сбоях.

Комбинируйте примитивы напрямую (как показано в примере ниже). Обратите внимание,
что `ResilientHandle` — это **не** готовая связка из повторных попыток, предохранителя и таймаута,
а самовосстанавливающийся кэш для одного внешнего ресурса (клиента Redis,
sidecar-процесса esbuild, канала gRPC), который пересоздаёт
экземпляр через `factory`, когда вызов выбрасывает фатальную ошибку. Подробнее о его API смотрите в
`utils/resilience.ts`.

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

- [Повторные попытки](./retry.md) — стратегии задержек (backoff), функция `retry()`,
  декоратор `@Retry`.
- [Предохранитель](./circuit-breaker.md) — семантика класса `CircuitBreaker`.
- [Таймаут](./timeout.md) — `withTimeout()`, сигналы отмены.
