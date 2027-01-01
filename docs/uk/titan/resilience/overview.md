---
sidebar_position: 1
id: "uk/titan/resilience/overview"
slug: "/uk/docs/titan/resilience/overview"
title: "Відмовостійкість"
description: "Захист від часткових збоїв — повторні спроби, запобіжник, тайм-аут, затримка."
locale: "uk"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Відмовостійкість {#resilience}

Titan постачає невеликий набір примітивів відмовостійкості в
`@omnitron-dev/titan/utils`. Це **функції та класи**, а не
декоратори — вони створені для композиції всередині методів вашого сервісу
на межі виклику.

| Примітив        | Що він робить                                         | Сторінка                          |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Обчислює затримку між спробами                        | спільно в [Повторні спроби](./retry.md) |
| `retry()`       | Повторює невдалу операцію                             | [Повторні спроби](./retry.md)     |
| Клас `CircuitBreaker` | Припиняє виклики до бекенду після збоїв          | [Запобіжник](./circuit-breaker.md) |
| `withTimeout()` | Перериває виклик, що триває занадто довго | [Тайм-аут](./timeout.md) |
| `FailureTracker` | Скінченний автомат серій послідовних збоїв для приглушення спаму в логах (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | вихідний код: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Запланована фонова перевірка стану / працездатності з обмеженим життєвим циклом | вихідний код: `utils/periodic-probe.ts` |
| `ResilientHandle` | Самовідновлюваний кешований дескриптор для нестабільного зовнішнього ресурсу (автоматичне перестворення при фатальній помилці) | вихідний код: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` також експортує два декоратори методів: `@Retry`
для простих повторних спроб із фіксованою затримкою та `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
для експоненційної затримки з класифікатором помилок. Для композиційних ланцюжків
повторних спроб + запобіжника + тайм-ауту використовуйте примітиви з `@omnitron-dev/titan/utils`.

> **Інші експорти `@omnitron-dev/titan/utils`:** Окрім примітивів відмовостійкості,
> той самий підшлях експортує `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` та `fallbackLog`.

## Коли що використовувати {#when-you-need-each}

- **Retry (повторні спроби)** — для тимчасових збоїв: мережевих помилок, кодів 503,
  тайм-аутів. Використовуйте `isOperationalError(e)` для класифікації.
- **Circuit breaker (запобіжник)** — коли повторні спроби до проблемної залежності лише
  погіршують ситуацію. Розмикайте ланцюг і дайте сервісу відновитися.
- **Timeout (тайм-аут)** — для будь-якого зовнішнього виклику. Виклик без тайм-ауту може
  зависнути назавжди, забираючи із собою слот запиту.
- **FailureTracker** — коли періодична фонова операція може повторювано
  завершуватися з помилкою і вам потрібні структуровані переходи серій (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) для запобігання спаму в логах.

Вони поєднуються між собою. Типовий шаблон «вихідного виклику»:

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

- Тайм-аут ззовні — навіть повторні спроби не повинні подовжувати дедлайн.
- Далі запобіжник — якщо розімкнутий, завершувати з помилкою миттєво (без повторних спроб).
- Повторні спроби — повторювати при тимчасових збоях.

Складайте примітиви безпосередньо (як у прикладі нижче). Зверніть увагу,
що `ResilientHandle` **не** є зв'язкою повторних спроб, запобіжника й тайм-ауту —
це самовідновлюваний кеш для одного зовнішнього ресурсу (клієнта Redis,
сайдкар-процесу esbuild, каналу gRPC), який перестворює
екземпляр через `factory`, коли виклик викидає фатальну помилку. Дивіться
`utils/resilience.ts` для ознайомлення з його API.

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

- [Повторні спроби](./retry.md) — стратегії затримки (backoff), функція `retry()`,
  декоратор `@Retry`.
- [Запобіжник](./circuit-breaker.md) — семантика класу `CircuitBreaker`.
- [Тайм-аут](./timeout.md) — `withTimeout()`, сигнали скасування.
