---
sidebar_position: 4
id: "ru/titan/resilience/timeout"
slug: "/ru/docs/titan/resilience/timeout"
title: "Таймаут"
description: "Ограниченные по времени вызовы — каждой внешней зависимости нужен предельный срок выполнения."
locale: "ru"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Таймаут {#timeout}

Каждый вызов внешней зависимости должен иметь таймаут. Вызов без
таймаута может зависнуть навсегда, удерживая слот запроса, соединение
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

Тип `TimeoutOptions` имеет вид `{ timeout: number; errorMessage?: string }`
(см. `utils/resilience.ts`). При истечении таймаута `withTimeout` отклоняет
промис с объектом `Error`, у которого поле `name` равно `'TimeoutError'`
(для проверки используйте `isTimeoutError(e)`).

Базовая операция при этом **не** отменяется автоматически — подробнее
см. раздел «Отмена» ниже.

## `@Timeout` — декоратор {#timeout--the-decorator}

Пакет `@omnitron-dev/titan/decorators` экспортирует перехватчик методов
`Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Оборачивает тело метода в таймаут. Как и `withTimeout`, он не отменяет
базовую операцию.

## Отмена {#cancellation}

Таймаут, который не отменяет базовую операцию, просто *игнорирует*
её результат — сама операция продолжает выполняться и удерживать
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

В библиотеках без поддержки отмены операция выполняется до завершения
в фоновом режиме. Тем не менее ваш метод в любом случае возвращает
ошибку таймаута.

## Выбор значения таймаута {#choosing-a-timeout}

Таймаут должен превышать максимальную ожидаемую штатную задержку
с некоторым запасом:

| Операция                                   | Разумный диапазон |
| ------------------------------------------ | ----------------- |
| Поиск в кэше                               | 100 мс            |
| Внутрикластерный RPC                       | 1–5 с             |
| Внешний HTTP API                           | 5–30 с            |
| Длительный запрос к upstream               | 60 с+             |

Слишком короткий → ложные срабатывания таймаута на штатных медленных путях выполнения.
Слишком длинный → исчерпание ресурсов при зависании зависимости.

Сначала измерьте показатели; выбирайте таймаут на уровне p99.9 × 2.

## Каскадные таймауты {#cascading-timeouts}

Таймаут для цепочки вызовов (ваш сервис → A → B → C) определяется
*минимальным* значением во всей цепочке. Если у внутреннего сервиса C
таймаут составляет 30 с, а у вашего сервиса — 10 с, пользователь увидит
ошибку через 10 с, а C всё ещё будет выполняться в фоне.

Рекомендуемый паттерн: передавайте предельные сроки (deadlines) вниз
по цепочке. Делайте внутренние таймауты короче внешних с некоторым запасом.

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

- **Отсутствие таймаута для исходящих вызовов.** Самая частая ошибка
  в продакшене распределённых систем.
- **Одинаковый таймаут везде.** Таймаут в 30 с для поиска в кэше
  бессмыслен, а таймаут в 5 с для долгой загрузки файла приведёт
  к сбоям. Подбирайте значение под конкретную операцию.
- **Таймаут без отмены.** Фреймворк возвращает управление, а операция
  продолжает выполняться, и ресурсы продолжают накапливаться.
  Используйте сигналы отмены.
- **Перехват `TimeoutError` с продолжением работы.** Операция,
  завершившаяся по таймауту, всё ещё может выполниться в фоне.
  Перехват ошибки способен привести к дублированию побочных эффектов
  при выполнении обеих веток логики.

→ Назад к [Обзору отказоустойчивости](./overview.md).
