---
sidebar_position: 4
id: "ru/titan/resilience/timeout"
slug: "/ru/docs/titan/resilience/timeout"
title: "Тайм-аут"
description: "Ограниченные по времени вызовы — каждой внешней зависимости нужен предельный срок."
locale: "ru"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Тайм-аут {#timeout}

Каждый вызов внешней зависимости должен иметь тайм-аут. Вызов без него
может зависнуть навсегда, удерживая слот запроса, соединение или
рабочий поток.

## `withTimeout()` — функция {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` имеет тип `{ timeout: number; errorMessage?: string }`
(см. `utils/resilience.ts`; используйте `createTimeoutError(message)`, чтобы
создать соответствующую ошибку тайм-аута вручную). При истечении времени
`withTimeout` отклоняется с `Error`, у которого `name` равен `'TimeoutError'`
(проверяйте `e instanceof Error && isTimeoutError(e)`). Внутренний таймер
предельного срока очищается сразу же, как только входной промис разрешается
или отклоняется, поэтому быстрые вызовы не оставляют активных незавершённых
таймеров.

Базовая операция **не** отменяется автоматически — см. раздел «Отмена»
ниже.

## `@Timeout` — декоратор {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` экспортирует перехватчик метода `Timeout`
(по умолчанию `ms: 5_000`, выбрасывающий класс `TimeoutError` из
`@omnitron-dev/titan/decorators` по истечении времени):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Оборачивает тело метода в тайм-аут. Как и `withTimeout`, не отменяет
базовую операцию.

## Отмена {#cancellation}

Тайм-аут, который не отменяет базовую операцию, лишь *игнорирует*
результат — операция продолжает выполняться, удерживая ресурсы. Для
кооперативной отмены передайте `AbortSignal`:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

Для библиотек без поддержки отмены операция выполняется до завершения
в фоновом режиме. Ваш метод всё равно возвращает ошибку тайм-аута.

## Выбор тайм-аута {#choosing-a-timeout}

Тайм-аут должен превышать худшую ожидаемую штатную задержку с некоторым
запасом:

| Операция                                   | Разумный диапазон |
| ------------------------------------------ | ----------------- |
| Поиск в кэше                               | 100 мс            |
| Внутрикластерный RPC                       | 1–5 с             |
| Внешний HTTP API                           | 5–30 с            |
| Длительный апстрим                         | 60 с+             |

Слишком короткий → ложные тайм-ауты на штатных медленных путях.
Слишком длинный → исчерпание ресурсов при зависании зависимости.

Сначала измерьте; выбирайте тайм-аут на уровне p99.9 × 2.

## Каскадные тайм-ауты {#cascading-timeouts}

Тайм-аут в цепочке вызовов (ваш сервис → A → B → C) равен *минимуму*
по всей цепочке. Если у внутреннего сервиса C тайм-аут 30 с, а у вашего
сервиса — 10 с, пользователь увидит ошибку через 10 с, а C продолжит
выполняться у вас в фоне.

Паттерн: передавайте дедлайны вниз по цепочке. Делайте внутренние
тайм-ауты короче внешних с некоторым запасом.

## Обнаружение тайм-аутов {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Антипаттерны {#anti-patterns}

- **Отсутствие тайм-аута для исходящих вызовов.** Самая частая ошибка
  в продакшене распределённых систем.
- **Одинаковый тайм-аут везде.** Тайм-аут в 30 с для поиска в кэше
  бессмысленен; тайм-аут в 5 с для длительной загрузки сломан. Подбирайте
  значение под конкретную операцию.
- **Тайм-аут без отмены.** Фреймворк возвращает управление, а операция
  продолжает выполняться. Ресурсы накапливаются. Используйте сигналы
  отмены.
- **Перехват `TimeoutError` и продолжение работы.** Операция, превысившая
  тайм-аут, всё ещё может завершиться в фоне. Перехват ошибки может
  привести к дублированию побочных эффектов при выполнении обоих путей.

→ Назад к [Обзору отказоустойчивости](./overview.md).
