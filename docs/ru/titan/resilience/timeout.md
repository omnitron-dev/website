---
sidebar_position: 4
id: "ru/titan/resilience/timeout"
slug: "/ru/docs/titan/resilience/timeout"
title: "Таймаут"
description: "Ограниченные по времени вызовы — каждой внешней зависимости необходим дедлайн."
locale: "ru"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Таймаут {#timeout}

Каждый вызов внешней зависимости должен иметь таймаут. Вызов
без него может зависнуть навсегда, удерживая слот запроса, соединение
или рабочий поток.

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

`TimeoutOptions` имеет вид `{ timeout: number; errorMessage?: string }`
(см. `utils/resilience.ts`; используйте `createTimeoutError(operation, timeoutMs)`, чтобы
вручную создать соответствующую ошибку таймаута). При истечении времени `withTimeout` отклоняется с
`Error`, у которого `name` равно `'TimeoutError'` (проверяйте через `e instanceof Error && isTimeoutError(e)`).
Его внутренний таймер дедлайна очищается сразу же, как только
входной промис выполняется или отклоняется, поэтому быстрые вызовы не оставляют активных ожидающих таймеров.

Базовая операция **не** отменяется автоматически — см.
раздел «Отмена» ниже.

## `@Timeout` — декоратор {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` экспортирует перехватчик методов `Timeout`
(по умолчанию `ms: 5_000`, выбрасывающий класс `TimeoutError` из `@omnitron-dev/titan/decorators`
при истечении времени):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Оборачивает тело метода в таймаут. Как и `withTimeout`, не
отменяет базовую операцию.

## Отмена {#cancellation}

Таймаут, который не отменяет базовую операцию, лишь
*игнорирует* результат — операция продолжает выполняться, удерживая
ресурсы. Для кооперативной отмены передайте `AbortSignal`:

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

В библиотеках без поддержки отмены операция выполняется до
завершения в фоновом режиме. Ваш метод в любом случае возвращает ошибку таймаута.

## Выбор таймаута {#choosing-a-timeout}

Таймаут должен превышать максимальную ожидаемую штатную задержку
плюс запас:

| Операция                                   | Разумный диапазон |
| ------------------------------------------ | ----------------- |
| Обращение к кэшу                           | 100 мс            |
| Внутрикластерный RPC                       | 1–5 с             |
| Внешний HTTP API                           | 5–30 с            |
| Длительный запрос к вышестоящему сервису   | 60 с+             |

Слишком короткий → ложные срабатывания таймаута на штатных медленных путях.
Слишком длинный → исчерпание ресурсов при зависании зависимости.

Сначала измерьте; выберите таймаут на уровне p99.9 × 2.

## Каскадные таймауты {#cascading-timeouts}

Таймаут для цепочки вызовов (ваш сервис → A → B → C) равен *минимуму*
по всей цепочке. Если у внутреннего сервиса C таймаут 30 с, а у вашего сервиса
10 с, пользователь увидит ошибку через 10 с, но C продолжит выполняться
в фоновом режиме.

Паттерн: передавайте дедлайны вниз по цепочке. Делайте внутренние таймауты меньше
внешних с некоторым запасом.

## Обнаружение таймаутов {#detecting-timeouts}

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

- **Отсутствие таймаута на исходящих вызовах.** Самая распространённая ошибка в продакшене
  распределённых систем.
- **Одинаковый таймаут везде.** Таймаут 30 с для обращения к кэшу
  бессмыслен; таймаут 5 с для долгой загрузки файла не работает. Подбирайте его под
  конкретную операцию.
- **Таймаут без отмены.** Фреймворк возвращает управление, а
  операция продолжает выполняться. Ресурсы накапливаются. Используйте сигналы
  отмены.
- **Перехват `TimeoutError` и продолжение работы.** Операция, превысившая таймаут,
  всё ещё может завершиться в фоновом режиме. Перехват может привести к
  дублированию побочных эффектов при выполнении обоих путей.

→ Назад к [Обзору отказоустойчивости](./overview.md).
