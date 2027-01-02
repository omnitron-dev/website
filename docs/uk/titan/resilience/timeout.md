---
sidebar_position: 4
id: "uk/titan/resilience/timeout"
slug: "/uk/docs/titan/resilience/timeout"
title: "Таймаут"
description: "Обмежені в часі виклики — кожна зовнішня залежність потребує дедлайну."
locale: "uk"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Таймаут {#timeout}

Кожен виклик до зовнішньої залежності повинен мати таймаут. Виклик без
нього може зависнути назавжди, утримуючи слот запиту, з'єднання або
робочий потік.

## `withTimeout()` — функція {#withtimeout--the-function}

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

`TimeoutOptions` має вигляд `{ timeout: number; errorMessage?: string }`
(див. `utils/resilience.ts`; використовуйте `createTimeoutError(operation, timeoutMs)`,
щоб створити відповідну помилку таймауту вручну). У разі таймауту `withTimeout` відхиляється
з `Error`, у якого `name` дорівнює `'TimeoutError'` (перевіряйте через
`e instanceof Error && isTimeoutError(e)`). Його внутрішній таймер дедлайну
очищається негайно, щойно вхідний проміс виконується або відхиляється, тому
швидкі виклики не залишають активних незавершених таймерів.

Базова операція **не** скасовується автоматично — див. розділ «Скасування»
нижче.

## `@Timeout` — декоратор {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` експортує перехоплювач методу `Timeout`
(за замовчуванням `ms: 5_000`, який у разі спливання часу викидає клас
`TimeoutError` з `@omnitron-dev/titan/decorators`):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Обгортає тіло методу в таймаут. Як і `withTimeout`, не скасовує базову
операцію.

## Скасування {#cancellation}

Таймаут, який не скасовує базову операцію, лише *ігнорує* результат —
операція продовжує виконуватися, утримуючи ресурси. Для кооперативного
скасування передайте `AbortSignal`:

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

Для бібліотек без підтримки переривання операція виконується до
завершення у фоновому режимі. Ваш метод усе одно поверне помилку таймауту.

## Вибір таймауту {#choosing-a-timeout}

Таймаут має бути більшим за найгіршу очікувану легітимну затримку
плюс певний запас:

| Операція                                   | Розумний діапазон |
| ------------------------------------------ | ----------------- |
| Пошук у кеші                               | 100 мс            |
| Внутрішньокластерний RPC                   | 1–5 с             |
| Зовнішній HTTP API                         | 5–30 с            |
| Тривалий запит до upstream                 | 60 с+             |

Занадто короткий → хибні таймаути на легітимних повільних шляхах.
Занадто довгий → вичерпання ресурсів, коли залежність зависає.

Спочатку виміряйте; обирайте таймаут на рівні p99.9 × 2.

## Каскадні таймаути {#cascading-timeouts}

Таймаут для ланцюжка (ваш сервіс → A → B → C) — це *мінімум* уздовж
усього ланцюжка. Якщо внутрішній C має таймаут 30 с, а ваш сервіс —
10 с, користувач бачить 10 с, а ви бачите, що C усе ще виконується
у фоновому режимі.

Патерн: передавайте дедлайни вниз. Робіть внутрішні таймаути коротшими
за зовнішні з певним запасом.

## Виявлення таймаутів {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Антипатерни {#anti-patterns}

- **Відсутність таймауту для вихідних викликів.** Найпоширеніша помилка
  в продакшені розподілених систем.
- **Однаковий таймаут усюди.** Таймаут у 30 с для пошуку в кеші
  безглуздий; таймаут у 5 с для тривалого завантаження зламаний. Підбирайте
  значення відповідно до операції.
- **Таймаут без скасування.** Фреймворк повертає керування; операція
  продовжує виконуватися. Ресурси накопичуються. Використовуйте сигнали
  переривання.
- **Перехоплення `TimeoutError` і продовження роботи.** Операція, час якої
  вийшов, може все одно завершитися у фоновому режимі. Перехоплення може
  спричинити дублювання побічних ефектів, коли виконуються обидва шляхи.

→ Назад до [Огляду відмовостійкості](./overview.md).
