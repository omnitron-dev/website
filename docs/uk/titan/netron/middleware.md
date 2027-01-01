---
sidebar_position: 3
id: "uk/titan/netron/middleware"
slug: "/uk/docs/titan/netron/middleware"
title: "Проміжне ПЗ RPC"
description: "Обгортання кожного виклику для наскрізних завдань."
locale: "uk"
canonicalId: "titan/netron/middleware"
canonicalSha256: "86e93258517c74f9"
---

# Проміжне ПЗ RPC {#rpc-middleware}

Проміжне ПЗ RPC обгортає виклики Netron поверх HTTP. Воно виконується на боці сервера навколо диспетчеризації. Використовуйте його для наскрізних завдань, що застосовуються однаково до всіх викликів, — перевірок автентифікації, обмеження частоти запитів, трасування, журналювання та метрик.

Проміжне ПЗ є **можливістю HTTP-транспорту**. Конвеєр міститься в `netron/transport/http/middleware/`, а фактичний програмний інтерфейс надає клас `MiddlewarePipeline` (`MiddlewarePipeline` у `netron/transport/http/middleware/pipeline.ts`) — інтерфейсу `INetronMiddleware` та методу `netron.use()` не існує. Постійні транспорти (WebSocket / TCP / Unix) **не** створюють екземпляри цього конвеєра. Під час диспетчеризації пакетів вони викликають ту саму функцію авторизації виклику, яку використовує HTTP-проміжне ПЗ автентифікації: зареєстровані списки ACL, оголошені вимоги до методів та опційну заборону за замовчуванням. Обгортка виклику отримує сформований контекст повноважень. Отже, патерни на цій сторінці застосовуються тоді, коли ви обслуговуєте запити через HTTP. (Незалежний від транспорту тип *контексту*, що використовується нижче, `NetronMiddlewareContext`, визначений одноразово як `NetronMiddlewareContext` у `netron/transport/http/middleware/types.ts` і повторно використовується в HTTP-специфічному розширенні.)

> Не плутайте з **проміжним ПЗ DI**, яке обгортає розв'язання залежностей контейнера. Щоб дізнатися про різницю, див. [Проміжне ПЗ DI](../di/middleware.md).

## Функція проміжного ПЗ {#the-middleware-function}

Проміжне ПЗ — це звичайна функція, а не клас із методом `handle()`:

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

