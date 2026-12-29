---
sidebar_position: 4
id: "ru/titan/resilience/timeout"
slug: "/ru/docs/titan/resilience/timeout"
title: "Таймаут"
description: "Ограниченные по времени вызовы — каждой внешней зависимости нужен дедлайн."
locale: "ru"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Таймаут {#timeout}

У каждого вызова внешней зависимости должен быть таймаут. Вызов без таймаута может зависнуть навсегда, удерживая слот запроса, соединение или поток воркера.

## Функция `withTimeout()` {#withtimeout--the-function}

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

`TimeoutOptions` имеет тип `{ timeout: number; errorMessage?: string }` (см. `utils/resilience.ts`). При истечении таймаута `withTimeout` отклоняется с ошибкой `Error`, у которой `name` равен `'TimeoutError'` (для проверки используйте `isTimeoutError(e)`). Внутренний таймер дедлайна очищается сразу же, как только исходный промис разрешается или отклоняется, поэтому быстрые вызовы не оставляют активных ожидающих таймеров.

Базовая операция **не** отменяется автоматически — подробнее см. в разделе «Отмена операции» ниже.

## Декоратор `@Timeout` {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` экспортирует перехватчик методов `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Оборачивает тело метода в таймаут. Как и `withTimeout`, не отменяет базовую операцию.

## Отмена операции {#cancellation}

Таймаут, который не отменяет базовую операцию, лишь *игнорирует* результат — операция продолжает выполняться и удерживать ресурсы. Для кооперативной отмены передайте `AbortSignal`:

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

В библиотеках без поддержки отмены операция продолжит выполняться в фоне до завершения. Ваш метод в любом случае вернёт ошибку таймаута.

## Выбор значения таймаута {#choosing-a-timeout}

Таймаут должен превышать максимальную ожидаемую штатную задержку с некоторым запасом:

| Операция                  | Разумный диапазон |
| ------------------------- | ----------------- |
| Обращение к кэшу          | 100 мс            |
| Внутрикластерный RPC      | 1–5 с             |
| Внешний HTTP API          | 5–30 с            |
| Длительный апстрим-запрос | 60 с+             |

Слишком короткий → ложные таймауты на штатных медленных путях.
Слишком длинный → исчерпание ресурсов при зависании зависимости.

Сначала проведите замеры; выберите таймаут на уровне p99.9 × 2.

## Каскадные таймауты {#cascading-timeouts}

Таймаут в цепочке вызовов (ваш сервис → A → B → C) равен *минимуму* по всей цепочке. Если у внутреннего сервиса C таймаут 30 с, а у вашего сервиса — 10 с, пользователь получит ошибку через 10 с, а C продолжит выполняться в фоне.

Паттерн: передавайте дедлайны вниз по цепочке. Делайте внутренние таймауты короче внешних с определённым запасом.

## Обнаружение таймаутов {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Антипаттерны {#anti-patterns}

- **Отсутствие таймаута для исходящих вызовов.** Самая частая ошибка в продакшене распределённых систем.
- **Одинаковый таймаут везде.** Таймаут в 30 с для обращения к кэшу бессмыслен; таймаут в 5 с для долгой загрузки файла не работает. Подбирайте значение под конкретную операцию.
- **Таймаут без отмены.** Фреймворк возвращает управление, но операция продолжает выполняться. Ресурсы накапливаются. Используйте сигналы отмены.
- **Перехват `TimeoutError` с продолжением работы.** Операция, завершившаяся по таймауту, всё ещё может выполниться в фоне. Перехват способен привести к дублированию побочных эффектов при выполнении обеих веток.

→ Назад к [обзору отказоустойчивости](./overview.md).
