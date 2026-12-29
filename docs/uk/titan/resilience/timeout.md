---
sidebar_position: 4
id: "uk/titan/resilience/timeout"
slug: "/uk/docs/titan/resilience/timeout"
title: "Таймаут"
description: "Обмежені за часом виклики — кожна зовнішня залежність потребує граничного строку."
locale: "uk"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Таймаут {#timeout}

Кожен виклик зовнішньої залежності повинен мати таймаут. Виклик без нього може зависнути назавжди, утримуючи слот запиту, з'єднання або робочий потік.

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
(див. `utils/resilience.ts`; використовуйте `createTimeoutError(message)`, щоб створити
відповідну помилку таймаута вручну). У разі вичерпання часу `withTimeout` відхиляється з
помилкою `Error`, властивість `name` якої дорівнює `'TimeoutError'` (перевіряйте `e instanceof Error && isTimeoutError(e)`).
Її внутрішній таймер граничного строку очищується одразу після того, як
вхідний проміс виконується або відхиляється, тому швидкі виклики не залишають активних таймерів.

Операція, що лежить в основі, **не** скасовується автоматично — див.
«Скасування» нижче.

## `@Timeout` — декоратор {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` експортує перехоплювач методу `Timeout`
(за замовчуванням `ms: 5_000`, який після завершення часу викидає клас `TimeoutError` з `@omnitron-dev/titan/decorators`):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Обгортає тіло методу в таймаут. Як і `withTimeout`, не
скасовує операцію, що лежить в основі.

## Скасування {#cancellation}

Таймаут, який не скасовує базову операцію, лише
*ігнорує* результат — операція продовжує виконуватися, утримуючи
ресурси. Для кооперативного скасування передайте `AbortSignal`:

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
завершення у фоновому режимі. Ваш метод усе одно поверне помилку таймаута.

## Вибір таймаута {#choosing-a-timeout}

Таймаут має бути більшим за найгіршу очікувану легітимну затримку
плюс запас:

| Операція                                   | Розумний діапазон |
| ------------------------------------------ | ----------------- |
| Пошук у кеші                               | 100 мс            |
| Внутрішньокластерний RPC                   | 1–5 с             |
| Зовнішній HTTP API                         | 5–30 с            |
| Тривалий upstream-запит                    | 60 с+             |

Занадто короткий → хибні таймаути на легітимних повільних шляхах.
Занадто довгий → вичерпання ресурсів, коли залежність зависає.

Спочатку виміряйте показники; обирайте таймаут на рівні p99.9 × 2.

## Каскадні таймаути {#cascading-timeouts}

Таймаут у ланцюжку (ваш сервіс → A → B → C) дорівнює *мінімуму*
вздовж усього ланцюжка. Якщо внутрішній сервіс C має таймаут 30 с, а ваш сервіс
має таймаут 10 с, користувач побачить помилку через 10 с, а C продовжить виконуватися
у фоновому режимі.

Патерн: передавайте граничні строки вниз по ланцюжку. Робіть внутрішні таймаути коротшими за
зовнішні з певним запасом.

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

- **Відсутність таймаута для вихідних викликів.** Найпоширеніша помилка в продакшені
  у розподілених системах.
- **Однаковий таймаут усюди.** Таймаут у 30 с для пошуку в кеші
  безглуздий; таймаут у 5 с для тривалого завантаження файлів призведе до збоїв. Підбирайте час під
  конкретну операцію.
- **Таймаут без скасування.** Фреймворк повертає керування, а
  операція продовжує працювати. Ресурси накопичуються. Використовуйте сигнали
  переривання (`AbortSignal`).
- **Перехоплення `TimeoutError` і продовження роботи.** Операція, час очікування якої минув,
  усе ще може завершитися у фоновому режимі. Перехоплення може спричинити
  дублювання побічних ефектів, коли виконуються обидва шляхи.

→ Повернутися до [огляду відмовостійкості](./overview.md).
