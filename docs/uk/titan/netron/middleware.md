---
sidebar_position: 3
id: "uk/titan/netron/middleware"
slug: "/uk/docs/titan/netron/middleware"
title: "Проміжне ПЗ RPC"
description: "Обгортання кожного виклику для наскрізних завдань."
locale: "uk"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Проміжне ПЗ RPC {#rpc-middleware}

Проміжне ПЗ RPC обгортає виклики Netron поверх HTTP. Воно виконується на боці сервера навколо диспетчеризації. Використовуйте його для наскрізних завдань, що застосовуються однаково — перевірок автентифікації, обмеження частоти запитів, трасування, журналювання, збирання метрик.

Проміжне ПЗ є **особливістю HTTP-транспорту**. Конвеєр міститься в `netron/transport/http/middleware/`, а реальним програмним інтерфейсом є клас `MiddlewarePipeline` (`MiddlewarePipeline` у `netron/transport/http/middleware/pipeline.ts`) — інтерфейсу `INetronMiddleware` і методу `netron.use()` не існує. Постійні транспорти (WebSocket / TCP / Unix) **не** створюють екземпляр цього конвеєра. Під час диспетчеризації пакетів вони викликають ту саму функцію авторизації виклику, яку використовує HTTP проміжне ПЗ автентифікації: зареєстровані списки контролю доступу (ACL), оголошені вимоги методів та опційну заборону за замовчуванням. Обгортка виклику отримує результуючий контекст повноважень. Отже, патерни на цій сторінці застосовуються, коли ви обслуговуєте запити через HTTP. (Незалежний від транспорту тип *контексту*, що використовується нижче — `NetronMiddlewareContext` — визначено один раз як `NetronMiddlewareContext` у `netron/transport/http/middleware/types.ts` і повторно використано в HTTP-специфічному розширенні.)

> Не плутайте з **проміжним ПЗ DI**, яке обгортає розв'язання залежностей у контейнері. Дивіться [Проміжне ПЗ DI](../di/middleware.md), щоб дізнатися про відмінності.

## Функція проміжного ПЗ {#the-middleware-function}

Проміжне ПЗ — це звичайна функція, а не клас із `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) містить:

- `peer` — `LocalPeer | RemotePeer`, що обробляє виклик.
- `serviceName` / `methodName` — що саме викликається.
- `input` — вхідні дані виклику; `result` — повернуте значення (встановлюється навколо `next()`).
- `error` — встановлюється, якщо диспетчеризація викинула виняток.
- `metadata` — `Map<string, unknown>` для даних на рівні окремого виклику; контекст автентифікації та заголовок авторизації зберігаються тут (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — встановіть `true`, щоб перервати виконання решти етапу.

HTTP-специфічний `HttpMiddlewareContext` розширює цей тип полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` викликає наступне проміжне ПЗ (або диспетчеризацію). Функція повертає `Promise<void>` — вона не повертає жодного результату; натомість зчитуйте/записуйте `ctx.result`.

## Реєстрація проміжного ПЗ {#registering-middleware}

Проміжне ПЗ реєструється в `MiddlewarePipeline` HTTP-сервера, а не в `Netron`. Конвеєр надає такий інтерфейс:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Кожна реєстрація приймає необов'язкову конфігурацію `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) та `MiddlewareStage`. На практиці HTTP-сервер підключає власні стандартні компоненти (ідентифікатор запиту, видобування токена, `NetronAuthMiddleware`); код початкового завантаження застосунку додає власне проміжне ПЗ там, де він конструює транспорт.

## Етапи та порядок виконання {#stages-and-order}

Конвеєр виконується у п'ять **етапів** (`MiddlewareStage`), а в межах одного етапу проміжне ПЗ упорядковується за `priority` (менше значення виконується першим, за замовчуванням `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — найраніший етап; HTTP-сервер реєструє тут ідентифікатор запиту та видобування токена.
- **`PRE_INVOKE`** — перед виконанням методу; сюди належать автентифікація/авторизація (`NetronAuthMiddleware`), обмеження частоти запитів, валідація.
- **`POST_INVOKE` / `POST_PROCESS`** — після диспетчеризації; формування відповіді, стиснення, журналювання.
- **`ERROR`** — виконується, коли на якомусь етапі виникає виняток.

Розміщуйте дешевші перевірки перед ресурсомісткими (наприклад, перевірку обмеження частоти перед важким розбором даних), призначаючи їм нижчий `priority`.

## Власне проміжне ПЗ — вимірювання часу {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan також постачає готові фабрики в `NetronBuiltinMiddleware` (метрики, журналювання, автоматичний вимикач, повторні спроби, кешування, …) та `HttpBuiltinMiddleware` (CORS, стиснення, розбір тіла запиту, заголовки безпеки).

## Політика на рівні методів через декоратори {#per-method-policy-via-decorators}

Декоратори методів (`@Auth`, `@RateLimit`, `@Cache`) **не є** класами проміжного ПЗ — вони записують `reflect-metadata` у метод (декоратор `Auth` у `decorators/core.ts`, `:805`, `:822`, зберігаючи `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Проміжне ПЗ автентифікації (а у WS/TCP — вбудований шлях диспетчеризації) зчитує ці метадані та застосовує їх:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Ту саму політику можна виразити безпосередньо в `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); окремі декоратори просто дають змогу візуально розділити різні аспекти.

У будь-якому разі контроль політики виконується *всередині* кроку автентифікації/обмеження частоти конвеєра (або вбудовано у WS/TCP) — окремого екземпляра проміжного ПЗ на метод не існує. Глобальний крок виконує основну роботу (перевіряє токен, визначає користувача); метадані декоратора надають конкретну політику.

## Обмеження області дії проміжного ПЗ конкретними методами {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` не існує. Щоб обмежити (або виключити) проміжне ПЗ, використовуйте фільтри реєстрації в `MiddlewareConfig` — `services` / `methods` (список рядків або `RegExp`) та `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Вбудоване проміжне ПЗ автентифікації (`createAuthMiddleware` / `NetronAuthMiddleware`) також приймає параметри `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), і будь-яке проміжне ПЗ може встановити `ctx.skipRemaining`, щоб перервати виконання решти свого етапу (це враховується конвеєром у `ctx.skipRemaining` в `MiddlewarePipeline`).

## Модифікація запиту {#modifying-the-request}

Проміжне ПЗ може змінювати `ctx.input` перед викликом `next()` — наприклад, нормалізуючи вхідні дані або додаючи похідні дані:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Змінюйте дані помірно. Для правил щодо вмісту краще підходить валідація на рівні окремого методу; проміжне ПЗ має обробляти наскрізні перетворення (нормалізацію, обрізання пробілів, приведення до канонічного вигляду).

## Модифікація відповіді {#modifying-the-response}

`next()` запускає диспетчеризацію та заповнює `ctx.result`; перетворюйте його після цього:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Це корисно для обгорток відповідей, додавання версії та приховування чутливих даних.

## Перехоплення помилок {#error-interception}

Помилки диспетчеризації спливають як виняток із `next()` (а також записуються в `ctx.error`). Поширений патерн:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Уникайте приглушення помилок. Помилки, які проміжне ПЗ приховує, стають тихими збоями; клієнт бачить успішну відповідь, що не містить реального результату.

## Антипатерни {#anti-patterns}

- **Виклик `next()` більше одного разу.** Результат є невизначеним. Деяке проміжне ПЗ у ланцюжку виконається двічі; клієнт може отримати дві відповіді або пошкоджену відповідь.
- **Пропуск `next()` на основі умови.** Якщо ви обходите виклик методу, ви маєте сформувати повернуте значення. Обхід є правильним патерном для проміжного ПЗ кешування (повернення кешованого значення); для захисників (guards) натомість викидайте помилку.
- **Тривала асинхронна робота.** Кожне проміжне ПЗ збільшує тривалість виклику. Тримайте проміжне ПЗ швидким або виконуйте роботу асинхронно після повернення `next()` (наприклад, асинхронне журналювання).
- **Спільний стан між проміжним ПЗ через глобальні змінні.** Використовуйте `ctx.metadata` — ці дані ізольовані й існують у межах окремого виклику.
