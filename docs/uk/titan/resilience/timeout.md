---
sidebar_position: 4
id: "uk/titan/resilience/timeout"
slug: "/uk/docs/titan/resilience/timeout"
title: "Тайм-аут"
description: "Обмежені за часом виклики — кожна зовнішня залежність потребує дедлайну."
locale: "uk"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Тайм-аут {#timeout}

Кожен виклик до зовнішньої залежності повинен мати тайм-аут. Виклик
без нього може зависнути назавжди, утримуючи слот запиту, з’єднання
чи потік обробника.

## Функція `withTimeout()` {#withtimeout--the-function}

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
(див. `utils/resilience.ts`). Після вичерпання часу `withTimeout`
відхиляє проміс із помилкою `Error`, чиє поле `name` дорівнює
`'TimeoutError'` (використовуйте `isTimeoutError(e)` для перевірки).
Її внутрішній таймер дедлайну очищується негайно, щойно вхідний проміс
завершується успішно або з помилкою, тому швидкі виклики не залишають
активних таймерів.

Базова операція **не** скасовується автоматично — дивіться
розділ «Скасування» нижче.

## Декоратор `@Timeout` {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` експортує перехоплювач методу
`Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Обгортає тіло методу в тайм-аут. Як і `withTimeout`, не скасовує
базову операцію.

## Скасування {#cancellation}

Тайм-аут, який не скасовує базову операцію, лише *ігнорує* результат —
операція продовжує виконуватися й утримувати ресурси. Для
кооперативного скасування передайте `AbortSignal`:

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

Для бібліотек без підтримки скасування операція виконується у фоні
до завершення. Ваш метод усе одно поверне помилку тайм-ауту.

## Вибір тайм-ауту {#choosing-a-timeout}

Тайм-аут має бути довшим за найгіршу допустиму затримку, яку ви
очікуєте, плюс запас:

| Операція                                   | Розумний діапазон |
| ------------------------------------------ | ----------------- |
| Пошук у кеші                               | 100 мс            |
| Внутрішньокластерний RPC                   | 1–5 с             |
| Зовнішній HTTP API                         | 5–30 с            |
| Тривала зовнішня операція                  | 60 с+             |

Надто короткий → хибні тайм-аути на легітимних повільних шляхах.
Надто довгий → вичерпання ресурсів, коли залежність зависає.

Спочатку виміряйте; оберіть тайм-аут на рівні p99.9 × 2.

## Каскадні тайм-аути {#cascading-timeouts}

Тайм-аут у ланцюжку (ваш сервіс → A → B → C) дорівнює *мінімуму*
вздовж усього ланцюжка. Якщо внутрішній сервіс C має тайм-аут 30 с,
а ваш сервіс — 10 с, користувач чекатиме 10 с, але C продовжить
виконуватися у фоні.

Патерн: передавайте дедлайни далі по ланцюжку. Робіть внутрішні
тайм-аути коротшими за зовнішні з певним запасом.

## Виявлення тайм-аутів {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Антипатерни {#anti-patterns}

- **Відсутність тайм-ауту для вихідних викликів.** Найпоширеніша
  помилка в продакшені для розподілених систем.
- **Однаковий тайм-аут усюди.** Тайм-аут у 30 с для пошуку в кеші
  безглуздий; 5 с для тривалого завантаження зламає роботу. Підбирайте
  під конкретну операцію.
- **Тайм-аут без скасування.** Фреймворк повертає керування; операція
  продовжує виконуватися. Ресурси накопичуються. Використовуйте
  сигнали скасування.
- **Перехоплення `TimeoutError` і продовження роботи.** Операція, для
  якої вичерпався час, усе ще може завершитися у фоні. Перехоплення
  може призвести до дублювання побічних ефектів, коли виконаються
  обидва шляхи.

→ Повернутися до [Огляду стійкості](./overview.md).
