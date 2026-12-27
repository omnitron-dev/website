---
sidebar_position: 4
id: "uk/titan/resilience/timeout"
slug: "/uk/docs/titan/resilience/timeout"
title: "Тайм-аут"
description: "Обмежені виклики — кожна зовнішня залежність повинна мати граничний час виконання."
locale: "uk"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Тайм-аут {#timeout}

Кожен виклик зовнішньої залежності повинен мати тайм-аут. Виклик без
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
(див. `utils/resilience.ts`). При перевищенні тайм-ауту `withTimeout`
відхиляє проміс із помилкою `Error`, у якої `name` дорівнює
`'TimeoutError'` (використовуйте `isTimeoutError(e)` для перевірки).

Базова операція **не** скасовується автоматично — див. розділ
«Скасування» нижче.

## `@Timeout` — декоратор {#timeout--the-decorator}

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

Для бібліотек без підтримки скасування операція виконується у фоновому
режимі до завершення. Ваш метод усе одно поверне помилку тайм-ауту.

## Вибір тайм-ауту {#choosing-a-timeout}

Тайм-аут має бути більшим за найгіршу очікувану легітимну затримку
плюс запас:

| Операція                                   | Розумний діапазон |
| ------------------------------------------ | ----------------- |
| Пошук у кеші                               | 100 мс            |
| Внутрішньокластерний RPC                   | 1–5 с             |
| Зовнішній HTTP API                         | 5–30 с            |
| Тривалий апстрім                           | 60 с+             |

Занадто короткий → хибні тайм-аути на легітимних повільних шляхах.
Занадто довгий → вичерпання ресурсів, коли залежність зависає.

Спочатку виміряйте; виберіть тайм-аут на рівні p99.9 × 2.

## Каскадні тайм-аути {#cascading-timeouts}

Тайм-аут у ланцюжку (ваш сервіс → A → B → C) — це *мінімум* уздовж
усього ланцюжка. Якщо внутрішній C має тайм-аут 30 с, а ваш сервіс
має тайм-аут 10 с, користувач бачить 10 с, а ви бачите C, який усе ще
виконується у фоновому режимі.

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
  помилка в продакшені в розподілених системах.
- **Однаковий тайм-аут скрізь.** Тайм-аут 30 с для пошуку в кеші
  безглуздий; тайм-аут 5 с для тривалого завантаження — зламаний.
  Підбирайте під операцію.
- **Тайм-аут без скасування.** Фреймворк повертає керування; операція
  продовжує виконуватися. Ресурси накопичуються. Використовуйте
  сигнали скасування.
- **Перехоплення `TimeoutError` і продовження роботи.** Операція, що
  перевищила тайм-аут, усе ще може завершитися у фоновому режимі.
  Перехоплення може призвести до дублювання побічних ефектів, коли
  виконуються обидва шляхи.

→ Назад до [Огляду відмовостійкості](./overview.md).