- `peer` — об'єкт `LocalPeer | RemotePeer`, який обробляє виклик.
- `serviceName` / `methodName` — що саме викликається.
- `input` — вхідні дані виклику; `result` — значення, що повертається (встановлюється навколо `next()`).
- `error` — встановлюється, якщо під час диспетчеризації було викинуто виняток.
- `metadata` — структура `Map<string, unknown>` для даних окремого виклику; тут зберігаються контекст автентифікації та заголовок авторизації (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — опційний `AbortSignal` та локальний крайній термін виконання виклику за `performance.now()`, спільний із `getCurrentInvocationContext()`.
- `skipRemaining` — встановіть `true`, щоб достроково завершити решту поточного етапу.

HTTP-специфічний тип `HttpMiddlewareContext` розширює цей контекст полями `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` викликає наступний обробник проміжного ПЗ (або диспетчеризацію). Він повертає `Promise<void>` — безпосереднього результату немає; натомість зчитуйте та записуйте `ctx.result`.

## Реєстрація проміжного ПЗ {#registering-middleware}

Проміжне ПЗ реєструється в `MiddlewarePipeline` HTTP-сервера (`httpServer.globalPipeline`), а не в `Netron`. Конвеєр надає такі методи:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Кожна реєстрація приймає опційний об'єкт `MiddlewareConfig` (`{ name, priority?, condition?, onError?, services?, methods? }`) і значення `MiddlewareStage`. На практиці HTTP-сервер підключає власні стандартні обробники (ідентифікатор запиту, вилучення токена, `NetronAuthMiddleware`); код початкового завантаження застосунку додає користувацьке проміжне ПЗ там, де конструюється транспорт.

## Етапи та порядок виконання {#stages-and-order}

Конвеєр виконується у п'ять **етапів** (`MiddlewareStage`), а в межах одного етапу обробники впорядковуються за `priority` (менше значення виконується першим, за замовчуванням `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — найперший етап; HTTP-сервер реєструє тут генерацію ідентифікатора запиту та вилучення токена.
- **`PRE_INVOKE`** — перед запуском методу; сюди належать автентифікація й авторизація (`NetronAuthMiddleware`), обмеження частоти запитів та валідація.
- **`POST_INVOKE` / `POST_PROCESS`** — після диспетчеризації; формування відповіді, стиснення, журналювання.
- **`ERROR`** — виконується, коли на якомусь етапі виникає виняток.

Розташовуйте дешевші перевірки перед ресурсомісткими (наприклад, перевірку обмеження частоти перед складним розбором даних), призначаючи їм менше значення `priority`.

## Власне проміжне ПЗ — вимірювання часу {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan також постачає готові фабрики проміжного ПЗ у `NetronBuiltinMiddleware` та `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Простір імен | Готові допоміжні засоби проміжного ПЗ |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (плюс псевдоніми `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Політика на рівні методу через декоратори {#per-method-policy-via-decorators}

Декоратори методів (`@Auth`, `@RateLimit`, `@Cache`) з `@omnitron-dev/titan/decorators` **не** є класами проміжного ПЗ — вони записують метадані `reflect-metadata` на метод (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (та `@Public({ auth })`)** застосовується автоматично за допомогою HTTP-проміжного ПЗ автентифікації Netron і вбудованого шляху диспетчеризації у WebSocket / TCP / Unix.
- **`@RateLimit` і `@Cache` з `@omnitron-dev/titan/decorators`** у версії `v0.4.46` лише прикріплюють метадані — диспетчер Netron **не** застосовує їх автоматично. Для обмеження частоти викликів на рівні методу використовуйте `@RateLimit` з [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) або `BuiltInPolicies.rateLimit` всередині `@Auth({ policies })`; для спільних бюджетів запитів на рівні слухача налаштуйте `TransportRequestLimiter` / `options.rateLimit` на транспортному сервері.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Політику авторизації також можна вказати безпосередньо в `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Обмеження дії проміжного ПЗ певними методами {#scoping-middleware-to-specific-methods}

Декоратора `@Skip` немає. Щоб обмежити (або виключити) дію проміжного ПЗ, використовуйте фільтри реєстрації в `MiddlewareConfig` — `services` / `methods` (список рядків або `RegExp`) та `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Вбудоване проміжне ПЗ автентифікації (`createAuthMiddleware` / `NetronAuthMiddleware`) також приймає параметри `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), а будь-яке проміжне ПЗ може встановити `ctx.skipRemaining`, щоб достроково завершити решту свого етапу (це враховується конвеєром через `ctx.skipRemaining` у `MiddlewarePipeline`).

## Модифікація запиту {#modifying-the-request}

Проміжне ПЗ може змінювати `ctx.input` перед викликом `next()` — наприклад, для нормалізації вхідних даних або додавання похідних даних:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Змінюйте дані обережно. Для правил щодо вмісту краще підходить валідація на рівні методу; проміжне ПЗ має виконувати наскрізні перетворення (нормалізацію, обрізання пробілів, приведення до канонічної форми).

## Модифікація відповіді {#modifying-the-response}

`next()` запускає диспетчеризацію та заповнює `ctx.result`; після цього результат можна перетворити:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Корисно для обгорток відповідей, додавання версії чи приховування чутливих даних.

## Перехоплення помилок {#error-interception}

Помилки диспетчеризації проявляються як виняток із `next()` (а також записуються в `ctx.error`). Поширений патерн:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Уникайте поглинання помилок. Помилки, приглушені проміжним ПЗ, стають тихими збоями: клієнт отримує успішну відповідь без реального результату.

## Антипатерни {#anti-patterns}

- **Виклик `next()` більше одного разу.** Результат невизначений. Деякі обробники в ланцюжку виконаються двічі; клієнт може отримати дві відповіді або пошкоджену відповідь.
- **Пропуск `next()` за умовою.** Якщо ви оминаєте виконання методу, потрібно сформувати значення, що повертається. Обхід — правильний патерн для проміжного ПЗ кешування (повернення кешованого значення); для захисників (guards) натомість викидайте помилку.
- **Тривалі асинхронні операції.** Кожне проміжне ПЗ збільшує тривалість виклику. Залишайте його швидким або запускайте роботу асинхронно після повернення `next()` (наприклад, асинхронне журналювання).
- **Спільне використання стану між обробниками через глобальні змінні.** Використовуйте `ctx.metadata` — це сховище прив'язане до конкретного виклику й ізольоване.
